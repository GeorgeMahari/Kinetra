"""Tests first: the standalone safety screening, then the battery, then the Physical Score."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from sqlalchemy import Engine, text

from tests.http_client import HttpClient as Client
from tests.test_assessments_api import post
from tests.test_auth_api import auth, register_ok
from tests.test_onboarding_api import READINESS_NO

pytestmark = pytest.mark.db

V = "/api/v1"

BATTERY = {
    "body_measurements": {"weight_kg": 70, "waist_cm": 80},
    "resting_hr": {"bpm": 65, "method": "manual_pulse"},
    "hrr_step": {"recovery_mode": "passive_seated", "hr_end": 150, "hr_60": 110, "beats_first_minute": 100},
    "pushups": {"variant": "toes", "reps": 20},
    "chair_stand_30s": {"reps": 15},
    "single_leg_stance": {"left_s": 30, "right_s": 25},
    "sit_reach": {"reach_cm": 28},
}


def screening(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "readiness": dict(READINESS_NO),
        "activity_level": "moderate",
        "exercise_sessions_per_week": 2,
    }
    body.update(overrides)
    return body


@pytest.fixture
def newcomer(api: Client) -> dict[str, str]:
    """A new 30-year-old with male norms and a height: no questionnaire, no tests yet."""
    h = auth(register_ok(api)["access_token"])
    resp = api.patch(f"{V}/me/profile", headers=h, json={"sex_for_norms": "male", "height_cm": 175})
    assert resp.status_code == 200, resp.text
    return h


def record_battery(api: Client, h: dict[str, str], codes: list[str] | None = None) -> None:
    for code in codes or list(BATTERY):
        resp = post(api, h, code, BATTERY[code])
        assert resp.status_code == 201, (code, resp.text)


class TestScreening:
    def test_screening_alone_sets_the_ceiling(self, api: Client, newcomer: dict[str, str]) -> None:
        resp = api.post(f"{V}/onboarding/screening", headers=newcomer, json=screening())
        assert resp.status_code == 200, resp.text
        body = resp.json()
        assert body["result"] == "clear"
        assert body["intensity_ceiling"] == "maximal"
        tests = {t["code"]: t for t in api.get(f"{V}/assessments/tests", headers=newcomer).json()}
        assert tests["pushups"]["allowed"] is True
        # The questionnaire is still to do: tests come first.
        assert api.get(f"{V}/onboarding", headers=newcomer).json()["status"] != "completed"

    def test_symptoms_mean_consult_and_no_effort_tests(self, api: Client, newcomer: dict[str, str]) -> None:
        body = screening(readiness=READINESS_NO | {"chest_pain": True})
        resp = api.post(f"{V}/onboarding/screening", headers=newcomer, json=body)
        assert resp.json()["result"] == "consult"
        assert resp.json()["intensity_ceiling"] == "non_exertional"
        assert post(api, newcomer, "pushups", BATTERY["pushups"]).status_code == 403

    def test_every_question_must_be_answered(self, api: Client, newcomer: dict[str, str]) -> None:
        readiness = {k: v for k, v in READINESS_NO.items() if k != "dizziness_or_fainting"}
        resp = api.post(f"{V}/onboarding/screening", headers=newcomer, json=screening(readiness=readiness))
        assert resp.status_code == 422

    def test_screening_needs_a_session(self, api: Client) -> None:
        assert api.post(f"{V}/onboarding/screening", json=screening()).status_code == 401


class TestScore:
    def test_a_new_user_has_no_score_and_a_short_safe_battery(
        self, api: Client, newcomer: dict[str, str]
    ) -> None:
        s = api.get(f"{V}/score", headers=newcomer).json()
        assert s["score"] is None and s["complete"] is False
        assert s["intensity_ceiling"] is None
        assert [b["test_code"] for b in s["battery"]] == [
            "body_measurements",
            "resting_hr",
            "single_leg_stance",
            "sit_reach",
        ]
        assert {a["area"] for a in s["areas"]} == {"cardio", "strength", "body", "balance", "mobility"}

    def test_after_screening_and_the_battery_there_is_a_score(
        self, api: Client, newcomer: dict[str, str]
    ) -> None:
        api.post(f"{V}/onboarding/screening", headers=newcomer, json=screening())
        s = api.get(f"{V}/score", headers=newcomer).json()
        assert len(s["battery"]) == 7 and not any(b["done"] for b in s["battery"])
        record_battery(api, newcomer)
        s = api.get(f"{V}/score", headers=newcomer).json()
        assert s["complete"] is True
        assert isinstance(s["score"], int) and 0 <= s["score"] <= 100
        assert s["rated_weight"] == 100
        assert s["version"] == "score-1"
        assert s["previous"] is None and s["change"] is None
        assert s["last_tested_at"] is not None and s["retest_due_at"] is not None
        weighted = sum(a["weight"] * a["score"] for a in s["areas"]) / 100
        assert s["score"] == round(weighted)

    def test_partial_battery_keeps_known_areas_but_no_score(
        self, api: Client, newcomer: dict[str, str]
    ) -> None:
        api.post(f"{V}/onboarding/screening", headers=newcomer, json=screening())
        record_battery(api, newcomer, ["body_measurements", "resting_hr"])
        s = api.get(f"{V}/score", headers=newcomer).json()
        assert s["score"] is None
        areas = {a["area"]: a for a in s["areas"]}
        assert areas["body"]["status"] == "rated" and areas["mobility"]["status"] == "not_measured"

    def test_a_retest_reports_the_change(
        self, api: Client, newcomer: dict[str, str], migrated_engine: Engine
    ) -> None:
        api.post(f"{V}/onboarding/screening", headers=newcomer, json=screening())
        record_battery(api, newcomer)
        first = api.get(f"{V}/score", headers=newcomer).json()["score"]
        # Move the first session four weeks back, then retest push-ups with a better result.
        first_at = datetime.now(UTC) - timedelta(days=28)
        with migrated_engine.begin() as conn:
            conn.execute(text("UPDATE test_results SET performed_at = :t"), {"t": first_at})
        assert post(api, newcomer, "pushups", {"variant": "toes", "reps": 45}).status_code == 201
        s = api.get(f"{V}/score", headers=newcomer).json()
        due = {b["test_code"]: b["due"] for b in s["battery"]}
        assert due["pushups"] is False and due["sit_reach"] is True
        assert all(b["last_at"] for b in s["battery"])
        assert s["previous"]["score"] == first
        # The previous score is dated by the session that produced it, not by "yesterday".
        assert s["previous"]["as_of"][:10] == first_at.date().isoformat()
        assert s["score"] > first and s["change"] == s["score"] - first

    def test_scores_are_private(self, api: Client, newcomer: dict[str, str]) -> None:
        api.post(f"{V}/onboarding/screening", headers=newcomer, json=screening())
        record_battery(api, newcomer)
        other = auth(register_ok(api, "other@example.com")["access_token"])
        assert api.get(f"{V}/score", headers=other).json()["score"] is None
        assert api.get(f"{V}/score").status_code == 401


class TestUnratedRetest:
    """A retest without the input a norm needs (the step test's seated beat count) keeps the last rating."""

    def test_rating_survives_an_unrated_retest(self, api: Client, newcomer: dict[str, str]) -> None:
        today = datetime.now(UTC).date().isoformat()
        assert api.post(f"{V}/onboarding/screening", headers=newcomer, json=screening()).status_code == 200
        record_battery(api, newcomer)
        before = api.get(f"{V}/score", headers=newcomer).json()
        zones = {
            z["dimension"]: z
            for z in api.get(f"{V}/plan", headers=newcomer, params={"today": today}).json()["zones"]
        }
        recovery_before = zones["recovery"]
        assert recovery_before["zone"] != "unknown"

        unrated = {k: v for k, v in BATTERY["hrr_step"].items() if k != "beats_first_minute"}
        resp = post(api, newcomer, "hrr_step", unrated)
        assert resp.status_code == 201, resp.text

        after = api.get(f"{V}/score", headers=newcomer).json()
        assert after["score"] == before["score"]
        step = next(b for b in after["battery"] if b["test_code"] == "hrr_step")
        # "Last done" is the newest result, even though the rating comes from the earlier one.
        assert step["last_at"][:19] == resp.json()["performed_at"][:19]
        zones = {
            z["dimension"]: z
            for z in api.get(f"{V}/plan", headers=newcomer, params={"today": today}).json()["zones"]
        }
        assert zones["recovery"] == recovery_before

    def test_measured_without_a_norm_is_not_never_measured(
        self, api: Client, newcomer: dict[str, str]
    ) -> None:
        today = datetime.now(UTC).date().isoformat()
        assert api.post(f"{V}/onboarding/screening", headers=newcomer, json=screening()).status_code == 200
        unrated = {k: v for k, v in BATTERY["hrr_step"].items() if k != "beats_first_minute"}
        assert post(api, newcomer, "hrr_step", unrated).status_code == 201
        zones = {
            z["dimension"]: z
            for z in api.get(f"{V}/plan", headers=newcomer, params={"today": today}).json()["zones"]
        }
        assert zones["recovery"] == {
            "dimension": "recovery",
            "zone": "unknown",
            "level": None,
            "measured": True,
        }
        assert zones["balance"]["measured"] is False

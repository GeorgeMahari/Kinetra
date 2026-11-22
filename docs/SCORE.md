# Physical Score (score-1)

One number from **0 to 100** that sums up where a person stands physically. It appears in the app
and is meant for the company's web page. It is built only from published norms, and every part of it
can be traced to a test result.

## How it is computed

1. **A test result is compared with a published norm** for the person's age and sex. The engine
   already does this when the result is saved; the norms are listed in SCIENCE.md. The comparison
   gives a percentile, or a category that stands for one, such as a YMCA band.
2. **Each dimension gets a level** from its latest results: the existing profile-map level
   (`insights-4`, 0.2–1.0). The level becomes a dimension score from 0 to 100:
   `(level − 0.2) / 0.8 × 100`.
3. **Dimensions are grouped into five areas.** Each area score is the mean of its rated dimensions:

   | Area | Weight | Dimensions | Main evidence for the weight |
   |---|---|---|---|
   | Cardio | 30 | cardiovascular endurance, cardiovascular recovery | Cardiorespiratory fitness is the strongest fitness predictor of mortality (Kodama et al., JAMA 2009) |
   | Strength | 25 | strength, muscular endurance | Muscular strength predicts mortality independently (Leong et al., Lancet 2015, PURE) |
   | Body | 20 | body measurements | Waist-to-height ratio ≥ 0.5 marks increased health risk (NICE NG246) |
   | Balance | 15 | balance | Failing a 10-second one-leg stance predicts mortality in middle age and later (Araujo et al., Br J Sports Med 2022) |
   | Mobility | 10 | mobility | Weakest link to health outcomes of the five |

4. **The Physical Score is the weighted mean of the rated areas.** An area counts only if a norm
   rated at least one of its results.

The score exists only when both conditions hold:
- **the first-run battery is complete** (below);
- **the rated areas weigh at least 50.** Below that, too little is known to sum up.

Recovery and lifestyle (sleep, self-reports) are not part of the score: self-reports are not
measurements.

### Limitations, said plainly

- **The weights are a design choice informed by evidence**, not a validated composite index. No
  published study combines these five tests into one number.
- **Norms come from different populations** (USA, Canada, Norway and others), as listed in
  SCIENCE.md. Mixing their percentiles is an approximation.
- **Norms do not cover everyone.**
  - Without a sex for norms, almost nothing can be rated. The app asks for it, and explains why.
  - For 14- to 17-year-olds, only some tests have norms (resting heart rate, push-ups from 15,
    sit-and-reach), so a teenager may have no score yet.

## The first-run battery

A new user does these tests **before** the questionnaire, after a short safety screening. All can
be done at home with a chair, a step, a ruler, a tape measure and a timer.

| Test | Area | Time | When |
|---|---|---|---|
| Height, weight, waist | Body | 2 min | always |
| Resting heart rate (1 min, seated) | Cardio | 2 min | always |
| 3-minute step test (YMCA), with the 1-minute pulse count | Cardio | 5 min | when the screening allows submaximal effort |
| Push-ups | Strength | 1 min | same |
| 30-second chair stand | Strength | 1 min | same |
| One-leg stance | Balance | 2 min | always |
| Sit-and-reach | Mobility | 2 min | always |

A "consult" screening (a symptom answered yes) leaves only the non-effort tests. The score then
rests on four areas (weight 75).

A retest is suggested 28 days after the oldest battery result.

## API

`GET /api/v1/score` (Bearer access token) returns the signed-in person's score. Nothing is stored:
the score is computed from the saved results on each request. That is why an old result never
changes meaning.

```json
{
  "version": "score-1",
  "score": 62,
  "complete": true,
  "rated_weight": 100,
  "min_rated_weight": 50,
  "intensity_ceiling": "maximal",
  "areas": [
    { "area": "cardio", "weight": 30, "status": "rated", "score": 58,
      "dimensions": [ { "dimension": "cardio", "score": 55 }, { "dimension": "recovery", "score": 61 } ] }
  ],
  "battery": [ { "test_code": "body_measurements", "area": "body", "done": true } ],
  "previous": { "score": 57, "as_of": "2026-10-24T23:59:59.999999Z" },
  "change": 5,
  "last_tested_at": "2026-11-22T09:12:03.120000Z",
  "retest_due_at": "2026-12-20T09:00:41.000000Z",
  "computed_at": "2026-11-22T09:15:00.000000Z"
}
```

| Field | Meaning |
|---|---|
| `score` | 0–100, or `null` when the battery is incomplete or the rated weight is below `min_rated_weight` |
| `areas[].status` | `rated` (a norm judged it), `not_rated` (measured, but no norm covers this person), `not_measured` |
| `battery[]` | The tests this person must do (it depends on the safety screening), and which are done |
| `previous` | The score from everything measured before the day of the latest battery result, if it had one |
| `change` | `score − previous.score` |

`POST /api/v1/onboarding/screening` records the safety screening on its own, so the tests can come
before the questionnaire:

```json
{
  "readiness": {
    "heart_condition": false,
    "chest_pain": false,
    "dizziness_or_fainting": false,
    "chronic_condition": false,
    "musculoskeletal": false,
    "supervised_only": false,
    "pregnancy": false
  },
  "activity_level": "moderate",
  "exercise_sessions_per_week": 2
}
```

The answer is `{ "result", "intensity_ceiling", "reasons", "answered_at", "version" }`.

**For the company's web page:** the page needs a way to call the API on the person's behalf. One
option is that the person signs in on the web page with the same account. The other is a read-only
link the app shares. Which one is a decision for the architect.

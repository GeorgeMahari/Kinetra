# Decision log

Short records of non-obvious decisions. Newest last.

### D1 — Product name: Kinetra
*Kinetic + spectra.* The product shows the *spectrum* of a person's physical capabilities
rather than one number. The name is short, pronounceable in English, Romanian and Russian, and
works as an umbrella brand for future apps ("Kinetra Sleep", "Kinetra Coach").
The logo was an eight-axis spectrum with an asymmetric inner profile — literally the radar
view of the product (replaced by the test-badge mark, D51).

### D2 — Modular monolith
One deployable backend. The domain is cohesive, the team is small, and transactions
across assessments, results and achievements are simpler in one database.
Module boundaries (router → service → models) keep a later split possible.

### D3 — Deterministic engine, isolated from I/O
See ARCHITECTURE.md. Scientific logic must be reproducible and unit-tested with known values.

### D4 — Weight is a measurement, not a profile field
Body weight changes; storing it on the profile would overwrite history. Height stays on the
profile (stable in adults). For minors, height becomes a measurement too (added with the minors work).

### D5 — `sex_for_norms`, optional
Collected only to select sex-specific reference tables, with "prefer not to say" as the
default. When it is not specified, sex-specific interpretations are not produced; raw results
and sex-neutral indicators still work.

### D6 — Node 24 for the mobile toolchain
Expo SDK 58 / React Native 0.88 require Node ≥ 22.13. The machine default is Node 20, so the
mobile commands run with Node 24.13 (installed via nvm) without changing the global default.

### D7 — System fonts for the MVP
SF Pro / Roboto give excellent legibility and full Romanian and Cyrillic coverage at zero
bundle cost. A display face can be added later through the expo-font config plugin.

### D8 — Readiness probe drives the app's offline state
`/health/ready` returns 503 with a body when the database is down. The app distinguishes
"server unreachable" from "server up, database down". DB connections time out after 3s
so the probe never hangs.

### D9 — PostgreSQL on host port 5433
Avoids clashing with any local PostgreSQL. A separate `kinetra_test` database is created on the
first container start. The test suite refuses to run against any database whose name does not
start with `kinetra_test`.

### D11 — No passwords in files
The DB password exists only in the `POSTGRES_PASSWORD` environment variable. Compose passes it
to the container; the backend builds a SQLAlchemy `URL` object from parts at runtime; Alembic
receives a `URL` object, never a string in `alembic.ini`. Ports are bound to 127.0.0.1.

### D12 — Token design
- **Access token:** a 15-minute HS256 JWT held only in app memory. The signing key exists only in the
  `KINETRA_JWT_SECRET` environment variable. In development, a missing key is replaced by a random
  per-process key, so a server restart signs everyone out, which the app handles. Production refuses to start
  without it.
- **Refresh token:** 256-bit random, opaque, 30 days. Stored on the device (Keychain/Keystore via
  expo-secure-store) and on the server only as a SHA-256 hash. Single-use with rotation. Replaying a used token
  revokes the whole token family (RFC 6819 §5.2.2.3 / OAuth 2.0 Security BCP refresh-token rotation).
- Logout revokes only that device's family; other devices stay signed in.
- The app serializes concurrent refreshes, because two parallel refreshes would look like a replay.

### D13 — Login hardening
- **Password hashing:** Argon2id with RFC 9106 defaults; hashes are upgraded transparently on login.
- **Password policy:** NIST SP 800-63B (≥10 chars, blocklist, no email-derived passwords, no composition rules).
- **Timing:** an unknown email is verified against a dummy hash, so response timing doesn't reveal accounts.
  "Wrong password" and "unknown email" return identical responses.
- **Rate limiting:** a sliding window per email+IP, held in memory. Valid for one API process; a multi-instance
  deployment must move it to a shared store (noted in `app/core/rate_limit.py`).

### D14 — Web preview storage
expo-secure-store has no web implementation. On web (a development preview only) the refresh token is kept
in `sessionStorage`: it survives a reload and is gone when the tab closes. A production web client
should use an httpOnly, SameSite cookie instead.

### D15 — Account deletion and export
- **Deletion** is a hard delete with cascades: the account, profile and sessions go. It needs the password and
  uses `POST /me/delete`, because the confirmation travels in the request body.
- **Export** returns every stored field except secrets, as JSON (GDPR Art. 15/20). Each new module must add its
  data to the export.

### D16 — Minimum age 16 enforced now
Registration requires a date of birth and refuses users under 16 (client and server). This implements
D10's interim rule until a parental-consent flow exists.

### D17 — Tabs appear with their features
The app shows only tabs that work. "Assess" and "Progress" are added in the milestones that
implement them, so there is never a tab whose content is "coming soon".

### D18 — Own icon set, JS tabs
- **Icons:** 22 stroke icons drawn on a 24-px grid with react-native-svg (already a dependency). There is no
  icon-font package; the style is consistent with the logo; the icons work offline and on web.
- **Tabs:** expo-router 58 no longer bundles React Navigation; JS tabs come from `expo-router/js-tabs`. JS
  (not native) tabs were chosen so the custom icons and the theme look identical on iOS, Android and web.

### D19 — Device preferences vs. account preferences
- **Account (server):** the language, so it follows the user across devices.
- **Device (AsyncStorage):** the appearance, and the language used before sign-in.
- Reads and writes are guarded, so the app behaves identically when storage is unavailable.

### D20 — One offline signal
The signed-in layout polls `/health/ready` every 30 s and on focus. A single banner explains
"offline" vs. "database unavailable" instead of each screen inventing its own message.

### D21 — Onboarding answers: draft as JSON, results normalised
While in progress, answers are a size-limited JSONB draft, so any step can be saved and resumed
without strict validation. On completion they are validated strictly and written once, in a single
transaction, into normalised tables. Invalid answers write nothing.

### D22 — History over overwrite for self-reports
Activity profiles and readiness screenings are append-only snapshots stamped with the rule version, so
later results can always be interpreted against what was known at the time. Goals are a current
preference set and are replaced on update.

### D23 — Text + CHECK instead of PostgreSQL ENUM for vocabularies
Onboarding vocabularies change more often than identity enums. Text columns with CHECK constraints let
values be added with a simple constraint change. Migrations freeze their own copy of the value lists.

### D24 — Own screening wording, ACSM logic
The PAR-Q+ is copyrighted, so Kinetra uses its own seven questions with the ACSM 2015 decision logic.
The result caps the intensity of suggested tests and never claims a diagnosis. Translations of the
safety text must be reviewed by native speakers before public release (see SCIENCE.md).

### D25 — Store computed indicators, don't recompute history
Each result keeps the indicators exactly as computed, plus the `engine_version`. Correcting a
reference or formula later creates a new engine version, so old results never change silently.

### D26 — Raw-only beats unverified norms (relaxed by D41)
A norm is used only if its numbers were read in the primary source or an official page. Where only
secondary reproductions were reachable (push-ups, chair stand), the result is shown raw with a note.
This is worse for engagement and better for trust; the norms can be enabled once verified.

### D27 — No assessment "sessions" yet
Results stand alone and the dashboard groups them by date. A session entity ("today's assessment")
adds UX weight without new information in the MVP; it can be introduced without migrating results.

### D28 — Safety ceiling enforced on the server
The app hides tests above the user's intensity ceiling, and the API also rejects them (403
`test_not_allowed`). The safety rule therefore doesn't depend on client correctness.

### D29 — A coverage map instead of a performance radar (superseded by D40)
The eight dimensions have no common scale: VO₂max bands, BMI categories and plank seconds can't
share an axis. A performance radar would therefore invent a score, which is exactly what the product
promises not to do. The eight-spoke figure shows how well each dimension is *known*: assessed
recently, assessed long ago, reported only, or not assessed. It is encoded by length and shape, with
a legend, so it is never colour alone. There is still no overall score (see the spec: only if defensible).

### D30 — Neutral change wording
Changes are shown as signed numbers ("+3 vs previous") in text colour, without green/red.
"Up" is good for push-ups but not for resting heart rate or weight, and judging direction would
imply clinical meaning the engine doesn't have.

### D31 — Recommendations: sourced, proportional, never assumed
Every habit recommendation cites WHO 2020 or AASM/SRS 2015.
- **Proportional:** recommendations propose the next small step (1 strength session; +30 minutes at most),
  not the whole target.
- **Never assumed:** a rule fires only when its inputs were reported. An unknown session length means
  no aerobic advice, not a guess.
- **Safety first:** a "consult" screening suppresses all effort habits and puts the safety message first.

### D32 — Visual checks in headless Edge
On Windows, headless Edge enforces a minimum window width of about 500 px. A narrower `--window-size`
crops the screenshot while the page lays out at about 500 px, which looks like an overflow bug.
Visual checks therefore use 500 px. The dev gallery prints the window and content widths to make
this verifiable.

### D33 — Gamification rewards knowing and consistency, not performance
- **No leaderboards, no comparison with others.**
- **Points** reward measuring, repeating, checking in, meeting one's own small objectives and beating one's
  own records.
- **Personal bests** exist only for indicators where higher is unambiguously better (reps, hold
  seconds, reach, distance). Resting heart rate, heart-rate recovery, weight, BMI and waist never become
  "records": rewarding a direction there would imply health claims or encourage unhealthy goals.
- **Retest points** are capped at one per test per week, so testing can't be farmed.
- **Weekly objectives** are self-relative ("one more session than you reported"). There are none after a
  "consult" screening, and none for minors.
- **Tone:** no confetti and no streak-loss shaming. An unfinished current week never breaks a streak.

### D34 — Achievements are permanent once earned
`user_achievements` records the first time a condition was met. Deleting the result that earned it
doesn't revoke it, because the moment happened. Recomputing achievements from data stays possible,
since the rules are pure.

### D35 — "/" is an unguarded redirect
With `Stack.Protected`, the app falls back to "/" whenever a guard flips (sign-in, sign-out) and on
cold start. "/" must therefore exist for every session state. It redirects to `/today` or `/welcome`,
and the welcome screen lives at `/welcome`.

### D36 — Devices reach the API through `adb reverse`, not the LAN
The API stays bound to 127.0.0.1. `10.0.2.2` doesn't reach a loopback-bound server, and binding to
0.0.0.0 would expose personal data on the local network. `adb reverse tcp:8000 tcp:8000` tunnels the
device's `localhost:8000` to the host, for the emulator and for USB phones alike.

### D37 — Security middleware is pure ASGI and answers 413 itself
FastAPI converts exceptions raised while reading the body into its own 400, so the size limit sends
the 413 directly and makes the app see a disconnected client. This covers chunked bodies, which carry
no Content-Length.

### D38 — Health Connect: read-only import, chosen after the MVP (2026-11-13)
Spec §16 kept external integrations out of the initial version. After the MVP the owner chose Android
Health Connect as the first one.
- **What is read:** resting heart rate, weight and daily steps, for the last 30 days, and only on request
  ("Sync"). Kinetra never writes to Health Connect.
- **Where it goes:** values land in `measurements` with `source = health_connect` and the source's own
  record id, so a re-sync updates rows instead of duplicating them. Steps come from Health Connect's
  aggregate, which removes phone + watch double counting, keyed per local day.
- **What it never does:** imported values never become test results or interpretations. The screen labels
  them "Source: Health Connect".
- **Removal:** the user can delete every imported value. Account deletion and the data export cover them.
- **Where it works:** it needs a development or store build (`expo-dev-client`), because Expo Go has no
  native module. In Expo Go, on iOS and on the web the screen says so honestly and nothing is simulated.
  Apple Health remains future scope.

### D39 — Parental consent for ages 14–15 (2026-11-13)
The owner chose these settings, all configurable:
- **Ages:** 14 is the absolute minimum. From 14 to 15 a parent must agree; from 16 no consent is needed.
- **How:** the parent receives an email link.
- **Deadline:** a request not answered within 7 days deletes the account.

**Registration.** A 14–15-year-old must give a parent's email, different from their own. The account is
created `pending` and holds only the email, the password hash and the date of birth. For anyone 16 or
older a `parent_email` sent by the client is ignored and never stored.

**Locked account.** `get_current_user` refuses every data route with `403 parental_consent_pending`.
Only `get_user_allow_pending` routes work: read `/me`, change the language, export, delete, and the
consent status and resend. The app shows nothing but the waiting screen. The server enforces the lock
too.

**The parent's page.**
- It is served by the API, in the parent's own browser, separate from the child's phone. Its CSP allows
  no scripts and no external resources, only inline styles and posting back to itself.
- GET only shows the page, because email scanners prefetch links. Only the POST from the page's form
  records "agree" or "refuse".
- The page lists what is collected and what never happens under 18: no maximal tests, no adult norms,
  no comparisons with others, no social features, no advertising.

**The link.**
- 256 random bits, stored as SHA-256 only. It works once.
- A resend, at most every 10 minutes, replaces it. The deadline still counts from registration.

**Refusal or expiry.** The account and everything linked to it are deleted (cascade), including the
parent's email. Expiry is enforced three ways:
- the link stops working;
- signing in deletes the account on the spot;
- an hourly job in the API process purges the rest. The tests disable it so it never touches the
  development database.

**Limits, accepted for now.**
- Email possession is the only proof that the person is the parent. This is the usual "email plus"
  level; stronger verification would need an identity provider.
- Real delivery needs SMTP. With the console backend the email is only printed to the API log.
- `public_base_url` must point to where a parent's browser can reach the API.

### D10 — Minors (16–17 implemented; under 16 pending)
Users under 18 get a reduced data set, no adult norms, no maximal-effort tests, and no
public or social features. Under the minimum age (16 by default, configurable per
jurisdiction under GDPR Art. 8) registration requires a parental-consent flow. Until that flow
exists, registration is limited to users aged 16 or older rather than collecting a minor's data
without safeguards.

Status (2026-11-13):
- **No adult norms:** FRIEND starts at 20, WHO BMI at 20 and NICE WHtR at 18.
- **No effort objectives:** weekly objectives skip minors.
- **No maximal-effort tests:** missing until today. A regularly active 17-year-old was cleared for the
  Cooper run. Fixed in two places:
  - the screening rule caps under-18s at submaximal, with the reason `under_18`;
  - the stored ceiling is capped again by the *current* age (`cap_for_age`) wherever tests are offered
    or accepted.

  A screening stored before the fix therefore can't unlock maximal tests either. Unknown age is
  treated as not adult.

### D40 — The profile map shows where you stand, from verified norms only (2026-11-14)
Supersedes D29 at the product owner's request. Each spoke now places a point where the person
stands: the centre means "not rated", next to the centre (0.2) is a norm's lowest band, and the rim
(1.0) is its best band. The rated points, joined, form the pale area.

- **Only verified norms place a point** (D26): FRIEND VO₂max bands (cardio), WHO BMI and NICE
  waist-to-height categories (body), AASM/SRS ≥ 7 h of sleep (lifestyle, ages 18–60). A dimension that
  was measured but has no verified norm (strength, endurance, mobility, balance, recovery) stays at the
  centre, drawn differently from "not assessed". An unrecognised label is ignored, never guessed.
- **Positions are steps along each norm's own ordered bands**, not a common score: there is still no
  overall score, and dimensions are not compared or added. Several rated indicators in one dimension
  (BMI and WHtR) sit at their mean.
- **Binary norms are drawn halfway when not met** (sleep below 7 h → 0.5), because the norm does not
  grade how far below.
- The rule is server-side and pure (`insights.rules.standing`, `insights-2`); the app only draws it.
  New verified norms extend the same table and appear on the map without app changes.

### D41 — Approximate, age- and sex-specific norms for every test that has a source (2026-11-14)
Relaxes D26 at the product owner's request: norms are approximated as objectively as possible
instead of leaving results raw. `engine-2` rates each test against its age and sex group:

| Test | Source | Why it is approximate |
|---|---|---|
| Resting pulse | CDC NHANES 1999–2008 percentiles (Ostchega 2011) | not approximate: same method (seated, 30 s × 2) |
| 30-s chair stand | Tveter 2014 reference equations (age, sex, weight over 50) | normal spread assumed around the prediction |
| Forearm plank | Strand 2014 percentiles (college students) | used for ages 17–25 only |
| Push-ups | CSEP-PATH 2019 categories (men on toes, women on knees) | read from the ACE reprint |
| Sit-and-reach | Statistics Canada, CHMS 2016–17 percentiles | our zero is the toes; 26 cm added for the CSEP box |
| Single-leg stance | Springer 2007, eyes open | hands on hips and 60 s here, arms crossed and 45 s there |
| 3-min step test (recovery) | YMCA ratings (Golding 2000), 7 categories by age and sex | read from a reprint; needs the optional count of beats in the first seated minute |

- **Never extrapolated.** Outside a table's ages, or for a sex it does not cover, the result stays raw.
- **Still unrated:** pull-ups (the official USMC table refused automated access and no adult population
  norm was found). The step test's drop at 60 s stays raw (references for it come from maximal lab tests);
  only the YMCA one-minute count is rated.
- Approximate norms carry the note `approximate_reference`, shown under the result.
- Results stored under `engine-1` keep their indicators (D25) unless they are re-scored explicitly.

### D42 — Plan tab: health zones, an 8-week trail, daily tasks and a daily streak (2026-11-14)
The product owner asked the app to answer "where am I unhealthy, what do I do, which physical goals
should I keep", with long-term goals and short daily steps ("1% better every day"), gamified.

- **Health zones** come from the profile map's standing: attention below 0.45 (about the bottom
  quarter of a norm), fine up to 0.85, strength above. Not a diagnosis; shown with icon and word.
- **Focus**: the lowest-standing measured dimension, ties broken by the strength of the evidence for
  health (cardiorespiratory fitness first). A second focus comes from another family (aerobic,
  muscle, control, lifestyle). The user can pick another primary.
- **Plan**: 8 weeks, 1-3 tasks a day, every day (rest days keep one small habit so the daily streak
  is meaningful). Starting doses depend on the zone; each plan day the dose is 1% above the day
  before, capped. Tasks follow ACSM/WHO structure. Minors and "consult" screenings get gentle tasks
  only (walking, mobility, balance), as for the weekly objectives.
- **Target**: read backwards from the same norm tables (engine-2): below the median, the median;
  above it, the next quartile or category; health thresholds where the norm is one (waist-to-height).
- **Generated by server rules, not an AI model**: deterministic, sourced and testable, like the rest.
  The plan stores its inputs (`params`), so its schedule never shifts after it starts.
- **Gamification**: task points, a perfect-day bonus, levels extended to 40, seven new achievements
  (first step, perfect day, 7-day and 30-day streaks, perfect week, plan finished, target reached).
  Ticks are serialised on the client so a slow answer never undoes a newer tick.
- Not now (owner's decision): questions about smoking, alcohol or blood pressure.

### D43 — Sport- and goal-based personalisation, as a layer above the health dimensions (2026-11-16)
The product owner asked that tests, priorities and recommendations follow each person's sports, goals
and priorities, so that a bodybuilder, a tennis player, a cyclist and a volleyball player with the same
body do not get the same battery.

- **Two layers.** The eight health dimensions (profile map, zones, plans, norms) are unchanged. Above
  them sit 13 performance capacities, each belonging to one dimension (`personalization/capacities.py`).
- **Knowledge as data.** The mappings sport → capacity demands, goal → capacities and test → capacities
  live in one declarative module (`personalization/knowledge.py`). No screen branches on a sport.
- **Sport demands are cited.** Nine sports have their own row, taken from a physical-demand review whose
  abstract was read. Every other sport uses its category profile, labelled `category:<name>` as a design
  default. Reaction time is never weighted by a sport, because no source read links it to performance.
- **One combined battery.** Before any test is chosen, the weights are summed from all sports (× frequency
  × level), from ranked goals (primary ×3, secondary ×2) and from explicit priorities. Gym + tennis
  therefore gives one list, in which a shared test appears once with both reasons. Tiers:
  - priority: at most 4, never above the safety ceiling;
  - core: the ten general tests, always shown;
  - additional;
  - inactive: hidden.
- **Every test says why** it is shown (sport, goal or priority) and **how its result can be read**:
  validated norms, a documented threshold, or comparison with the person's own results only.
- **Data** (migration 0010, additive only):
  - a goal rank;
  - three new goals (`build_muscle`, `power_speed`, `agility_coordination`);
  - a level per sport;
  - `user_capacity_priorities`;
  - three athletics disciplines.

  Goals saved earlier stay unranked. The editor asks for an order instead of inventing one.
- **API** (additive only):
  - `/personalization/profile` (GET/PUT). PUT writes a new activity snapshot and never touches the
    safety screening.
  - `/personalization/battery`.

### D44 — engine-3: ten test modules, none rated against a norm (2026-11-16)
The modules are standing broad jump, vertical jump (jump and reach), 505, 20 m sprint, ruler-drop
reaction time, back-scratch, single-leg forward reach, single-leg hop, ISAK circumferences and
12-minute swim.

- **Flags, not ratings.** Results are compared only with the person's own earlier results. When a
  documented threshold is crossed, they carry a **flag note**:
  - forward-reach difference above 4 cm (Plisky 2006, with the caveat from the 2021 meta-analysis);
  - hop symmetry below 90 % (Munro & Herrington 2011, from small and clinical samples).

  No new interpretation is added, so the profile map, zones and scores cannot move.
- **Test-specific limits.** The 20 m sprint accepts only video or timing-gate times, because hand timing
  errs by about 0.15 s (Haugen & Buchheit 2016). The swim test is offered only to swimmers and
  triathletes.
- **Citations** contain only what the source research read: authors, journal, year and DOI. Titles that
  were not verified were removed. Vertical-jump norms exist (Payne et al. 2000), but their values were
  not read, so they are not used (see docs/SOURCE_VERIFICATION.md).
- **Generic rules unchanged.** Suggested tests, "assess this dimension" and 8-week retests still use the
  ten core tests (`CORE_TESTS`), exactly as before. The modules are offered through personalisation.

### D45 — Personal recommendations need real data; plan focus weighs relevance, health first (2026-11-16)
- **insights-4** adds the following personal recommendations:
  - measure a priority test that has never been done;
  - retest a priority test on its own interval;
  - train a capacity only when it matters to the person **and** its dimension is in the attention zone
    of a validated norm (WHO 2020 for aerobic, ACSM 2009 for resistance). Muscle size is never judged
    from the BMI or waist standing;
  - flag a priority test that declined three results in a row;
  - show documented asymmetry flags.

  Choosing a sport alone never produces training advice. Minors and people whose effort is blocked get
  no training advice.
- **plan-2.** If any dimension is in the attention zone, the focus is the lowest one (the plan-1 rule).
  Otherwise it is the dimension that matters most to the person among those not yet a strength. Running
  plan-1 plans keep their stored focus.

### D46 — A retried save returns the saved result: idempotency keys for test results (2026-11-19)

A test result could be saved twice: the app gives up after 10 s, but the server may already have
saved the result; the person taps Save again and a second, identical row appears. Nothing on the
server could tell a retry from a new measurement, and the same values twice can be a real repeat
(a resting pulse is often measured twice).

- **The app marks each measurement.** On the first Save it creates a random UUID and sends it as the
  `Idempotency-Key` header. It sends the same key again only while the values are unchanged (a
  retry); any change, or a new visit to the form, gets a new key.
- **The server remembers the key** in `result_requests` (user, key, result; migration 0012). A request
  with a key this user already used returns that result unchanged (201, same body), whatever the
  conditions now. The same key for another test is refused (409 `idempotency_key_reused`): a client
  bug, not a retry. An invalid key is a validation error (422). Keys are private to each user.
- **Concurrency:** requests with the same key are serialised by a transaction-level advisory lock,
  so a retry that arrives while the first request is still running waits and then finds its result.
- **Nothing existing changes.** `test_results` and its history are untouched; a request without the
  header behaves exactly as before, so older app builds and older servers work in any combination.
  Deleting a result deletes its key (cascade). Keys older than 30 days are deleted daily (pg_cron).
- **Rejected:** fixing `performed_at` on the client (the server allows only 5 minutes in the future,
  so a phone with a fast clock would start failing), and merging identical values saved close
  together (it would silently merge real repeated measurements).

### D47 — One API: the Edge Function; schema as numbered SQL (2026-11-22)

The same API existed twice: FastAPI (Python) and its port to a Supabase Edge Function (TypeScript),
kept identical down to Python's rounding. Every rule change had to be written and verified twice.
The Edge Function is live, free and always online, so it stays and the Python API is removed.

- **Migrations** are the numbered SQL files in `db/sql/`. They reproduce the Alembic schema exactly
  (compared with `pg_dump`). The version stays in `alembic_version`, so production needed no change.
- **Tests:** the API suite runs over HTTP against the function. Python-only unit tests were dropped;
  the Deno tests keep the golden cases exported from Python before the removal.
- **Kept on purpose:** `shared/pymath.ts`. Stored values were rounded with Python's rules, so new
  values must round the same way.

### D48 — One Physical Score, built only from norms (2026-11-22; supersedes D40's "no overall score")

The company needs one number, for its web page and for people to follow. D40 refused a combined score
so as not to invent one. score-1 keeps D40's honesty and gives the number:
- it uses only the norm-based levels the profile map already had;
- its weights are written down with their evidence;
- the API shows every part (areas, dimensions, rated weight);
- it is `null` rather than guessed when the battery is incomplete, or when norms cover less than half
  of the weight.

Nothing is stored. The score is computed from the saved results on each request, so `score-2` could
change the formula without touching data. Details: SCORE.md.

### D49 — Tests first, questionnaire later (2026-11-22)

The company found the app too long and too technical before it shows anything. A new user now:
1. answers a short safety screening;
2. does a battery of at most 7 short home tests (`POST /onboarding/screening`, then the battery in
   SCORE.md);
3. sees the Physical Score;
4. gets a profile built around the results.

Goals and sports become optional personalisation afterwards. The screening still comes first,
because safety is enforced by the server (D28).

### D50 — No gamification; plan-3 grows 5 % a week with a rest day (2026-11-22; supersedes D33, D34 and D42's streak)

The company found the levels, points, achievements and streaks unconvincing, and the owner agreed to
cut them. They also contradicted the brand: a daily streak pressures people not to lose a run.

- **Removed:** the API `progression` module, the app's progression cards, achievements screen and
  celebrations, plan points and streaks.
- **Return visits:** the score's change at the retest (every 28 days) and the next small step carry
  them now.
- **Data:** `activity_checkins` and `user_achievements` are no longer written. They stay in the
  database and in the data export until a reviewed migration drops them after a backup.
- **plan-3:** the old 1 %-a-day compound growth had no source and reached +73 % in 8 weeks. Doses now
  grow 5 % a week, within ACSM's 2–10 % range, and Sunday is a rest day. Running plans follow the new
  schedule from now on.

### D51 — The logo and the welcome icons use the test-badge style (2026-12-01; supersedes D1's logo)

The radar diagram is gone from the app, so a logo drawn as a radar no longer meant anything. The
mark is now a badge in the same style as the 20 test icons: a forest-green disc, a person striding
up a hill towards a waymark flag (moving forward on a marked trail). The welcome page shows four test
badges in its hero and three new badges for its promises (a clipboard and stopwatch, yesterday's and
today's self, a shield with a heart), so the first screen already looks like the Tests page.

- **Source:** `mobile/scripts/build-test-icons.py` (`brand_icons()`, files in `mobile/assets/brand/`);
  `mobile/scripts/render-app-icons.py` rasterises `logo.svg` for the app icon, Android adaptive and
  themed layers, splash and favicon.
- **Account screens:** sign-in (yesterday and today's self), sign-up (the 12-minute run badge), forgot password
  (a padlock and key) and verify email (an envelope with a tick) use the same badges.
- **Onboarding, test intro and Today's plan:** the eight plan activities that are not tests (walk,
  cycling, intervals, sit-to-stand, balance, mobility, daily steps, wind-down) have badges too
  (`activity_icons()`, `mobile/assets/activities/`). The old line pictograms remain only in the dev gallery.
- **App icon:** the new PNGs reach phones only with the next APK build (Expo Go shows its own icon).

### D52 — Single-leg stance is rated with Springer's reference range, not a percentile (2026-12-02, engine-4)

The stance norm turned Springer's mean and SD into a percentile on a normal curve, with the 45 s cap as
the 100th. In the 18-39 group the mean is 44.7 s and the SD 3.1 s because almost everyone reaches the cap
(women: 45.1 ± 0.1); the paper itself calls those cells skewed by a ceiling effect. So 41 s came out as the
12th percentile and 45 s as the 100th, and normal day-to-day variation flipped a young adult between
"weak" and "top". Springer defines normal as the mean ± 2 SD, and that is what the engine now uses:

- **Bands** (better leg, capped at 45 s, SDs from the age group's mean): typical (at the mean or above, or
  at the cap) · normal (up to 1 SD below) · low normal (1-2 SD below) · below normal (more than 2 SD below).
  For 18-39 that is 45 / 42-44 / 39-41 / 38 s and less.
- **Ages 51-75 under 10 s are below normal** whatever the spread (Araújo et al., BJSM 2022: HR 1.84 for death).
  Without this the wide SDs of the older groups (60-69: 32.1 ± 16.2) would never flag it.
- **Levels** (profile map and Physical Score): below normal 0.2 · low normal 0.6 · normal 0.8 · typical 1.0.
- Results saved before engine-4 keep their stored percentile until they are re-rated (the level code still
  reads a stored "percentile" label).

The other percentile norms were swept over their whole range for the same problem and have no cliff:
NHANES pulse, Tveter chair stand, Strand plank and CHMS sit-and-reach move smoothly; push-ups (CSEP, 5
bands) and the step test (YMCA, 7 bands) are category tables by design. The stance test still cannot tell
young adults apart above the normal range: the eyes-closed variant (Springer 18-39: 15.2 ± 13.3 s) would,
and is the next step if balance needs more resolution.

### D53 — The body map is removed (2026-12-02)

At George's request the body map is gone: the screen (`/body`), its row under Profile > Explore, the
"Body areas this test uses" card on a result, and their strings. It was illustrative only (no measurement
per area) and added a screen without adding information to the score or the plan.

### D54 — First run: who you are, then your sport profile, then the tests (2026-12-02; supersedes D49's order)

George asked that a new person first gives their details and sport profile, and only then does the tests.
The start now runs: intro → about you (name, required; sex for norms; height) → the onboarding
questionnaire (goals, activity, sports, follow-ups, safety check), opened from the start without its own
intro → "Continue to the tests" → the test checklist. The questionnaire's safety check sets which tests
are allowed, so the start's short safety check is asked only of someone whose questionnaire is done but
who has no safety check yet. People who already have a safety check go straight to their tests, as before.

### D55 — A retest without a rating keeps the last rating; "measured, no norm" is not "not assessed" (2026-12-02)

George's plan showed Cardiovascular recovery as "Not assessed" after more than forty step tests: his newest
one was saved without the optional seated beat count, the only input the YMCA norm rates, and every view
read the rating of the newest result only. Now, per test, the newest result a norm rated is used for the
profile levels (plan zones, recommendations) and for the Physical Score; "last done" and "due" still come
from the newest result. A dimension with results that no norm covers is shown in the plan as "Measured, no
norm": the API keeps the zone `unknown` and adds `measured: true`, so apps that predate it still work.

### D56 — Tester feedback: plain ratings, a built-in metronome, the keyboard and the bottom edge (2026-12-03)

From a tester's walkthrough of the first run:
- **Keyboard.** Android draws edge to edge, so the window no longer shrinks for the keyboard and a field
  near the bottom was covered. `Screen` now pads for the keyboard on both platforms (offset by the header).
- **Bottom edge.** Without a footer, a screen's last content now clears the system navigation bar.
- **Activity questions.** "How active are you" and "workouts per week" asked the same thing. The level now
  asks how much someone moves on a normal day outside workouts, with step-count ranges (about 5,000 /
  7,500 / 10,000 / 12,500 steps, after Tudor-Locke); workouts per week stays the planned-exercise count.
  The server reads the same five levels, so nothing changes there.
- **Back keeps answers.** The start's About step keeps what was typed when going back to the intro, and
  Back from the questionnaire's first question returns to About instead of the questionnaire's intro.
- **Names.** The test checklist is "Your physical profile"; "Waist" is "Waist circumference".
- **Ratings in plain words.** Percentiles are for experts: percentile norms (resting pulse, chair stands,
  plank, sit and reach) and FRIEND's percentile bands are shown on one five-step scale: well below average
  (under the 10th percentile), below average (10-25), average (25-75), above average (75-90), well above
  average (90+). The engine still stores the percentile; only the display changed.
- **Less on a result.** Only an estimate carries a provenance badge and an explanation; measured and
  calculated values need no label.
- **Metronome.** The step test's timer beats 96 a minute itself (a tick, a vibration and four dots for up,
  up, down, down), so no separate metronome is needed. The tick needs `expo-audio` in the app binary: the
  OTA for build 8 has vibration and dots only; the tick ships with build 9, together with the Expo patch
  updates that `expo-doctor` asked for.

### D57 — Sports: an icon each, listed A to Z (2026-12-03)

- **Icons.** Every catalogue sport has its own glyph (`components/brand/SportIcon.tsx`): Material Design
  Icons paths from `@mdi/js` (Apache 2.0), drawn with `react-native-svg` on a soft brand disc, filled when
  chosen. Paths, not an icon font: no native module, so the change ships by OTA on build 9's runtime.
  Where the set has no fitting glyph, Kinetra draws its own on the same grid: a cross-country skier in
  diagonal stride (not the hiker), a high jumper over the bar, and swim + bike + run for triathlon.
- **A to Z.** The sport picker (first-run questionnaire and sport profile) lists sports alphabetically in
  the app's language, under letter headings ("A ———"), instead of by category. Romanian Î and Ș keep their
  own letters; "Other" is not a sport name, so it closes the list without a letter. Search still filters.

### D58 — Email through Gmail; an account must confirm its email with a code (2026-12-03)

- **Sending.** George chose zero cost and no domain, so email goes out through his Gmail account over
  SMTP with a Google app password (`KINETRA_EMAIL_BACKEND=smtp`, secrets `SMTP_USER` and `SMTP_PASSWORD`,
  only in Supabase and in his user environment). Edge Functions block ports 25 and 587, so the client
  (`core/smtp.ts`, no dependency) uses implicit TLS on 465. Gmail allows about 500 messages a day and
  sends only as the signed-in address, so the sender is "Kinetra <that address>".
- **Confirmation is required.** With `KINETRA_REQUIRE_EMAIL_VERIFICATION=true` (set by the deploy script
  whenever email works), every route that touches personal data answers 403 `email_unverified` until the
  6-digit code is confirmed; account routes (`/me`, the code, sign-out, delete, export) stay open. The app
  shows only the code screen (`confirm-email`) until then. Sign-up sends the first code. On opening, the
  screen asks with `if_none=1`: the server sends a code only if no usable one exists, so reopening the
  app (Android may close it while the person reads the email) never voids the code in the inbox.
- **No lock-out by outage.** The rule applies only while email can be sent: with email disabled, nobody
  is asked for a code.

### D59 — Accounts made before 3 December 2026 are not asked for the code (2026-12-07)

- **Why.** Five tester accounts were made on build 8 or older, whose app has no code screen. Under D58
  they would see only errors (one already did, on 4 December).
- **Rule.** `mustVerifyEmail` applies only to accounts created on or after 2026-12-03 00:00 UTC, the day
  D58 went live. Older accounts keep `email_verified_at` empty and are not marked confirmed, so the
  database still tells who really confirmed.
- **They can still confirm.** Settings shows "Confirm your email" to any unconfirmed account (the
  `verify-email` screen, in every build since 13 November); confirming sets `email_verified_at` as usual.

### D60 — No email to reserved test domains (2026-12-07)

- `sendEmail` delivers nothing (SMTP or Resend) to domains reserved by RFC 2606: `example.com/.net/.org`
  and their subdomains, and `.test`, `.invalid`, `.example`, `.localhost`. No mailbox exists there, so
  each message only bounced back to the Gmail sender (two per smoke test run). The console backend of the
  local tests is unchanged.

### D61 — Step test form: the seated one-minute count is asked, the 120 s pulse is not (2026-12-12)

- A tester found the optional "beats counted in the first minute, seated" field superfluous. It is the only
  input the YMCA norm rates (D55), so it stays, but no longer as an option: the app shows it, and requires
  it, whenever the recovery is seated. For a walking recovery it is hidden, since YMCA rates only a seated one.
- The optional "heart rate after 120 seconds" field is gone from the form: nothing rates or scores it. The
  API keeps both inputs optional, so older app versions and stored results are unchanged.
- Form fields can carry `when: { field, is }`: shown and required only while that choice is selected.

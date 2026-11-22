# Kinetra documentation

If you are new to the codebase, start with **ARCHITECTURE**. To learn why things are the way they are,
read **DECISIONS**.

## How the system works

| Document | What it covers |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | The API's modules and their dependency direction, the app's folders and conventions, the error contract |
| [DECISIONS.md](DECISIONS.md) | Every product and technical decision, with its reason |
| [SCIENCE.md](SCIENCE.md) | Screening, tests, norms, the Physical Score, recommendations and plans, with their sources |
| [SCORE.md](SCORE.md) | The Physical Score: formula, weights and sources, the first-run battery, the API contract |
| [SECURITY.md](SECURITY.md) | Data held, threat model, authentication, data protection |
| [TESTING.md](TESTING.md) | Test layers, where tests live, how to run them |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Components, motion, haptics, charts and the body map, as built (visual identity: `../DESIGN.md`) |
| [OPERATIONS.md](OPERATIONS.md) | Deploying the API, schema changes, secrets, backups, local development |
| [OTA_UPDATE_AND_RELEASE_WORKFLOW.md](OTA_UPDATE_AND_RELEASE_WORKFLOW.md) | OTA updates and APK releases |
| [CHANGELOG.md](CHANGELOG.md) | What changed, by date |

## Inputs and open work

| Document | What it covers |
|---|---|
| [NOTA_EVALUARE.md](NOTA_EVALUARE.md) | Pentru superiori: ce s-a schimbat și ce decizii mai sunt de luat (română) |
| [KINETRA_SPECIFICATION.md](KINETRA_SPECIFICATION.md) | The company's feedback and the direction derived from it (v0.1) |
| [BEFORE_LAUNCH.md](BEFORE_LAUNCH.md) | What must happen before a public release (legal, safety, budget) |
| [SOURCE_VERIFICATION.md](SOURCE_VERIFICATION.md) | Sources that need a human with a browser or a subscription |
| [TRANSLATION_REVIEW.md](TRANSLATION_REVIEW.md) | Generated review pack for every string (`npm run review-pack` in `mobile/`; checked by CI) |

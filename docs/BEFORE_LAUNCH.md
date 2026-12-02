# Before a public launch

Kinetra is in development: it is built for the company to evaluate, not yet released. This list is
what must be done before real users install it from a store. Each item is outside the code or needs
the company's money or decision. The company owns the product and will be the data controller.

## Legal and privacy (blocking)

Kinetra stores health data (GDPR art. 9), including about minors from 14 (art. 8).

- [ ] **A privacy policy and terms of use**, public, in English, Romanian and Russian, linked from
  sign-up and from Account & data.
- [ ] **A DPIA** (data protection impact assessment). It is mandatory for health data about minors.
- [ ] **Processor agreements (DPAs)** with Supabase (database and API), Expo (app updates) and the
  email provider. Also a register of processing activities.
- [ ] **A named person responsible for data**, and a contact address for data requests.
- [ ] **A legal review of the parental-consent flow** for 14- and 15-year-olds in each target country.
  The age of digital consent differs by country (13 to 16).
- [ ] **A trademark check of the name "Kinetra"**, and of the package id `com.kinetra.app` in Google
  Play and the App Store.

## Safety and science (blocking)

- [ ] **A sports-medicine professional reviews:**
  - the readiness screening;
  - the safety texts of each test;
  - the plan progression.

  Today these follow published guidelines (ACSM, WHO, NICE; see SCIENCE.md), but nobody qualified
  has checked them.
- [ ] **Native speakers review the Romanian and Russian safety texts**
  ([TRANSLATION_REVIEW.md](TRANSLATION_REVIEW.md)).

## Infrastructure (needs a budget)

- [ ] **Supabase Pro**, about 25 $/month. It gives:
  - daily backups and point-in-time recovery;
  - no pause after 7 idle days, which replaces `keepalive.yml`;
  - more Edge Function resources.
- [ ] **A domain**, about 10 $/year, verified in Resend, so that email works. Email turns on:
  - verification codes;
  - password reset;
  - registration of 14- and 15-year-olds.
- [ ] **Crash reporting** (Sentry or similar), with personal data scrubbed.
- [ ] **Developer accounts:** Google Play (25 $ once) and Apple Developer (99 $/year).
- [ ] **A store build.** The production profile in `mobile/eas.json` makes an APK for internal
  distribution. Google Play needs an AAB.

## Product

- [ ] **Usability tests with real users** (5 to 10 people) on the first-test flow and the Physical
  Score.
- [ ] **Anonymous product metrics, with consent.** Without them nobody can tell whether people come
  back.
- [ ] **A decision on authentication.** The API has its own sign-in (Argon2id, rotating tokens), which
  works and is tested. Supabase Auth would take that maintenance off the team, but it needs a
  migration of the existing accounts.

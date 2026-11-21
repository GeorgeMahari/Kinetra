# OTA updates and APK releases

How a change reaches the people who use Kinetra on Android, without reinstalling by hand when
possible. Everything runs in the cloud: GitHub Actions starts the work, Expo builds and serves it.
This PC does not need to be on.

## Two kinds of release

| | OTA update | New APK |
|---|---|---|
| For | JavaScript and TypeScript, screens, texts, translations, images, app logic | native code: a new or upgraded native package, the Expo SDK, app.json settings that change the native project (permissions, plugins, icon, package name) |
| How it arrives | the app downloads it by itself when it starts, and runs it the next time it is opened | the person downloads the APK from GitHub Releases and installs it over the old one |
| Workflow | **Mobile OTA update** | **Mobile APK release** |
| Data on the phone | kept | kept (same package name and signing key) |

You do not have to decide which one a change needs. The OTA workflow computes the change's runtime
version and stops with "this change touches native code" when no installed APK can run it.

## Versions

| Name | Where | Who changes it |
|---|---|---|
| App version (`1.0.0`) | `mobile/app.json` `version` | you, when you want a new visible version. Shown in Android's app info. |
| versionCode (`5`, `6`, …) | EAS (`eas.json`: `appVersionSource: remote`, `autoIncrement`) | EAS, +1 on every build. Android needs it to grow to install over the old APK. |
| Runtime version (`9c99ed56…`) | computed: `runtimeVersion.policy: fingerprint` in app.json, tuned in `mobile/fingerprint.config.js` | nobody. It is a hash of the native code, so it changes only when the native code does. An update reaches only builds with the same runtime version. |
| Update group id | EAS, one per published update | EAS. Each update's message ends with the commit, for example `Fix the plank timer (3ab5a4b)`. |
| Release tag | GitHub | the APK workflow: `android-v<version>-<versionCode>`, with `-preview` for test builds. Title: `Kinetra 1.0.0 (build 6)`. |

An OTA update never changes the app version or versionCode: Android still shows the version of the
installed APK.

## Channels

| Channel | Build profile (`mobile/eas.json`) | EAS environment (API URL and other `EXPO_PUBLIC_*`) | Who has it |
|---|---|---|---|
| `preview` | `preview` | `preview` | test APKs: yours, on a phone or the emulator |
| `production` | `production` | `production` | everyone else |

A build listens only to its own channel, set when it was built. An update published to `preview`
cannot reach a `production` APK.

## One-time setup

1. **Expo token.** expo.dev → Account settings → Access tokens → Create token (name it
   `github-actions`). In GitHub: Settings → Secrets and variables → Actions → New repository secret,
   name `EXPO_TOKEN`. Never put it in a file. This is not the Supabase token.
2. **Approval for production.** GitHub: Settings → Environments → New environment `production` →
   Required reviewers → add yourself → Save. Every production job then waits for your click.
   The `preview` environment is created by the first run and needs no rule.
3. **Production API URL.** `npx eas-cli env:create --environment production --name EXPO_PUBLIC_API_URL --value <https URL> --visibility plaintext`
   (from `mobile/`). A production build refuses to start without it (`mobile/app.config.ts`).
4. **The workflows on `main`.** GitHub can only start a workflow by hand from the default branch:
   merge `George` into `main` and push.
5. **One production APK** (see below). The APK installed today has no `expo-updates`, so it can
   never receive an update. Everyone installs the new APK once; after that, updates arrive by
   themselves.

## Publish an update (no new APK)

1. Commit and push to `main`.
2. GitHub → Actions → **Mobile OTA update** → Run workflow. Write what changed. Leave "Also publish
   to production" unticked.
3. The workflow runs types, tests and the Expo check, verifies that a preview APK runs this native
   code, and publishes to `preview`.
4. On a preview APK: open the app, close it, open it again. The new version runs. (On the home
   screen a short notice says when one is ready and offers "Restart now".)
5. When it is right: run the workflow again on the same commit with "Also publish to production"
   ticked. It publishes to preview again, then waits for your approval (Review deployments →
   Approve). Then it publishes to production.

From a terminal instead (`mobile/`, signed in with `npx eas-cli login`):

```powershell
npx eas-cli update --channel preview --environment preview --platform android --message "What changed"
npx eas-cli update --channel production --environment production --platform android --message "What changed"
```

## Release a new APK

1. If you want a new visible version, raise `version` in `mobile/app.json` and commit.
2. GitHub → Actions → **Mobile APK release** → Run workflow → profile `preview`. It builds on EAS,
   downloads the APK, checks it, and publishes a pre-release `android-v…-preview` with the changes
   since the last release and the APK's SHA-256.
3. Install it over the old preview APK and check it.
4. Run it again with profile `production`. It waits for your approval, builds, and publishes the
   release `android-v<version>-<versionCode>`. Send people the release link.

From a terminal: `npx eas-cli build --platform android --profile preview` (on Windows, prefix
`$env:EAS_NO_VCS='1';` because the repository contains a symlink that Windows will not clone).

## When an update is bad

- **It crashes at start.** expo-updates marks it as failed on that phone and goes back to the last
  version that started successfully, or to the one inside the APK.
- **It works but is wrong.** Publish a fix, or roll back for everyone on the channel:
  `npx eas-cli update:rollback` (choose the channel and the previous update, or the APK's own code).
  `npx eas-cli update:republish --group <id>` publishes an older group again.
- **No internet.** The app starts with the last version it has and keeps working; the check runs
  again at the next start.

## Free limits

| Service | Free plan |
|---|---|
| EAS Build | 15 Android builds a month, low-priority queue, 45 minutes per build |
| EAS Update | 1,000 monthly active users (a phone counts once a month when it downloads an update), 100 GiB bandwidth |
| GitHub Actions | free on public repositories for standard runners |
| GitHub Releases | free; each file up to 2 GiB |

Expo's pricing page says the free plan "has no update overage pricing; it is limited to its
included monthly active users", and overage billing applies only to paid plans. It does not say
exactly what happens to a build over the limit. Nothing here enables a paid plan, and the builds
used so far are visible on expo.dev → Billing → Usage.

## Secrets

| Secret | Where | Used for |
|---|---|---|
| `EXPO_TOKEN` | GitHub Actions secret | building and publishing on Expo from the workflows |
| `GITHUB_TOKEN` | provided by GitHub for each run | creating the release |

No secret is in the repository, in a release or in the logs. The API URL is public and lives in the
EAS environments, not in the code.

## Tested (2026-11-21)

On the Android emulator, with the APK users have today (`v0.1.0-beta.1`, versionCode 3) installed
and signed in:

| Check | Result |
|---|---|
| EAS Build of the preview APK with expo-updates | build `de40efca`, versionCode 7, runtime `9c99ed56…` = the runtime computed locally, channel `preview` |
| Same signing key as the installed APK | the same certificate SHA-256 (`907e49a3…`) |
| Install over the old APK | `adb install -r` succeeded; still signed in, the same plan and results (no data lost) |
| Publish to preview | update `01a1fb92…`, same runtime |
| Download | at the next start, in the background: "Update available", "DownloadCompleteWithUpdate"; the home screen showed the notice |
| Apply | at the following start the server answered "No update available" (the app already runs it) and the notice was gone |
| Broken update | an update that throws at start (`01a1fb94…`): expo-updates caught it ("falling back to older update"); the next start ran the previous version. `update:republish` of the good group then reached the phone |
| Channels | the update server returns the update for `preview` and 404 for `production` |
| Runtime version | the same channel with another runtime version gets 204 (no update) |
| No internet | the app starts and works with what it has; the update check fails quietly and runs again next start |

Not run yet, because they need the workflows on `main` and the `EXPO_TOKEN` secret: the two GitHub
workflows themselves, and so the GitHub Release step. Their commands were run by hand (build, JSON
fields, `build:list` by channel and runtime, `update --json`).

On Windows, EAS cannot clone this repository (it contains a symlink). From a terminal, prefix EAS
commands with `$env:EAS_NO_VCS='1';`. GitHub Actions runs on Linux and needs nothing. `.easignore`
uploads only `mobile/`.

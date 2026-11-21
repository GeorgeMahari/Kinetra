/**
 * The runtime version is a fingerprint of everything native (runtimeVersion.policy "fingerprint" in
 * app.json). An OTA update only reaches builds with the same fingerprint, so a JavaScript update
 * can never land on an APK whose native code it does not match.
 *
 * On top of Expo's default ("balanced") skips, two sources that never change native code are left
 * out, so editing them does not demand a new APK: the package.json scripts and .gitignore.
 */
const { DEFAULT_SOURCE_SKIPS, SourceSkips } = require('expo/fingerprint');

/** @type {import('expo/fingerprint').Config} */
module.exports = {
  sourceSkips: DEFAULT_SOURCE_SKIPS | SourceSkips.PackageJsonScriptsAll | SourceSkips.GitIgnore,
};

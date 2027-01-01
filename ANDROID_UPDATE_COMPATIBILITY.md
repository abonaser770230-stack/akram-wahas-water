# Android update compatibility

The Android application identity is intentionally fixed at `com.akramwahas.water.v3`. Do not change it for future releases intended to update the installed application.

## Required rules for every update
- Keep the exact same `applicationId`.
- Sign every production APK/AAB with the exact same private keystore and key alias used for the first production installation.
- Increase `versionCode` for every release. The build workflow sets it from the monotonically increasing GitHub Actions run number.
- Keep database migrations backward-compatible. Do not delete or rename existing customer, reading, payment, invoice, or settings data without a separate migration plan.
- Test installation of the new signed APK over the previous signed APK and verify that existing data remains intact.

## One-time GitHub Actions secrets
To create production APKs that can update each other, add these four repository Actions secrets:
- `ANDROID_KEYSTORE_BASE64`: base64-encoded contents of the release `.jks` keystore.
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

The same keystore must be retained securely and reused for every future release. Never commit the keystore or passwords to the repository.

If an older APK was installed with a different signing certificate (for example, a debug APK signed by a temporary GitHub runner key), Android will not permit an in-place update. A one-time uninstall/reinstall may be required unless the original signing key can be recovered. After the first installation using the stable release key, later releases can update in place when the package ID and versionCode rules are followed.

The workflow continues to produce a debug APK for CI testing when release secrets are not configured. Such debug builds are not represented as production update-compatible packages.

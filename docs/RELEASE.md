# SpeedX Pro: APK release and updates

## One-time setup
1. Make a signing key (keep the file safe, outside the repo; losing it means users must uninstall to update):
   `keytool -genkeypair -v -keystore ~/speedx-release.keystore -alias speedx -keyalg RSA -keysize 2048 -validity 10000`
2. Store it as GitHub secrets (passwords are typed when asked, never written in files):
   `base64 -w0 ~/speedx-release.keystore | gh secret set KEYSTORE_BASE64 -R hd6066/speedx-pro`
   `gh secret set KEYSTORE_PASSWORD -R hd6066/speedx-pro`
   `gh secret set KEY_PASSWORD -R hd6066/speedx-pro`
   `gh secret set KEY_ALIAS -R hd6066/speedx-pro` (type: speedx)
3. The repository must be public for the in-app update check.

## Each release
`git tag v0.2.0 && git push origin v0.2.0`, then download from
https://github.com/hd6066/speedx-pro/releases/latest/download/speedx-pro.apk

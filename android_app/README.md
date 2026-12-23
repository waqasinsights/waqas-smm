# Waqas SMM Android app

Native Flutter Android client for Waqas SMM. It connects directly to the existing Supabase backend; it does not embed the website in a WebView.

## Build an APK

The GitHub Actions workflow builds the release APK automatically when the Android app changes. Open the repository's **Actions** tab, select **Build Waqas SMM Android APK**, and download the `waqas-smm-android-apk` artifact from a successful run.

The Supabase URL and public publishable key are supplied to the Flutter build. The PR.SOCIAL worker token remains server-side in Vercel and must never be added to this Android app.

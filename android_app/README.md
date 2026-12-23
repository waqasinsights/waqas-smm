# Waqas SMM Android app

Native Flutter Android client for Waqas SMM. It connects directly to the existing Supabase backend; it does not embed the website in a WebView.

## Build an APK

Add these GitHub Actions repository secrets:
- `SUPABASE_URL`: `https://iwmhsteaarpprtikthyl.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY`: the existing Supabase publishable/anon key used by the current app.

Then open the repository's **Actions** tab, run **Build Waqas SMM Android APK**, and download the `waqas-smm-android-apk` artifact from the completed workflow.

The PR.SOCIAL worker token must remain server-side in Vercel and must never be added to this Android app.

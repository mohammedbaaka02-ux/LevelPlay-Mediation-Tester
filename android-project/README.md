# LevelPlay Mediation Tester (Native Android)

Native Kotlin + Gradle Kotlin DSL single-Activity Android project for testing **Unity LevelPlay 9.x** ad mediation with **Unity Ads**, **Google AdMob**, **Meta Audience Network**, and **Yandex Ads**.

## 1. Verified SDK & Adapter Versions

All artifacts resolve from `mavenCentral()` and `google()`. Starting with the versions below, every adapter bundles its underlying network SDK transitively (do **not** add duplicate standalone SDK lines).

| Dependency | Coordinate | Bundled Network SDK? |
|---|---|---|
| Core Mediation SDK | `com.unity3d.ads-mediation:mediation-sdk:9.8.0` | Includes consumer R8/ProGuard rules (since 9.8.0) |
| Unity Ads Adapter | `com.unity3d.ads-mediation:unityads-adapter:5.16.0` | Yes — includes Unity Ads SDK (since 5.15.0) |
| AdMob Adapter | `com.unity3d.ads-mediation:admob-adapter:5.21.0` | Yes — includes Google Mobile Ads SDK (since 5.18.0) |
| Meta Adapter | `com.unity3d.ads-mediation:facebook-adapter:5.8.0` | Yes — includes Meta Audience Network SDK (since 5.6.0) |
| Yandex Adapter | `com.unity3d.ads-mediation:yandex-adapter:5.18.0` | Yes — includes Yandex Mobile Ads SDK (since 5.17.0) |
| Play Services Ads ID | `com.google.android.gms:play-services-ads-identifier:18.0.1` | Required for GAID fetching |

## 2. Configured App IDs

1. **AdMob App ID** — Set in `app/src/main/AndroidManifest.xml` to `ca-app-pub-3940256099942544~3347511713` (Google's official sample/test App ID; replace with your production AdMob App ID before releasing).
2. **Google Drive Config `FILE_ID`** — Set in `MainActivity.kt` to `1e5iMwzFzUzFzur-4_yu7MJ6Ba-_V7834` (make sure sharing is set to **Anyone with the link (Viewer)** so `https://drive.google.com/uc?export=download&id=1e5iMwzFzUzFzur-4_yu7MJ6Ba-_V7834` returns raw JSON).

## 3. Remote JSON Format

```json
{
  "PROVIDER_ADS": "IRONSOURCE",
  "ADS_VIDEO": "YES",
  "IRONSOURCE_ID": "your_levelplay_app_key",
  "BANNER_IRONSOURCE": "your_banner_ad_unit_id",
  "INTERSTITIAL_IRONSOURCE": "your_interstitial_ad_unit_id",
  "REWARDED_IRONSOURCE": "your_rewarded_ad_unit_id",
  "BANNER_ENABLED": "YES",
  "INTERSTITIAL_ENABLED": "YES",
  "BANNER_POSITION": "BOTTOM",
  "BANNER_PLACEMENT": "",
  "INTERSTITIAL_PLACEMENT": "",
  "REWARDED_PLACEMENT": ""
}
```

## 4. LevelPlay Dashboard Bidding Checklist

- **LevelPlay App & Ad Units**: Create your Android app (`com.example.mediationtester`) and Banner, Interstitial, and Rewarded ad units. Copy the App Key and 3 Ad Unit IDs into your Drive JSON.
- **Unity Ads**: Add Unity Ads in LevelPlay Setup -> SDK Networks. Link your Unity Organization ID, Game ID, and API key. Enable bidding instances for Banner, Interstitial, and Rewarded placements.
- **Google AdMob**: Create matching Banner, Interstitial, and Rewarded ad units in AdMob (bidding / mediation compatible). Put the AdMob App ID in `AndroidManifest.xml`. Connect AdMob in LevelPlay with your AdMob App ID and Ad Unit IDs (and Reporting API credentials for revenue reporting).
- **Meta Audience Network**: Register your app in Meta Business Manager / Monetization Manager. Create bidding placements for Banner, Interstitial, and Rewarded. Add your App ID, Placement IDs, and System User Access Token in LevelPlay. Note: Meta requires the Facebook app installed on the test device (or test device hashed ID) for test fill.
- **Yandex Ads**: Register your app and ad units in the Yandex Advertising Network partner interface. Enter your Yandex credentials and Ad Unit IDs in LevelPlay and enable bidding.
- **Verification**: Run a **debug** build, wait for `SDK: initialized`, and tap **Open Test Suite** BEFORE tapping any Load buttons (clean session) to verify adapter versions, SDK initialization, and single-network test ads.

## 5. Build the APK

In Android Studio:
1. Open the `LevelPlayMediationTester` folder (wait for Gradle sync with JDK 17).
2. Run **Build -> Build Bundle(s) / APK(s) -> Build APK(s)** (debug), or **Build -> Generate Signed App Bundle / APK** (release).

From the command line (in a machine with Android Studio / JDK 17 / Android SDK installed):
- First generate the wrapper jar if needed: `gradle wrapper --gradle-version 8.11.1`
- Debug APK: `./gradlew assembleDebug` -> `app/build/outputs/apk/debug/app-debug.apk`
- Release APK: `./gradlew assembleRelease` -> `app/build/outputs/apk/release/app-release-unsigned.apk`
- Install via ADB: `adb install -r app/build/outputs/apk/debug/app-debug.apk`

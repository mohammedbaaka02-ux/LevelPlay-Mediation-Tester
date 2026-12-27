# Unity LevelPlay Mediation Tester — ProGuard / R8 Rules
#
# Starting with mediation-sdk 9.8.0 (and the latest bundled adapters:
# unityads-adapter 5.16.0, admob-adapter 5.21.0, facebook-adapter 5.8.0,
# yandex-adapter 5.18.0), consumer R8/ProGuard keep rules are packaged
# automatically inside each AAR dependency.
#
# Do NOT copy legacy com.ironsource.** broad keep rules here — they inflate DEX
# size and are no longer recommended by Unity LevelPlay.

# Preserve standard metadata/annotations used by reflection in mediation adapters
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,Exceptions

# Keep our ViewBinding and MainActivity entry point clean for stack traces
-keepclassmembers class * extends androidx.appcompat.app.AppCompatActivity {
    public void *(android.view.View);
}

# Preserve line numbers for readable crash reports in release builds
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

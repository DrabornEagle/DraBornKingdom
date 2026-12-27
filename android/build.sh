#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test -s dist/build.json || npm run build
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
BT="${BUILD_TOOLS:-$SDK/build-tools/35.0.0}"
PLATFORM="${ANDROID_JAR:-$SDK/platforms/android-35/android.jar}"
out="$PWD/android/build"
mkdir -p "$out"/{classes,res/drawable,dex}
cp public/icon.png "$out/res/drawable/icon.png"
"$BT/aapt" package -f -M android/AndroidManifest.xml -S "$out/res" -A dist -I "$PLATFORM" -F "$out/base.apk"
if [[ -n "${ECJ:-}" ]]; then
 java -jar "$ECJ" -source 1.8 -target 1.8 -proc:none -classpath "$PLATFORM" -d "$out/classes" android/src/*.java
else
 javac --release 8 -classpath "$PLATFORM" -d "$out/classes" android/src/*.java
fi
"$BT/d8" --min-api 26 --lib "$PLATFORM" --output "$out/dex" "$out"/classes/com/draborneagle/drabornkingdom/*.class
(cd "$out/dex" && zip -q -u "$out/base.apk" classes.dex)
"$BT/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
if [[ -n "${DBK_KEYSTORE:-}" ]]; then
 "$BT/apksigner" sign --ks "$DBK_KEYSTORE" --ks-key-alias kingdom --ks-pass env:DBK_PASSWORD --out "$out/DraBornKingdom.apk" "$out/aligned.apk"
 "$BT/apksigner" verify --verbose --print-certs "$out/DraBornKingdom.apk"
else
 echo 'Unsigned build at android/build/aligned.apk'
fi

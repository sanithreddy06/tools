#!/usr/bin/env bash
# Runs the instrumented tests on the running emulator and collects screenshots,
# even when a test fails. Usage: android/ci/emulator-tests.sh <device-name>
set -u
name="$1"
cd android
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
./gradlew --no-daemon connectedDebugAndroidTest
status=$?
mkdir -p "../emulator-results/$name"
adb pull /sdcard/Android/data/com.saisanith.workbench.debug/files/screens "../emulator-results/$name/" || true
cp -r app/build/reports/androidTests/connected "../emulator-results/$name/report" 2>/dev/null || true

# Smoke-test the minified release build too: install, launch, screenshot.
adb install -r app/build/outputs/apk/release/app-release.apk && \
  adb shell am start -W -n com.saisanith.workbench/.MainActivity && sleep 8 && \
  adb exec-out screencap -p > "../emulator-results/$name/release-build-home.png" && \
  adb shell pidof com.saisanith.workbench > /dev/null || { echo "Release build did not stay running"; status=1; }
adb logcat -d -s AndroidRuntime:E Workbench:* chromium:E > "../emulator-results/$name/logcat.txt" || true
exit $status

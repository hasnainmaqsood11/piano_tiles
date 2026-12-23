#!/usr/bin/env bash
# Installs an old release on an emulator and follows the real update flow, reading the screen by OCR.
set -u
PKG=com.hasnainmaqsood.pianotiles
version() { adb shell dumpsys package $PKG | grep -m1 versionName | tr -d ' \r'; }
n=0
look() {
  n=$((n+1)); adb exec-out screencap -p > s$n.png
  echo "--- screen $n: $(tesseract s$n.png - --psm 11 2>/dev/null | tr '\n' ' ' | tr -s ' ')"
  convert s$n.png -resize 260x -quality 45 s$n.jpg && echo "IMG$n:$(base64 -w0 s$n.jpg)"
}
tap() {
  adb exec-out screencap -p > t.png
  local p; p=$(tesseract t.png - --psm 11 tsv 2>/dev/null | awk -F'\t' -v w="$1" '$12==w{x=$7+$9/2;y=$8+$10/2} END{if(x)printf "%d %d",x,y}')
  [ -z "$p" ] && { echo "TAP $1: not on screen"; return 1; }
  echo "TAP $1 at $p"; adb shell input tap $p
}
state() { adb shell cat /data/data/$PKG/shared_prefs/updates.xml 2>&1 | tr -d '\r\n'; echo; }
applog() { adb logcat -d | grep -E " (Capacitor|AndroidRuntime|PackageInstaller)[ :]|sood.pianotiles" | grep -vE "RuntimeInit|boot image|lock profiling|nativeloader|Calling main|Shutting down VM|InitDefault" | cut -c1-260 | tail -${1:-40}; }
adb root; adb shell settings put global hide_error_dialogs 1; sleep 75
notes() { echo "notifications: $(adb shell dumpsys notification --noredact | grep -A60 "pkg=$PKG" | grep -E "android.(title|text)=" | tr -d "\r" | sort -u | tr "\n" " ")"; }
echo "=== install"; adb install old.apk | tail -1; version
adb shell pm list permissions -d >/dev/null; adb logcat -c
adb shell am start -W -n $PKG/.MainActivity | grep -E "Status|TotalTime"
sleep 6; look; sleep 14; look; state
echo "=== permission"; tap "Allow"; sleep 3; look; adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS
echo "=== closed app, background check"; adb shell input keyevent HOME; sleep 2; adb shell am kill $PKG; adb shell cmd jobscheduler run -f $PKG 1; sleep 12; notes; state
echo "=== update"; adb shell am start -n $PKG/.MainActivity >/dev/null; sleep 12; look
tap "now"; sleep 4; look
if tap "settings"; then sleep 5; look; adb shell appops set $PKG REQUEST_INSTALL_PACKAGES allow; adb shell input keyevent BACK; sleep 12; look; fi
tap "Update"; sleep 20; look
echo "=== result"; version; notes
adb shell am start -n $PKG/.MainActivity >/dev/null; sleep 15; look; version
echo "=== log"; applog 45

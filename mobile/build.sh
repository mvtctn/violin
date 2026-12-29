#!/usr/bin/env bash
# Dựng APK trên máy Windows này. Dùng: ./build.sh x86_64 (máy ảo) hoặc ./build.sh arm64-v8a,armeabi-v7a
# Chép mã sang E:/vb trước khi dựng vì đường dẫn C++ trong thư mục dự án vượt giới hạn 260 ký tự của Windows.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
B=/e/vb
T=E:/android-tools
export PATH="$PATH:$ROOT/mobile/tools"
export JAVA_HOME=$T/jdk ANDROID_HOME=$T/sdk ANDROID_SDK_ROOT=$T/sdk ANDROID_USER_HOME=$T/user GRADLE_USER_HOME=$T/gradle-home VIOLIT_SIGNING=$T/keys/keystore.properties VIOLIT_CXX=E:/vc NODE_ENV=production EXPO_NO_TELEMETRY=1 CI=1
copy() { MSYS_NO_PATHCONV=1 robocopy "$(cygpath -w "$1")" "$(cygpath -w "$2")" "${@:3}" /MT:16 /NFL /NDL /NJH /NJS /NP >/dev/null || [ $? -lt 8 ]; }
copy "$ROOT/src" $B/src /MIR
copy "$ROOT/public/samples" $B/public/samples /MIR
copy "$ROOT/mobile/node_modules" $B/mobile/node_modules /E /XO
for d in app src assets plugins; do copy "$ROOT/mobile/$d" $B/mobile/$d /MIR; done
cp "$ROOT"/mobile/*.{js,json,ts} $B/mobile/
python "$ROOT/mobile/tools/short-cmake.py" "$(cygpath -w $B/mobile/node_modules)"
cd $B/mobile
npx expo prebuild --platform android --no-install --clean
cd android
./gradlew "${2:-assembleRelease}" -PreactNativeArchitectures="$1" "-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g" --console=plain "${@:3}"

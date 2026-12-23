#!/usr/bin/env bash
set -euo pipefail

# Build & sign Tarteel ML Android APK directly with Android SDK Build-Tools
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_MAIN="${SCRIPT_DIR}/app/src/main"
BUILD_DIR="${SCRIPT_DIR}/build"
OUT_APK="${BUILD_DIR}/Tarteel-ML-v1.2.0.apk"

ANDROID_SDK="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS_DIR="$(ls -d "${ANDROID_SDK}"/build-tools/* 2>/dev/null | sort -V | tail -n 1)"
PLATFORM_JAR="$(ls "${ANDROID_SDK}"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -n 1)"

if [[ -z "${BUILD_TOOLS_DIR}" || -z "${PLATFORM_JAR}" ]]; then
  echo "ERROR: Android SDK build-tools or android.jar not found under ${ANDROID_SDK}" >&2
  exit 1
fi

AAPT2="${BUILD_TOOLS_DIR}/aapt2"
D8="${BUILD_TOOLS_DIR}/d8"
ZIPALIGN="${BUILD_TOOLS_DIR}/zipalign"
APKSIGNER="${BUILD_TOOLS_DIR}/apksigner"

echo "Using build-tools: ${BUILD_TOOLS_DIR}"
echo "Using platform:    ${PLATFORM_JAR}"

rm -rf "${BUILD_DIR}"
mkdir -p "${BUILD_DIR}/compiled_res" "${BUILD_DIR}/gen" "${BUILD_DIR}/classes" "${BUILD_DIR}/dex"

# 1. Compile Android resources
"${AAPT2}" compile --dir "${APP_MAIN}/res" -o "${BUILD_DIR}/compiled_res/res.zip"

# 2. Link resources + AndroidManifest + offline assets/www/ into base APK and generate R.java
"${AAPT2}" link \
  -o "${BUILD_DIR}/unaligned.apk" \
  -I "${PLATFORM_JAR}" \
  --manifest "${APP_MAIN}/AndroidManifest.xml" \
  -A "${APP_MAIN}/assets" \
  --java "${BUILD_DIR}/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --version-code 3 \
  --version-name "1.2.0" \
  "${BUILD_DIR}/compiled_res/res.zip"

# 3. Compile Java sources (compatible with Android D8 bytecode)
find "${APP_MAIN}/java" "${BUILD_DIR}/gen" -name "*.java" > "${BUILD_DIR}/sources.list"
javac \
  --release 11 \
  -classpath "${PLATFORM_JAR}" \
  -d "${BUILD_DIR}/classes" \
  @"${BUILD_DIR}/sources.list"

# 4. Convert .class files to Dalvik Executable (classes.dex)
find "${BUILD_DIR}/classes" -name "*.class" > "${BUILD_DIR}/classes.list"
"${D8}" \
  --min-api 24 \
  --lib "${PLATFORM_JAR}" \
  --output "${BUILD_DIR}/dex" \
  @"${BUILD_DIR}/classes.list"

# 5. Add classes.dex to the APK zip archive
(cd "${BUILD_DIR}/dex" && zip -q -u "${BUILD_DIR}/unaligned.apk" classes.dex)

# 6. Zipalign APK on 4-byte boundary (required for Android 11+ / apksigner v2+)
"${ZIPALIGN}" -f -p 4 "${BUILD_DIR}/unaligned.apk" "${BUILD_DIR}/aligned.apk"

# 7. Sign APK (uses provided KEYSTORE_PATH or generates an installable signing key)
KEYSTORE="${KEYSTORE_PATH:-${BUILD_DIR}/tarteel-release.keystore}"
KS_PASS="${KEYSTORE_PASS:-tarteelml2026}"
KEY_ALIAS="${KEY_ALIAS:-tarteelml}"

if [[ ! -f "${KEYSTORE}" ]]; then
  keytool -genkeypair \
    -v \
    -keystore "${KEYSTORE}" \
    -alias "${KEY_ALIAS}" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -storepass "${KS_PASS}" \
    -keypass "${KS_PASS}" \
    -dname "CN=Tarteel ML, OU=Mobile, O=Med1200, L=Riyadh, C=SA" >/dev/null 2>&1
fi

"${APKSIGNER}" sign \
  --ks "${KEYSTORE}" \
  --ks-key-alias "${KEY_ALIAS}" \
  --ks-pass "pass:${KS_PASS}" \
  --key-pass "pass:${KS_PASS}" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "${OUT_APK}" \
  "${BUILD_DIR}/aligned.apk"

# 8. Verify APK signature & manifest metadata
"${APKSIGNER}" verify --print-certs "${OUT_APK}"
ls -lh "${OUT_APK}"
echo "SUCCESS: Built signed APK at ${OUT_APK}"

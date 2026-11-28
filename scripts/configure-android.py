import os

manifest_path = "android/app/src/main/AndroidManifest.xml"
with open(manifest_path, "r", encoding="utf-8") as f:
    s = f.read()

if "WRITE_EXTERNAL_STORAGE" not in s:
    target = '<uses-permission android:name="android.permission.INTERNET" />'
    replacement = (
        '<uses-permission android:name="android.permission.INTERNET" />\n'
        '    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />\n'
        '    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />'
    )
    s = s.replace(target, replacement, 1)

if "usesCleartextTraffic" not in s:
    s = s.replace("<application", '<application android:usesCleartextTraffic="true"', 1)

with open(manifest_path, "w", encoding="utf-8") as f:
    f.write(s)

gradle_path = "android/app/build.gradle"
with open(gradle_path, "r", encoding="utf-8") as f:
    gs = f.read()

if "abi {" not in gs:
    split_block = (
        '    splits {\n'
        '        abi {\n'
        '            enable true\n'
        '            reset()\n'
        '            include "armeabi-v7a", "arm64-v8a"\n'
        '            universalApk true\n'
        '        }\n'
        '    }\n\n'
        '    buildTypes {'
    )
    gs = gs.replace("buildTypes {", split_block, 1)

with open(gradle_path, "w", encoding="utf-8") as f:
    f.write(gs)

print("Android configuration updated successfully.")

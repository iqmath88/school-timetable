"""Verify the actual merged preview manifest and unsigned Android bundle."""
import sys
import zipfile
import xml.etree.ElementTree as ET

ANDROID = "{http://schemas.android.com/apk/res/android}"
manifest = ET.parse(sys.argv[1]).getroot()
assert manifest.attrib["package"] == "io.github.iqmath88.nippur.twa.preview"
assert manifest.get(ANDROID+"versionName") == "0.9.52.2-twa-preview"
assert manifest.get(ANDROID+"versionCode") == "95202"
sdk = manifest.find("uses-sdk")
assert sdk is not None and sdk.get(ANDROID + "targetSdkVersion") == "36"
queries = manifest.find("queries")
assert queries is not None
assert any(p.get(ANDROID+"name") == "com.android.chrome" for p in queries.findall("package"))
assert any(a.get(ANDROID+"name") == "android.support.customtabs.action.CustomTabsService" for i in queries.findall("intent") for a in i.findall("action"))
app = manifest.find("application")
assert app is not None
assert app.get(ANDROID + "allowBackup") == "false"
assert app.get(ANDROID + "usesCleartextTraffic") == "false"
assert app.get(ANDROID + "debuggable") == "true"
activities = {a.get(ANDROID+"name"): a for a in app.findall("activity")}
native = activities["io.github.iqmath88.nippur.MainActivity"]
assert native.get(ANDROID+"exported") == "true"
twa = activities["com.google.androidbrowserhelper.trusted.LauncherActivity"]
assert twa.get(ANDROID+"exported") == "false"
assert not twa.findall("intent-filter")
meta = {m.get(ANDROID+"name"): m for m in twa.findall("meta-data")}
assert meta["android.support.customtabs.trusted.FALLBACK_STRATEGY"].get(ANDROID+"value") == "customtabs"
assert meta["android.support.customtabs.trusted.DEFAULT_URL"].get(ANDROID+"value") == sys.argv[3]
permissions = {p.get(ANDROID + "name") for p in manifest.findall("uses-permission")}
for forbidden in ("READ_CONTACTS", "WRITE_CONTACTS", "RECORD_AUDIO", "CAMERA", "ACCESS_FINE_LOCATION", "READ_EXTERNAL_STORAGE", "MANAGE_EXTERNAL_STORAGE", "REQUEST_INSTALL_PACKAGES"):
    assert "android.permission." + forbidden not in permissions, forbidden
with zipfile.ZipFile(sys.argv[2]) as bundle:
    names = bundle.namelist()
    assert "base/manifest/AndroidManifest.xml" in names
    assert "base/dex/classes.dex" in names
    assert not any(n.upper().startswith("META-INF/") and n.upper().endswith((".RSA", ".DSA", ".EC", ".SF")) for n in names), "release bundle unexpectedly signed"
print("Preview APK manifest (API 36, separate ID, no dangerous permissions) and unsigned release AAB verified")

"""Check the bundle and generated installation packages against the LAB build."""
from pathlib import Path
import os
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile

work, apk, tools = map(Path, sys.argv[1:])
android = '{http://schemas.android.com/apk/res/android}'
manifest = ET.parse(work / 'manifest.xml').getroot()
source = ET.parse(Path(__file__).with_name('AndroidManifest.xml')).getroot()


def check(ok, what):
    if not ok:
        raise SystemExit('FAIL ' + what)


store_id=os.getenv('BLOKORIA_STORE_PACKAGE','')
expected_id=store_id or 'pl.blokoria.lab'
check(manifest.get('package') == expected_id, 'application ID')
for name,env in [('versionCode','BLOKORIA_STORE_VERSION_CODE'),('versionName','BLOKORIA_STORE_VERSION_NAME')]:
    expected=os.getenv(env) if store_id else source.get(android+name)
    check(manifest.get(android + name) == expected, name)
if store_id:
    check(manifest.find('application').get(android+'label')=='BLOKORIA','store label')
    check(manifest.find('application').find('activity').get(android+'name')=='pl.blokoria.lab.GameActivity','store entry point')
sdk = manifest.find('uses-sdk')
check(sdk.get(android + 'minSdkVersion') == '26', 'minimum SDK')
check(sdk.get(android + 'targetSdkVersion') == '36', 'target SDK')
permissions = [p.get(android + 'name') for p in manifest if p.tag.startswith('uses-permission')]
check(permissions == ['android.permission.INTERNET'], 'unexpected permissions')
app = manifest.find('application')
for attr in ['debuggable', 'testOnly', 'usesCleartextTraffic', 'allowBackup']:
    check(app.get(android + attr, 'false') == 'false', attr)
print('PASS LAB identity, version, SDK, permissions and release flags')

name = 'BLOKORIA-2.0-LAB'
with zipfile.ZipFile(apk) as raw:
    expected = {p:raw.read(p) for p in ['classes.dex','assets/index.html','assets/combat-geometry.js','assets/sound-bank.js']}

with zipfile.ZipFile(work / (name + '.aab')) as bundle:
    check(bundle.testzip() is None, 'bundle integrity')
    for path in bundle.namelist():
        check(path.startswith(('base/', 'META-INF/', 'BUNDLE-METADATA/')) or path == 'BundleConfig.pb', path)
        check(not path.lower().endswith(('.p12','.pass','.jks','.keystore','.env','.pem')), path)
        if path.startswith('base/'):
            check(path.startswith('base/res/') or path in {
                'base/manifest/AndroidManifest.xml', 'base/resources.pb', 'base/assets.pb', 'base/dex/classes.dex',
                'base/assets/combat-geometry.js', 'base/assets/sound-bank.js', 'base/assets/index.html'
            }, path)
    for path, data in expected.items():
        check(bundle.read('base/' + ('dex/' if path.endswith('.dex') else '') + path) == data, path)
print('PASS AAB has only the expected game code, assets and resources')


def signer(path):
    report = subprocess.check_output([tools / 'apksigner', 'verify', '--print-certs', path], text=True)
    return next(line for line in report.splitlines() if 'certificate SHA-256 digest:' in line)


lab_signer = signer(apk)
with zipfile.ZipFile(work / (name + '.apks')) as apks:
    splits = [p for p in apks.namelist() if p.endswith('.apk')]
    check('splits/base-master.apk' in splits, 'missing base split')
    for path in splits:
        generated = work / 'part.apk'
        generated.write_bytes(apks.read(path))
        check(signer(generated) == lab_signer, 'unexpected install key')
        if path.startswith('splits/base-master'):
            with zipfile.ZipFile(generated) as base:
                for key, data in expected.items():
                    check(base.read(key) == data, key)
        print('PASS generated APK signature', path)

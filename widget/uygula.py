#!/usr/bin/env python3
"""Widget'ı, "Android Telefon APK" iş akışının ürettiği Android projesine ekler.
Kullanım: python3 widget/uygula.py PROJE_KLASORU [--deneme]
--deneme: Scrollary'nin yanına ayrı uygulama olarak kurulan deneme sürümü."""
import json, pathlib, re, shutil, subprocess, sys

depo = pathlib.Path(__file__).resolve().parent.parent
proje = pathlib.Path(sys.argv[1]).resolve()
deneme = '--deneme' in sys.argv
ana = proje / 'app/src/main'

def degistir(yol, *ciftler):
    t = yol.read_text(encoding='utf-8')
    for eski, yeni in ciftler:
        if t.count(eski) != 1:
            sys.exit(f'{yol.name}: beklenen satır {t.count(eski)} kez bulundu: {eski[:80]}')
        t = t.replace(eski, yeni)
    yol.write_text(t, encoding='utf-8')

shutil.copytree(depo / 'widget/java', ana / 'java', dirs_exist_ok=True)
shutil.copytree(depo / 'widget/res', ana / 'res', dirs_exist_ok=True)

# Kaynak listesi tek yerde kalsın: config.js'ten alınır, widget'a özel olanlar eklenir
js = "const s=require('fs').readFileSync(process.argv[1],'utf8').match(/const GLOBAL_RSS_DB = (\\{[\\s\\S]*?\\n\\});/)[1];console.log(JSON.stringify(eval('('+s+')')))"
db = json.loads(subprocess.run(['node', '-e', js, str(depo / 'config.js')], check=True, capture_output=True, text=True).stdout)
for ulke, liste in json.loads((depo / 'widget/ek_kaynaklar.json').read_text(encoding='utf-8')).items():
    var = {f['name'] for f in db[ulke]}
    db[ulke] += [f for f in liste if f['name'] not in var]
(ana / 'assets').mkdir(exist_ok=True)
(ana / 'assets/widget_kaynaklar.json').write_text(json.dumps(db, ensure_ascii=False), encoding='utf-8')

import os
depo_ad = os.environ.get('GITHUB_REPOSITORY', 'hamzakivrak/Scrollary')
dal = 'widget' if deneme else 'main'
etiket = 'widget-deneme' if deneme else 'phone-latest'
dosya = 'Scrollary-Deneme.apk' if deneme else 'Scrollary-Telefon.apk'
(ana / 'assets/widget_adres.json').write_text(json.dumps({
    'uzak': f'https://raw.githubusercontent.com/{depo_ad}/{dal}/widget/uzak.json',
    'surum': f'https://github.com/{depo_ad}/releases/download/{etiket}/surum.json',
    'apk': f'https://github.com/{depo_ad}/releases/download/{etiket}/{dosya}'}), encoding='utf-8')

degistir(ana / 'AndroidManifest.xml',
    ('    <uses-permission android:name="android.permission.INTERNET" />', '''    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="com.android.alarm.permission.SET_ALARM" />
    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />
    <uses-permission android:name="android.permission.UPDATE_PACKAGES_WITHOUT_USER_ACTION" />
    <uses-feature android:name="android.hardware.location" android:required="false" />'''),
    ('    </application>', '''
        <receiver android:name=".widget.PanelWidget" android:exported="false" android:label="@string/w_ad">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/panel_widget" />
        </receiver>
        <service android:name=".widget.ListeServis" android:exported="false" android:permission="android.permission.BIND_REMOTEVIEWS" />
        <service android:name=".widget.Is" android:exported="false" android:permission="android.permission.BIND_JOB_SERVICE" />
        <activity android:name=".widget.Guncelle" android:exported="false" android:launchMode="singleTop" android:excludeFromRecents="true" android:taskAffinity=""
            android:theme="@android:style/Theme.DeviceDefault.Dialog.NoActionBar" />
        <activity android:name=".widget.AyarEkrani" android:exported="true" android:excludeFromRecents="true" android:taskAffinity="" android:label="Widget ayarları"
            android:theme="@android:style/Theme.DeviceDefault.NoActionBar" android:windowSoftInputMode="adjustResize">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_CONFIGURE" /></intent-filter>
        </activity>
    </application>'''))
degistir(ana / 'java/com/scrollary/app/MainActivity.java',
    ('web.requestFocus();', 'web.requestFocus();\n        com.scrollary.app.widget.Kopru.baslat(this, web, getIntent());   // widget: dokunulan haberi aç'),
    ('super.onNewIntent(i);', 'super.onNewIntent(i);\n    com.scrollary.app.widget.Kopru.yeni(web, i);'))
if deneme:
    # Ayrı uygulama kimliği: kurulu Scrollary'ye dokunmaz. Giriş adresi de ayrıdır, asıl uygulamanın girişini kapmaz.
    degistir(proje / 'app/build.gradle', ("applicationId 'com.scrollary.app'", "applicationId 'com.scrollary.app.deneme'"))
    degistir(ana / 'AndroidManifest.xml', ('android:label="Scrollary"', 'android:label="Scrollary Deneme"'), ('android:scheme="scrollary" android:host="auth"', 'android:scheme="scrollarydeneme" android:host="auth"'))
print('Widget eklendi' + (' (deneme sürümü)' if deneme else ''))

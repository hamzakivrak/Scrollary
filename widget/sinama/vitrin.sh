#!/bin/bash
mkdir -p goruntu; exec > >(tee goruntu/adimlar.txt) 2>&1
# Sanal telefonda widget'ı farklı boyutlarda açar, dokunur, ekran görüntüsü alır.
P=com.scrollary.app.deneme; O=goruntu; mkdir -p $O
adb install -r -g "$1"
adb shell cmd locale set-app-locales $P --user 0 --locales tr-TR
adb shell settings put system time_12_24 24; adb shell settings put global hide_error_dialogs 1; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null
adb shell setprop persist.sys.timezone Europe/Istanbul; adb shell cmd alarm set-timezone Europe/Istanbul || true
adb shell appwidget grantbind --package $P --user 0
ac() { adb shell am force-stop $P; adb shell am start -W -n $P/com.scrollary.app.widget.VitrinEkrani --ei w $1 --ei h $2 >/dev/null; sleep ${3:-3}; }
cek() { adb exec-out screencap -p > $O/$1.png; }
dok() { # dok kaynak-adı [sıra]
  adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml u.xml >/dev/null 2>&1
  python3 - "$1" "${2:-0}" <<'P' > yer.txt
import re,sys
t=open('u.xml',encoding='utf-8').read()
d=re.findall(r'<node[^>]*>',t)
n=[x for x in d if f':id/{sys.argv[1]}"' in x] or [x for x in d if (len(sys.argv[1])>2 or not sys.argv[1].isascii()) and re.search('text="[^"]*'+re.escape(sys.argv[1]),x)]
if len(n)>int(sys.argv[2]):
    a=list(map(int,re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n[int(sys.argv[2])]).groups()))
    print((a[0]+a[2])//2,(a[1]+a[3])//2)
P
  if [ -s yer.txt ]; then adb shell input tap $(cat yer.txt); echo "dokunuldu $1 $(cat yer.txt)"; else echo "BULUNAMADI $1"; fi; sleep ${3:-3}; }
if [ "$2" = zeka ]; then   # göstergeler ve yapay zeka özeti (sahte sunucuyla: gerçek anahtar yok)
  cat > sahte.py <<'P'
import http.server,json
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(s):
        d=json.loads(s.rfile.read(int(s.headers['Content-Length'])));a=s.headers.get('Authorization','')
        open('goruntu/istek.txt','a').write(json.dumps({'model':d.get('model'),'anahtar':a[:12],'mesaj':[m['content'][:160] for m in d.get('messages',[])]},ensure_ascii=False)+'\n')
        k=429 if 'KOTA' in a else 200
        o=json.dumps({'choices':[{'message':{'content':'- Sahte sunucudan gelen birinci **önemli** madde burada.\n- İkinci madde de tam bir cümledir.\n3. Üçüncü madde sayı içerir: 2026.'}}]} if k==200 else {'error':{}}).encode()
        s.send_response(k);s.send_header('Content-Type','application/json');s.end_headers();s.wfile.write(o)
    def log_message(s,*a): pass
http.server.HTTPServer(('0.0.0.0',8099),H).serve_forever()
P
  python3 sahte.py & SAHTE=$!
  X=""; az() { adb shell am force-stop $P; adb shell am start -W -n $P/com.scrollary.app.widget.VitrinEkrani --ei w $1 --ei h $2 $X >/dev/null; sleep ${3:-3}; }
  az 330 167 45; dok f 2 8; cek 90_kompakt_grafik; dok "Fiyat" 0 3; cek 91_kompakt_rsi; dok "RSI" 1 3; cek 92_kompakt_macd; dok "MACD" 0 2; dok pen_ev
  az 328 440 5; dok f 2 8; cek 93_buyuk_rsi_ort; dok "MACD" 0 3; dok "Bollinger" 0 3; cek 94_buyuk_hepsi; dok "30 gün" 0 8; cek 95_30gun; dok pen_ev; dok f 1 8; dok "1 yıl" 0 8; cek 96_dolar_yil; dok "5 yıl" 0 9; cek 96b_dolar_5yil; dok "RSI" 0 2; dok "MACD" 0 2; dok "Ort. 20" 0 2; dok "Bollinger" 0 2; cek 97_sade; dok pen_ev; dok f 2 4; dok "5 yıl" 0 9; cek 97b_avax_5yil; dok pen_ev; dok f 0 4; dok "5 yıl" 0 9; cek 97c_ons_5yil; dok pen_ev
  dok l_yazi 1 14; dok "Özet" 0 5; cek 98_ozet_anahtarsiz; dok oku_ev
  az 200 440 5; dok "AVAX" 0 8; cek 98b_dar_grafik; dok pen_ev
  X="--es zeka http://10.0.2.2:8099/ --es anahtar gsk_KOTAKOTAKOTAKOTAKOTA0000,gsk_SINAMASINAMASINAMA0000"; az 328 440 5; dok l_yazi 1 12; dok "Özet" 0 8; cek 99_ozet_zeka; dok "Tam metin" 0 4; cek 99b_tam; dok oku_ev
  adb shell am start -W -n $P/com.scrollary.app.widget.AyarEkrani >/dev/null; sleep 3; adb shell input swipe 500 1900 500 900 300; sleep 1; cek 99c_ayar
  kill $SAHTE; adb logcat -d | grep -E "AndroidRuntime: |FATAL|PanelWidget" | tail -60 > $O/kayit.txt
  exit 0
fi
if [ "$2" = mum ]; then
  ac 328 440 50; cek 80_ana; dok m_ileri 0 2; cek 81_ileri; dok m_ileri 0 1; dok m_geri 0 2; cek 82_geri
  dok f 2 8; cek 83_grafik; dok "Mum" 0 3; cek 84_mum; dok "15 dk" 0 7; cek 85_15dk; dok "◀" 0 2; cek 86_ok1
  for i in 1 2 3 4 5 6; do adb shell input tap 210 1493; sleep 0.25; done; sleep 2; cek 87_ok_hizli; adb shell input tap 400 1100; sleep 2; cek 88_dokun
  dok "1 ay" 0 7; cek 89_1ay; dok "4 sa" 0 7; dok pen_ev; dok f 1 8; dok "4 sa" 0 7; cek 90_dolar4sa; dok "1 hf" 0 7; dok "MACD" 0 2; dok "Boll" 0 2; dok "◀" 0 2; cek 91_dolar_hf; dok im_kapat 0 1; dok pen_ev
  ac 330 167 5; cek 70_kompakt; dok m_ileri 0 2; cek 71_kompakt_ileri; dok f 2 5; cek 72_k_grafik; dok "Çizgi" 0 2; cek 73_k_mum; dok "⇄" 0 2; cek 74_k_periyot; dok "1sa" 0 7; adb shell input tap 500 1180; sleep 2; cek 75_k_imlec; dok "◀" 0 2; cek 76_k_ok; dok "Çubuğu" 0 2; dok pen_ev
  adb shell run-as $P cat shared_prefs/panel_widget.xml > ay.xml; python3 - <<'Q'
t=open('ay.xml',encoding='utf-8').read().replace('</map>','<int name="boy_liste" value="19" /></map>')
open('ay.xml','w',encoding='utf-8').write(t)
Q
  adb shell am force-stop $P; adb push ay.xml /data/local/tmp/ay.xml >/dev/null; adb shell "cat /data/local/tmp/ay.xml | run-as $P sh -c 'cat > shared_prefs/panel_widget.xml'"
  ac 330 167 5; cek 77_kompakt19; ac 328 440 5; cek 92_buyuk19; ac 165 440 4; cek 93_dar19
  adb logcat -c; adb shell am start -W -n $P/com.scrollary.app.widget.VitrinEkrani --ez sina true >/dev/null; for i in $(seq 40); do adb logcat -d -s SINA | grep -q BITTI && break; sleep 4; done; adb logcat -d -s SINA | grep -v " fiyat " > $O/sina.txt
  adb logcat -d | grep -E "AndroidRuntime|FATAL|PanelWidget" | tail -60 > $O/kayit.txt
  exit 0
fi
if [ "$2" = gazete ]; then
  ay() { adb shell am start -W -n $P/com.scrollary.app.widget.AyarEkrani >/dev/null; sleep 3; }
  ac 328 440 60; dok l_yazi 1 14; cek 80_14; for i in 1 2 3 4; do dok oku_cok 0 1; done; sleep 2; cek 81_18; for i in 1 2 3 4 5 6; do dok oku_cok 0 1; done; sleep 2; cek 82_24
  for i in 1 2 3 4 5 6 7; do dok oku_cok 0 1; done; sleep 2; cek 83_30; dok oku_az 0 2; cek 84_29; dok oku_ev 0 2
  ay; cek 85_ayar; adb shell input tap 795 1812; sleep 2; cek 85c_sayi; adb shell input keyevent 67 67 67; adb shell input text 19; sleep 1; cek 85d_yazildi; dok "Tamam" 0 2; adb shell input keyevent 111; sleep 1; cek 85e_ayar
  adb shell input tap 932 1812; sleep 2; cek 85f_arti
  ac 328 440 5; cek 82b_liste18; ac 330 167 5; cek 86_kompakt_ana; dok m 0 12; cek 87_kompakt29; dok oku_ev 0 3
  adb logcat -d | grep -E "AndroidRuntime|FATAL|PanelWidget" | tail -60 > $O/kayit.txt
  exit 0
fi
if [ "$2" = ozet ]; then
  ac 330 167 45; dok m 0 12; cek 80_kompakt; for i in 1 2; do adb shell input swipe 540 1300 540 1130 300; sleep 1; done; cek 81_kompakt_kaydi; dok "Sonraki" 0 12; cek 82_sonraki
  dok oku_ev 0 3; ac 328 440 5; dok l_yazi 1 14; cek 83_tam; for i in 1 2 3; do adb shell input swipe 540 1500 540 900 300; sleep 1; done; cek 84_tam_kaydi
  dok oku_ev 0 3; dok ulke; dok Almanya 0 24; dok l_yazi 1 25; cek 86_almanya_tam
  dok "Sonraki" 0 25; cek 87_almanya_tam2
  dok oku_ev; ac 165 330 3; dok m 0 16; cek 88_dar; dok oku_ev; ac 328 440 4; dok l_yazi 1 14; dok "Scrollary'de" 0 25; cek 89_scrollary
  for u in TR DE; do adb shell run-as $P cat files/w_haber_$u.json > h_$u.json; python3 -c "import json,collections as c;d=json.load(open('h_$u.json'));t=c.Counter(x['s'] for x in d);b=c.Counter(x['s'] for x in d if len(x.get('d',''))<20);print('$u özetsiz/toplam',{k:(b[k],t[k]) for k in t})"; done
  adb logcat -d | grep -E "AndroidRuntime: |FATAL|PanelWidget" | tail -60 > $O/kayit.txt
  exit 0
fi
if [ "$2" = guncelle ]; then   # eski sürüm (kod 1) kurulu: güncelleme görünmeli, indirilip kurulmalı
  sur() { adb shell dumpsys package $P | grep -m1 versionCode; }
  ac 330 167 45; sur; cek 70_guncelleme_var
  adb shell run-as $P cat shared_prefs/panel_widget.xml > $O/ayar1.txt
  dok yenile_kutu 0 20; adb shell run-as $P cat shared_prefs/panel_widget.xml > $O/ayar2.txt
  ac 328 440 4; cek 71_buyuk
  adb shell am start -W -n $P/com.scrollary.app.widget.AyarEkrani >/dev/null; sleep 3; for i in 1 2 3; do adb shell input swipe 500 1900 500 500 250; sleep 1; done; cek 72_ayar_veri
  ac 330 167 3; dok guncelle 0 3; cek 73_pencere
  adb shell appops set $P REQUEST_INSTALL_PACKAGES allow
  adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb pull /sdcard/u.xml u.xml >/dev/null
  adb shell input tap $(python3 -c "import re;t=open('u.xml',encoding='utf-8').read();a=list(map(int,re.search(r'text=\"Güncelle\"[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]',t).groups()));print((a[0]+a[2])//2,(a[1]+a[3])//2)")
  sleep 2; cek 74_indiriyor; sleep 12; cek 75_sonra; sur
  adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb shell cat /sdcard/u.xml | grep -oE 'text="[^"]+"' | head -12
  dok "Update" 0 15; cek 76_onaydan_sonra; sur
  adb logcat -d | grep -E "AndroidRuntime: |FATAL|PanelWidget|PackageInstaller" | tail -60 > $O/kayit.txt
  exit 0
fi
if [ "$2" = kaynak ]; then   # Binance kapalıyken fiyat ve grafik; yabancı haber çevirisi
  sleep 30; adb shell am start -W -n $P/com.scrollary.app.widget.VitrinEkrani --ez sina true >/dev/null
  for i in $(seq 1 24); do adb logcat -d -s SINA | grep -q BITTI && break; sleep 5; done
  adb logcat -d -s SINA | sed 's/.*SINA *: //' > $O/sina.txt
  E="--es engel binance"
  ae() { adb shell am force-stop $P; adb shell am start -W -n $P/com.scrollary.app.widget.VitrinEkrani --ei w $1 --ei h $2 $E >/dev/null; sleep ${3:-3}; }
  ae 330 167 35; cek 50_kompakt
  dok f 2 7; cek 51_avax; dok pen_ev; dok f 0 7; cek 52_ons; dok pen_ev; dok f 1 7; cek 53_usd; dok pen_ev
  dok ulke; cek 54_ulkeler; dok Almanya 0 18; cek 55_almanya_tr
  ae 328 440 5; cek 56_almanya_buyuk; dok f 0 7; cek 57_ons_buyuk; dok "1 yıl" 0 7; cek 58_ons_yil; dok pen_ev
  dok ulke; dok pen_or; cek 59_orijinal_secili; dok Almanya 0 5; cek 60_almanya_orijinal
  dok ulke; dok pen_tr 0 5; dok pen_ev; dok l_yazi 1 28; cek 61_scrollaryde_ceviri
  adb logcat -d | grep -E "AndroidRuntime: |FATAL|PanelWidget" | tail -80 > $O/kayit.txt
  exit 0
fi
if [ "$2" = haber ]; then
  ac 328 440 40; cek 40_once
  dok l_yazi 1 12; cek 41_listeden_12sn; sleep 15; cek 42_listeden_27sn
  adb shell am start -W -n $P/com.scrollary.app.widget.VitrinEkrani --ei w 330 --ei h 167 >/dev/null; sleep 4
  dok m 0 10; cek 43_kompakttan
  adb logcat -d | grep -E "AndroidRuntime|FATAL|PanelWidget|chromium|DEBUG" | tail -80 > $O/kayit.txt
  exit 0
fi
ac 330 167 40; cek 01_kompakt
sleep 6; cek 02_kompakt_sonraki
dok bicim; cek 03_kompakt_bicim
dok ulke; cek 04_kompakt_ulkeler
dok Almanya 0 14; cek 05_kompakt_almanya
dok ulke; dok Türkiye 0 4
dok hava_kutu; cek 06_kompakt_hava
dok pen_icerik; cek 07_kompakt_eve_dondu
dok f 2 6; cek 08_kompakt_grafik
dok pen_ev
ac 328 440 6; cek 10_buyuk
dok b_son; cek 11_buyuk_son
dok b_tum; cek 12_buyuk_tum
dok b_gundem
dok hava_kutu; cek 13_buyuk_hava
dok pen_dugme; cek 14_buyuk_sehir
dok "Şehir ekle" 0 5; adb shell input text Zonguldak; sleep 5; cek 14b_sehir_ara; dok Zonguldak 1 3; dok Bitti; ac 328 440 3; dok hava_kutu; dok pen_dugme; dok Zonguldak 0 5; cek 14c_zonguldak
dok pen_ev; dok f 0 6; cek 15_buyuk_grafik
dok "1 yıl" 0 6; cek 16_buyuk_grafik_yil
sleep 62; cek 17_buyuk_kendiliginden_kapandi
ac 328 260 4; cek 20_orta
ac 165 330 4; cek 21_dar
ac 250 110 4; cek 22_en_kucuk
ac 392 560 4; cek 23_cok_buyuk
dok l_yazi 1 28; cek 24_haber_scrollaryde
ac 330 167 4; dok m 0 28; cek 25_kompakt_haber
adb shell am start -W -n $P/com.scrollary.app.widget.AyarEkrani >/dev/null; sleep 3; cek 30_ayar
adb shell input swipe 500 1900 500 700 300; sleep 2; cek 31_ayar_alt
dok "＋ Fiyat" 0 5; adb shell input text AVAX; sleep 3; cek 32_fiyat_ara
adb shell input keyevent BACK; adb shell input keyevent BACK
adb shell run-as $P cat shared_prefs/panel_widget.xml | grep -o 'durum_[A-Z]*">[^<]*' > $O/kaynak_durum.txt
adb logcat -d | grep -E "PanelWidget|AndroidRuntime|Vitrin|RemoteViews|AppWidgetHostView" | tail -150 > $O/kayit.txt
exit 0

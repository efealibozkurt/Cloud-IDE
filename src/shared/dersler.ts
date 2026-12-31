/**
 * Hazır dersler. Her ders boş (ya da yarım) bir projeyle başlar; öğrenci adımları uygularken program
 * kendiliğinden denetlenir. Pin numaraları seçili karta göre değişir.
 */
import { tariftenBloklar } from './blokTarifi'
import { blokDosyasiOku, blokDosyasiYaz } from './bloktanKod'
import { TURKCE_ISARETI } from './turkceKod'

export type DersKarti = 'uno' | 'deneyapmini' | 'deneyapkart' | 'deneyapv2' | 'deneyapg' | 'esp32' | 'esp32yeni' | 'esp8266'

interface Pin {
  /** Koda ve bloğa yazılan numara */
  no: number
  /** Kartın üzerinde yazan ad */
  ad: string
}

interface KartBilgisi {
  ad: string
  ledler: [Pin, Pin, Pin]
  buton: Pin
  buzzer: Pin
  pwm: Pin
  /** analogOku(A0) en çok bu değeri döndürür */
  analogEnCok: number
  besleme: string
  /** A0 girişinin kart üzerindeki adı */
  analogAdi: string
}

const pin = (no: number, ad = String(no)): Pin => ({ no, ad })
const gpio = (no: number): Pin => pin(no, `GPIO${no}`)

const KARTLAR: Record<DersKarti, KartBilgisi> = {
  uno: { ad: 'Arduino Uno / Nano / Mega', ledler: [pin(8), pin(9), pin(10)], buton: pin(2), buzzer: pin(8), pwm: pin(9), analogEnCok: 1023, besleme: '5V', analogAdi: 'A0' },
  // Deneyap pinleri kart paketindeki pins_arduino.h dosyalarından; RGB LED, seri port ve açılış pinlerinden kaçınılır
  deneyapmini: { ad: 'Deneyap Mini / Mini v2', ledler: [pin(40, 'D4'), pin(39, 'D5'), pin(38, 'D6')], buton: pin(42, 'D2'), buzzer: pin(26, 'D9'), pwm: pin(40, 'D4'), analogEnCok: 8191, besleme: '3V3', analogAdi: 'A0' },
  deneyapkart: { ad: 'Deneyap Kart / Kart 1A', ledler: [pin(21, 'D4'), pin(19, 'D5'), pin(18, 'D6')], buton: pin(14, 'D14'), buzzer: pin(27, 'D15'), pwm: pin(21, 'D4'), analogEnCok: 4095, besleme: '3V3', analogAdi: 'A0' },
  deneyapv2: { ad: 'Deneyap Kart v2 / 1A v2 / 1A v3', ledler: [pin(42, 'D4'), pin(41, 'D5'), pin(40, 'D6')], buton: pin(39, 'D7'), buzzer: pin(38, 'D8'), pwm: pin(42, 'D4'), analogEnCok: 4095, besleme: '3V3', analogAdi: 'A0' },
  deneyapg: { ad: 'Deneyap Kart G', ledler: [pin(1, 'A1'), pin(3, 'A2'), pin(4, 'A3')], buton: pin(5, 'A4'), buzzer: pin(6, 'A5'), pwm: pin(1, 'A1'), analogEnCok: 4095, besleme: '3V3', analogAdi: 'A0' },
  esp32: { ad: 'ESP32', ledler: [gpio(25), gpio(26), gpio(27)], buton: gpio(4), buzzer: gpio(23), pwm: gpio(25), analogEnCok: 4095, besleme: '3V3', analogAdi: 'A0 (VP / GPIO36)' },
  esp32yeni: { ad: 'ESP32-S2 / S3 / C3', ledler: [gpio(4), gpio(5), gpio(6)], buton: gpio(7), buzzer: gpio(10), pwm: gpio(4), analogEnCok: 4095, besleme: '3V3', analogAdi: 'A0' },
  esp8266: { ad: 'ESP8266', ledler: [pin(5, 'D1'), pin(4, 'D2'), pin(14, 'D5')], buton: pin(12, 'D6'), buzzer: pin(13, 'D7'), pwm: pin(5, 'D1'), analogEnCok: 1023, besleme: '3V3', analogAdi: 'A0' }
}

export function dersKarti(fqbn: string | null | undefined): DersKarti {
  const [, mimari = '', kart = ''] = (fqbn ?? '').toLowerCase().split(':')
  if (/deneyapmini|dym_mpv20/.test(kart)) return 'deneyapmini'
  if (kart === 'deneyapkartg') return 'deneyapg'
  if (/^deneyapkart(v2|1av[23])$/.test(kart)) return 'deneyapv2'
  if (/^deneyapkart(1a)?$/.test(kart)) return 'deneyapkart'
  if (mimari === 'esp8266') return 'esp8266'
  if (mimari !== 'esp32') return 'uno'
  return /s2|s3|c3|c6|h2/.test(kart) ? 'esp32yeni' : 'esp32'
}

export const dersKartAdi = (kart: DersKarti): string => KARTLAR[kart].ad

interface Bolumler {
  kurulum: string
  dongu: string
}

export interface DersAdimi {
  metin: string
  /** Yoksa adım yalnızca bilgidir, işaretlenmez */
  tamam?: (kod: Bolumler) => boolean
}

export interface DersIcerigi {
  parcalar: string[]
  baglanti: string[]
  adimlar: DersAdimi[]
  /** Dersi bitirdikten sonra denenecek ek görev */
  gorev: string
  /** Projenin açıldığı .ino içeriği */
  baslangic: string
  cozum: string
}

/** Arayüz dilindeki karşılığı veren işlev; `{ad}` yer tutucularını da doldurur */
export type DersCevirici = (metin: string, degerler?: Record<string, string | number>) => string

const aynen: DersCevirici = (metin, degerler) =>
  degerler ? metin.replace(/\{(\w+)\}/g, (tam, ad: string) => (ad in degerler ? String(degerler[ad]) : tam)) : metin

export interface Ders {
  id: string
  /** Proje klasörü adı (ASCII) */
  projeAdi: string
  baslik: string
  ozet: string
  ogrenilen: string
  icerik: (kart: DersKarti, c?: DersCevirici) => DersIcerigi
}

const bloklu = (kurulum: object[], dongu: object[]): string => blokDosyasiYaz(tariftenBloklar({ kurulum, dongu }))
const BOS = (): string => bloklu([], [])

/** Adım denetimi: "sürekli tekrarla" ya da "başlangıçta" bölümünde kalıbı arar */
const dongude =
  (kalip: RegExp) =>
  (kod: Bolumler): boolean =>
    kalip.test(kod.dongu)
const kurulumda =
  (kalip: RegExp) =>
  (kod: Bolumler): boolean =>
    kalip.test(kod.kurulum)

/** Bloğa yazılacak numara; kartta başka adla geçiyorsa o da söylenir */
const yazilacak = (p: Pin, c: DersCevirici): string => (p.ad === String(p.no) ? `${p.no}` : c('{no} (kartta {ad})', { no: p.no, ad: p.ad }))

const ledBaglantisi = (led: string, p: Pin, c: DersCevirici): string =>
  c('{led}: uzun bacak → 220 Ω direnç → {pin} pini; kısa bacak → GND.', { led: c(led), pin: p.ad })

const yak = (pinNo: number, durum: 'yak' | 'söndür'): object => ({ blok: 'pin_yaz', pin: pinNo, durum })
const led = (durum: 'yak' | 'söndür'): object => ({ blok: 'dahili_led', durum })
const bekle = (sure: number): object => ({ blok: 'bekle', sure, birim: 'saniye' })
const butonModu = (b: Pin): object => ({ blok: 'pin_modu', pin: b.no, mod: 'giriş_pullup' })
const basili = (b: Pin): object => ({ pin_oku: b.no, durum: 'düşük' })

const DAHILI_NOTU = 'ESP8266’da karttaki ışık ters çalışır: “yak” söndürür, “söndür” yakar.'

export const DERSLER: Ders[] = [
  {
    id: 'ilk-isik',
    projeAdi: 'Ders1_Ilk_Isik',
    baslik: 'İlk ışık',
    ozet: 'Karttaki küçük ışığı saniyede bir yakıp söndür.',
    ogrenilen: 'sürekli tekrarla, bekle',
    icerik: (kart, c = aynen) => ({
      parcalar: [c('Kart ve USB kablosu')],
      baglanti: [c('Kablo gerekmez, kartın üzerindeki ışık kullanılır.'), ...(kart === 'esp8266' ? [c(DAHILI_NOTU)] : [])],
      adimlar: [
        { metin: c('“Pinler”den “karttaki LED’i yak” bloğunu “sürekli tekrarla”nın içine sürükle.'), tamam: dongude(/dijitalYaz\(DAHİLİ_LED, YÜKSEK\);/) },
        { metin: c('Altına “Zaman”dan “bekle 1 saniye” ekle.'), tamam: dongude(/DAHİLİ_LED, YÜKSEK\);\s+bekle\(/) },
        { metin: c('Bir “karttaki LED’i” bloğu daha ekle ve “söndür”ü seç.'), tamam: dongude(/dijitalYaz\(DAHİLİ_LED, DÜŞÜK\);/) },
        { metin: c('En alta yine “bekle 1 saniye” koy. Bu olmazsa ışığın söndüğünü göremezsin.'), tamam: dongude(/DAHİLİ_LED, DÜŞÜK\);\s+bekle\(/) }
      ],
      gorev: c('Süreleri 0,2 saniye yap. Ne değişti? Sonra ışık uzun yanıp kısa sönsün.'),
      baslangic: BOS(),
      cozum: bloklu([], [led('yak'), bekle(1), led('söndür'), bekle(1)])
    })
  },
  {
    id: 'trafik-lambasi',
    projeAdi: 'Ders2_Trafik_Lambasi',
    baslik: 'Trafik lambası',
    ozet: 'Kırmızı, sarı ve yeşil ışığı sırayla yak.',
    ogrenilen: 'pinler, sıralama',
    icerik: (kart, c = aynen) => {
      const [k, s, y] = KARTLAR[kart].ledler
      const yanSon = (p: Pin): DersAdimi['tamam'] => dongude(new RegExp(`dijitalYaz\\(${p.no}, YÜKSEK\\);\\s+bekle\\(\\d+\\);\\s+dijitalYaz\\(${p.no}, DÜŞÜK\\);`))
      return {
        parcalar: [c('3 LED (kırmızı, sarı, yeşil)'), c('3 adet 220 Ω direnç'), c('Breadboard ve kablolar')],
        baglanti: [ledBaglantisi('Kırmızı LED', k, c), ledBaglantisi('Sarı LED', s, c), ledBaglantisi('Yeşil LED', y, c)],
        adimlar: [
          { metin: c('“Pinler”den “pin … yak” bloğunu “sürekli tekrarla”ya koy, numarayı {pin} yap.', { pin: yazilacak(k, c) }), tamam: dongude(new RegExp(`dijitalYaz\\(${k.no}, YÜKSEK\\);`)) },
          { metin: c('Altına 3 saniye bekle, sonra aynı pini “söndür”.'), tamam: yanSon(k) },
          { metin: c('Sarı için de aynısı: pin {pin} yak, 1 saniye bekle, söndür.', { pin: yazilacak(s, c) }), tamam: yanSon(s) },
          { metin: c('Yeşil için de aynısı: pin {pin} yak, 3 saniye bekle, söndür.', { pin: yazilacak(y, c) }), tamam: yanSon(y) }
        ],
        gorev: c('Gerçek trafik lambasında yeşilden kırmızıya geçerken de sarı yanar. Bunu ekle.'),
        baslangic: BOS(),
        cozum: bloklu([], [yak(k.no, 'yak'), bekle(3), yak(k.no, 'söndür'), yak(s.no, 'yak'), bekle(1), yak(s.no, 'söndür'), yak(y.no, 'yak'), bekle(3), yak(y.no, 'söndür')])
      }
    }
  },
  {
    id: 'butonla-isik',
    projeAdi: 'Ders3_Butonla_Isik',
    baslik: 'Butonla ışık',
    ozet: 'Butona basılıyken karttaki ışık yansın.',
    ogrenilen: 'eğer / değilse, giriş pini',
    icerik: (kart, c = aynen) => {
      const b = KARTLAR[kart].buton
      return {
        parcalar: [c('1 buton'), c('Breadboard ve kablolar')],
        baglanti: [c('Butonun bir bacağı {pin} pinine, çapraz bacağı GND’ye. Direnç gerekmez.', { pin: b.ad }), ...(kart === 'esp8266' ? [c(DAHILI_NOTU)] : [])],
        adimlar: [
          { metin: c('“başlangıçta bir kez” içine “pin … olsun” bloğunu koy: pin {pin}, “giriş (iç dirençli)”.', { pin: yazilacak(b, c) }), tamam: kurulumda(new RegExp(`pinAyarla\\(${b.no}, GİRİŞ_PULLUP\\);`)) },
          { metin: c('“sürekli tekrarla” içine “Karar”dan “değilse”si olan “eğer” bloğunu koy.'), tamam: dongude(/eğer \([\s\S]*\} değilse \{/) },
          { metin: c('Koşula “Pinler”den “pin … yüksek mi” bloğunu tak: pin {pin}, “düşük mü” seç. Butona basınca pin düşük okunur.', { pin: b.no }), tamam: dongude(new RegExp(`eğer \\(dijitalOku\\(${b.no}\\) == DÜŞÜK\\)`)) },
          { metin: c('“yap” bölümüne “karttaki LED’i yak”, “değilse” bölümüne “karttaki LED’i söndür” koy.'), tamam: dongude(/DÜŞÜK\) \{\s+dijitalYaz\(DAHİLİ_LED, YÜKSEK\);\s+\} değilse \{\s+dijitalYaz\(DAHİLİ_LED, DÜŞÜK\);/) }
        ],
        gorev: c('Tersini yap: ışık hep yansın, butona basınca sönsün.'),
        baslangic: BOS(),
        cozum: bloklu([butonModu(b)], [{ blok: 'eger', kosul: basili(b), yap: [led('yak')], degilse: [led('söndür')] }])
      }
    }
  },
  {
    id: 'sayac',
    projeAdi: 'Ders4_Sayac',
    baslik: 'Sayaç',
    ozet: 'Her saniye bir artan sayıyı ekrana yazdır.',
    ogrenilen: 'değişken, seri monitör',
    icerik: (_kart, c = aynen) => ({
      parcalar: [c('Kart ve USB kablosu')],
      baglanti: [c('Kablo gerekmez. Sayılar “Seri Monitör”de görünür.')],
      adimlar: [
        { metin: c('“Değişkenler”de “Değişken oluştur…”a bas, adını sayaç koy.') },
        { metin: c('“sayaç 1 göre değiştir” bloğunu “sürekli tekrarla”ya koy. Her turda sayaç bir artar.'), tamam: dongude(/[\p{L}_][\p{L}\p{N}_]* \+= 1;/u) },
        { metin: c('Altına “Ekran”dan “ekrana yaz” bloğunu koy, içine “sayaç” bloğunu tak.'), tamam: dongude(/Seri\.satırYaz\([\p{L}_][\p{L}\p{N}_]*\);/u) },
        { metin: c('En alta “bekle 1 saniye” ekle.'), tamam: dongude(/Seri\.satırYaz\([^\n]*\);\s+bekle\(/) },
        { metin: c('Karta yükle ve alttaki “Seri Monitör”ü aç.') }
      ],
      gorev: c('Sayaç 10 olunca yeniden 0’dan başlasın. İpucu: “eğer” ve karşılaştırma bloğu.'),
      baslangic: BOS(),
      cozum: bloklu([], [{ blok: 'artir', degisken: 'sayaç', miktar: 1 }, { blok: 'yaz', deger: { degisken: 'sayaç' } }, bekle(1)])
    })
  },
  {
    id: 'elektronik-zar',
    projeAdi: 'Ders5_Elektronik_Zar',
    baslik: 'Elektronik zar',
    ozet: 'Butona her basışta 1 ile 6 arasında bir sayı gelsin.',
    ogrenilen: 'rastgele sayı',
    icerik: (kart, c = aynen) => {
      const b = KARTLAR[kart].buton
      return {
        parcalar: [c('1 buton'), c('Breadboard ve kablolar')],
        baglanti: [c('Butonun bir bacağı {pin} pinine, çapraz bacağı GND’ye.', { pin: b.ad })],
        adimlar: [
          { metin: c('“başlangıçta bir kez” içinde pin {pin} “giriş (iç dirençli)” olsun.', { pin: yazilacak(b, c) }), tamam: kurulumda(new RegExp(`pinAyarla\\(${b.no}, GİRİŞ_PULLUP\\);`)) },
          { metin: c('“sürekli tekrarla”ya bir “eğer” koy; koşulu “pin {pin} düşük mü”.', { pin: b.no }), tamam: dongude(new RegExp(`eğer \\(dijitalOku\\(${b.no}\\) == DÜŞÜK\\)`)) },
          { metin: c('“yap” bölümüne “ekrana yaz” koy, içine “Matematik”ten “1 ile 6 arası rastgele sayı” tak.'), tamam: dongude(/Seri\.satırYaz\(rastgele\(1, 6 \+ 1\)\);/) },
          { metin: c('Altına 0,5 saniye bekle ekle, yoksa bir basışta onlarca zar atılır.'), tamam: dongude(/rastgele\([^\n]*\n\s+bekle\(/) },
          { metin: c('Karta yükle, “Seri Monitör”ü aç ve butona bas.') }
        ],
        gorev: c('Zar atılınca karttaki ışık da kısa süre yansın.'),
        baslangic: BOS(),
        cozum: bloklu([butonModu(b)], [{ blok: 'eger', kosul: basili(b), yap: [{ blok: 'yaz', deger: { rastgele: [1, 6] } }, bekle(0.5)] }])
      }
    }
  },
  {
    id: 'kapi-zili',
    projeAdi: 'Ders6_Kapi_Zili',
    baslik: 'Kapı zili',
    ozet: 'Buzzer’dan iki notalı zil sesi çıkar.',
    ogrenilen: 'tekrar döngüsü, ses',
    icerik: (kart, c = aynen) => {
      const z = KARTLAR[kart].buzzer
      const calma = `sesÇal\\(${z.no}, (\\d+)\\);\\s+bekle\\(\\d+\\);`
      return {
        parcalar: [c('1 pasif buzzer'), c('Kablolar')],
        baglanti: [c('Buzzer’ın + bacağı {pin} pinine, diğer bacağı GND’ye.', { pin: z.ad }), c('Pasif buzzer kullan; aktif buzzer hep aynı sesi çıkarır.')],
        adimlar: [
          { metin: c('“Döngü”den “10 kez tekrarla”yı “sürekli tekrarla”ya koy, sayıyı 2 yap.'), tamam: dongude(/tekrar < 2; tekrar\+\+\)/) },
          { metin: c('İçine “pin … üzerinde … Hz ses çal” (pin {pin}, 660 Hz) ve 0,4 saniye bekle koy.', { pin: yazilacak(z, c) }), tamam: dongude(new RegExp(calma)) },
          { metin: c('Altına farklı bir nota daha: 523 Hz ve 0,6 saniye bekle.'), tamam: dongude(new RegExp(`sesÇal\\(${z.no}, (\\d+)\\);\\s+bekle\\(\\d+\\);\\s+sesÇal\\(${z.no}, (?!\\1\\))\\d+\\);\\s+bekle\\(`)) },
          { metin: c('“2 kez tekrarla”nın altına (içine değil) “sesi kes” ve 3 saniye bekle ekle.'), tamam: dongude(new RegExp(`\\}\\s+sesKes\\(${z.no}\\);\\s+bekle\\(`)) }
        ],
        gorev: c('Kendi melodini yap. Do 523, Re 587, Mi 659, Fa 698, Sol 784.'),
        baslangic: BOS(),
        cozum: bloklu([], [
          { blok: 'tekrarla', kez: 2, yap: [{ blok: 'ses_cal', pin: z.no, frekans: 660 }, bekle(0.4), { blok: 'ses_cal', pin: z.no, frekans: 523 }, bekle(0.6)] },
          { blok: 'ses_kes', pin: z.no },
          bekle(3)
        ])
      }
    }
  },
  {
    id: 'gece-lambasi',
    projeAdi: 'Ders7_Gece_Lambasi',
    baslik: 'Gece lambası',
    ozet: 'Ortam kararınca ışık kendiliğinden yansın.',
    ogrenilen: 'analog sensör, karşılaştırma',
    icerik: (kart, c = aynen) => {
      const bilgi = KARTLAR[kart]
      const esik = Math.ceil(bilgi.analogEnCok / 2)
      return {
        parcalar: [c('1 LDR (ışık sensörü)'), c('1 adet 10 kΩ direnç'), c('Breadboard ve kablolar')],
        baglanti: [c('{besleme} → LDR → {pin} pini.', { besleme: bilgi.besleme, pin: bilgi.analogAdi }), c('Aynı noktadan (LDR ile pinin birleştiği yer) 10 kΩ direnç → GND.'), ...(kart === 'esp8266' ? [c(DAHILI_NOTU)] : [])],
        adimlar: [
          { metin: c('Önce sensörü tanı: “sürekli tekrarla”ya “ekrana yaz” koy, içine “analog oku A0” tak, altına 0,5 saniye bekle.'), tamam: dongude(/Seri\.satırYaz\(analogOku\(A0\)\);/) },
          { metin: c('Karta yükle; “Seri Monitör”de aydınlıkta ve sensörü kapatınca çıkan sayılara bak.') },
          { metin: c('“değilse”li bir “eğer” ekle; koşulu “analog oku A0 < eşik”. Eşik, gördüğün iki sayının ortası (ilk deneme için {esik}).', { esik }), tamam: dongude(/eğer \(analogOku\(A0\) < \d+\)/) },
          { metin: c('“yap” bölümünde karttaki LED’i yak, “değilse” bölümünde söndür.'), tamam: dongude(/< \d+\) \{\s+dijitalYaz\(DAHİLİ_LED, YÜKSEK\);\s+\} değilse \{\s+dijitalYaz\(DAHİLİ_LED, DÜŞÜK\);/) }
        ],
        gorev: c('Karanlıkta ışık yanmak yerine alarm gibi yanıp sönsün.'),
        baslangic: BOS(),
        cozum: bloklu([], [
          { blok: 'yaz', deger: { analog_oku: 'A0' } },
          { blok: 'eger', kosul: { karsilastir: '<', a: { analog_oku: 'A0' }, b: esik }, yap: [led('yak')], degilse: [led('söndür')] },
          bekle(0.5)
        ])
      }
    }
  },
  {
    id: 'parlaklik-dugmesi',
    projeAdi: 'Ders8_Parlaklik_Dugmesi',
    baslik: 'Parlaklık düğmesi',
    ozet: 'Potansiyometreyi çevirince LED’in parlaklığı değişsin.',
    ogrenilen: 'analog çıkış, aralık çevirme',
    icerik: (kart, c = aynen) => {
      const bilgi = KARTLAR[kart]
      const p = bilgi.pwm
      return {
        parcalar: [c('1 potansiyometre (10 kΩ)'), c('1 LED'), c('1 adet 220 Ω direnç'), c('Breadboard ve kablolar')],
        baglanti: [c('Potansiyometre: bir yan bacak {besleme}, diğer yan bacak GND, orta bacak {pin}.', { besleme: bilgi.besleme, pin: bilgi.analogAdi }), ledBaglantisi('LED', p, c)],
        adimlar: [
          { metin: c('“Pinler”den “pin … gücü … (0-255)” bloğunu “sürekli tekrarla”ya koy, pin {pin}.', { pin: yazilacak(p, c) }), tamam: dongude(new RegExp(`analogYaz\\(${p.no}, `)) },
          { metin: c('Güç yerine “Matematik”ten “… sayısını … aralığından … aralığına çevir” bloğunu tak.'), tamam: dongude(new RegExp(`analogYaz\\(${p.no}, eşle\\(`)) },
          { metin: c('Çevrilecek sayıya “analog oku A0” tak; aralık 0 - {enCok} iken 0 - 255 olsun.', { enCok: bilgi.analogEnCok }), tamam: dongude(new RegExp(`analogYaz\\(${p.no}, eşle\\(analogOku\\(A0\\), 0, ${bilgi.analogEnCok}, 0, 255\\)\\);`)) },
          { metin: c('Altına 0,02 saniye bekle ekle.'), tamam: dongude(/eşle\([^\n]*\n\s+bekle\(/) }
        ],
        gorev: c('Düğme bu kez parlaklığı değil, yanıp sönme hızını değiştirsin.'),
        baslangic: BOS(),
        cozum: bloklu([], [{ blok: 'pin_gucu', pin: p.no, deger: { esle: [{ analog_oku: 'A0' }, 0, bilgi.analogEnCok, 0, 255] } }, bekle(0.02)])
      }
    }
  },
  {
    id: 'yaziyla-kodlama',
    projeAdi: 'Ders9_Yaziyla_Kodlama',
    baslik: 'Yazıyla kodlama',
    ozet: 'Bloklardan yazıya geç ve kendi komutunu tanımla.',
    ogrenilen: 'Türkçe kod, fonksiyon',
    icerik: (kart, c = aynen) => {
      const [k, s, y] = KARTLAR[kart].ledler
      const kod = (dongu: string[]): string =>
        [
          TURKCE_ISARETI,
          '// Yeni bir komut tanımlıyoruz: yanSön(pin, süre)',
          '',
          'boş yanSön(tam pin, tam süre) {',
          '  dijitalYaz(pin, YÜKSEK);',
          '  bekle(süre);',
          '  dijitalYaz(pin, DÜŞÜK);',
          '}',
          '',
          'boş kurulum() {',
          ...[k, s, y].map((p) => `  pinAyarla(${p.no}, ÇIKIŞ);`),
          '}',
          '',
          'boş döngü() {',
          ...dongu,
          '}',
          ''
        ].join('\n')
      const kirmizi = `  yanSön(${k.no}, 3000); // kırmızı`
      return {
        parcalar: [c('“Trafik lambası” dersindeki devre')],
        baglanti: [ledBaglantisi('Kırmızı LED', k, c), ledBaglantisi('Sarı LED', s, c), ledBaglantisi('Yeşil LED', y, c)],
        adimlar: [
          { metin: c('Kodu oku: “boş yanSön(…)” yeni bir komut tanımlıyor. Bunu bloklarla yapamazdın.') },
          { metin: c('“boş döngü” içinde kırmızının altına sarıyı yaz: yanSön({pin}, 1000);', { pin: s.no }), tamam: dongude(new RegExp(`yanSön\\(${s.no}, \\d+\\);`)) },
          { metin: c('Onun altına yeşili yaz: yanSön({pin}, 3000);', { pin: y.no }), tamam: dongude(new RegExp(`yanSön\\(${y.no}, \\d+\\);`)) },
          { metin: c('Üstteki “C++ karşılığı” düğmesine bas: aynı programın Arduino dilindeki hali.') }
        ],
        gorev: c('“yanSön”e “kaç kez” diye üçüncü bir sayı ekle ve içinde “için” döngüsü kullan.'),
        baslangic: kod([kirmizi]),
        cozum: kod([kirmizi, `  yanSön(${s.no}, 1000); // sarı`, `  yanSön(${y.no}, 3000); // yeşil`])
      }
    }
  }
]

/** Her adım için: yapıldı (true), eksik (false) ya da denetlenmiyor (null) */
export function dersKontrol(icerik: DersIcerigi, dosya: string): (boolean | null)[] {
  const kod = (blokDosyasiOku(dosya)?.kod ?? dosya).replace(/\/\/.*$/gm, '')
  // Yazılan C++ projesinde döngü 'void loop' ile başlar
  const dongu = kod.search(/boş döngü\(\)|void\s+loop\s*\(/)
  const bolumler = dongu < 0 ? { kurulum: kod, dongu: '' } : { kurulum: kod.slice(0, dongu), dongu: kod.slice(dongu) }
  return icerik.adimlar.map((a) => (a.tamam ? a.tamam(bolumler) : null))
}

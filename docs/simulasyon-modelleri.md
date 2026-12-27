# Simülatör Modelleri — kütüphaneyle birlikte model indirme (v0.4.0)

Bu belge, "kütüphane ekleyince sağdaki simülasyon da o ekipmanı tanısın" isteğiyle eklenen
model sistemini anlatır. Kısa cevap: **kütüphane kurmak kodu derler; sensörün simülasyonda
da canlanması için model gerekir.** Artık model ayrı bir adım değil: kütüphane kurulurken
eşleşen bir model varsa soruluyor, kabul edilirse ikisi birlikte indiriliyor.

## Ne değişti?

### 1. Kütüphane kurarken "Simülatör modeli de indirilsin mi?" sorusu
- Kütüphane Yöneticisi'nde, modül ekleme sihirbazında, derleme hatasındaki "eksik kütüphane"
  önerisinde ve şablon sihirbazında kütüphane kurulumu artık ortak bir akıştan geçiyor
  (`SimulasyonModelContext`).
- Kurulacak kütüphane bir modele bağlıysa ve model henüz kurulu değilse şu üç seçenekli
  pencere açılıyor:
  - **İkisini de kur** — kütüphane + simülatör modeli birlikte indirilir.
  - **Yalnız kütüphane** — model kurulmaz; istenirse sonra Model Merkezi'nden eklenir.
  - **Vazgeç** — hiçbir şey kurulmaz.
- Kütüphane kartında "Simülatör modeli: BME280 (I2C) · birlikte kurulabilir / kurulu"
  rozeti görünür; böylece kullanıcı kütüphaneyi kurmadan önce modelin varlığını bilir.
- Model kurulumu kütüphaneden sonra ayrı bir adım olarak yapılır; model kurulamazsa
  kütüphane kurulu kalır ve ayrı bir hata mesajı gösterilir (kullanıcının işi yarıda kalmaz).
- `Adafruit BME280 Library` örneğinde arduino-cli bağımlılıkları da (`Adafruit BusIO`,
  `Adafruit Unified Sensor`) kendiliğinden kurulur; model bunların ardından yazılır.

### 2. Sağ panelde "Model Ekle" ve Simülatör Model Merkezi
- Uno simülasyon panelindeki bileşen düğmelerinin yanında **Model Ekle** düğmesi var.
- Açılan **Simülatör Model Merkezi** katalogdaki modelleri listeler; her kartta model adı,
  açıklaması, gereken kütüphane (varsa) ve durumu (kurulu / indirilebilir) görünür.
- Tek tıkla:
  - kütüphanesi olmayan model → **Modeli indir**
  - kütüphanesi kurulu olmayan model → **Kütüphane + modeli indir** (ikisi birden)
  - kütüphanesi kurulu model → **Modeli indir**
- Kurulan model, panelde bileşen düğmesi olarak çıkar (ör. "NTC Sıcaklık Sensörü",
  "BME280 (I2C)"). Pin seçilip eklenir; BME280 gibi I2C modeli pin seçmeden eklenebilir
  (A4 SDA / A5 SCL otomatik).
- Kurulu modeli kaldırma düğmesi onay sorar (`window.confirm`). Model kaldırılınca daha önce
  eklenmiş bileşenler localStorage'da kalabilir; katalogda tanımı olduğu için çizilmeye devam
  eder, yalnız yeni ekleme düğmesi kaybolur.

### 3. Model dosyaları nereye yazılıyor?
- Ana süreçte `SimulasyonModelService` var. Kullanıcı verisi altında:
  - `simulasyon-modelleri/kurulu.json` — kurulu model kimlikleri
  - `simulasyon-modelleri/<model-id>.json` — modelin manifesti (`model` tanımı + kurulum tarihi)
- Katalog şu an uygulamayla birlikte gelen `src/shared/simulasyonModelleri.ts` içinde.
  "İndirme" bu katalogdan modelin kurulması demek; internetten uzak bir katalog sunucusu
  henüz yok. İleride uzak katalog eklenirse aynı `list/install/uninstall` arayüzü korunur.

## Katalogdaki modeller (13)

| Grup | Modeller | Simülasyon davranışı |
|---|---|---|
| Analog sensörler (7) | NTC Sıcaklık, MQ-2 Gaz, Toprak Nemi, Yağmur, Ses Seviyesi, Kuvvet (FSR), Esneme (Flex) | A0–A5'e 0–100 % aralığında voltaj; `analogRead()` gerçek ADC'den okur. Kartta kaydırıcı ve gerçek birim (°C, ppm, %) gösterilir. |
| Dijital sensörler (5) | Alev, IR Engel, Hall, Titreşim, Eğim Anahtarı | Bir pine bağlanır; karta tıklanınca "Normal/Algılandı" durumu değişir, pin HIGH/LOW olur. |
| I2C sensör (1) | BME280 (I2C) | A4/A5 üzerinden gerçek `Adafruit BME280 Library` ile konuşur; sıcaklık, nem ve basınç ayrı kaydırıcılarla ayarlanır. |

## BME280 nasıl çalışıyor?
- `UnoSimulator` artık `avr8js`'in `AVRTWI` birimini kullanıyor; `I2CVeriyolu` sınıfı TWI
  olaylarını (start/stop/adres/yazma/okuma) sanal aygıtlara yönlendiriyor.
- `Bme280Cihazi` sınıfı 0x76/0x77 adreslerine cevap veriyor:
  - chip kimliği 0xD0 → 0x60
  - kalibrasyon katsayıları 0x88..0xA1 ve 0xE1..0xE7
  - ölçüm verisi 0xF7..0xFE (basınç, sıcaklık, nem)
  - kontrol/yapılandırma yazmaçları (0xE0 reset, 0xF2, 0xF4, 0xF5), durum 0xF3 → hazır
- Kullanıcının seçtiği sıcaklık/nem/basınç hedefleri için ham ADC değerleri, Bosch'un
  kompanzasyon formüllerinin BigInt ile birebir tersi çözülerek bulunur. Böylece gerçek
  Adafruit kütüphanesi simülasyonda "25.0 °C, 60.0 %, 1008.0 hPa" gibi değerler okur.
- Doğrulama: `src/renderer/src/components/simulation/__fixtures__/bme280.uno.hex` gerçek
  `Adafruit_BME280` kütüphanesiyle derlendi; `UnoSimulator.test.ts` içinde 25 °C / %60 nem /
  1008 hPa ayarı okunup toleransla karşılaştırıldı.

## "En aptal insan bile kütüphane ekleyebilsin" için yollar
1. **Kütüphane Yöneticisi:** adı ara → **Kur** → model varsa soruya **İkisini de kur**.
2. **Sensör / Modül Hızlı Ekle:** modül seçilince "Kütüphane henüz kurulu değil" kutusundaki
   **Kütüphaneyi kur** düğmesi aynı akışı başlatır (model varsa yine sorar).
3. **Derleme hatası:** eksik başlıkta **Kur ve derle / Yalnız kur** düğmeleri model sorusunu
   atlamaz; model varsa sorar.
4. **Şablon sihirbazı:** proje oluştururken eksik kütüphaneler aynı akışla kurulur; "Vazgeç"
   denirse proje oluşturulmaz.
5. **Model Ekle:** doğrudan simülatörden model seçip kütüphane gerekiyorsa **Kütüphane +
   modeli indir** ile hepsi tek tıkla kurulur.

## Yeni model eklemek (geliştiriciler için)
1. `src/shared/simulasyonModelleri.ts` içindeki kataloğa model kaydı ekleyin:
   `id`, `ad`, `aciklama`, `davranis`, `bilesenTuru`, `pinRolleri`, gerekirse
   `kutuphaneler`, `varsayilanPinler`, `analog` veya `degerAlanlari`, `renk/ikon`.
2. Mevcut davranışlardan biri kullanılacaksa (`analog-sensor`, `dijital-sensor`,
   `i2c-bme280`) kart ve simülatör tarafı hazır; sadece kayıt yeterlidir.
3. Yeni bir protokol (DHT22, DS18B20, MPU6050, HMC5883L/QMC5883L, GPS…) için
   `UnoSimulator`'a ilgili aygıt modeli + test fixture'ı eklenir; model manifesti aynı
   `bilesenTuru` ile eşleşir.
4. Kütüphane eşlemesi `kutuphaneler` alanındadır; birebir ad eşleşmesi (büyük/küçük harf
   duyarsız) kullanılır.

## Sınırlar
- Katalog uygulama içinde gömülüdür; uzak sunucudan model çekme henüz yoktur.
- Kütüphane eşlemesi olan tek gelişmiş model şu an BME280'dir. DHT22, DS18B20, MPU6050,
  HMC5883L/QMC5883L, GPS gibi sensörlerin kütüphaneleri kurulabilir ama bu sürümde
  simülasyon modelleri henüz katalogda yoktur (kurulumda model sorusu çıkmaz; model
  eklendiğinde aynı akışla sorulmaya başlar).
- BME280 modeli yalnız I2C (A4/A5) içindir; SPI bağlantısı ve ikinci bir BME280 aynı anda
  desteklenmez. Adafruit kütüphanesindeki `readAltitude`, `seaLevelForAltitude` gibi türev
  hesaplar okunan sıcaklık/nem/basınç değerlerinden kütüphane tarafından zaten hesaplanır.
- Analog sensörlerin voltaj eğrisi doğrusal kabul edilir (NTC gerçek eğrisi doğrusal değildir);
  tam eğri istenirse ileride modele özel eşleme eklenebilir.
- Model kaldırma onaylıdır; kaldırılan modelin daha önce eklenmiş kartları silinmez.

## Ekran görüntüleri

- Simülatör Model Merkezi (13 model, tek tıkla indirme):
  ![](screenshots/simulasyon-model-merkezi.jpg)
- Kütüphane kurulurken model sorusu (`Adafruit BME280 Library` → BME280):
  ![](screenshots/model-kurulum-sorusu.jpg)
- Panelde BME280 (I2C) kartı — sıcaklık, nem, basınç kaydırıcıları:
  ![](screenshots/bme280-karti.jpg)

## Testler
- `src/shared/simulasyonModelleri.test.ts`: katalog, kütüphane→model eşlemesi, BME280
  varsayılanları, analog birim dönüşümü.
- `src/main/services/SimulasyonModelService.test.ts`: kurulu listesi, manifest yazımı,
  kurulum/kaldırma, geçersiz kimlik reddi.
- `src/shared/kartSimulasyonu.test.ts`: analog sensörün ADC'ye bağlanması, dijital sensörün
  HIGH/LOW davranışı.
- `UnoSimulator.test.ts`: BME280 + gerçek Adafruit kütüphanesi fixture'ı (10 motor testi).
- Canlı doğrulama: Model Merkezi'nden NTC indirilip A0'a eklendi (kart 25.0 °C gösterdi);
  Kütüphane Yöneticisi'nden `Adafruit BME280 Library` kurulurken "Simülatör modeli de
  indirilsin mi?" penceresi çıktı, "İkisini de kur" denince kütüphane + BusIO + Unified
  Sensor + BME280 modeli kuruldu, panelde "BME280 (I2C)" düğmesi belirdi, bileşen eklenip
  sıcaklık kaydırıcısı 31.5 °C'ye çekildi ve localStorage'a yazıldı.

## Açık kaynak ve ücretlendirme notu
Buradaki simülasyon modeli katkıları ve belgeleri açık kaynak olarak, ücretsiz paylaşılmak
üzere hazırlanmıştır. **Ücretlendirilemez.** Ücretli bir ürün veya hizmetin parçası
yapılamaz; ücretli erişime kapatılamaz; olduğu gibi ya da değiştirilerek satılamaz.
Projeyi kullanan veya dağıtan kişiler yalnızca gönüllü olarak yardım/bağış isteyebilir.

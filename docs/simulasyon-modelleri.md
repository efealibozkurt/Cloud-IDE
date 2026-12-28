# Simülatör Modelleri — kütüphaneyle birlikte model indirme (v0.5.0)

Bu belge, "kütüphane ekleyince sağdaki simülasyon da o ekipmanı tanısın" isteğiyle eklenen
model sistemini anlatır. v0.5.1 eki: EEPROM desteği, Wire/I2C tarama doğrulaması,
desteklenmeyen özellik uyarısı ve panel kapatma/derleme yarışı düzeltmesi. Kısa cevap: **kütüphane kurmak kodu derler; sensörün simülasyonda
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
- Açılan **Simülatör Model Merkezi** katalogdaki 18 modeli listeler; her kartta model adı,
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

## Katalogdaki modeller (18)

| Grup | Modeller | Simülasyon davranışı |
|---|---|---|
| Analog sensörler (7) | NTC Sıcaklık, MQ-2 Gaz, Toprak Nemi, Yağmur, Ses Seviyesi, Kuvvet (FSR), Esneme (Flex) | A0–A5'e 0–100 % aralığında voltaj; `analogRead()` gerçek ADC'den okur. Kartta kaydırıcı ve gerçek birim (°C, ppm, %) gösterilir. |
| Dijital sensörler (5) | Alev, IR Engel, Hall, Titreşim, Eğim Anahtarı | Bir pine bağlanır; karta tıklanınca "Normal/Algılandı" durumu değişir, pin HIGH/LOW olur. |
| I2C BME280 | BME280 (I2C) | A4/A5 üzerinden gerçek `Adafruit BME280 Library`; sıcaklık, nem, basınç (0x76/0x77, chip id 0x60). |
| I2C BMP280 | BMP280 (I2C) | `Adafruit BMP280 Library`; sıcaklık ve basınç (chip id 0x58). BME280 ile aynı adresi kullandığı için ikisi birlikte eklenemez. |
| I2C MPU6050 | MPU6050 İvme & Jiroskop | `Adafruit MPU6050`; X/Y/Z ivme (g cinsinden, ±2g) kaydırıcıları; jiroskop şimdilik 0 döner. |
| I2C pusula (2) | HMC5883L, QMC5883L | Sırasıyla `Adafruit HMC5883 Unified` ve `QMC5883LCompass`; X/Y/Z manyetik alan µT kaydırıcıları. |
| UART GPS | GPS NEO-6M (Seri) | `TinyGPSPlus`; D0/D1 üzerinden 1 Hz NMEA (GGA + RMC) besler; enlem, boylam, hız kaydırıcıları. |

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

## Diğer I2C ve UART modelleri (v0.5.0)

### BMP280
- `Bme280Cihazi` sınıfı chip kimliği parametresiyle (0x60 BME280, 0x58 BMP280) kullanılır;
  BMP280 için nem yazmaçları okunmaz. Adafruit BMP280 kütüphanesi `begin(0x76)` ile başlar,
  sıcaklık ve basınç okur. Testte 25 °C / 1008 hPa ayarı doğrulandı.

### MPU6050
- `Mpu6050Cihazi` (0x68/0x69): WHO_AM_I 0x75 → 0x68; PWR_MGMT_1 reset/sleep yazmaçları;
  ACCEL_CONFIG (0x1C) ve GYRO_CONFIG (0x1B) aralık bitlerine göre ölçekleme yapar; 0x3B'den
  itibaren 14 baytlık ivme + sıcaklık + jiroskop bloğunu sunar. Kartta ivme X/Y/Z (g)
  kaydırıcıları vardır; jiroskop değerleri şimdilik 0'dır, sıcaklık 25 °C sabittir.
- `Adafruit MPU6050` kütüphanesi ivmeyi m/s² olarak okur; testte (0.1, 0.2, 0.95) g için
  sırasıyla ~0.98, ~1.96, ~9.32 m/s² doğrulandı.

### HMC5883L ve QMC5883L pusula
- `Hmc5883lCihazi` (0x1E): 0x03'ten X/Z/Y sırasıyla büyük-endian 6 bayt; kimlik yazmaçları
  0x0A..0x0C → "H43"; Adafruit kütüphanesinin 1100/980 LSB/Gauss ölçeğine göre µT değerleri
  ham değere çevrilir. Testte (30, 10, -40) µT tam okundu.
- `Qmc5883lCihazi` (0x0D): 0x00'dan X/Y/Z küçük-endian 6 bayt; ±8G için 3000 LSB/Gauss
  (30 LSB/µT) kabul edilir; `QMC5883LCompass` raw X/Y/Z olarak okur (test: 30/10/-40 µT →
  900/300/-1200). HMC5883L diye satılan ucuz modüllerin çoğu QMC5883L olduğundan iki ayrı
  model vardır; kullanıcı modülünün hangisi olduğuna göre seçer.

### GPS NEO-6M (UART)
- `UnoSimulator` GPS modeli varken her saniye `$GPGGA` ve `$GPRMC` cümlelerini doğru sağlama
  toplamıyla (`*HH`) USART RX kuyruğuna ekler; enlem/boylam `ddmm.mmmm` biçimine çevrilir,
  hız km/h → knot dönüştürülür.
- `TinyGPSPlus` kütüphanesi gerçek NMEA çözümüyle konum ve hızı okur (test: 41.01°, 29.01°,
  10 km/h). Yalnız **donanımsal Serial (D0/D1)** desteklenir; taslak `SoftwareSerial` ile
  yazılmışsa bu model şimdilik çalışmaz (D0/D1 panelde USB seri portu uyarısı verir).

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

- Simülatör Model Merkezi (18 model, tek tıkla indirme; kurulu modeller işaretli):
  ![](screenshots/simulasyon-model-merkezi.jpg)
- Kütüphane kurulurken model sorusu (`Adafruit BME280 Library` → BME280):
  ![](screenshots/model-kurulum-sorusu.jpg)
- Panelde BME280 (I2C) kartı — sıcaklık, nem, basınç kaydırıcıları:
  ![](screenshots/bme280-karti.jpg)
- Panelde MPU6050 (I2C) kartı — X/Y/Z ivme kaydırıcıları:
  ![](screenshots/mpu6050-karti.jpg)

## Testler
- `src/shared/simulasyonModelleri.test.ts`: katalog, kütüphane→model eşlemesi, BME280
  varsayılanları, analog birim dönüşümü.
- `src/main/services/SimulasyonModelService.test.ts`: kurulu listesi, manifest yazımı,
  kurulum/kaldırma, geçersiz kimlik reddi.
- `src/shared/kartSimulasyonu.test.ts`: analog sensörün ADC'ye bağlanması, dijital sensörün
  HIGH/LOW davranışı.
- `UnoSimulator.test.ts` (17 test): BME280, BMP280, MPU6050, HMC5883L, QMC5883L ve GPS (TinyGPSPlus) gerçek kütüphane fixture'larıyla; EEPROM okuma/yazma; Wire/I2C taraması (aygıt yokken donmeme + BME280'de 0x76/0x77 bulma); ayrıca önceki testler.
- Canlı doğrulama (v0.4.0): Model Merkezi'nden NTC indirilip A0'a eklendi (kart 25.0 °C gösterdi);
  Kütüphane Yöneticisi'nden `Adafruit BME280 Library` kurulurken "Simülatör modeli de
  indirilsin mi?" penceresi çıktı, "İkisini de kur" denince kütüphane + BusIO + Unified
  Sensor + BME280 modeli kuruldu, panelde "BME280 (I2C)" düğmesi belirdi, bileşen eklenip
  sıcaklık kaydırıcısı 31.5 °C'ye çekildi ve localStorage'a yazıldı. v0.5.0'da beş yeni model eklendi; kütüphane + model kurulumu canlıda ayrıca test edilecek.

## Açık kaynak ve ücretlendirme notu
Buradaki simülasyon modeli katkıları ve belgeleri açık kaynak olarak, ücretsiz paylaşılmak
üzere hazırlanmıştır. **Ücretlendirilemez.** Ücretli bir ürün veya hizmetin parçası
yapılamaz; ücretli erişime kapatılamaz; olduğu gibi ya da değiştirilerek satılamaz.
Projeyi kullanan veya dağıtan kişiler yalnızca gönüllü olarak yardım/bağış isteyebilir.

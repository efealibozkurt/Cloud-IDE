# Kart Simülasyonu — ne yaptım, neden böyle yaptım, nasıl çalışıyor

Bu belge sağ panele eklenen kart simülasyonu çalışmasının notları. Üç adımda ilerledim:
önce Arduino Uno (v0.2.0), sonra ESP32 DevKit (v0.2.1), en son Deneyap Mini v2 (v0.2.2).
Kod tarafında ortak bir "kart tanımı" ve SVG çizimi var; kartın motoru farklıysa (Uno'da
gerçek AVR, diğerlerinde görsel test) panel aynı yerde duruyor, sadece davranış değişiyor.

## Neden böyle bir şey yaptım

Arduino IDE'de bir kodu yazarken pinlerin kartın neresinde olduğunu, hangi pinin kullanıldığını
ve bir butona basınca LED'in yanıp yanmadığını görmek için sürekli karta bakmak ya da seri
monitörde çıktı aramak gerekiyor. Bu yüzden sağ panelde kartın kendisi dursun, pinlerine
tıklayıp bileşen eklenebilsin, simülasyon başlayınca da hangi pinin canlı olduğu, hangi hattın
veri taşıdığı gözüksün istedim.

İlk hedef şuydu: kullanıcı bir pine buton, LED ya da röle bağlar; "Başlat"a basar; butona
bastığında kodun tepkisi kartın üzerinde görünür. Bunu yaparken iki farklı ihtiyaç çıktı:

1. **Uno gibi AVR kartlarda kodu gerçekten çalıştırmak.** Derlenmiş Intel HEX'i ATmega328P
   gibi yorumlayan bir motora vermek gerekiyordu; bu yüzden `avr8js` kullandım.
2. **ESP32 ve Deneyap'ta firmware emülasyonu.** ESP32'nin Xtensa çekirdeği, Wi-Fi/Bluetooth
   yığını ve RTOS'u tarayıcı içinde çalıştırmak ayrı bir proje (QEMU/Renode seviyesi iş).
   Sahte bir "çalışıyor" hissi vermek yerine bu kartlarda pin/bileşen testini görsel olarak
   yaptım ve panelde bunun firmware çalıştırmadığını açıkça yazdım.

## Arduino Uno (v0.2.0) — gerçek AVR simülasyonu

### Başlat'a basınca ne oluyor?
1. Açık sketch'in sekmeleri diske kaydediliyor (`saveAllTabs`).
2. Ana süreçte `arduino-cli compile` sessizce çalıştırılıyor. Bunun için ayrı bir IPC ucu
   ekledim: `arduinoCli:compileHex` → `ArduinoCliService.simulasyonHex()`. Geçici bir klasöre
   derliyor, çıkan `.hex` dosyasını okuyup geri veriyor ve klasörü siliyor. Normal derleme
   gibi Çıktı panelini açmıyor; hata olursa panelde hata kutusunda gösteriliyor.
3. Hex metni `intelHexCoz()` ile 64 KB'lık bir programa çevriliyor. Kendi küçük çözücümü
   yazdım; tip 00/01/02/04 kayıtlarını okuyor, sağlama toplamı tutmayan satırı atlıyor.
4. `UnoSimulator` sınıfı `CPU` (ATmega328P, 16 MHz), `timer0/1/2`, `USART0` ve B/C/D
   portlarını kuruyor. CPU'nun program belleğine hex baytları yazılıyor.
5. Simülasyon döngüsü `requestAnimationFrame` içinde çalışıyor. Her karede geçen süreye göre
   çevrim bütçesi hesaplanıyor (16 MHz = 16.000 çevrim/ms), tek seferde en fazla 50 ms'lik
   çevrim işleniyor ve kare başına ~12 ms'lik bir süre sınırı var; böylece yoğun kodda arayüz
   donmuyor, simülasyon sadece yavaşlıyor.
6. Pin durumları `pinOku` ile port durumundan okunuyor: çıkış HIGH/LOW, giriş ya da giriş
   pull-up. LED parlaklığı son birkaç örneklemeye göre yumuşatılıyor; PWM'de timer pinin
   seviyesini hızlı değiştirdiği için ortalama bir parlaklık çıkıyor (bu yüzden yaklaşık).

### Pin eşlemesi
`UNO_PIN_ESLESMESI` tablosu var: D0–D7 → PORTD0–7, D8–D13 → PORTB0–5, A0–A5 → PORTC0–5.
Pinler `kartSimulasyonu.ts` içindeki `UNO_PIN_KONUMLARI` ile SVG üzerinde x/y alıyor.

### Butonlar
Buton eklenince iki türlü bağlanabiliyor:
- **GND (varsayılan):** boşta yüksek (INPUT_PULLUP), basılınca düşük. `setPin(bit, false)`.
- **VCC:** boşta düşük (harici pull-down), basılınca yüksek.

Butonu basılı tutmak `pointerdown` ile `basiliIdler` kümesine ekliyor; `girisSeviyeleri()`
tüm pinler için dış seviyeyi hesaplıyor ve `sim.setPinLevels()` değişenleri AVR portuna
yazıyor. Parmağı kaldırınca eski seviyeye dönüyor. Klavyeden Space/Enter da çalışıyor.

### LED, röle, TX/RX
LED, bağlı olduğu pinin parlaklığını gösteriyor; röle parlaklık %50'yi geçince "ÇEKTI" oluyor.
Kartın üzerinde ayrıca Uno'nun kendi göstergeleri var: **L** (D13), **TX** ve **RX**.
TX göstergesi `AVRUSART.onByteTransmit` sayacı her arttığında ~90 ms yanıp sönüyor; yani
`Serial.println` çağrıları gerçekten görünüyor. RX tarafı şimdilik sadece çizim (seri porta
dışarıdan veri gönderme arayüzü yok).

### Sınırlar
- `analogRead`/ADC bağlanmadı; analog pinler dijital pin gibi kullanılabiliyor.
- I2C/SPI ekran, sensör, servo gibi kütüphane modelleri yok. Kod bu kütüphaneleri çağırırsa
  derleme geçer, simülasyonda ilgili çevresel birimler sessiz kalır.
- `delay()` gerçek çevrimlerle çalışıyor (bloklayan döngü); uzun `delay` simülasyonu yavaşlatır.
- Pencere arka planda kalırsa tarayıcı `requestAnimationFrame` çağrılarını durdurabiliyor;
  bu durumda simülasyon duraklar, pencere öne gelince kaldığı yerden devam eder. Canlı testte
  bunu bir kez gördüm, hata değil Chromium'un arka plan davranışı.

## ESP32 DevKit (v0.2.1) — görsel pin testi

ESP32'de gerçek firmware çalıştırmadığımız için buradaki "simülasyon" bir pin/bileşen testi.
Amaç yine aynı: kartı gör, pine bir şey bağla, butona bas, pinin seviyesini gör.

- Kart görünümünde **28 GPIO** var. GPIO6–11 flash pinleri olduğu için başlıkta gösterilmiyor;
  zaten çoğu DevKit kartında dışarı çıkarılmaz. Pinler iki yanda 14'erli sırada.
- **Başlat** derleme yapmıyor, doğrudan testi açıyor.
- Bir pini tıklayınca önce seçiliyor; test açıkken buton bağlı olmayan pinlerde her tıklama
  çıkış seviyesini HIGH/LOW arasında değiştiriyor. Buton bağlı pinlerde seviyeyi buton
  belirliyor (GND/VCC). LED ve röle, bağlı oldukları pinin o anki seviyesini gösteriyor.
- **GPIO2** kart üstündeki mavi LED olarak çizildi (çoğu DevKit'te dahili LED).
- Kodda kullanılan pinler yine turuncu çerçeveli. `pinOzetiCikar` sayesinde ESP32'nin kendi
  pin profili kullanılıyor; ayrıca kaynak metninde `GPIOxx` geçen pinler de taranıyor.
- UART/I2C/SPI veri yolu pinleri kodda kullanılıyorsa test sırasında etraflarında nabız gibi
  yanıp sönen bir halka çıkıyor.

Neden gerçek simülasyon yok? ESP32'nin çift çekirdekli Xtensa işlemcisi, Wi-Fi/BT yığını,
FreeRTOS zamanlayıcısı ve periferikleri tarayıcıda tekrar yazmak çok büyük bir iş. Wokwi gibi
platformlar bunu ayrı servislerle çözüyor. Bu yüzden burada bilerek "görsel pin testi" dedim;
gerçek kod davranışı için Wokwi veya fiziksel kart daha doğru.

## Deneyap Mini v2 (v0.2.2) — görsel pin testi

Deneyap Mini v2, ESP32-S2 tabanlı bir kart. Pin adları ESP32 gibi `GPIOx` değil, Deneyap'ın
kendi adlandırmasıyla geliyor: **D0–D14** ve **A0–A7**. Pin haritasını uydurmamak için resmi
`deneyapkart/deneyapkart-arduino-core` deposundaki `variants/deneyapminiv2/pins_arduino.h`
dosyasına baktım:

- D0 = GPIO44 (RX), D1 = GPIO43 (TX), D2 = 42, D3 = 41, D4 = 40 (MOSI), D5 = 39 (MISO),
  D6 = 38 (SCK), D7 = 37 (SCL), D8 = 36 (SDA), D9 = 26, D10 = 21 (SS), D11 = 18 (DAC1),
  D12 = 17 (DAC0), D13 = 0 (GPKEY), D14 = 33 (dahili RGB LED).
- A0 = 7, A1 = 8, A2 = 9, A3 = 10, A4 = 11, A5 = 12, A6 = 13, A7 = 16.
  Burada küçük bir tuzak vardı: A6'dan sonra A7 16'ya atlıyor, 14 ve 15 yok. İlk denemede
  düz sırayla (7+n) yazmıştım, testte yakalandı; listeden okumak gerekiyor.

Kodda `GPKEY`, `RGB_BUILTIN`, `LED_BUILTIN`, `TX/RX`, `SDA/SCL`, `MOSI/MISO/SCK` gibi takma
adlar kullanılabiliyor. Deneyap için `pinOzetiCikar`'a kart kimliği olmadan bu adlar sayıya
çözülemediğinden kaynak metninde bu adları ve D/A etiketlerini tarayan küçük bir yardımcı
(`koddaKullanilanPinler`) ekledim. Böylece `digitalWrite(RGB_BUILTIN, HIGH)` yazan kodda
D14, `digitalRead(GPKEY)` yazan kodda D13 turuncu çerçeveye giriyor.

Görsel test ESP32'deki gibi: **Başlat** testi açar, pin tıklanınca çıkış HIGH/LOW olur,
butona basılı tutulunca giriş değişir, LED ve röle bağlı pini izler. Kart üstünde RGB LED
(D14/GPIO33) ve GPKEY (D13/GPIO0) çizimi var. GPIO numaraları ESP32-S2 olduğu için ESP32
DevKit ile aynı değil; onun için ayrı tanım kullandım.

## Ortak arayüz ve dosyalar

- `src/shared/kartSimulasyonu.ts` — kart tanımları (Uno, ESP32, Deneyap), pin koordinatları,
  bileşen ekleme kuralları (en fazla 8, aynı türe aynı pinde bir kez), `girisSeviyeleri()`,
  `koddaKullanilanPinler()`.
- `src/shared/avrHex.ts` — Intel HEX çözücü (sağlama toplamı kontrolü ile).
- `src/renderer/src/components/simulation/UnoSimulator.ts` — avr8js ile ATmega328P motoru.
- `src/renderer/src/components/simulation/KartCizimi.tsx` — SVG kartlar, pinler, kablolar,
  LED/buton/röle kartları. Kart başına ayrı çizim (`UnoKarti`, `Esp32Karti`, `DeneyapKarti`).
- `src/renderer/src/components/simulation/KartSimulasyonuPanel.tsx` — panel, durum yönetimi,
  simülasyon döngüsü, localStorage.
- `src/main/services/ArduinoCliService.ts` → `simulasyonHex()`, `src/main/ipc/arduinoCliIpc.ts`
  → `compileHex` kanalı, `src/preload/index.ts` → API.
- `src/renderer/src/components/layout/SagPanel.tsx` — sağ panel sekmeleri (`seri`, `kart`, `ai`).
  `kart` sekmesi sadece desteklenen kart seçiliyken görünür. `App.tsx` desteklenen kart
  seçilince paneli otomatik açar; üst çubukta "Kart" düğmesi aç/kapat için duruyor.
- Bileşen bağlantıları tarayıcıda `cloud_ide_sim_bilesen_uno`, `..._esp32`,
  `..._deneyap-mini-v2` anahtarlarıyla saklanıyor; sayfayı kapatıp açınca kaybolmuyor.

## Testler

- `src/shared/kartSimulasyonu.test.ts`: FQBN eşleşmeleri, Uno/ESP32/Deneyap pin listeleri ve
  koordinatları, bileşen sınırı/etiketleri, giriş seviyeleri (GND/VCC), Deneyap takma ad
  taraması, kart yerleşimi.
- `src/shared/avrHex.test.ts`: veri kaydı, genişletilmiş adres (tip 04), bozuk sağlama toplamı.
- `src/renderer/src/components/simulation/UnoSimulator.test.ts`: `blink.uno.hex` fixture'ı ile
  gerçek AVR çalıştırma; D2 yüksekken D13 düşük, butona basınca yüksek, bırakınca düşük.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` Fedora'da koşuyorum.
- Elle doğrulama: uygulamayı Xvfb/X11 üzerinde açıp CDP ile tıklamaları yaptım; Uno için
  arduino-cli ile gerçek derleme + avr8js, ESP32/Deneyap için pin tıklama/buton basma ve
  ekran görüntüleri. (Ekran görüntülerinde kişisel bilgi yok.)

## Bilinen sınırlar / notlar

- Uno dışındaki kartlarda firmware çalıştırılmaz; bunu arayüzdeki açıklama da yazıyor.
- Uno'da ADC, I2C/SPI cihaz modelleri yok; PWM parlaklığı örnekleme ortalaması.
- Pencere gizlenince rAF duraklayabilir; simülasyon pencere öne gelince devam eder.
- Kodda kullanılan pin taraması sezgisel: yorumları çıkarıyor, tanımlı pin adlarına ve Deneyap
  takma adlarına bakıyor; makro aritmetiği gibi karmaşık durumları çözmüyor.

## Sürüm notları

- **v0.2.0 — Arduino Uno:** gerçek AVR simülasyonu; avr8js bağımlılığı (MIT), `compileHex` IPC,
  LED/buton/röle bileşenleri, L/TX/RX göstergeleri, pin vurguları.
- **v0.2.1 — ESP32 DevKit:** 28 GPIO görünümü, görsel pin testi, GPIO2 LED, veri yolu nabzı,
  kart tanımına `motor`/`bilesenBaslangici` alanları.
- **v0.2.2 — Deneyap Mini v2:** D0–D14 ve A0–A7 pinleri, GPKEY/RGB takma adları, görsel test,
  kırmızı Deneyap kart çizimi, kaynak metninden pin kullanımı taraması.

## Ekran görüntüleri

- Arduino Uno (D2 butonu basılı, D13 LED ve D8 röle): ![](screenshots/kart-simulasyonu-uno.jpg)
- ESP32 DevKit (görsel pin testi): ![](screenshots/kart-simulasyonu-esp32.jpg)
- Deneyap Mini v2 (görsel pin testi): ![](screenshots/kart-simulasyonu-deneyap.jpg)

## Açık kaynak ve ücretlendirme notu

Buradaki kart simülasyonu katkıları ve belgeleri açık kaynak olarak, ücretsiz paylaşılmak üzere
hazırlanmıştır. **Ücretlendirilemez.** Ücretli bir ürün veya hizmetin parçası yapılamaz;
ücretli erişime kapatılamaz; olduğu gibi ya da değiştirilerek satılamaz. Projeyi kullanan veya
dağıtan kişiler yalnızca gönüllü olarak yardım/bağış isteyebilir. Bağış veya destek talebi,
yazılımın ücretsiz ve açık kalması şartıyla yapılabilir.

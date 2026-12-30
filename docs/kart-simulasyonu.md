# Kart Simülasyonu — ne yaptım, neden böyle yaptım, nasıl çalışıyor

Bu belge sağ panele eklenen kart simülasyonu çalışmasının notları. Sıra şöyle ilerledi:
önce Arduino Uno (v0.2.0), sonra ESP32 DevKit (v0.2.1), en son Deneyap Mini v2 (v0.2.2).
Not: Dal, upstream `main` (paket sürümü **1.9.1**) tabanına birleştirildi; aşağıdaki
v0.2.x–v0.5.x numaraları simülasyon özelliğinin kendi kilometre taşlarıdır, uygulama
paket sürümü 1.9.1'dir.

Ardından kullanıcı isteğiyle asıl odak Arduino Uno'ya döndü ve Uno tarafı v0.3.0'da
tamamlandı: 10 bileşen, gerçek kütüphaneler (Serial, Servo, LiquidCrystal, tone, pulseIn,
ADC, PWM), seri monitör ve bileşen pin atama editörü. ESP32 ve Deneyap görsel test olarak
duruyor; onlara v0.3.0'da küçük bir "basit kural motoru" eklendi (buton → LED/röle).

Kod tarafında ortak bir "kart tanımı" ve SVG çizimi var; kartın motoru farklıysa (Uno'da
gerçek AVR, diğerlerinde görsel test) panel aynı yerde duruyor, sadece davranış değişiyor.

**v0.4.0 eki — indirilebilir modeller:** Kullanıcı "kütüphane eklerken simülatör modeli de
indirilsin mi?" diye sorulmasını ve modellerin sağ panelden eklenebilmesini istedi. Bunun
için model kataloğu, Model Ekle / Simülatör Model Merkezi, kütüphane kurulumuyla ortak onay
akışı ve gerçek I2C BME280 modeli eklendi. Ayrıntılı belge:
[`simulasyon-modelleri.md`](simulasyon-modelleri.md).

## Neden böyle bir şey yaptım

Arduino IDE'de bir kodu yazarken pinlerin kartın neresinde olduğunu, hangi pinin kullanıldığını
ve bir butona basınca LED'in yanıp yanmadığını görmek için sürekli karta bakmak ya da seri
monitörde çıktı aramak gerekiyor. Bu yüzden sağ panelde kartın kendisi dursun, pinlerine
tıklayıp bileşen eklenebilsin, simülasyon başlayınca da hangi pinin canlı olduğu, hangi hattın
veri taşıdığı ve kodun ne yazdırdığı aynı yerde görünsün istedim.

İlk hedef şuydu: kullanıcı bir pine buton, LED ya da röle bağlar; "Başlat"a basar; butona
bastığında kodun tepkisi kartın üzerinde görünür. Bunu yaparken iki farklı ihtiyaç çıktı:

1. **Uno gibi AVR kartlarda kodu gerçekten çalıştırmak.** Derlenmiş Intel HEX'i ATmega328P
   gibi yorumlayan bir motora vermek gerekiyordu; bu yüzden `avr8js` kullandım.
2. **ESP32 ve Deneyap'ta firmware emülasyonu.** ESP32'nin Xtensa çekirdeği, Wi-Fi/Bluetooth
   yığını ve RTOS'u tarayıcı içinde çalıştırmak ayrı bir proje (QEMU/Renode seviyesi iş).
   Sahte bir "çalışıyor" hissi vermek yerine bu kartlarda pin/bileşen testini görsel olarak
   yaptım ve panelde bunun firmware çalıştırmadığını açıkça yazdım.

Ardından kullanıcı "ilk proje Arduino idi; Arduino projelerinde ve seri portta çıkan
sorunları araştır, Uno'yu tam detaylı ve tam kütüphanelerle çalıştır" dedi. Araştırmanın
özeti ayrı belgede: [`arduino-arastirma.md`](arduino-arastirma.md). Oradaki bulgular
doğrultusunda Uno tarafında eksik olan analog giriş, gerçek kütüphaneler, seri haberleşme ve
bileşen çeşitliliği tamamlandı.

## Arduino Uno (v0.3.0) — tam destek

### Başlat'a basınca ne oluyor?
1. Açık sketch'in sekmeleri diske kaydediliyor (`saveAllTabs`).
2. Ana süreçte `arduino-cli compile` sessizce çalıştırılıyor. Bunun için ayrı bir IPC ucu
   var: `arduinoCli:compileHex` → `ArduinoCliService.simulasyonHex()`. Geçici bir klasöre
   derliyor, çıkan `.hex` dosyasını okuyup geri veriyor ve klasörü siliyor. Normal derleme
   gibi Çıktı panelini açmıyor; hata olursa panelde hata kutusunda gösteriliyor.
   `Servo.h`, `LiquidCrystal.h` gibi kullanıcı kütüphaneleri uygulamanın kütüphane yöneticisiyle
   kurulmuş olmalı; eksikse derleme hatası panelde görünür. `LiquidCrystal.h` başlığı
   bilinen başlıklar tablosuna eklendi ki "eksik kütüphane" önerisi doğru paketi bulsun.
3. Hex metni `intelHexCoz()` ile programa çevriliyor. Kendi küçük çözücüm tip 00/01/02/04
   kayıtlarını okuyor, sağlama toplamı tutmayan satırı atlıyor.
4. `UnoSimulator` sınıfı `CPU` (ATmega328P, 16 MHz), `timer0/1/2`, `AVRUSART` (USART0),
   `AVRADC` ve B/C/D portlarını kuruyor. CPU'nun program belleğine hex baytları yazılıyor.
5. Simülasyon döngüsü `requestAnimationFrame` içinde çalışıyor. Her karede geçen süreye göre
   çevrim bütçesi hesaplanıyor (16 MHz = 16.000 çevrim/ms), tek seferde en fazla 50 ms'lik
   çevrim işleniyor ve kare başına ~12 ms'lik bir süre sınırı var; böylece yoğun kodda arayüz
   donmuyor, simülasyon sadece yavaşlıyor.
6. Pin durumları port durumundan okunuyor: çıkış HIGH/LOW, giriş ya da giriş pull-up. LED
   parlaklığı son birkaç örneklemeye göre yumuşatılıyor; PWM'de timer pinin seviyesini hızlı
   değiştirdiği için ortalama bir parlaklık çıkıyor (bu yüzden yaklaşık).
7. Seri porttan gelen baytlar her karede toplanıp 40 ms'de bir arayüzdeki seri monitöre
   aktarılıyor.

### Pin eşlemesi
`UNO_PIN_ESLESMESI` tablosu var: D0–D7 → PORTD0–7, D8–D13 → PORTB0–5, A0–A5 → PORTC0–5.
Pinler `kartSimulasyonu.ts` içindeki `UNO_PIN_KONUMLARI` ile SVG üzerinde x/y alıyor.
A0–A5 hem dijital pin olarak kullanılabiliyor hem de ADC kanalına (0–5) bağlı.

### 10 bileşen

| Bileşen | Pin(ler) | Simülasyonda ne yapıyor? |
|---|---|---|
| **LED** | 1 pin | Pin yüksekken yanar; PWM'de parlaklık yaklaşık ölçülür. |
| **Buton** | 1 pin | GND (`INPUT_PULLUP`, basınca LOW) veya VCC (basınca HIGH); kart üstünden değiştirilebilir. |
| **Röle** | 1 pin | Pin yüksekken "ÇEKTİ · kontak kapalı", değilse "BIRAKTI". |
| **Buzzer** | 1 pin | `digitalWrite(HIGH)` aktif buzzer gibi "Çalıyor"; `tone()` ile sürülürse ölçülen frekansı Hz olarak gösterir. |
| **Potansiyometre** | A0–A5 | %0–100 kaydırıcı; 0–5 V'a çevrilip `analogRead()` sonucunu değiştirir. |
| **LDR** | A0–A5 | Işık seviyesi %0–100; yine analog kanala voltaj olarak gider. |
| **Servo SG90** | 1 pin | `Servo.attach()` + `write()` nabız genişliğini ölçüp açıyı (0–180°) gösterir. |
| **RGB LED** | R, G, B (PWM) | Üç pinin PWM parlaklığından renk karışımı hesaplanır; pinler değiştirilebilir. |
| **HC-SR04** | TRIG + ECHO | Mesafe kaydırıcısı (2–400 cm); TRIG darbesine ECHO yanıtı üretilir, `pulseIn()` okur. |
| **LCD 16×2** | RS, E, D4–D7 (6 pin) | `LiquidCrystal` 4 bit init komutlarını ve DDRAM yazımlarını taklit eder; iki satır panelde görünür. |

- **Bileşen sınırı 12** (önceki sürümde 8'di). Çok pinli bileşenlerden aynı türden bir tane
  eklenebilir. Potansiyometre/LDR yalnız A0–A5'e bağlanır; dijital pine eklenmek istenirse
  panel uyarı verir.
- **Pin atama editörü:** Çok pinli bileşenlerin (RGB LED, HC-SR04, LCD) rollerine göre
  pinleri panelin üstündeki "Bileşen pinleri" bölümünden değiştirilebilir. Varsayılanlar:
  RGB LED R=D9/G=D10/B=D11, HC-SR04 TRIG=D9/ECHO=D10, LCD RS=D12/E=D11/D4=D5/D5=D4/D6=D3/D7=D2.
  Kullanıcı kendi devresine göre pinleri değiştirince simülatör çevresel ayarları tazeler.
- **Kaydırıcılar:** potansiyometre, LDR ve HC-SR04 değerleri kartın içinde HTML range
  girdisiyle değiştirilir (SVG içinde `foreignObject`); değerler localStorage'a kaydedilir.
- **Kablolar:** her bileşenin her rolü için ayrı kablo çizilir; pinler tıklanarak seçilir,
  kodda kullanılan pinler turuncu çerçeveli kalır.

### Seri Monitör (simülasyon)

- Panelin altında sabit duran bir bölüm var (Uno seçiliyken): yeşil zeminli çıktı alanı,
  metin girişi, **Gönder** ve **Temizle** düğmeleri.
- Çıktı `AVRUSART.onByteTransmit` üzerinden yakalanır; `Serial.print/println` ne yazarsa
  aynen görünür (`\r\n` korunur). 20.000 karakterde eski kısım kırpılır.
- Girişte yazılan metin sonuna `\n` eklenerek `AVRUSART.writeByte` ile AVR'ye gönderilir; kod
  `Serial.available()` / `Serial.read()` ile okur. USART gerçekten meşgulse sıradaki bayt
  bekletilir, bayt başına UBRR'a göre zaman harcanır.
- Baud hızı koddaki `Serial.begin()` değerinden okunur. avr8js bazı hızlarda (ör. 9600 için
  9615) yuvarlanmış değer döndürdüğü için `baudHizi()` standart hıza (%3 toleransla) yuvarlar;
  panelde `9600 baud · TX ... · RX ...` olarak görünür. `Serial.begin` çağrılmadıysa
  "Serial.begin bekleniyor" yazar.
- **D0/D1 uyarısı:** bir bileşen D0 veya D1'e bağlanırsa panelde gerçek kartta USB seri
  portuyla paylaşıldığı ve yükleme sırasında sökülmesi gerektiği yazar.

### Gerçek kütüphanelerle doğrulama

Aşağıdaki sketch'ler `arduino-cli` (Arduino AVR core 1.8.8) ile gerçekten derlendi; çıkan
HEX'ler test fixture'ı olarak eklendi ve `UnoSimulator` üzerinde çalıştırıldı:

| Fixture | Ne kullanıyor? | Testte ne doğrulanıyor? |
|---|---|---|
| `blink.uno.hex` | Arduino çekirdek (`pinMode`, `digitalRead/Write`) | D2 butonu → D13 LED |
| `serial.uno.hex` | `Serial` (9600) | "HAZIR" çıktısı; gönderilen 'A' için "GELEN:A"; RX sayacı |
| `analog.uno.hex` | `analogRead(A0)` | 2.5 V → ~512, 5 V → ~1023 |
| `servo.uno.hex` | `#include <Servo.h>` | `attach(9); write(90)` sonrası D9 nabzı ~90° |
| `buzzer.uno.hex` | `tone(8, 440)` | Buzzer çalıyor, frekans ~440 Hz |
| `hcsr04.uno.hex` | `pulseIn()` + HC-SR04 modeli | 100 cm ayarında ~100 cm okunuyor |
| `lcd.uno.hex` | `#include <LiquidCrystal.h>` | 4 bit init + "Merhaba" / "Dunya 123" satırları |

Servo ve LiquidCrystal kütüphaneleri testlerin derlendiği ortamda kurulu olmalı. Proje
kaynağında `docs/ornek-uno-tam-demo.ino` adlı tam demo sketch'i var; canlı testte bu sketch
10 bileşenle (buton D2, LED D13, röle D8, buzzer D7, servo D9, RGB D5/D6/D3, pot A0, LDR A1,
HC-SR04 D4/A5, LCD D10/D11/D12/A2/A3/A4) çalıştırıldı: butona basınca LED/röle/buzzer
tepki verdi, pot kaydırılınca servo ve RGB kırmızısı, LDR kaydırılınca RGB yeşili değişti,
HC-SR04 mesafesi LCD'ye yazıldı, seri monitöre "HAZIR", periyodik `BUTON/POT` satırları
geldi ve gönderilen "Merhaba" harf harf `GELEN:M`, `GELEN:e`… olarak yankılandı.

### Sınırlar (Uno)

- **Desteklenen çevre birimler:** dijital/analog pinler, USART (Serial), ADC, Timer0/1/2
  üzerinden `delay`/`millis`, Servo, LiquidCrystal (paralel 4 bit), `tone`/`noTone`,
  `pulseIn`/HC-SR04 ve PWM çıkışı (yaklaşık parlaklık).
- **Olmayanlar:** SPI (SD/LoRa/MAX6675), SoftwareSerial, OLED SSD1306, I2C LCD (PCF8574),
  DHT22, DS18B20/OneWire, NeoPixel (zaman kritik bit-bang), Wi-Fi/Ethernet. Kaynakta
  bunlardan biri kullanılıyorsa panelde "desteklenmeyen özellik" uyarısı çıkar.
- **v0.5.1 ile eklenenler:** `EEPROM.h` (1024 baytlık EEPROM modeli), `Wire.h` / I2C taraması
  (aygıt yokken NACK ile donmadan biter), `analogRead` (ADC) — bunlar artık desteklenir.
- LCD'de CGRAM özel karakterleri saklanmaz; yazdırılabilir ASCII ve `°` gösterilir. 64
  baytlık gerçek seri alma tamponu taşması ve DTR otomatik reset gecikmesi ayrıca taklit
  edilmez (Başlat temiz reset sayılır).
- Timer çakışmaları gerçek karttaki gibidir: `Servo` Timer1'i (D9/D10 PWM), `tone()` Timer2'yi
  (D3/D11 PWM) kullanır; kod bu pinlerde PWM bekliyorsa parlaklık bozulur.
- `delay()` gerçek çevrimlerle çalışıyor (bloklayan döngü); uzun `delay` simülasyonu yavaşlatır.
- Pencere arka planda kalırsa tarayıcı `requestAnimationFrame` çağrılarını durdurabiliyor;
  bu durumda simülasyon duraklar, pencere öne gelince kaldığı yerden devam eder.

## İndirilebilir modeller (v0.4.0)

- Sağ panelde **Model Ekle** düğmesi **Simülatör Model Merkezi**'ni açar. Katalogda **18 model** var: 7 analog sensör (NTC sıcaklık, MQ-2 gaz, toprak nemi, yağmur,
  ses, FSR kuvvet, flex esneme), 5 dijital sensör (alev, IR engel, Hall, titreşim, eğim
  anahtarı), I2C **BME280 / BMP280 / MPU6050 / HMC5883L / QMC5883L** ve UART **GPS (NEO-6M)**.
- Kurulan model panelde bileşen düğmesi olarak çıkar; analog model A0–A5'e kaydırıcıyla
  voltaj verir, dijital model karta tıklanınca HIGH/LOW olur, BME280 üç kaydırıcıyla
  sıcaklık/nem/basınç üretir.
- **Kütüphane kurarken model sorusu:** Kütüphane Yöneticisi, Modül Ekle, derleme hatasındaki
  eksik kütüphane önerisi ve şablon sihirbazı ortak `SimulasyonModelContext` akışını kullanır.
  Kütüphaneye bağlı model henüz kurulu değilse "İkisini de kur / Yalnız kütüphane / Vazgeç"
  penceresi açılır. "İkisini de kur" kütüphaneyi (bağımlılıklarıyla) ve modeli birlikte kurar.
- **Gerçek kütüphanelerle çalışan sanal aygıtlar:** `UnoSimulator` artık `AVRTWI` kullanıyor;
  `I2CVeriyolu`, `Bme280Cihazi` (BME280/BMP280), `Mpu6050Cihazi`, `Hmc5883lCihazi`,
  `Qmc5883lCihazi` ve GPS NMEA üretici ile gerçek `Adafruit BME280`, `Adafruit BMP280`,
  `Adafruit MPU6050`, `Adafruit HMC5883 Unified`, `QMC5883LCompass` ve `TinyGPSPlus`
  kütüphaneleri simülasyonda anlamlı değer okur.
- Model kurulumları kullanıcı verisinde `simulasyon-modelleri/kurulu.json` ve
  `simulasyon-modelleri/<id>.json` olarak tutulur. Katalog şimdilik uygulamayla gömülüdür;
  uzak katalog altyapısı aynı `list/install/uninstall` arayüzüyle sonradan eklenebilir.
- Kütüphane–model eşlemeleri: `Adafruit BME280 Library` ↔ `bme280`, `Adafruit BMP280 Library` ↔ `bmp280`, `Adafruit MPU6050` ↔ `mpu6050`, `Adafruit HMC5883 Unified` ↔ `hmc5883l`, `QMC5883LCompass` ↔ `qmc5883l`, `TinyGPSPlus` ↔ `gps-neo6m`. DHT22/DS18B20 gibi tek hat zamanlamalı modeller henüz katalogda yoktur.
- Ayrıntılar, model ekleme rehberi ve sınırlar: [`simulasyon-modelleri.md`](simulasyon-modelleri.md).

## STM32F407 — ST-Link ile programlama + görsel kart (v0.6.4)

ST-Link V2'ye bağlı STM32F405/407 hedefi **STM32F407 olarak kullan** ile Generic F4
(`GenF4`, `pnum=BLACK_F407VG`) kartına ve `stlink` portuna bağlanır. STM32duino çekirdeğiyle
derlenir, ST-Link üzerinden `st-flash` ile yüklenir; görsel simülasyon kartı 82 GPIO
(PA0–PH1) ve LED/buton/röle/buzzer içerir. Ayrıntılı rehber: [`stm32-f407.md`](stm32-f407.md).

## USB cihaz tanıma — ST-Link V2 ve programlayıcılar (v0.6.2 → v0.6.3)

Seri port oluşturmayan USB programlayıcı/debugger'lar (ST-Link V2, J-Link, CMSIS-DAP,
USBasp vb.) USB VID/PID ile tanınır ve üst şeritte adları, türleri ve USB yolları
gösterilir. ST-Link için ayrıca **hedef MCU ve Cortex çekirdeği** `st-info --probe` ile
okunur (v0.6.3). Ayrıntılı rehber: [`usb-tanima.md`](usb-tanima.md).

## Arduino Mega 2560 — kart tanıma ve görsel pin testi (v0.6.0)

> Ayrıntılı rehber (kart tanıma, donanım özellikleri, iki butonlu örnek, sınırlar): [`mega-2560.md`](mega-2560.md)

Mega 2560 eklendi; hem bootloader imzasıyla tanıma hem de sağ panelde görsel pin testi var.

### Kart tanıma (bootloader imzası)
- Klon Mega'larda USB köprüsü CH340 olduğu için `arduino-cli` kartı tanıyamaz
  (`matching_boards` boş). Bu yüzden `ArduinoCliService.probeBoard(port)` avrdude ile
  **yalnız imza okur** (yazma yapmaz): `avrdude -c wiring -p m2560 -P <port> -b 115200
  -U signature:r:<geçici>:h`.
- Okunan imza `src/shared/kartImza.ts` içinde eşlenir:
  - `1e 98 01` → **Arduino Mega 2560** (`arduino:avr:mega`, ATmega2560)
  - `1e 97 03` → Arduino Mega 1280 (`arduino:avr:mega`, ATmega1280)
- Yoklama yalnız üst çubuktaki **Kartı tanı** düğmesine (USB ikonu) basılınca çalışır: imza
  okumak kartı yeniden başlattığı için açılışta ya da kart takılınca kendiliğinden yapılmaz.
  Yoklama yükleme ile aynı kilidi kullanır; açık seri monitör geçici olarak kapatılıp geri açılır.
  Bulunan kart seçilenden farklıysa **Bu kartı kullan** düğmeli şerit çıkar.
- Port USB kimliğiyle bilinen bir kart değilse ve imza da okunamazsa eski davranış korunur:
  USB çipi (ör. CH340) açıklamasıyla bilgi şeridi gösterilir.

### Kart tanımı ve özellikler
- FQBN: `arduino:avr:mega` (`megaADK` da eşleşir); kart adı **Arduino Mega 2560**.
- **70 pin:** D0–D53 (54 dijital) + A0–A15 (16 analog). Pin özellikleri `pinHaritasi.ts`
  Mega profiline göre: UART D0/D1 ve D14–D19, I2C D20 (SDA)/D21 (SCL), SPI D50–D53
  (MISO/MOSI/SCK/SS), PWM D2–D13 ve D44–D46, kesme D2/D3/D18–D21.
- **Donanım:** ATmega2560, 16 MHz, 256 KB Flash, 8 KB SRAM, 4 KB EEPROM, 4 UART, 15 PWM,
  USB-B, DC giriş 7–12 V veya USB 5 V.
- **Görsel pin testi:** `motor: 'gorsel'`. Bileşenler: **LED, buton, röle, buzzer** (Mega'ya
  özel 4'lü set). Pin tıklanınca çıkış HIGH/LOW olur; buton GND/VCC; LED/röle/buzzer pin
  seviyesini izler; koddaki basit `digitalRead`/`digitalWrite` kuralları uygulanır.
- **Sınır:** Mega 2560 için gerçek AVR firmware emülasyonu yoktur (avr8js'in Mega 2560
  zamanlayıcı/USART/ADC yapılandırmaları bu sürümde eklenmedi). Analog sensör, servo, LCD,
  HC-SR04, I2C/SPI modelleri ve `Model Ekle` modelleri şimdilik yalnız Uno simülasyonunda
  çalışır; Mega'da gerçek kart veya Uno simülasyonu kullanılmalıdır.
- Derleme, yükleme ve Seri Monitör Mega 2560 için normal `arduino-cli` yoluyla çalışır
  (kart paketi kuruluysa) ve pin denetimi Mega profilini kullanır.

### İki butonlu test: anlık + mandallı (v0.6.1)
- Buton kartına **ANLIK ↔ MANDAL** seçeneği eklendi (kart üstündeki küçük düğme).
  - **ANLIK:** basılı tutunca giriş aktif (GND'de LOW), bırakınca geri döner.
  - **MANDAL:** her basıp bırakmada aç/kapa; bırakınca aktif kalmaya devam eder, tekrar
    basınca kapanır (görsel pin testinde yazılım durumunu temsil eder).
- Basit kural motoru artık `else`'siz `if (digitalRead(...)) digitalWrite(...)` kalıplarını da
  doğru işler: kurallarda yazılan çıkış pinleri önce LOW kabul edilir; bir kural HIGH yazarsa
  yükselir. Böylece iki buton aynı çıkışı (ör. röle D8) HIGH'a çekebilir.
- Örnek sketch: `docs/ornek-mega-buton-testi.ino`.
  - D2 anlık buton → basılı tut: röle **ÇEKTİ**, bırak: **BIRAKTI**.
  - D3 mandallı buton → bir kez bas: röle **ÇEKTİ** (bırakınca da kalır), tekrar bas: **BIRAKTI**.
- Canlıda doğrulandı: iki buton + röle ile bu sıra birebir çalıştı (ekran görüntüsü:
  `screenshots/mega-buton-testi.jpg`).

### Canlı doğrulama (gerçek Mega 2560, CH340, `/dev/ttyUSB0`)
- (Katkının ilk sürümünde yoklama açılışta çalışıyordu.) Cloud IDE Mega'yı tanıdı ve "Bu kartı kullan" şeridi çıktı; tıklanınca
  üst çubuk "Arduino Mega or Mega 2560" oldu, sağ panelde Mega kartı göründü.
- Cloud IDE'nin **Yükle** düğmesiyle demo sketch Mega'ya yüklendi (6.7 KB Flash, %3);
  seri porttan `HAZIR`, `BUTON:0 POT:...` satırları okundu.
- Görsel testte D13'e LED, D8'e buzzer eklendi; Başlat sonrası pinlere tıklanınca
  LED "Yanıyor · %100", buzzer "Çalıyor" oldu.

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
- **Basit kural motoru (v0.3.0):** Görsel modda kod hiç çalıştırılmıyordu; bu yüzden butona
  basınca LED/röle kendi pinlerini değiştirmediği için tepki vermiyordu. Artık kaynaktaki
  `if (digitalRead(PIN) ==/!= LOW/HIGH) { digitalWrite(...) } else { ... }` kalıpları ve
  `const int BUTON = 4;` / `#define` pin tanımları okunuyor; buton girişine göre çıkış
  pinleri hesaplanıyor. Kural motoru karmaşık C++ çalıştırmaz; yalnız bu basit kalıbı
  destekler. Panelde "Koddaki basit digitalRead/digitalWrite kuralları uygulanıyor (N)"
  yazar.
- ESP32/Deneyap panelinde yine yalnız LED, buton ve röle bulunur; yeni çok pinli bileşenler
  şimdilik yalnız Uno'da görünür.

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
(D14/GPIO33) ve GPKEY (D13/GPIO0) çizimi var. v0.3.0'daki basit kural motoru Deneyap'ın
takma adlarını da (`GPKEY`, `RGB_BUILTIN`, `LED_BUILTIN`) tanır.

## Ortak arayüz ve dosyalar

- `src/shared/simulasyonModelleri.ts` — indirilebilir model kataloğu (13 model) ve yardımcıları.
- `src/main/services/SimulasyonModelService.ts`, `src/main/ipc/simulasyonModelleriIpc.ts` —
  kurulu model durumu, manifest yazımı, IPC.
- `src/renderer/src/state/SimulasyonModelContext.tsx` — kütüphane + model kurulum akışı ve
  onay penceresi; `components/simulation/ModelKurulumOnayi.tsx`,
  `SimulasyonModelMerkezi.tsx`.
- `src/renderer/src/components/simulation/I2CVeriyolu.ts`, `Bme280Cihazi.ts` — sanal I2C
  hattı ve BME280 aygıt modeli.
- `src/shared/kartSimulasyonu.ts` — kart tanımları (Uno, ESP32, Deneyap), pin koordinatları,
  10 bileşen tanımı ve pin rolleri, bileşen ekleme kuralları (en fazla 12, çok pinlilerde tek
  kayıt), `girisSeviyeleri()`, `analogGirisleri()`, `basitKurallariCikar()`,
  `kuralCikislariHesapla()`, `koddaKullanilanPinler()`.
- `src/shared/kartImza.ts` — AVR bootloader imzası → kart eşlemesi (ATmega2560 → Mega 2560).
- `src/shared/avrHex.ts` — Intel HEX çözücü (sağlama toplamı kontrolü ile).
- `src/renderer/src/components/simulation/UnoSimulator.ts` — avr8js ile ATmega328P motoru;
  dijital/analog pinler, USART TX/RX, ADC kanalları, zamanlayıcılar, LCD, HC-SR04, servo,
  buzzer, `cevreAyarla()`.
- `src/renderer/src/components/simulation/KartCizimi.tsx` — SVG kartlar, pinler, kablolar
  ve 10 bileşen kartı (kaydırıcılar `foreignObject` ile). Uno, Mega, ESP32 DevKit ve parça
  görselleri `@wokwi/elements` (MIT) çizimleridir (`WokwiParca.tsx`); pin koordinatları o
  çizimlerin `pinInfo` değerlerinden gelir.
- `src/renderer/src/components/simulation/DeneyapKarti.tsx` — Deneyap Mini v2 için resmi pin
  diyagramına bakılarak çizilen SVG; pin sırası gerçek karttaki gibidir.
- `src/renderer/src/components/simulation/KartSimulasyonuPanel.tsx` — panel, durum yönetimi,
  simülasyon döngüsü, seri monitör, pin atama editörü, localStorage.
- `src/main/services/ArduinoCliService.ts` → `simulasyonHex()`, `src/main/ipc/arduinoCliIpc.ts`
  → `compileHex` kanalı, `src/preload/index.ts` → API.
- `src/renderer/src/components/layout/SagPanel.tsx` — sağ panel sekmeleri (`seri`, `kart`, `ai`).
  `kart` sekmesi sadece desteklenen kart seçiliyken görünür. `App.tsx` desteklenen kart
  seçilince paneli otomatik açar; üst çubukta "Kart" düğmesi aç/kapat için duruyor.
- Bileşen bağlantıları tarayıcıda `cloud_ide_sim_bilesen_uno`, `..._esp32`,
  `..._deneyap-mini-v2` anahtarlarıyla saklanıyor; sayfayı kapatıp açınca kaybolmuyor.
- `docs/ornek-uno-tam-demo.ino` — 10 bileşeni aynı anda kullanan örnek sketch.

## Testler

- `src/shared/kartSimulasyonu.test.ts`: FQBN eşleşmeleri, Uno/ESP32/Deneyap pin listeleri ve
  koordinatları, bileşen sınırı/etiketleri, giriş seviyeleri (GND/VCC), çok pinli varsayılan
  pinler, analog giriş eşlemesi, görsel kural motoru, Deneyap takma ad taraması, kart yerleşimi.
- `src/shared/avrHex.test.ts`: veri kaydı, genişletilmiş adres (tip 04), bozuk sağlama toplamı.
- `src/shared/simulasyonModelleri.test.ts`, `src/main/services/SimulasyonModelService.test.ts`:
  katalog/eşleme/dönüşüm, model kurulum manifesti.
- `src/shared/kartImza.test.ts`: Mega 2560/1280 imza eşlemesi ve bozuk imza testleri.
- `src/renderer/src/components/simulation/UnoSimulator.test.ts` (17 test): buton→LED, Serial
  TX/RX, `analogRead`, `Servo`, `tone`, HC-SR04, LiquidCrystal. Fixture HEX'ler
  `__fixtures__/` altında; sketch kaynakları `__fixtures__/sketches/` altında.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` Fedora'da koşuyorum.
- Elle doğrulama: uygulamayı X11 üzerinde açıp CDP ile tıklamaları yaptım; Uno için
  arduino-cli ile gerçek derleme + avr8js, ESP32/Deneyap için pin tıklama/buton basma ve
  ekran görüntüleri. Canlı Uno demosunda (v0.3.0) 10 bileşen, seri gönderme/alma, pin
  editörü, kaydırıcılar ve buton basılı tutma ayrı ayrı doğrulandı. (Ekran görüntülerinde
  kişisel bilgi yok.)

## Bilinen sınırlar / notlar

- Uno dışındaki kartlarda firmware çalıştırılmaz; bunu arayüzdeki açıklama da yazıyor.
- Uno'da I2C/SPI cihaz modelleri ve Wi-Fi/Ethernet yok; PWM parlaklığı örnekleme ortalaması.
- Gerçek seri tampon taşması, DTR reset gecikmesi ve fiziksel kablo/sürücü sorunları
  simülasyonda yoktur; bunlar araştırma belgesindeki kontrol listesinde anlatılıyor.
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
- **Otomatik STM32 tanıma (v1.10.0 tabanlı katkı):** ST-Link V2 + STM32F407 hedefi
  açılışta takılıysa ilk USB taramasında, sonradan takılırsa 3 saniyelik taramada otomatik
  seçilir (Generic STM32F4 `BLACK_F407VG` + `stlink:<yol>` + simülasyon kartı). Açık
  sketch'in kayıtlı hedefi korunur; pencere gizliyken tarama duraklar. İlk kurulum
  sihirbazına **STM32F407 (ST-Link)** kartı eklendi. Ayrıntı: `stm32-f407.md`, `usb-tanima.md`.
- **v0.6.12 — STM32 pin yetenekleri ve modları:** pin başına ADC/DAC/PWM/I2C/SPI/UART
  rozetleri; Giriş/Çıkış + Dijital/Analog (ADC-DAC)/PWM modu; kart üzerinde `IN·D`,
  `OUT·A`, `OUT·PWM` rozeti; potansiyometre yalnız ADC pinlerine, Servo yalnız PWM
  pinlerine; uyumsuz bileşen/mod engellenir.
- **v0.6.11 — Demo_Flasor:** Polis flaşörü sketch'i Örnekler menüsüne gömülü demo
  olarak eklendi (Demolar → Cloud IDE → Demo_Flasor); açılınca STM32F407 kartı ve stlink
  portu otomatik seçilir.
- **v0.6.10 — Reset görünürlüğü:** B2/Reset sonrası zamanlı desen 250 ms sönük dönemden
  sonra ilk adımdan yeniden başlar (resetin etkisi görünür).
- **v0.6.9 — Polis flaşörü + birlikte reset:** `loop()` içindeki `digitalWrite` + `delay`
  zamanlı deseni görsel motorda oynatılır (STM32 LD5 kırmızı PD14 / LD6 mavi PD15 polis
  flaşörü). Üst çubukta **Kartı resetle** (`st-flash reset`) ve simülasyon B2 reset canlı
  kartı da resetleyip simülasyonu baştan başlatır.
- **v0.6.8 — Koşulsuz digitalWrite kuralları:** `if/else` dışındaki
  `digitalWrite(pin, HIGH/LOW)` çağrıları görsel motorda uygulanır; B1/B2 veya reset
  sonrası LED'ler yanık kalır (STM32 LED sketch'i).
- **v0.6.7 — STM32F407 sabit butonları:** B1 (PA0 kullanıcı butonu, basılıyken HIGH) ve
  B2 (NRST reset) simülasyon kartında sabit çizilir; B1 PA0 girişini sürer, B2 çıkışları
  ve basılı bileşen butonlarını sıfırlar.
- **v0.6.6 — STM32F407 sabit kart LED’leri:** LD3–LD6 (PD12 yeşil, PD13 turuncu,
  PD14 kırmızı, PD15 mavi) simülasyon kartının üzerinde sabit çizilir; pin adı ve rengi
  yazılıdır, pin HIGH olunca yanar.
- **v0.6.5 — STM32F407 LED’leri:** kart üstü 4 sabit LED (LD3–LD6: PD12 yeşil, PD13
  turuncu, PD14 kırmızı, PD15 mavi) sketch ile yakıldı ve simülasyon kartında aktive edildi.
- **v0.6.4 — STM32F407 programlama + simülasyon:** ST-Link V2 hedefi STM32F405/407
  (chipid 0x413) tanınınca "STM32F407 olarak kullan"; Generic F4 (BLACK_F407VG) + `stlink`
  portu; STM32duino derleme, `.bin` çıktısı, `st-flash` ile ST-Link yükleme; STM32F407
  görsel kartı (82 GPIO, pin özellikleri, LED/buton/röle/buzzer). Ayrıntı: `stm32-f407.md`.
- **v0.6.3 — ST-Link hedef MCU tanıma:** ST-Link'e bağlı hedefin SWD IDCODE'u
  `st-info --probe` ile okunur; MCU ailesi, Cortex çekirdeği, Flash/SRAM şeritte ikinci
  satırda gösterilir. Ayrıntı: `usb-tanima.md`.
- **v0.6.2 — USB cihaz tanıma:** ST-Link V2 ve benzeri programlayıcı/debugger'lar USB
  VID/PID ile tanınır; şeritte ad, USB yolu ve bus gösterilir; "Kartı tanı" ile geri gelir.
  Ayrıntı: `usb-tanima.md`.
- **v0.6.1 — İki buton testi:** Buton kartına ANLIK/MANDAL davranışı, else'siz if kural desteği,
  Mega 2560 anlık + mandallı buton ile röle testi.
- **v0.6.0 — Arduino Mega 2560:** bootloader imzasıyla tak-tanı (ATmega2560), kart özellikleri,
  70 pinli görsel kart, LED/buton/röle/buzzer görsel testi, elle "Kartı tanı" düğmesi.
- **v0.5.1 — Bakımcı geri bildirimi:** Panel kapatma/derleme yarışı düzeltildi; EEPROM
  modeli eklendi; Wire/I2C tarama donmaması doğrulandı; desteklenmeyen özellikler için panel
  uyarısı; README bağlantı saklama ifadesi kart türüne göre düzeltildi; PR metni güncellendi.
- **v0.5.0 — I2C ve UART sensör dalgası:** BMP280, MPU6050, HMC5883L, QMC5883L (I2C) ve
  GPS NEO-6M (UART) modelleri; gerçek Adafruit/TinyGPSPlus kütüphaneleriyle test. Toplam 18 model.
- **v0.4.0 — Kütüphane + simülatör modeli birlikte:** Kütüphane kurulumunda "Simülatör
  modeli de indirilsin mi?" onayı; Model Ekle / Simülatör Model Merkezi; 13 modelli katalog
  (analog/dijital sensörler + gerçek I2C BME280); `AVRTWI` + BME280 cihaz modeli; Model
  Servisi + IPC; BME280 için gerçek Adafruit kütüphanesiyle test.
- **v0.3.0 — Arduino Uno tam destek:** 10 bileşen (LED, buton, röle, buzzer, potansiyometre,
  LDR, servo, RGB LED, HC-SR04, LCD 16×2), bileşen sınırı 12, çok pinli bileşenler için pin
  atama editörü, gerçek ADC (`analogRead`), LCD HD44780 modeli, HC-SR04 + `pulseIn`, Servo,
  `tone`, PWM RGB, **Seri Monitör (simülasyon)** (TX/RX, baud, metin gönderme), D0/D1 uyarısı,
  `LiquidCrystal.h` kütüphane önerisi, yeni test fixture'ları ve demo sketch'i. Ayrıca ESP32 ve
  Deneyap görsel testinde basit `digitalRead/digitalWrite` kural motoru (buton → LED/röle).

## Ekran görüntüleri

- Arduino Mega 2560 tak-tanı şeridi (UNO seçiliyken Mega bulundu, "Bu kartı kullan"):
  ![](screenshots/kart-tanima-mega.jpg)
- Arduino Mega 2560 (70 pin, kart özellikleri):
  ![](screenshots/kart-simulasyonu-mega.jpg)
- Arduino Mega 2560 görsel test (D13 LED + D8 buzzer):
  ![](screenshots/mega-gorsel-test.jpg)
- Arduino Mega 2560 iki buton testi (D2 anlık + D3 mandallı → D8 röle):
  ![](screenshots/mega-buton-testi.jpg)
- Arduino Uno v0.3.0 (10 bileşen + seri monitör + pin editörü):
  ![](screenshots/kart-simulasyonu-uno-v030.jpg)
- Arduino Uno v0.2.0 (D2 butonu basılı, D13 LED ve D8 röle):
  ![](screenshots/kart-simulasyonu-uno.jpg)
- ESP32 DevKit (görsel pin testi): ![](screenshots/kart-simulasyonu-esp32.jpg)
- Deneyap Mini v2 (görsel pin testi): ![](screenshots/kart-simulasyonu-deneyap.jpg)

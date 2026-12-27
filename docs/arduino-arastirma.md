# Arduino Uno projeleri ve seri port — sorun araştırması

Tarih: 2026-12-27
Bağlam: Cloud IDE içindeki Arduino Uno simülasyonunu (v0.3.0) gerçek projelerde karşılaşılan
sorunlara göre olgunlaştırmadan önce yaptığım kısa araştırmanın notları. Amaç yeni bir şey
icat etmek değil; Arduino topluluğunda ve resmi belgelerde tekrar tekrar anlatılan sorunları
toplayıp "bunların hangisini simülasyon yakalayabilir, hangisini yakalayamaz" sorusuna cevap
vermekti.

## Kısaca ne çıktı?

1. Arduino projelerinde sorunların büyük kısmı kodda değil, **bağlantıda ve güçte** çıkıyor:
   ortak GND'nin unutulması, boşta kalan giriş pini, LED'in dirençsiz bağlanması, servo/rölenin
   Arduino'nun 5V'undan beslenmesi, 3.3V modüle 5V sinyal verilmesi.
2. Seri portta en sık şikayet **bozuk/çöp karakter** oluyor; nedeni neredeyse her zaman
   `Serial.begin()` ile monitörün baud hızının uyuşmaması. İkinci sırada **D0/D1 pinlerine
   bir şey bağlamak** ve **RX/TX'in çaprazlanmaması** geliyor.
3. Bir başka klasik tuzak **64 baytlık alma tamponu**: `loop()` içinde sürekli okumazsanız
   gelen verinin fazlası sessizce düşüyor. `Serial.read()` boşta `-1` döndürüyor; bunu
   kontrol etmeden yazdırınca ekranda anlamsız karakterler görülüyor.
4. Yükleme sorunlarının çoğu portun başka bir program tarafından tutulması, yanlış kart/port
   seçimi, sürücü (CH340/ATmega16U2) veya **şarj kablosu** kullanmak gibi basit şeyler.
5. Bu sorunların bir kısmı simülasyonda **tamamen ortadan kalkıyor** (port meşguliyeti,
   sürücü, kablo, baud uyuşmazlığı); bir kısmı ise simülasyonda **hâlâ öğretici** (butonun
   boşta bırakılması, D0/D1 kullanımı, servo/röle pinlerinin karışması).

## Hangi kaynaklara baktım?

- Arduino resmi belgeleri: [Serial](https://docs.arduino.cc/language-reference/en/functions/communication/serial),
  [Serial.begin()](https://docs.arduino.cc/language-reference/en/functions/communication/serial/begin),
  [Serial.available()](https://www.arduino.cc/en/Serial/Available),
  [UART rehberi](https://docs.arduino.cc/learn/communication/uart),
  [Arduino sorun giderme rehberi](https://www.arduino.cc/en/Guide/Troubleshooting),
  [Servo motorlar](https://docs.arduino.cc/learn/electronics/servo-motors).
- Arduino Help Center: [avrdude / yükleme hataları](https://support.arduino.cc/hc/en-us/articles/4401874331410),
  [servo sorun giderme](https://support.arduino.cc/hc/en-us/articles/360017053760-Troubleshoot-servo-motors).
- Topluluk ve derleme yazıları: Arduino Forum'daki "floating input" ve röle tartışmaları,
  [Arduino Stack Exchange — seri tampon taşması](https://arduino.stackexchange.com/questions/1726/how-does-the-arduino-handle-serial-buffer-overflow),
  [Flavio Copes — Arduino Serial Communication](https://flaviocopes.com/arduino-serial-communication),
  [Controllerstech — Arduino UART](https://controllerstech.com/arduino-uart-tutorial),
  [Bluegrays — Common Arduino Mistakes](https://bluegrays.com/en/blog/common-arduino-mistakes),
  [Bluegrays — Arduino Project Not Working?](https://bluegrays.com/en/blog/arduino-project-not-working).

## 1. Arduino projelerinde sık görülen sorunlar

### 1.1 Yükleme ve bağlantı

- **Yanlış kart veya yanlış port seçili.** En sık yapılan hata; IDE'de kart olarak Uno seçili
  olmasına rağmen başka bir kartın portunun seçilmesi.
- **Pins 0 (RX) ve 1 (TX) üzerinde devre olması.** Uno'da bu pinler USB-seri köprüsüyle
  paylaşılır; yükleme sırasında bağlı bir modül iletişimi bozar, `avrdude` hata verir.
  Yükleme sırasında bu iki pini boş bırakmak standart tavsiye.
- **Port başka bir program tarafından açık.** Arduino IDE'nin başka bir penceresi, seri
  monitör, Python terminali ya da başka bir IDE portu tutuyorsa yükleme başarısız olur.
- **Şarj kablosu veya USB hub.** Bazı USB kabloları yalnızca güç taşır, veri taşımaz; hub'lar
  özellikle Mac'te sorun çıkarabilir. Kartı doğrudan bilgisayara takmak önerilir.
- **Sürücü eksikliği.** Klon Uno'lar CH340/CH341 kullanır; orijinal Uno'larda ATmega16U2
  vardır. Sürücü yoksa port hiç görünmez.
- **Otomatik reset.** Uno yükleme başlamadan önce kısa süreli reset olur (DTR). Kendi
  bootloader'ını taşımayan eski kartlarda elle reset gerekebilir.

### 1.2 Güç ve donanım

- **Ortak GND yok.** Ayrı güç kaynağı kullanılan her durumda (servo, röle, sensör, ikinci
  kart) GND'ler birleştirilmezse sinyallerin referansı olmaz; röle tıklamaz, sensör saçma
  değer okur.
- **LED dirençsiz bağlanır.** 220–330 Ω seri direnç yoksa LED çok parlak yanıp kısa sürede
  ölür, pin ısınır.
- **Boşta kalan giriş pini (floating input).** Butonu yalnız GND'ye bağlayıp `INPUT` ile
  kullanmak, parmağı yaklaştırınca bile değerin değişmesine yol açar. Çözüm
  `INPUT_PULLUP` (ters mantık: basılınca LOW) ya da harici pull-down direnci.
- **Motor, servo, röle doğrudan pinden veya Uno'nun 5V'undan beslenir.** Bu yükler
  kalkış akımı çekince 5V düşer, kart reset atar. Sürücü (transistör/MOSFET/röle modülü) ve
  ayrı besleme gerekir; röle bobini için ters diyot (hazır modüllerde vardır).
- **3.3V modüle 5V sinyal.** ESP32, bazı sensörler ve SD kartlar 3.3V mantık ister; 5V
  sinyal seviye dönüştürücü ya da gerilim bölücü ister.
- **Breadboard güç rayları ortadan bölünmüş olabilir.** Uzun breadboard'larda raylar ortada
  kopuktur; iki tarafa da ayrı besleme/köprü gerekir.
- **Yanlış pin veya ters bileşen.** LED'in uzun bacağı, röle modülünün aktif-high/aktif-low
  oluşu, NO/NC karışması, sensör modülünün VCC-GND sırası sık karışan şeylerdir.

### 1.3 Giriş/çıkış ve kod

- `pinMode` unutulur; `digitalWrite` yapılan pin girişte kalır, LED yanmaz.
- `=` ile `==` karıştırılır; koşullar hep doğru/yanlış çıkar.
- Pin numarası koddaki ile devredeki uyuşmaz (ör. koda 8 yazılmış, kablo 9'a takılmış).
- `delay()` ile bloklayan kod, buton/seri veri kaçırır. Uzun `delay` içinde gelen seri veri
  tamponu taşabilir.
- **Kütüphane çakışmaları:** Uno'da `Servo` Timer1'i, `tone()` Timer2'yi kullanır. Servo
  kullanılırken D9/D10 PWM'i, `tone()` kullanılırken D3/D11 PWM'i bozulabilir. `analogWrite`
  ile yapılan parlaklık beklenmedik şekilde kaybolur veya titrer.

### 1.4 Sensör ve çevre

- Sensörün beslemesi ile sinyalin referansı aynı olmalı; uzun kablolar gürültü toplar.
- Analog giriş doğrudan 5V'a bağlanırsa okuma tavan yapar; potansiyometrenin orta ucu
  sinyal, uçları 5V-GND olmalı.
- Bazı sensörler ısınma süresi ister (DHT, MQ serisi); ilk okumalar yanıltıcı olabilir.

## 2. Seri port bağlantısı — sık görülen sorunlar

### 2.1 Pin bağlantısı

- **Uno'da Serial = D0 (RX) ve D1 (TX).** USB-seri köprüsü bu pinlere bağlıdır. Harici bir
  UART aygıtı bağlanacaksa **TX → karşı tarafın RX**, **RX → karşı tarafın TX** ve
  **GND ortak** olmalı. USB'den monitör kullanılırken D0/D1'e harici bir şey bağlamak hem
  veriyi bozar hem yüklemeyi engeller.
- Uno'da ikinci bir donanımsal UART yoktur (Mega'da Serial1/2/3 vardır). İkinci cihaz için
  `SoftwareSerial` kullanılır; o da pin ve zaman maliyeti getirir.

### 2.2 Baud hızı

- Gönderen ile alan aynı hızda olmalı. Koddaki `Serial.begin(9600)` ile monitörde 115200
  seçiliyse gelen baytlar yanlış örneklenir ve **çöp karakter** görünür.
- `Serial.begin()` çağrısı unutulursa USART açılmaz; hiçbir şey gelmez.
- 9600 baud'da saniyede yaklaşık **960 bayt** gider; 115200'de yaklaşık 11,5 KB. Yüksek hız
  niyeti varsa hem monitör hem cihaz aynı hızda ayarlanmalı.

### 2.3 Okuma, tampon ve yazma

- Uno'da seri **alma tamponu 64 bayttır**. Gelen veri okunmadan birikirse tampon dolunca
  fazlası **sessizce atılır** (akış kontrolü yoktur).
- `Serial.available()` kaç bayt olduğunu söyler; `Serial.read()` boşsa **-1** döndürür.
  Kontrolsüz `read()` sonucunu yazdırmak ekranda anlamsız karakterler/`-1` üretir.
- `Serial.print()` sayıyı metne çevirir; `Serial.write()` baytı olduğu gibi gönderir.
  İkisini karıştırmak (ör. sensörden gelen ikili veriyi `print` ile göndermek) bozuk veri
  üretir.
- TX tamponu dolunca `print`/`println` çağrısı **bekler**; `loop` içinde çok sık yazmak
  programı yavaşlatır. `Serial.availableForWrite()` ile yer kontrol edilebilir.
- `\r`, `\n` ve `\r\n` farkları: monitördeki "satır sonu" ayarı ile kodun beklediği sonlandırıcı
  farklı olursa `readStringUntil('\n')` gibi fonksiyonlar beklemede kalır veya fazladan boş
  satır üretir.

### 2.4 Port, sürücü ve otomatik reset

- **Port meşgul:** Başka bir seri monitör/terminal portu açıksa yükleme ya da okuma başarısız
  olur. Arduino IDE'de aynı portu açan birden fazla pencere varsa hepsi kapatılmalıdır.
- **Yanlış port:** Bilgisayara iki cihaz takılıysa (ör. USB-UART adaptörü ve Uno) yanlış port
  seçilir; veri gelmez.
- **Sürücü:** CH340, CP2102, FTDI veya ATmega16U2 sürücüsü yoksa port görünmez.
- **DTR otomatik reset:** Uno seri port açıldığında reset olur; bu yüzden ilk birkaç yüz
  milisaniyede gönderilen veri kaçabilir. Bazı kodlar `while (!Serial);` bekler; bu satır
  Uno'da hemen geçer, native USB kartlarda (Leonardo, MKR) bekleme anlamına gelir.
- **Kablo:** Şarj kablosu veri taşımaz; "port yok" şikayetinin sık nedeni.

### 2.5 Yazılım tarafı tuzaklar

- `while (Serial.available())` döngüsü okumayı bitirir ama `Serial.read()` sonucunu
  kontrol etmeyi unutmak -1 ile işlem yapmaya yol açar.
- `Serial.parseInt()` beklenen karakter gelmezse **timeout** ile 0 dönebilir; gürültülü
  ortamda yanlış sayı üretir.
- Aynı anda hem `Serial.print` hem `Serial.read` yapan kodlarda yavaş `loop` okumayı
  geciktirir, 64 baytlık tampon dolar.
- `SoftwareSerial` ile yüksek hız (ör. 115200) Uno'da güvenilir değildir; 9600–19200 daha
  güvenlidir.
- Seri port pinlerini (D0/D1) LED/buton için kullanmak, USB haberleşmesini bozar.

## 3. Bu bulguların simülasyona yansıması (v0.3.0)

Araştırmayı yaptıktan sonra Arduino Uno tarafında şunları ekledim / düzelttim:

- **Seri Monitör (simülasyon)** paneli: `Serial.print/println` çıktısı canlı akar; baud hızı
  koddaki `Serial.begin()` değerinden okunur (9600, 38400, 115200 gibi standart hızlara
  yuvarlanır). Yazı kutusundan Arduino'ya metin gönderilir, `Serial.available()` ve
  `Serial.read()` gerçek USART üzerinden çalışır; satır sonu otomatik eklenir. TX/RX
  sayaçları ve kart üstündeki TX göstergesi görünür.
- `Serial` girişi gerçek `AVRUSART` üzerinden yapılıyor; bu sayede `Serial.begin` unutulursa
  veri gitmez, yanlış pin kullanımı da simülasyonda görülebilir.
- **D0/D1 uyarısı:** Bir bileşen D0 veya D1'e bağlanırsa panelde "USB seri portuyla
  paylaşılır, gerçek kartta yükleme sırasında sökün" notu çıkar.
- **Gerçek kütüphanelerle test:** `Serial` (çekirdek), `Servo.h`, `LiquidCrystal.h`
  (4 bit paralel), `tone()`/`noTone()`, `pulseIn()` (HC-SR04), `analogRead()` (potansiyometre
  / LDR) ve `analogWrite()` (RGB LED) gerçek Arduino derleyicisiyle derlenen sketch'lerle
  avr8js üzerinde doğrulandı. Testler `UnoSimulator.test.ts` içinde; fixture HEX'ler
  `src/renderer/src/components/simulation/__fixtures__/` altında.
- **10 bileşen:** LED, buton, röle, buzzer, potansiyometre, LDR, servo SG90, RGB LED,
  HC-SR04 ve 16×2 LCD. Çok pinli bileşenlerin pinleri panelden tek tek değiştirilebilir;
  potansiyometre/LDR yalnız A0–A5'e bağlanabilir.
- **Dirençli tasarım kararı:** Gerçek kartın fiziksel sorunlarını (kablo, ortak GND, LED
  direnci, güç yetmezliği, sürücü, port meşguliyeti) simülasyon taklit etmez; bunlar
  belgede ve arayüzde sınır olarak yazılıdır. Simülasyonun amacı kodun pin davranışını ve
  seri haberleşmeyi mümkün olduğunca gerçekçi göstermek.

## 4. Gerçek kart için hızlı kontrol listesi

1. Kart seçimi doğru mu (Arduino Uno), port doğru mu, başka program portu tutuyor mu?
2. Veri taşıyan USB kablo mu? Kart doğrudan bilgisayara mı takılı?
3. D0/D1 boş mu? Yükleme sırasında harici seri cihaz söküldü mü?
4. `Serial.begin(...)` ile monitörün baud hızı aynı mı?
5. Ortak GND var mı? Servo/röle/motor ayrı beslemede mi?
6. LED'lerde 220–330 Ω direnç var mı?
7. Buton girişi `INPUT_PULLUP` veya pull-down'lı mı?
8. Kodda `Serial.available() > 0` kontrolü var mı; `read()` sonucu -1 olabilir mi?
9. `delay()` yerine `millis()` kullanmak mümkün mü? Seri tampon taşıyor mu?
10. Servo + PWM veya `tone()` + PWM timer çakışması var mı?

## 5. Simülasyonun sınırları

- Yalnızca Arduino Uno (ATmega328P, 16 MHz) gerçek AVR simülasyonuyla çalışır; diğer
  kartlarda firmware çalışmaz (ESP32/Deneyap görsel pin testi).
- I2C (Wire), SPI (OLED, SD, LoRa), EEPROM, Wi-Fi/Ethernet ve harici donanım gibi
  kütüphanelerin çevresel modelleri yoktur. Bu kütüphanelerle derlenen kod çalışır ama
  ilgili çevre birimleri sessiz kalır.
- 64 baytlık gerçek seri alma tamponu taşması ve DTR otomatik reset süresi ayrıca taklit
  edilmez; simülasyonda Başlat her seferinde temiz bir reset sayılır.
- LCD'de özel karakter (CGRAM) tanımları saklanmaz; yazdırılabilir ASCII ve `°` gösterilir.
- PWM parlaklığı örnekleme ortalamasıyla yaklaşık hesaplanır; gerçek zamanlı göz
  seviyesinde yeterlidir, osiloskop hassasiyetinde değildir.
- Gerçek kartın pil/ısı/güvenlik davranışları yoktur.

## Kaynaklar

- Arduino Docs — Serial, Serial.begin, Serial.available, UART, Servo motors, Troubleshooting
- Arduino Help Center — avrdude yükleme hataları, servo sorun giderme
- Arduino Stack Exchange — seri tampon taşması, `Serial.available` / `Serial.read`
- Flavio Copes — Arduino Serial Communication
- Controllerstech — Arduino UART: Serial.begin, Send, Receive & LED Control
- Bluegrays — Common Arduino Mistakes, Arduino Project Not Working?
- Arduino Forum — floating input ve röle tartışmaları

## Açık kaynak ve ücretlendirme notu

Bu araştırma notu ve ilgili simülasyon katkıları açık kaynak olarak, ücretsiz paylaşılmak
üzere hazırlanmıştır. **Ücretlendirilemez.** Ücretli bir ürün veya hizmetin parçası
yapılamaz; ücretli erişime kapatılamaz; olduğu gibi ya da değiştirilerek satılamaz.
Projeyi kullanan veya dağıtan kişiler yalnızca gönüllü olarak yardım/bağış isteyebilir.

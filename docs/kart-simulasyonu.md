# Kart Simülasyonu (sağ panel)

Cloud IDE'nin sağ panelindeki **Kart Simülasyonu** sekmesi, seçili kartı pinleriyle
birlikte gösterir; pinlere LED, buton ve röle bağlanabilir. Amaç, kodu karta
yüklemeden önce basit devreleri ve pin davranışlarını görebilmektir.

## Sürümler
- **v0.2.0 — Arduino Uno:** gerçek AVR simülasyonu (`avr8js`, ATmega328P).
  - Kodu `arduino-cli` ile derler, Intel HEX'i bellek içinde çalıştırır (16 MHz).
  - Dijital pinler: `D0–D13`, `A0–A5` (analog pinler dijital olarak).
  - Bileşenler: **LED** (parlaklık/PWM yaklaşık), **Buton** (GND/pull-up ya da VCC/pull-down),
    **Röle** (çıkış yüksekken çeker).
  - Kart üzerinde **L** (D13), **TX/RX** (Seri TX) göstergeleri; kodda kullanılan pinler
    turuncu çerçeveyle işaretlenir.
  - Bağlantılar ve bileşenler `localStorage`'da (`cloud_ide_sim_bilesen_uno`) saklanır.
- **v0.2.1 — ESP32 DevKit:** görsel pin testi (firmware emülasyonu yok).
  - 28 GPIO pini (GPIO6–11 flash pinleri gizlenir); kodda kullanılan pinler turuncu çerçeveli.
  - **Başlat** görsel testi açar: pini tıklayarak çıkışı HIGH/LOW yapabilir, butona basılı tutarak
    GND/VCC girişini değiştirebilirsin; LED ve röle bağlı oldukları pinin seviyesini izler.
  - GPIO2 dahili LED'i ve UART/I2C/SPI veri yolu pinlerinde nabız animasyonu; bileşenler
    `cloud_ide_sim_bilesen_esp32` anahtarında saklanır.
  - Pin/buton/LED/röle davranışı gerçek koddan değil, elle test edilir; gerçek kod davranışı için
    Wokwi veya fiziksel kart kullanılmalıdır.
- **Sonraki sürüm:** Deneyap Mini v2 (görsel pin paneli).

## Sınırlar (v0.2.0)
- `analogRead` (ADC) ve I2C/SPI ekran/sensör modelleri yoktur.
- `delay()` gerçek AVR çevrimleriyle çalışır; yoğun kodlarda simülasyon yavaşlayabilir.
- PWM LED parlaklığı yaklaşık örneklemeyle gösterilir.
- Butonlar varsayılan olarak GND'ye bağlıdır (`INPUT_PULLUP`); VCC seçeneği kart üzerindeki
  `GND ↔ VCC` düğmesiyle değiştirilir.

## Kod yapısı
- `src/shared/kartSimulasyonu.ts` — kart/pin yerleşimi, bileşen kuralları, giriş seviyeleri
- `src/shared/avrHex.ts` — Intel HEX çözücü
- `src/renderer/src/components/simulation/UnoSimulator.ts` — avr8js tabanlı Uno motoru
- `src/renderer/src/components/simulation/KartCizimi.tsx` — SVG kart/pin/bileşen çizimi
- `src/renderer/src/components/simulation/KartSimulasyonuPanel.tsx` — panel ve simülasyon döngüsü
- `src/main/services/ArduinoCliService.ts` — `simulasyonHex()` (derle → HEX)

<a name="top"></a>

<p align="center">
  <img src="docs/screenshots/banner-tr.jpg" alt="Cloud IDE ana ekranı: kod editörü, Deneyap Mini v2 kartı ve Cloud AI paneli" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/efealibozkurt/Cloud-IDE/releases"><img src="https://img.shields.io/badge/⬇_İndir-Windows-0e7fc4?style=for-the-badge" alt="Windows için indir" /></a>
  <a href="#-özellikler"><img src="https://img.shields.io/badge/✨-Özellikler-7c5cd6?style=for-the-badge" alt="Özellikler" /></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/🌐-English-30363d?style=for-the-badge" alt="English" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Platform" />
  <img src="https://img.shields.io/badge/Linux-deneysel-FCC624?style=flat-square&logo=linux&logoColor=black" alt="Linux (deneysel)" />
  <img src="https://img.shields.io/badge/versiyon-v1.10.0%20Stratus--BETA-0e7fc4?style=flat-square" alt="Version" />
  <img src="https://img.shields.io/badge/lisans-GPL--3.0-3b82f6?style=flat-square" alt="Lisans" />
  <img src="https://img.shields.io/github/stars/efealibozkurt/Cloud-IDE?style=flat-square&color=eab308" alt="Stars" />
  <img src="https://img.shields.io/github/last-commit/efealibozkurt/Cloud-IDE?style=flat-square&color=06b6d4" alt="Last commit" />
</p>

<table align="center">
  <tr>
    <td width="33%" align="center"><b>⚡ Sıfır kurulum</b><br /><sub>Derleyici pakete gömülü; ayrıca Arduino IDE gerekmez</sub></td>
    <td width="33%" align="center"><b>🤖 Cloud AI</b><br /><sub>Yazar, derler, hatayı düzeltir; varsayılan olarak onayınızı ister</sub></td>
    <td width="33%" align="center"><b>🔌 Kartı tanır</b><br /><sub>Pin denetimi ve koddan çıkan bağlantı şeması</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><b>🕘 Sürüm geçmişi</b><br /><sub>Karşılaştırın, isim verin, eski hale dönün</sub></td>
    <td width="33%" align="center"><b>📟 Seri monitör</b><br /><sub>Canlı grafik, çoklu port, çökme çözücü</sub></td>
    <td width="33%" align="center"><b>📡 Kablosuz yükleme</b><br /><sub>OTA ile karta kablosuz kod gönderin</sub></td>
  </tr>
</table>

<p align="center">
  <a href="#-özellikler">Özellikler</a> &nbsp;·&nbsp;
  <a href="#-kurulum">Kurulum</a> &nbsp;·&nbsp;
  <a href="#️-geliştirme">Geliştirme</a> &nbsp;·&nbsp;
  <a href="#-gizlilik-ve-güvenlik">Gizlilik</a> &nbsp;·&nbsp;
  <a href="#️-yol-haritası">Yol Haritası</a> &nbsp;·&nbsp;
  <a href="#-katkıda-bulunma">Katkı</a> &nbsp;·&nbsp;
  <a href="#-lisans">Lisans</a>
</p>

---

**Cloud IDE**, Arduino IDE'nin temel işlevlerini (kod düzenleme, derleme, karta yükleme, kart ve kütüphane yönetimi, seri monitör) modern bir arayüzde birleştirir; üstüne **Cloud AI** asistanını, pin denetimini, bağlantı kılavuzunu, sürüm geçmişini ve hazır proje şablonlarını ekler. Gömülü `arduino-cli` sayesinde harici bir Arduino IDE kurulumuna gerek kalmadan her Windows bilgisayarda çalışır; Linux desteği deneysel aşamadadır. Arayüz **Türkçe** ve **İngilizce** kullanılabilir.

## 💬 Geliştiriciden

> "AI ile artık her şeyi yapabilirsiniz, ancak en önemli ve vazgeçilmez olan şey daima insanın yaptığı müdahale, yönlendirme ve özgünlüktür."
>
> — Efe Ali Bozkurt, Cloud IDE Yaratıcısı

Kodlama ve gömülü sistemler bilmeyen insanların dahi aklındaki fiziksel projeleri üretebilmesi, donanım ve yazılım geliştirme önündeki teknik sınırların kalkması gerektiği düşüncesiyle yola çıkılan bu proje, Cloud IDE'nin vizyonunu oluşturuyor.

## ✨ Özellikler

### 🤖 Cloud AI asistanı

<p align="center">
  <img src="docs/screenshots/cloud-ai-tr.jpg" alt="Cloud AI: dosya değişikliğini onaylama, derleme sonucu kartı ve model menüsü" width="900" />
</p>

**Nasıl çalışır?**

<table>
  <tr>
    <td width="20%" align="center" valign="top"><b>1. İsteğinizi yazın</b><br /><sub>Ne istediğinizi Türkçe anlatın</sub></td>
    <td width="20%" align="center" valign="top"><b>2. Cloud AI yazar</b><br /><sub>Kartınızın gerçek pin adlarıyla</sub></td>
    <td width="20%" align="center" valign="top"><b>3. Siz onaylarsınız</b><br /><sub>Farkı görür, kabul eder ya da reddedersiniz</sub></td>
    <td width="20%" align="center" valign="top"><b>4. Derler</b><br /><sub>Hata çıkarsa düzeltmeyi dener</sub></td>
    <td width="20%" align="center" valign="top"><b>5. Yükler ve doğrular</b><br /><sub>İsterseniz; seri çıktıyı okuyarak</sub></td>
  </tr>
</table>

- Projenizi okuyabilen, dosya yazıp düzenleyebilen, derleyip hataları düzeltmeyi deneyen bir **agent**
- **Kart kimliği:** agent seçili kartın gerçek pin adlarını, dahili LED/buton ve sensörlerini, çekirdek API'sini ve kartla gelen kütüphaneleri kurulu kart paketinden okur; ezberden pin adı uydurmaz (ör. Deneyap'ta adreslenebilir RGB LED ile ayrık LEDR/LEDG/LEDB'yi ayırır)
- **Yükle ve doğrula:** istediğinizde agent kodu karta yükler, kartın seri çıktısını okuyup çalıştığını kontrol eder; çökme (Guru Meditation, WDT) ya da yükleme sorunu (ESP32 BOOT modu, meşgul port) varsa nedenini söyleyip düzeltir. Karta yükleme her zaman sizin isteğinizle ve onayınızla yapılır
- **Değişiklik izni sizde:** Onaylı (dosya yazmadan önce farkı gösterir), Yarı otomatik, Tam otomatik. Her yanıttaki değişiklikler tek tıkla geri alınabilir
- Sağlayıcılar: DeepSeek, OpenAI, Anthropic (Claude), Google Gemini, Kimi, NVIDIA NIM, EVREN (SSB) ve yerel **Ollama / LM Studio** (internetsiz çalışır)

<details>
<summary><b>Tüm Cloud AI özelliklerini göster</b> (+10)</summary>

- **Anlamsal denetim:** derleme hatasına karta özel ipucu ekler; derlense de kartta çalışmayacak kodu (yanlış pine bağlanan NeoPixel, ortam yerine çip sıcaklığı gibi) yakalayıp agent'a düzelttirir; kütüphane hatalarında kurulu sürümün gerçek metotlarını ve imzalarını söyler
- **Model menüsü:** sağlayıcılar ve modelleri logolarıyla listelenir; yazı kutusunda seçili modelin logosu ve düşünme düzeyi (Hızlı, Dengeli, Derin) görünür
- **Sonuç kartı:** her yanıtın altında değişen dosyalar ve derleme/yükleme sonucu; tek tıkla **Hatayı düzelt** ya da **Geri al**
- **Kart ayarlarını değiştirebilir** (ör. PSRAM); mesaja görsel ekleyebilirsiniz; sağlayıcının istek sınırında hata vermek yerine bekleyip devam eder
- Listede olmayan servisler için **özel sağlayıcı ekleme**: OpenAI uyumlu her sunucu (OpenRouter, Groq, Mistral, Together için hazır şablon)
- **Canlı kod yazımı:** AI'ın yaptığı değişiklik editöre satır satır akarak yazılır (**Esc** ile atlanır); bitince sağ üstteki çubuktan **Onayla** ya da **Geri Al** (eski kod hem editörde hem diskte geri gelir)
- Seçili kod için **AI ile Düzelt**, **Açıkla** ve **Prompt Gir**; derleme hatası için tek tıkla "bu ne demek?"
- Uzun sohbetlerde otomatik özetleme, sohbet başlıklarını yapay zekâyla üretme, bağlam göstergesi
- Yerel **bilgi tabanı (RAG)**: kart bilgileri, kütüphane API'leri ve kendi özel notlarınızla anlamsal + sözcük aramasını birleştirir
- **Eğitim verisi dışa aktarma:** Cloud AI sohbetlerinizi kendi modelinizi eğitmek (ince ayar) için çok turlu JSONL olarak kaydedin (OpenAI ya da Gemma 4 biçimi). Derlenmeyen, geri alınan, beğenilmeyen ve karta uygun olmayan yanıtlar öğretilmez; kişisel bilgiler silinir

</details>

### 🔌 Pin denetimi ve kart bilgisi
- Seçili karta göre pin hatalarını kod çalışmadan yakalar: olmayan pin, PWM/kesme desteklemeyen pin, ESP32 flash ve yalnızca-giriş pinleri, Wi-Fi varken ADC2, Servo çakışmaları
- Seçili kartın **pin haritası** (PWM, analog, kesme, I2C, SPI…); kodda kullandığınız pinler işaretli
- **Kart denetimi (yapay zekâsız):** her derlemede, kurulu kart paketi ve kütüphanelere göre derleme hatasının altına ipucu yazar (ör. "bu kartta `D_RGB` yok, `RGB_BUILTIN` kullanın"); derlense de kartta çalışmayacak kodu Sorunlar panelinde ve editörde sarı çizgiyle gösterir
- Arduino Uno/Nano/Mega, ESP32 ve ESP8266 için hazır; Deneyap kartları dahil kart fotoğraflı kart seçici

### 🔗 Bağlantı kılavuzu

<p align="center">
  <img src="docs/screenshots/baglanti-tr.jpg" alt="Bağlantı kılavuzu: koddan çıkarılan kablolama şeması ve Bağladım listesi" width="900" />
</p>

- Koddan otomatik çıkarılan, seçili karta göre **kablolama şeması**: sensör, ekran, motor ve modüllerin VCC, GND ve sinyal bağlantıları kablo renkleriyle
- Gereken dirençler, pull-up, 5V→3.3V gerilim bölücü ve harici güç uyarıları
- Her kablo için **"Bağladım" kontrol listesi** ve ilerleme göstergesi; büyük pencerede açılabilir
- İsterseniz **Cloud AI** kodu okuyup kılavuzu kart kurallarına göre zenginleştirir ve projeye `BAGLANTI.json` olarak kaydeder

### ✍️ Editör
- Monaco tabanlı editör; kurulu kütüphanelerinizi tanıyan çevrimdışı **kod tamamlama**, imza yardımı ve açıklamalar
- Koyu, açık ve yüksek karşıtlıklı temalar, ayarlanabilir yazı boyutu, çoklu sekme ve çoklu proje çalışma alanı

### ⚙️ Derleme ve yükleme
- Sıfır kurulumlu, gömülü `arduino-cli` çekirdeği
- Derleme sonrası **Flash/RAM** göstergesi; hata satırları ve tek tıkla **eksik kütüphane kurulumu**
- **Kart ayarları** (işlemci, bölüm şeması, yükleme hızı…) ve USB'ye takılan kartı **otomatik tanıma**
- Port listesinde kartınız diğer COM portlarından ayrılır; yeni takılan kartın portu kendiliğinden seçilir
- Derleme ve yüklemeyi güvenli yöneten port koordinasyonu

### 📟 Seri monitör
- Editörün **sağında**, **altında** ya da **tam ekran** açılır
- Baud hızı koddaki `Serial.begin()` değerine göre **kendiliğinden ayarlanır**
- **Çoklu port**: birden çok kartı sekmelerle aynı anda izleme
- Satır **süzme** ve yukarı okla önceki komutları geri getirme
- **Canlı grafik** (`değer`, `1,2,3` ya da `etiket:değer` biçimleri), zaman damgası, bootloader gizleme
- **Otomatik yeniden bağlanma:** kart çıkarılıp takılınca ya da yeniden başlarken portu kaybedince (ESP32-S2/S3) port geri gelir gelmez aynı hızla açılır

### 🛠️ Araçlar

<p align="center">
  <img src="docs/screenshots/araclar-tr.jpg" alt="Komut paleti (Ctrl+K) ve araçlar" width="900" />
</p>

- **Komut paleti** (**Ctrl+K**), sensör/modül ekleme sihirbazı ve Flash/RAM **bellek haritası**
- **Kartımı test et:** karta bilinen sağlam bir program yükleyip LED, I2C ve Wi-Fi taramasının sonucunu gösterir; sorun kodda mı kartta mı anlaşılır
- **Çökme çözücü:** ESP kartı çökünce adresleri "şu dosya, şu satır" olarak gösterir; agent de aynı bilgiyi okur
- Kodu biçimlendirme (**Ctrl+T**), projede arama (**Ctrl+Shift+F**), tanıma gitme (**F12**)
- `data` klasörünü karta yükleme (**LittleFS**, ESP32/Deneyap), **ZIP** dosyasından kütüphane kurma, derlenmiş **.bin** dosyasını dışa aktarma
- **OTA** ile kablosuz yükleme

### 🕘 Sürüm geçmişi
- Projeye özel kayıt, şu ankiyle yan yana karşılaştırma ve geri yükleme
- Sürüme **isim verme** ve ana kodu bozmadan **deneme** başlatma
- Derleme bilgisi (kart, kütüphane sürümleri, bellek kullanımı) sürümle birlikte saklanır
- Otomatik anlık görüntüler; projeyi geçmişiyle birlikte `.zip` olarak dışa/içe aktarma

### 🧩 Şablonlar ve notlar
- LED'den DHT, HC-SR04, servo, NeoPixel, OLED ve Wi-Fi web sayfasına **hazır proje şablonları**; pinleri doldurun, bağlantı şeması ve kütüphaneler hazır gelsin
- Projeye özel **notlar** (onay kutulu yapılacaklar, "koddan doldur"), kodla birlikte sürümlenir

### 🧪 Kart simülasyonu (Arduino Uno)

- Sağ panelde **Kart** sekmesi: seçili kart pinleriyle görünür; LED, buton, röle, buzzer, potansiyometre, LDR, servo SG90, RGB LED, HC-SR04 ve 16×2 LCD eklenebilir (en fazla 12 bileşen)
- **Başlat** kodu `arduino-cli` ile derler ve `avr8js` ile ATmega328P üzerinde gerçek AVR simülasyonu çalıştırır (16 MHz)
- **STM32F407 (ST-Link):** ST-Link V2'ye bağlı STM32F405/407 hedefi **açılışta takılıysa da sonradan takılırsa da otomatik algılanır**; `Generic STM32F4 series` (`BLACK_F407VG`) kartı, `stlink` portu ve STM32F407 simülasyon kartı kendiliğinden seçilir (açık sketch'in kayıtlı hedefi korunur). Elle **STM32F407 olarak kullan** yedeği de vardır. STM32duino ile derlenip `st-flash` ile yüklenir; 82 GPIO görsel kart; 4 sabit LED (PD12–PD15) ve B1/B2 butonları (PA0/NRST); `delay` içeren zamanlı desenler (polis flaşörü) simülasyonda oynatılır; ST-Link Reset düğmesi canlı kartı ve simülasyonu birlikte resetler; Örnekler → **Demolar → Demo_Flasor**; pin yetenekleri (ADC/DAC/PWM/I2C/SPI/UART), IN/OUT + dijital/analog/PWM modu ve bileşen–pin kısıtları; ilk kurulum sihirbazında **STM32F407 (ST-Link)** kartı; çekirdek yoksa tek tıkla **STM32 çekirdeğini kur** şeridi; her yüklemeden önce otomatik **1 MB Flash yedeği** ve üst çubuktan onaylı **geri yükleme**. **Diğer aileler:** STM32F103 (BluePill), STM32F401/F411 (BlackPill) otomatik tanınıp seçilir ve ST-Link ile yüklenir (görsel simülasyon şimdilik yalnız F407). **SWD hata ayıklama:** üst çubuktaki 🐞 düğmesiyle `st-util` üzerinden kayıt/bellek okuma, duraklat/devam/adım ve 6 donanım kesme noktası. **DFU:** `dfu:<yol>` sanal portu ile `dfu-util` yüklemesi; **USB CDC:** `0483:5740` STM32 Virtual COM Port desteği.
- **USB cihaz tanıma:** ST-Link V2/V3, J-Link, CMSIS-DAP, USBasp gibi seri port oluşturmayan programlayıcı/debugger'lar USB VID/PID ile tanınır (Linux); hedef MCU ve Cortex çekirdeği `st-info` ile okunur (`stlink` paketi gerekir). Tarama 3 saniyede bir hafifçe yapılır, pencere arka plandayken duraklar; `st-info` yalnız yeni cihazda çalışır.
- **Arduino Mega 2560:** CH340 klon kartlar üst çubuktaki **Kartı tanı** düğmesiyle bootloader imzasından tanınır; 70 pinli görsel kart, kart özellikleri ve LED/buton/röle/buzzer görsel testi; butonlarda **anlık** (basılı tutunca aktif) ve **mandallı** (her basışta aç/kapa) davranış seçilebilir; derleme/yükleme/Seri Monitör Mega 2560 ile çalışır
- Butona basılı tutunca giriş pini değişir; LED/röle/buzzer/servo/LCD çıkışları koda göre canlanır; `analogRead`, `Servo`, `LiquidCrystal`, `tone`, `pulseIn` ve PWM çalışır
- Panelde **Seri Monitör (simülasyon)**: `Serial.print/println` çıktısını gösterir, baud hızını koddan okur, Arduino'ya metin gönderir (`Serial.available`/`Serial.read`)
- **Kütüphane + simülatör modeli birlikte:** kütüphane kurarken eşleşen model varsa “Simülatör modeli de indirilsin mi?” diye sorar; **İkisini de kur** seçilirse ikisi birlikte yüklenir. Sağ paneldeki **Model Ekle** (Simülatör Model Merkezi) ile 18 model tek tıkla indirilebilir: analog/dijital sensörler, gerçek I2C **BME280 / BMP280 / MPU6050 / HMC5883L / QMC5883L** ve UART **GPS (NEO-6M)**
- Çok pinli bileşenlerin pinleri panelden değiştirilebilir; potansiyometre/LDR yalnız A0–A5'e bağlanır; D0/D1 kullanılırsa USB seri portu uyarısı çıkar
- Kodda kullanılan pinler turuncu çerçeveyle işaretlenir; buton bağlantısı GND (INPUT_PULLUP) veya VCC olarak değiştirilebilir
- Bağlantılar **kart türüne göre** tarayıcıda saklanır (Arduino Uno, ESP32 ve Deneyap için ayrı anahtarlar; aynı kartın tüm sketch'lerinde ortaktır); desteklenen kartlar: Arduino Uno (gerçek AVR simülasyonu), ESP32 DevKit ve Deneyap Mini v2 (görsel pin testi; firmware çalıştırılmaz, basit `digitalRead/digitalWrite` kuralları uygulanır)
- Arduino Mega 2560 — bootloader imzasıyla kart tanıma, kart özellikleri ve görsel test rehberi: [`docs/mega-2560.md`](docs/mega-2560.md)
- USB cihaz tanıma (ST-Link V2 ve programlayıcılar): [`docs/usb-tanima.md`](docs/usb-tanima.md)
- STM32F407 — ST-Link ile programlama, STM32duino derleme/yükleme ve görsel simülasyon: [`docs/stm32-f407.md`](docs/stm32-f407.md)
- Ayrıntılı açıklama, tasarım notları ve sınırlar: [`docs/kart-simulasyonu.md`](docs/kart-simulasyonu.md) · Arduino sorunları ve seri port araştırması: [`docs/arduino-arastirma.md`](docs/arduino-arastirma.md) · simülatör modelleri: [`docs/simulasyon-modelleri.md`](docs/simulasyon-modelleri.md)

### 🌍 Dil desteği
- Arayüz **Türkçe** ve **İngilizce**; ilk açılışta dil sorulur, sonradan **Ayarlar › Genel** bölümünden değiştirilir
- İngilizce seçiliyken bazı hazır AI istemleri (ör. "Açıkla") ve yapay zekâyla oluşturulan bağlantı kılavuzu da İngilizce üretilir

### 📦 Yönetim ve kullanım
- Kart ve kütüphane yöneticisi; **kütüphane güncelleme** bildirimi
- **İlk kurulum sihirbazı:** kart ve yapay zekâ sağlayıcısını adım adım seçtirir
- Uygulama içi **yardım ve rehber** (F1), ilk açılış turu, GitHub üzerinden **güncelleme denetimi**
- **Sorun bildir:** sistem, kart, derleme çıktısı ve günlükten tek tıkla rapor hazırlar; kişisel bilgileri (yol, kullanıcı adı, anahtar, e-posta, IP, Wi-Fi bilgisi) otomatik gizler. Paylaşmadan önce tamamını görür, panoya kopyalar, dosyaya kaydeder ya da GitHub'da sorun olarak açarsınız
- Kendi C++ parçacıklarınızı ve mimari kurallarınızı `.md` olarak tanımlayan **özel beceriler**

## 🧰 Teknoloji Yığını

<p align="center">
  <img src="https://img.shields.io/badge/Electron-2B2E3A?style=for-the-badge&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/React_18-149ECA?style=for-the-badge&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
</p>

| Katman | Teknolojiler |
|---|---|
| Masaüstü Çatısı | Electron |
| Arayüz | React 18 · TypeScript · Tailwind CSS · Vite |
| Kod Editörü | Monaco Editor |
| AI / RAG | Sağlayıcı API'leri · `@huggingface/transformers` (yerel gömme modeli) |
| Donanım İletişimi | `serialport` |
| Kalıcı Depolama | `electron-store` |
| Güncelleme | `electron-updater` (GitHub Releases) |
| Paketleme | electron-builder (Windows: NSIS Setup · Linux: AppImage + .deb, deneysel) |
| Gömülü Derleyici | `arduino-cli` v1.5.1 |

## 🚀 Kurulum

1. [Releases](https://github.com/efealibozkurt/Cloud-IDE/releases) sayfasından güncel `Setup.exe` kurulum dosyasını indirin.
2. Kurulum sihirbazını takip edin.
3. Harici bir Arduino IDE kurulumuna gerek yoktur; derleyici pakete gömülüdür.
4. Cloud AI için **Ayarlar › Yapay zekâ** bölümünden bir sağlayıcı ve API anahtarı girin ya da yerel bir model (Ollama / LM Studio) kullanın.

> [!NOTE]
> Beta sürüm henüz kod imzalı değildir; ilk kurulumda Windows SmartScreen uyarısı çıkabilir (**Ek bilgi › Yine de çalıştır**).

> [!TIP]
> İlk açılışta dil seçimi ve kısa bir tur başlar; takıldığınız yerde **F1** ile yardımı açabilirsiniz.

**Linux (deneysel):** Releases sayfasında `.AppImage` ya da `.deb` dosyası varsa onu kullanın; yoksa kaynak koddan çalıştırın (bkz. [Linux](#-linux)). Karta yükleme için kullanıcınızın `dialout` grubunda olması gerekir.

## 🛠️ Geliştirme

```bash
git clone https://github.com/efealibozkurt/Cloud-IDE.git
cd Cloud-IDE
npm install

npm run dev          # geliştirme modunda çalıştır
npm run typecheck    # tip denetimi
npm run lint         # ESLint
npm test             # birim testleri (Vitest)
npm run eval:ajan    # agent'ı gerçek bir modelle 8 kart görevinde ölçer (API anahtarı gerekir; ücretli)
npm run build:setup  # Windows kurulum dosyası (NSIS): release/Cloud-IDE-Setup-<sürüm>.exe
npm run build:linux  # Linux: AppImage + .deb (yalnızca Linux'ta)
```

Otomatik güncelleme için bir GitHub sürümüne `Cloud-IDE-Setup-<sürüm>.exe`, `.blockmap` ve `latest.yml` dosyaları birlikte yüklenmelidir.

Gömülü `arduino-cli.exe` dosyası depoda bulunmaz; `resources/arduino-cli/` klasörüne yerleştirilmelidir.

### 🐧 Linux

Linux kurulum dosyaları (AppImage ve .deb) Windows'ta üretilemez; GitHub'daki **Actions › Linux derlemesi** iş akışı
bunları Ubuntu üzerinde üretir (elle ya da `v*` etiketiyle tetiklenir). Linux makinede kendiniz derlemek için:

```bash
npm ci
npm run arduino-cli:indir -- linux x64   # resmi arduino-cli'yi indirir, SHA-256 ile doğrular
npm run build:linux                       # release/Cloud-IDE-<sürüm>-x86_64.AppImage ve cloud-ide_<sürüm>_amd64.deb
```

- **Seri port izni:** karta yükleme ve Seri Monitör için kullanıcınız `dialout` grubunda olmalıdır
  (Arch tabanlı dağıtımlarda `uucp`): `sudo usermod -aG dialout $USER`, ardından oturumu kapatıp açın.
- **Boş pencere:** bazı sürücülerde/sanal makinelerde GPU hızlandırması boş pencereye yol açar. Uygulamayı
  `--disable-gpu` argümanıyla ya da `CLOUD_IDE_GPU_KAPALI=1` ortam değişkeniyle başlatın.
- **arduino-cli:** pakette gömülü gelir; geliştirme modunda (`npm run dev`) ise sistemde kurulu olmalı
  (`~/.local/bin`, `~/bin`, `/usr/local/bin`, `/usr/bin` ve `/snap/bin` taranır) ya da yukarıdaki betikle indirilmelidir.
- Otomatik güncelleme için Release'e AppImage ile birlikte `latest-linux.yml` de yüklenmelidir.

## 🗂️ Proje Yapısı

<details>
<summary>Klasör haritasını göster</summary>

```
Cloud-IDE/
├─ .github/workflows/    # Linux derleme iş akışı (GitHub Actions)
├─ resources/            # ikonlar, gömülü arduino-cli ve lisans dosyaları
├─ scripts/              # ikon/logo üretimi, arduino-cli indirme betiği
├─ src/
│  ├─ main/              # Electron ana süreç
│  │  ├─ ipc/            # IPC uçları (doğrulamalı)
│  │  └─ services/       # arduino-cli, agent, RAG, geçmiş, güncelleme…
│  ├─ preload/           # güvenli köprü (contextBridge)
│  ├─ renderer/src/      # React arayüzü
│  │  ├─ components/     # editor, ai, layout, boards, libraries, history, notes, settings…
│  │  ├─ i18n/           # Türkçe/İngilizce dil desteği (en.ts sözlüğü)
│  │  ├─ state/          # uygulama, agent, yardım bağlamları
│  │  ├─ hooks/ utils/
│  └─ shared/            # ortak tipler ve saf mantık (pin denetimi, bağlantı kılavuzu, şablonlar, FQBN…)
└─ electron-builder.yml
```
</details>

## 🔒 Gizlilik ve Güvenlik
- API anahtarları yalnızca bilgisayarınızda, işletim sistemi düzeyinde şifrelenerek saklanır; arayüze geri döndürülmez.
- **Wi-Fi şifresi ve API anahtarları** bulut yapay zekâya yer tutucu olarak gider ve dışa aktarılan `.zip` projeden (geçmişi dahil) çıkarılır; isterseniz tek komutla `gizli.h` dosyasına taşınır
- Cloud AI yalnızca çalışma alanınızdaki projelere erişir; dosya yazma ve silme işlemleri varsayılan olarak onayınıza sunulur.
- Güncelleme denetimi yalnızca GitHub'daki sürüm bilgisine bakar; hiçbir kullanım verisi gönderilmez ve güncelleme onayınız olmadan indirilmez.
- Yerel modellerle hiçbir şey internete çıkmaz.
- Arayüz ile ana süreç arasındaki tüm işlemler doğrulanır: dosya yolları ve uzantıları, arduino-cli parametreleri ve seri port değerleri denetlenir; dış bağlantılar yalnızca `https`/`http`/`mailto` olarak açılır; uygulama penceresi başka bir sayfaya yönlendirilemez.
- Sorun raporları kendiliğinden gönderilmez; kişisel bilgiler temizlenir ve kodunuz varsayılan olarak rapora girmez.
- Eğitim verisi için kaydedilen Cloud AI adımları yalnızca bilgisayarınızdaki sohbet dosyasında durur ve hiçbir yere gönderilmez. Dışa aktarılan dosyadan dosya yolları, kullanıcı adı, API anahtarları, Wi-Fi şifreleri ve e-postalar silinir.

## 🗺️ Yol Haritası

**Şu anki durum: v1.10.0 "Stratus" (Beta)**
Editör, derleme/yükleme, Cloud AI agent'ı ve canlı kod yazımı, pin denetimi, bağlantı kılavuzu, sürüm geçmişi, şablonlar, notlar, Türkçe/İngilizce arayüz ve tek tıkla sorun bildirme bu sürümde. Linux desteği deneysel.

**Sırada**
- Daha fazla kart için pin haritası ve kural desteği

**Uzun vadeli vizyon**
- Devre şeması üretiminden pin bağlantılarına
- Simülasyondan donanımın fiziksel testine kadar
- Baştan sona **Full AI destekli** otonom geliştirme modu

Sürüm numarası `büyük.işlevsel.mini` biçimindedir: son sayı küçük düzeltmelerde, ortadaki güçlü yeni özelliklerde, ilk sayı dev güncellemelerde artar. Her büyük sürüm bir bulut adı taşır (1.x Stratus → 2.x Cumulus → 3.x Altostratus → 4.x Nimbostratus → 5.x Cumulonimbus); proje geliştikçe bulut yükselir.

## 🤝 Katkıda Bulunma
Katkılar memnuniyetle karşılanır! Bir [issue](https://github.com/efealibozkurt/Cloud-IDE/issues) açabilir veya doğrudan pull request gönderebilirsiniz. Beta sürüm olduğu için her türlü geri bildirim çok değerlidir.

## 🖼️ Görsel Kaynakları
Kart seçicideki kart fotoğrafları Wikimedia Commons (Creative Commons) ve resmi Deneyap kart belgelerinden alınmıştır. Her görselin yazarı ve lisansı [`CREDITS.md`](src/renderer/src/assets/boards/CREDITS.md) dosyasında listelenir.

## 🧩 Üçüncü Taraf Yazılımlar

Cloud IDE aşağıdaki açık kaynak yazılımlar üzerine kuruludur. Her biri kendi lisansı altındadır; telif hakları sahiplerine aittir.

**Uygulamayla birlikte dağıtılan program**

| Yazılım | Sürüm | Telif | Lisans | Kaynak kod |
|---|---|---|---|---|
| [Arduino CLI](https://github.com/arduino/arduino-cli) | 1.5.1 | Arduino SA | GPL-3.0 | [v1.5.1 etiketi](https://github.com/arduino/arduino-cli/tree/v1.5.1) |

Arduino CLI değiştirilmeden, ayrı bir program olarak pakete eklenir ve Cloud IDE tarafından ayrı bir süreç olarak çalıştırılır. Lisans metni ve bildirim, kurulum klasöründe `resources/arduino-cli/` altında (`LICENSE.txt`, `NOTICE.txt`) yer alır. Bu sürümün kaynak koduna yukarıdaki bağlantıdan ulaşılabilir.

**Başlıca kütüphaneler**

| Yazılım | Lisans |
|---|---|
| [Electron](https://www.electronjs.org/) (Chromium ve Node.js içerir) | MIT; Chromium bileşen lisansları paketteki `LICENSES.chromium.html` dosyasındadır |
| [React](https://react.dev/) | MIT |
| [Monaco Editor](https://github.com/microsoft/monaco-editor) | MIT |
| [Transformers.js](https://github.com/huggingface/transformers.js) | Apache-2.0 |
| [avr8js](https://github.com/wokwi/avr8js) (Arduino Uno simülasyonu) | MIT |
| [wokwi-elements](https://github.com/wokwi/wokwi-elements) (kart ve parça çizimleri) | MIT |
| [Lit](https://github.com/lit/lit) (çizim bileşenlerinin altyapısı) | BSD-3-Clause |
| [ONNX Runtime](https://github.com/microsoft/onnxruntime) | MIT |
| [Node SerialPort](https://serialport.io/) | MIT |
| [electron-store](https://github.com/sindresorhus/electron-store), [electron-updater](https://github.com/electron-userland/electron-builder) | MIT |
| [Tailwind CSS](https://tailwindcss.com/) | MIT |
| [LobeHub Icons](https://github.com/lobehub/lobe-icons) (model ve sağlayıcı logoları) | MIT |
| [Simple Icons](https://simpleicons.org/) (bazı marka logoları) | CC0-1.0 |

Tüm bağımlılıkların tam listesi ve lisansları `package.json` ile `node_modules` içindeki paketlerde bulunur.

**Yapay zekâ modeli**

Yerel bilgi tabanı araması, ilk kullanımda indirilen [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small) gömme modelini (Microsoft, MIT lisansı; [Xenova](https://huggingface.co/Xenova/multilingual-e5-small) ONNX dönüşümü) kullanır. Model uygulama paketinde dağıtılmaz.

**Marka bildirimi**

"Arduino" ve Arduino logosu Arduino SA'nın tescilli markalarıdır. "Deneyap" adı ve logosu ilgili hak sahiplerine aittir. Cloud IDE bağımsız bir projedir; Arduino SA veya Deneyap ile bağlantılı değildir ve onlar tarafından onaylanmamıştır. Bu adlar yalnızca uyumlu donanımı tanımlamak için kullanılır.

Yapay zekâ sağlayıcı ve modellerinin adları ve logoları (EVREN işareti dahil, evren.ssyz.org.tr) ilgili sahiplerinin markalarıdır; yalnızca seçilen hizmeti tanımlamak için kullanılır.

## 📄 Lisans

Copyright © 2026 Efe Ali Bozkurt &lt;iletisim@efealibozkurt.com.tr&gt;

Bu proje **GNU General Public License v3.0 (GPL-3.0)** altında lisanslanmıştır. Ayrıntılı lisans şartları ve yasal haklar için [LICENSE](LICENSE) dosyasına göz atabilirsiniz.

### Ek şartlar (GPL-3.0, 7. madde)

Aşağıdaki şartlar Efe Ali Bozkurt'un yazdığı kod ve görseller için geçerlidir; diğer katkıcıların kodu kendi telifleriyle GPL-3.0 altındadır.

- Uygulamanın **Ayarlar › Hakkında** bölümündeki telif bildirimi ve yazar atfı, değiştirilmiş sürümlerde de korunmalıdır (7b).
- Değiştirilmiş sürümler farklı bir adla dağıtılmalı ve resmi sürüm olmadığı açıkça belirtilmelidir (7c).
- Yazarın adı, yazılı izni olmadan reklam veya tanıtım amacıyla kullanılamaz (7d).
- "Cloud IDE" adı ve logosu için marka hakkı verilmez (7e).

## 👤 Geliştirici

**Efe Ali Bozkurt** — Cloud IDE Yaratıcısı

<p align="left">
  <a href="https://github.com/efealibozkurt"><img src="https://img.shields.io/badge/GitHub-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="mailto:iletisim@efealibozkurt.com.tr"><img src="https://img.shields.io/badge/E--Posta-iletisim%40efealibozkurt.com.tr-EA4335?style=flat-square&logo=mail.ru&logoColor=white" alt="E-Posta" /></a>
</p>

---

<p align="center">Beğendiyseniz depoya ⭐ vermeyi unutmayın<br /><a href="#top">⬆ Başa dön</a></p>

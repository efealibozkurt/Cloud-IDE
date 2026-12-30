# USB cihaz tanıma — ST-Link V2 ve programlayıcılar

Cloud IDE, USB üzerinden bağlanan **seri port oluşturmayan** programlayıcı ve hata
ayıklayıcıları (debugger) da tanır. Örneğin **ST-Link V2** (`0483:3748`) bir seri port
açmaz; bu yüzden port listesinde görünmez. Cloud IDE cihazı USB VID/PID'sinden tanıyıp
üst şeritte adı, türü ve USB yolu ile bildirir.

![ST-Link V2 tanıma şeridi](screenshots/usb-stlink-tanima.jpg)

*USB 3-9 (bus 3) yolunda ST-Link V2 programlayıcı bulundu. Seri port oluşturmaz;
programlayıcı/hata ayıklayıcı olarak bağlıdır.*

## Otomatik tanıma: açılışta takılı ve sonradan takma

Cloud IDE, **ST-Link V2 + STM32F407** hedefini iki durumda da kendiliğinden tanır; kullanıcının
bir düğmeye basması gerekmez:

| Durum | Ne olur? | Süre |
|---|---|---|
| **Program açılmadan önce** USB'de ST-Link + STM32F407 takılı | Uygulama açılır açılmaz yapılan ilk USB taramasında cihaz bulunur, `st-info --probe` hedefi (`0x413`) okur ve **STM32F407 otomatik seçilir** | uygulama açılışı + birkaç saniye |
| **Program açıldıktan sonra** USB'ye ST-Link + STM32F407 takılır | 3 saniyelik hafif USB taraması cihazı yakalar; hedef `0x413` ise **STM32F407 otomatik seçilir** | en geç ~3 sn + `st-info` süresi (≈0,1–0,5 sn) |
| ST-Link takılı ama arkasında hedef yok / SWD yanıt vermiyor | Otomatik seçim yapılmaz; bilgi şeridi "Hedef MCU yanıt vermiyor…" gösterir | — |
| ST-Link + başka bir hedef (ör. STM32F103 `0x410`) | Otomatik STM32F407 seçimi yapılmaz; hedef bilgisi şeritte gösterilir | — |
| Açık bir sketch'in **kayıtlı hedefi** varsa | O hedefin üstüne yazılmaz; şeritte **STM32F407 olarak kullan** düğmesi kalır | — |
| Cihaz USB'den çıkarılıp yeniden takılırsa | Çıkışta otomatik seçim hatırası sıfırlanır; yeniden takınca otomatik seçim tekrar çalışır | — |

Otomatik seçim şu üçlüyü yapar ve sağ panelde **STM32F407 simülasyon kartını** açar:

1. **Kart:** `STMicroelectronics:stm32:GenF4` (üst çubukta *Generic STM32F4 series*)
2. **Kart seçeneği:** `pnum=BLACK_F407VG` (STM32F407VG, 1 MB Flash, LQFP100)
3. **Port:** `stlink:3-9` — port listesindeki **ST-Link (USB programlayıcı)** sanal hedefi
   (numaralar cihazın USB yoluna göre değişir; ör. `stlink:1-4`)

> İlk kurulum sihirbazı veya dil seçimi ekranı açıkken de algılama arka planda çalışır;
> sihirbaz kapatıldığında STM32F407 ve simülasyon kartı hazır gelir. Sihirbazdaki kart
> listesinde **STM32F407 (ST-Link)** de vardır; seçilirse STM32duino çekirdeği kurulur ve
> aynı `pnum=BLACK_F407VG` seçeneği uygulanır.

### Neden kasmıyor? (hafiflik)
- 3 saniyelik tarama yalnızca Linux `sysfs` altındaki küçük metin dosyalarını okur; ağ veya
  `arduino-cli` çağrısı yapmaz.
- `st-info --probe` yalnızca **yeni bir ST-Link görüldüğünde bir kez** çalışır; her 3 saniyede
  hedefe bağlanılmaz (hem hızlı hem de hedefin gereksiz resetlenmesini önler).
- **Pencere arka planda/minimize iken** USB taraması ve 3 saniyelik port yenileme duraklar;
  pencere öne gelince hemen bir tarama yapılır (`visibilitychange` + `focus`).
- Hata durumunda (ST-Link yok, `st-info` yok, hedef yanıt vermiyor) sessizce bekler; arka
  planda biriken iş/CPU tüketimi oluşturmaz.

![STM32F407 açılışta otomatik tanıma](screenshots/stm32f407-acilis-otomatik.jpg)

*ST-Link takılı açılış: kart ve port otomatik seçilmiş, sağda STM32F407 simülasyon kartı açık.*

![USB sonradan takılınca otomatik tanıma](screenshots/stm32f407-hotplug-otomatik.jpg)

*Program açıldıktan sonra USB'ye takılan ST-Link + STM32F407: 3 saniyelik taramada otomatik seçildi.*

## Nasıl çalışır?
- Linux'ta `/sys/bus/usb/devices` taranır (`idVendor`, `idProduct`, `product`,
  `manufacturer`, `busnum`). Arayüzler (`3-9:1.0`) ve kök hub'lar (`usb3`) atlanır;
  yazdırılamayan/binary seri numaraları gösterilmez.
- Cihaz `src/shared/usbCihazlari.ts` içindeki VID/PID tablosuyla eşlenir.
- `KartTanimaBandi` uygulama açılışında ve **3 saniyede bir** USB cihazlarını yoklar.
  Seri port oluşturmayan bir cihaz takıldığında port listesi değişmediği için bu ayrı
  tarama gerekir.
- ST-Link + **STM32F405/407 (chipid `0x413`)** bulunursa yukarıdaki gibi **otomatik seçim**
  yapılır (kart + `pnum=BLACK_F407VG` + `stlink:<yol>` + simülasyon paneli) ve şerit
  kendiliğinden kapanır.
- Otomatik seçim atlanmışsa (ör. açık sketch'in kayıtlı hedefi varsa) veya hedef başka bir
  STM32 ise üstte bilgi şeridi çıkar:
  "`USB 3-9 (bus 3) yolunda ST-Link V2 programlayıcı bulundu. Seri port oluşturmaz;
  programlayıcı/hata ayıklayıcı olarak bağlıdır.`"
- **Kapat** şeridi gizler; aynı cihaz otomatik taramada tekrar gösterilmez. Üst çubuktaki
  **Kartı tanı** düğmesi elle yeniden tarar; seri kart bulunamazsa USB cihazı şerit ve
  bildirim olarak geri gelir:
  "`Seri porttaki kart tanınamadı; USB’de ST-Link V2 programlayıcı bulundu.`"
  (Otomatik seçim daha önce yapıldıysa aynı cihaz için tekrar otomatik seçim yapılmaz;
  dikdörtgen şerit ve **STM32F407 olarak kullan** düğmesi görünür.)
- Seri kart şeridi (ör. bootloader imzasıyla Mega 2560) önceliklidir; USB programlayıcı
  şeridi seri kart şeridi yokken görünür.

> **STM32F407 için ST-Link artık bir yükleme hedefidir:** Port listesine `stlink:<yol>`
> olarak eklenir ve otomatik seçilir. Firmware yazma `st-flash --reset write ... 0x08000000`
> ile ST-Link USB cihazı üzerinden yapılır; `stlink:<yol>` portu bu hedefi ve kart
> ayarlarını (`pnum=BLACK_F407VG`) temsil eder. ST-Link'in firmware yüklemesi için
> `stlink` paketi (`st-info`, `st-flash`) ve udev kuralları gerekir.

## Hedef MCU ve çekirdek tanıma (v0.6.3)

ST-Link adaptörü tanındığında IDE, arkasındaki hedefin **SWD IDCODE**'unu
`st-info --probe` ile okur ve aynı şeridin ikinci satırında gösterir:

> Hedef: STM32F405/407/415/417 (0x413) · Cortex-M4F · 1024 KB Flash · 192 KB SRAM

![ST-Link hedef MCU tanıma](screenshots/stlink-hedef-mcu.jpg)

- Sorgu yalnız cihaz yeni bulunduğunda ve **Kartı tanı** tıklandığında yapılır; her 3
  saniyelik USB taramasında hedefe sürekli bağlanılmaz (hedefi gereksiz resetlememek için).
- `st-info` çıktısındaki `chipid` → MCU ailesi + Cortex çekirdeği tablosuyla eşlenir
  (`src/shared/stlinkHedefi.ts`): ör. `0x413` → STM32F405/407/415/417, **Cortex-M4F**;
  `0x410` → STM32F10x, Cortex-M3; `0x449` → STM32F7x6, Cortex-M7; `0x440` → Cortex-M0;
  `0x460` → Cortex-M0+; `0x482` → Cortex-M33.
- `flash` ve `sram` bayt değerleri KB'a çevrilir (`1048576` → 1024 KB, `196608` → 192 KB).
- Hedef bağlı değilse veya SWD yanıt vermiyorsa: "Hedef MCU yanıt vermiyor (SWD hattı veya
  bağlantı yok)." `st-info` kurulu değilse: "Hedef MCU için stlink aracı (st-info) kurulu
  değil."
- Hedef **STM32F405/407 (chipid 0x413)** ise genellikle hiçbir düğmeye gerek kalmaz:
  Cloud IDE `STMicroelectronics:stm32:GenF4` (`pnum=BLACK_F407VG`) kartını ve
  `stlink:<yol>` portunu **otomatik seçer**, STM32F407 simülasyon kartını açar ve bilgi
  bildirimi gösterir. STM32duino çekirdeği kurulu değilse üstte **STM32 çekirdeğini kur**
  şeridi çıkar (tek tıkla `STMicroelectronics:stm32` kurulumu). Otomatik seçim bir nedenle atlanmışsa (ör. açık sketch'in kendi hedefi
  varsa) ST-Link şeridindeki **STM32F407 olarak kullan** düğmesi aynı seçimi elle yapar.
  Derleme STM32duino, yükleme `st-flash` ile ST-Link üzerinden yapılır; ayrıntı ve donanım
  bağlantısı: [`stm32-f407.md`](stm32-f407.md).
- **Sistem gereksinimi:** `st-info` aracı ve ST-Link USB erişimi. Fedora'da:
  `sudo dnf install stlink` (paket `/usr/lib/udev/rules.d/49-stlinkv2.rules` kuralını da
  getirir; `sudo udevadm control --reload-rules && sudo udevadm trigger --subsystem-match=usb`).
  Bu kurulum yapılmazsa adaptör yine tanınır, yalnız hedef satırı "stlink aracı kurulu
  değil" der.
- Tanıma adımı hedefe **firmware yazmaz**; yalnızca `st-info --probe` ile SWD IDCODE okur.
  Firmware yazma kullanıcı **Derle/Yükle** dediğinde `st-flash` ile yapılır; hata ayıklama
  (breakpoint/adım) henüz yoktur.

## STM32 DFU ve USB CDC
- **DFU (`0483:df11`):** STM32 bootloader modunda port listesine **`dfu:<yol>`** sanal portu
  olarak eklenir (`dfu:3-9 · STM32 DFU (USB yükleyici)`). DFU chip kimliği vermediği için
  otomatik kart seçimi yapılmaz; kart seçilip port `dfu:…` yapıldığında **Yükle** `dfu-util`
  ile çalışır (`dfu-util` kurulu olmalı: `sudo dnf install dfu-util`). DFU modunda otomatik
  Flash yedeği alınmaz; yedek için ST-Link kullanın. Ayrıntı: [`stm32-f407.md`](stm32-f407.md).
- **USB CDC (`0483:5740`):** STM32 Virtual COM Port, seri port listesinde normal port gibi
  görünür (`/dev/ttyACM*`, etiket *STM32 Virtual COM Port*). Kart ayarında `usb=CDC` seçilince
  **Seri Monitör** bu portu kullanır.
- **SWD hata ayıklama:** STM32 seçiliyken üst çubuktaki 🐞 düğmesi `st-util` ile SWD
  oturumu açar (kayıt/bellek okuma, duraklat/devam/adım, 6 donanım kesme noktası); ayrıntı
  [`stm32-f407.md`](stm32-f407.md) §4d.

## Tanınan cihazlar
| Cihaz | VID:PID | Tür |
|---|---|---|
| ST-Link V2 | `0483:3748` | programlayıcı |
| ST-Link V2-1 (Nucleo/Discovery) | `0483:374b` | programlayıcı |
| ST-Link V3 | `0483:374e`, `0483:374f`, `0483:3752`, `0483:3754` | programlayıcı |
| STM32 DFU yükleyici | `0483:df11` | programlayıcı |
| SEGGER J-Link | `1366:0101`, `1366:0105` | debugger |
| CMSIS-DAP / DAPLink | `0d28:0204` | debugger |
| USBasp | `16c0:05dc` | programlayıcı |
| USBtinyISP | `1781:0c9f` | programlayıcı |
| AVRISP mkII | `03eb:2104` | programlayıcı |
| Atmel-ICE | `03eb:2141` | debugger |

Yeni cihaz eklemek için `src/shared/usbCihazlari.ts` içindeki `TABLO`'ya `vid`, `pid`,
`ad`, `aciklama`, `tur` alanlarıyla bir satır eklenir.

## Sınırlar
- USB cihaz listesi şimdilik yalnız **Linux** (`/sys/bus/usb/devices`) üzerinde dolu döner;
  Windows/macOS'ta boş döner (seri port listesi her platformda çalışmaya devam eder).
- Hedef MCU sorgusu `st-info` (stlink paketi) ve Linux udev izni gerektirir; `st-info`
  yoksa yalnız adaptör tanınır, hedef satırı "stlink aracı kurulu değil" der.
- Otomatik seçim yalnız **STM32F405/407/415/417 (`0x413`)** için yapılır; başka STM32
  aileleri (ör. `0x410` F103, `0x449` F7) şeritte bilgi olarak görünür ama otomatik
  STM32F407 seçilmez ve simülasyon kartı açılmaz.
- **STM32duino çekirdeği** (`STMicroelectronics:stm32`) kurulu değilse otomatik seçim yine
  yapılır ve simülasyon kartı görünür; ancak üst çubuktaki kart adı *Kart seçilmedi*
  kalabilir ve derleme/yükleme için çekirdeğin Kart Yöneticisi'nden (veya ilk kurulum
  sihirbazındaki **STM32F407 (ST-Link)** kartından) kurulması gerekir.
- **Hata ayıklama (debug) yoktur:** SWD üzerinden breakpoint, adım adım çalıştırma, register
  inceleme veya canlı bellek okuma bu sürümde yapılmaz; yalnız tanıma + `st-flash` yükleme/reset.
- STM32 DFU (`0483:df11`) cihazı tanınır ama bu sürümde DFU ile yükleme yapılmaz; ST-Link
  (`0483:3748` vb.) üzerinden `st-flash` kullanılır.
- Yalnız `TABLO`'daki bilinen VID/PID'ler tanınır; diğer USB cihazları (klavye alıcısı,
  kamera, Bluetooth vb.) listelenmez.
- Cihaz seri port da oluşturuyorsa (ör. bazı entegre ST-Link'lerde sanal COM) hem USB
  şeridi hem seri kart yolu ilgili şekilde çalışır.

## Dosyalar ve testler
- `src/shared/usbCihazlari.ts` (+ `.test.ts`) — VID/PID tablosu, `usbCihaziBul`,
  `usbCihaziGorunenAd`, `usbCihaziAnahtari`.
- `src/main/services/usbCihazListesi.ts` (+ `.test.ts`) — Linux sysfs okuma; arayüz/kök
  hub atlama, binary seri numarası gizleme.
- `src/shared/stlinkHedefi.ts` (+ `.test.ts`) — `st-info --probe` çıktısı çözümleme,
  chip ID → MCU ailesi/çekirdek tablosu, tek satır hedef özeti.
- `src/main/services/stlinkHedefiOku.ts` — `st-info --probe` çağrısı (5 sn zaman aşımı);
  `arac-yok` / `yanit-yok` / `hedef` sonuçları.
- `src/main/services/SerialService.ts` — `listUsbDevices()`.
- `src/main/ipc/serialIpc.ts`, `src/preload/index.ts`, `src/shared/types.ts` —
  `serial:listUsbDevices` IPC kanalı ve `window.api.serial.listUsbDevices`.
- `src/renderer/src/components/common/KartTanimaBandi.tsx` — 3 saniyelik USB taraması
  (pencere gizliyken duraklar), **otomatik STM32F407 seçimi**, şerit, Kapat davranışı,
  "Kartı tanı" geri dönüşü, ST-Link için hedef MCU satırı.
- `src/renderer/src/components/help/IlkKurulumSihirbazi.tsx` + `src/shared/ilkKurulum.ts` —
  ilk kurulumda **STM32F407 (ST-Link)** kartı ve otomatik çekirdek kurulumu.
- `src/renderer/src/state/AppStateContext.tsx` — `stlink:<yol>` sanal portu; arka planda
  port taramasını duraklatma.
- `src/shared/stm32.ts` — `STM32_GENF4_FQBN`, `STM32F407_PNUM`, `stm32Mi`/`stm32F407Mi`.
- `src/main/services/ArduinoCliService.ts` — STM32 derleme çıktısı + `st-flash` yükleme/reset.
- `src/renderer/src/i18n/en.ts` — İngilizce çeviriler.

## Canlı doğrulama
- **ST-Link V2 + STM32F407 (30 Aralık 2026):** `0483:3748`, USB 3-9, `st-info --probe` →
  `chipid 0x413`, `STM32F4x5_F4x7`, 1024 KB Flash, 192 KB SRAM.
- **Açılışta takılı:** ST-Link takılıyken uygulama açıldı; ilk kurulum ekranı açıkken bile
  kart `Generic STM32F4 series`, port `stlink:3-9` ve sağ panelde **STM32F407 Kart
  Simülasyonu** otomatik geldi (elle tıklama yok).
- **Sonradan takma (hot-plug):** Uygulama USB yokken açıldı, kart *Kart seçilmedi* ve
  simülasyon kapalıydı. USB 03:05:09'da takıldı; 5 saniye sonra yapılan kontrolde kart
  `Generic STM32F4 series`, port `stlink:3-9`, STM32F407 simülasyon kartı açık ve tanıma
  şeridi kapalıydı. Ayarlar `selectedFqbn=STMicroelectronics:stm32:GenF4`,
  `selectedPort=stlink:3-9`, `pnum=BLACK_F407VG` olarak kaydedilmişti.
- **Hedef/şerit:** Hedef yokken/yanıt vermezken şerit "Hedef MCU yanıt vermiyor…" gösterir;
  otomatik seçim yapılmaz. `Kapat` sonrası şerit 4 sn'de tekrar gelmez; **Kartı tanı** ile
  geri gelir.
- **Birim testler:** `src/shared/usbCihazlari.test.ts` (5),
  `src/shared/stlinkHedefi.test.ts` (4), `src/main/services/usbCihazListesi.test.ts` (2),
  `src/shared/ilkKurulum.test.ts` (8), `src/main/services/stm32Yedek.test.ts` (6),
  `src/main/services/stm32Dfu.test.ts` (2), `src/shared/swdProtokol.test.ts` (4) dahil tam
  paket **774 test geçti**, 75 atlandı.
- Ekran görüntüleri: `screenshots/usb-stlink-tanima.jpg`,
  `screenshots/stlink-hedef-mcu.jpg`, `screenshots/stm32f407-acilis-otomatik.jpg`,
  `screenshots/stm32f407-hotplug-otomatik.jpg`, `screenshots/sihirbaz-stm32f407.jpg`.

## Açık kaynak ve ücretlendirme notu
Bu çalışma açık kaynak olarak, ücretsiz paylaşılmak üzere hazırlanmıştır.
**Ücretlendirilemez.** Ücretli bir ürün veya hizmetin parçası yapılamaz; ücretli erişime
kapatılamaz; olduğu gibi ya da değiştirilerek satılamaz. Yalnızca gönüllü yardım/bağış
istenebilir.

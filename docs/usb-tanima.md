# USB cihaz tanıma — ST-Link V2 ve programlayıcılar

Cloud IDE, USB üzerinden bağlanan **seri port oluşturmayan** programlayıcı ve hata
ayıklayıcıları (debugger) da tanır. Örneğin **ST-Link V2** (`0483:3748`) bir seri port
açmaz; bu yüzden port listesinde görünmez. Cloud IDE cihazı USB VID/PID'sinden tanıyıp
üst şeritte adı, türü ve USB yolu ile bildirir.

![ST-Link V2 tanıma şeridi](screenshots/usb-stlink-tanima.jpg)

*USB 3-9 (bus 3) yolunda ST-Link V2 programlayıcı bulundu. Seri port oluşturmaz;
programlayıcı/hata ayıklayıcı olarak bağlıdır.*

## Nasıl çalışır?
- Linux'ta `/sys/bus/usb/devices` taranır (`idVendor`, `idProduct`, `product`,
  `manufacturer`, `busnum`). Arayüzler (`3-9:1.0`) ve kök hub'lar (`usb3`) atlanır;
  yazdırılamayan/binary seri numaraları gösterilmez.
- Cihaz `src/shared/usbCihazlari.ts` içindeki VID/PID tablosuyla eşlenir.
- `KartTanimaBandi` uygulama açılışında ve **3 saniyede bir** USB cihazlarını yoklar.
  Seri port oluşturmayan bir cihaz takıldığında port listesi değişmediği için bu ayrı
  tarama gerekir.
- Bilinen bir programlayıcı/debugger bulunursa üstte şerit çıkar:
  "`USB 3-9 (bus 3) yolunda ST-Link V2 programlayıcı bulundu. Seri port oluşturmaz;
  programlayıcı/hata ayıklayıcı olarak bağlıdır.`"
- **Kapat** şeridi gizler; aynı cihaz otomatik taramada tekrar gösterilmez. Üst çubuktaki
  **Kartı tanı** düğmesi elle yeniden tarar; seri kart bulunamazsa USB cihazı şerit ve
  bildirim olarak geri gelir:
  "`Seri porttaki kart tanınamadı; USB’de ST-Link V2 programlayıcı bulundu.`"
- Seri kart şeridi (ör. bootloader imzasıyla Mega 2560) önceliklidir; USB programlayıcı
  şeridi seri kart şeridi yokken görünür.

> Arduino IDE de ST-Link'i port olarak listelemez (seri port değildir); programlayıcı
> olarak kullanılır. Cloud IDE bu cihazları USB cihazı olarak tanıyıp bilgi verir; kart
> veya yükleme portu olarak seçilemez, yükleme yapmaz.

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
- Hedef **STM32F405/407 (chipid 0x413)** ise ST-Link şeridinde **STM32F407 olarak kullan**
  düğmesi çıkar: `STMicroelectronics:stm32:GenF4` (`pnum=BLACK_F407VG`) kartını ve
  `stlink:<yol>` portunu seçer. Derleme STM32duino, yükleme `st-flash` ile ST-Link
  üzerinden yapılır; ayrıntı: [`stm32-f407.md`](stm32-f407.md).
- **Sistem gereksinimi:** `st-info` aracı ve ST-Link USB erişimi. Fedora'da:
  `sudo dnf install stlink` (paket `/usr/lib/udev/rules.d/49-stlinkv2.rules` kuralını da
  getirir; `sudo udevadm control --reload-rules && sudo udevadm trigger --subsystem-match=usb`).
  Bu kurulum yapılmazsa adaptör yine tanınır, yalnız hedef satırı "stlink aracı kurulu
  değil" der.
- Bu adım da yalnız **tanıma**dır: hedefe firmware yazılmaz, hata ayıklama başlatılmaz.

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
  yoksa yalnız adaptör tanınır.
- Bu bir **tanıma/bilgi** katmanıdır: ST-Link/J-Link ile firmware yükleme veya hata ayıklama
  yapılmaz; yalnız cihaz adı, türü, USB yolu ve bus numarası gösterilir.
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
- `src/renderer/src/components/common/KartTanimaBandi.tsx` — 3 saniyelik USB taraması,
  şerit, Kapat davranışı, "Kartı tanı" geri dönüşü, ST-Link için hedef MCU satırı.
- `src/renderer/src/i18n/en.ts` — İngilizce çeviriler.

## Canlı doğrulama
- Fedora'da takılı **ST-Link V2** (`0483:3748`, sysfs: `3-9`, bus 3, ürün adı
  "STM32 STLink") ile:
  - Uygulama açılışta cihazı otomatik tanıdı; üst şerit çıktı.
  - **Kapat** sonrası 4 saniyelik kontrolde şerit tekrar gelmedi.
  - **Kartı tanı** tıklanınca "Kart taranıyor…" sonrası şerit geri geldi ve
    "Seri porttaki kart tanınamadı; USB’de ST-Link V2 programlayıcı bulundu." bildirimi göründü.
- Hedef MCU: `st-info --probe` → `chipid 0x413`, `dev-type STM32F4x5_F4x7`, 1024 KB Flash,
  192 KB SRAM; IDE şeridinde "Hedef: STM32F405/407/415/417 (0x413) · Cortex-M4F · 1024 KB
  Flash · 192 KB SRAM" göründü. Kapat sonrası 4 sn'de şerit gelmedi; Kartı tanı ile hedef
  satırı yeniden geldi.
- Birim testler: `npx vitest run src/shared/usbCihazlari.test.ts src/shared/stlinkHedefi.test.ts src/main/services/usbCihazListesi.test.ts`
  (9 + 2 test).

## Açık kaynak ve ücretlendirme notu
Bu çalışma açık kaynak olarak, ücretsiz paylaşılmak üzere hazırlanmıştır.
**Ücretlendirilemez.** Ücretli bir ürün veya hizmetin parçası yapılamaz; ücretli erişime
kapatılamaz; olduğu gibi ya da değiştirilerek satılamaz. Yalnızca gönüllü yardım/bağış
istenebilir.

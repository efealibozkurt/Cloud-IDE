import { basename } from 'path'
import { BrowserWindow, dialog, ipcMain, WebContents } from 'electron'
import { ArduinoOperationEvent, ArduinoOperationKind, CompileResult, IPC_CHANNELS } from '@shared/types'
import { ArduinoCliService, OperationCancelledError } from '../services/ArduinoCliService'
import { DeviceLock } from '../services/DeviceLock'
import type { HistoryService } from '../services/HistoryService'
import type { KutuphaneSembolServisi } from '../services/KutuphaneSembolServisi'
import type { SettingsService } from '../services/SettingsService'
import { derlemeyiGecmiseIsle } from '../services/derlemeGecmisi'
import { sketchiDenetle, type KodDenetimiBagimliliklari } from '../services/kodDenetimi'
import { bayraksizMetin, httpAdresi, istegeBagliBayraksiz, mutlakYol } from './yolDogrulama'

/** Kullanıcının "Gözat" diyaloğundan seçtiği son arduino-cli yolu; setCliPath yalnızca bunu kabul eder */
let sonSecilenCliYolu: string | null = null

/** Bir işlemin başladığını/bittiğini/başarısız ya da iptal olduğunu renderer'a bildirir */
async function islemOlaylariIleCalistir<T>(
  gonderici: WebContents,
  kind: ArduinoOperationKind,
  operationId: string,
  gorev: () => Promise<T>
): Promise<T> {
  const olayGonder = (olay: Omit<ArduinoOperationEvent, 'operationId' | 'kind'>): void => {
    gonderici.send(IPC_CHANNELS.arduinoCli.onOperationEvent, { operationId, kind, ...olay } satisfies ArduinoOperationEvent)
  }
  olayGonder({ phase: 'basladi' })
  try {
    const sonuc = await gorev()
    olayGonder({ phase: 'tamamlandi' })
    return sonuc
  } catch (hata) {
    if (hata instanceof OperationCancelledError) {
      olayGonder({ phase: 'iptalEdildi' })
    } else {
      olayGonder({ phase: 'basarisiz', message: hata instanceof Error ? hata.message : String(hata) })
    }
    throw hata
  }
}

/** Üst çubuktaki Derle/Yükle düğmelerinin meşgul durumunu renderer'a bildirir */
async function mesgulKoruyarakCalistir<T>(gonderici: WebContents, gorev: () => Promise<T>): Promise<T> {
  gonderici.send(IPC_CHANNELS.arduinoCli.onBusyChanged, true)
  try {
    return await gorev()
  } finally {
    gonderici.send(IPC_CHANNELS.arduinoCli.onBusyChanged, false)
  }
}

/**
 * ArduinoCliService'i IPC'ye bağlayan ince sarmalayıcı katman. Burada iş
 * mantığı YOKTUR; sadece servis metodlarını çağırıp sonucu döner ve uzun
 * süren işlemlerde ilerleme olaylarını webContents.send ile stream eder.
 */
export function arduinoCliIpcKaydet(
  mainWindow: BrowserWindow,
  service: ArduinoCliService,
  deviceLock: DeviceLock,
  gecmis?: {
    history: HistoryService
    settings: SettingsService
    kutuphaneSembolleri?: KutuphaneSembolServisi
    /** Kurulu çekirdekten kart kimliği (yapay zekâsız kod denetimi için) */
    kimlikGetir?: KodDenetimiBagimliliklari['kimlikGetir']
  }
): void {
  const C = IPC_CHANNELS.arduinoCli

  const derlemeyiKaydet = async (sketchPath: string, fqbn: string, sonuc: CompileResult): Promise<void> => {
    if (gecmis) await derlemeyiGecmiseIsle(gecmis.history, gecmis.settings, sketchPath, fqbn, sonuc)
  }

  ipcMain.handle(C.getStatus, () => service.getStatus())

  ipcMain.handle(C.browseForCliPath, async () => {
    const sonuc = await dialog.showOpenDialog(mainWindow, {
      title: 'arduino-cli çalıştırılabilir dosyasını seç',
      properties: ['openFile'],
      filters:
        process.platform === 'win32'
          ? [{ name: 'Çalıştırılabilir dosya', extensions: ['exe'] }]
          : [{ name: 'Tüm dosyalar', extensions: ['*'] }]
    })
    if (sonuc.canceled || sonuc.filePaths.length === 0) return null
    sonSecilenCliYolu = sonuc.filePaths[0]
    return sonuc.filePaths[0]
  })

  // Çalıştırılabilir yol yalnızca kullanıcının diyalogdan seçtiği dosya olabilir (renderer keyfi .exe veremez)
  ipcMain.handle(C.setCliPath, (_e, yol: unknown) => {
    if (typeof yol !== 'string' || !sonSecilenCliYolu || yol !== sonSecilenCliYolu) {
      throw new Error('arduino-cli yolu yalnızca "Gözat" ile seçilebilir')
    }
    return service.setCliPath(yol)
  })
  ipcMain.handle(C.getBoardManagerUrls, () => service.getBoardManagerUrls())
  ipcMain.handle(C.addBoardManagerUrl, (_e, url: unknown) => service.addBoardManagerUrl(httpAdresi(url, 'Kart yöneticisi adresi')))
  ipcMain.handle(C.removeBoardManagerUrl, (_e, url: unknown) => service.removeBoardManagerUrl(bayraksizMetin(url, 'Adres', 2000)))

  ipcMain.handle(C.updateIndex, (e) =>
    islemOlaylariIleCalistir(e.sender, 'updateIndex', 'update-index', () => service.updateIndex())
  )

  ipcMain.handle(C.listCores, () => service.listCores())
  ipcMain.handle(C.searchCores, (_e, query: unknown) => service.searchCores(bayraksizMetin(query, 'Arama')))

  ipcMain.handle(C.installCore, (e, id: unknown, operationId: string) =>
    islemOlaylariIleCalistir(e.sender, 'installCore', operationId, () =>
      service.installCore(bayraksizMetin(id, 'Paket kimliği'), operationId, (satir) =>
        e.sender.send(C.onOperationEvent, {
          operationId,
          kind: 'installCore',
          phase: 'log',
          message: satir
        } satisfies ArduinoOperationEvent)
      )
    )
  )
  ipcMain.handle(C.uninstallCore, (_e, id: unknown) => service.uninstallCore(bayraksizMetin(id, 'Paket kimliği')))

  ipcMain.handle(C.listPorts, () => service.listPorts())
  ipcMain.handle(C.listAllBoards, () => service.listAllBoards())
  ipcMain.handle(C.probeBoard, (e, port: unknown) => {
    if (typeof port !== 'string' || !/^[A-Za-z0-9_./:\\-]{2,120}$/.test(port)) {
      throw new Error('Geçersiz seri port adı')
    }
    return mesgulKoruyarakCalistir(e.sender, () => deviceLock.runUpload(port, () => service.probeBoard(port)))
  })
  ipcMain.handle(C.resetTarget, (e) =>
    mesgulKoruyarakCalistir(e.sender, () => deviceLock.runExclusive(() => service.resetTarget()))
  )
  ipcMain.handle(C.stm32Yedekleri, () => service.stm32Yedekleri())
  ipcMain.handle(C.stm32YedekGeriYukle, (e, operationIdHam: unknown, dosyaHam: unknown) => {
    const operationId = bayraksizMetin(operationIdHam, 'İşlem kimliği', 120)
    const dosya = typeof dosyaHam === 'string' && /^stm32[a-z0-9]+-yedek-[0-9]{8}-[0-9]{6}(?:-[0-9]+)?\.bin$/.test(dosyaHam) ? dosyaHam : undefined
    return mesgulKoruyarakCalistir(e.sender, () =>
      deviceLock.runExclusive(() =>
        islemOlaylariIleCalistir(e.sender, 'upload', operationId, () =>
          service.stm32YedekGeriYukle(operationId, dosya, (satir) =>
            e.sender.send(C.onOperationEvent, {
              operationId,
              kind: 'upload',
              phase: 'log',
              message: satir
            } satisfies ArduinoOperationEvent)
          )
        )
      )
    )
  })

  ipcMain.handle(C.listLibraries, (_e, force?: boolean) => service.listLibraries(force))
  ipcMain.handle(C.getLibrarySymbols, (_e, force?: unknown) =>
    gecmis?.kutuphaneSembolleri
      ? gecmis.kutuphaneSembolleri.sembolleriGetir(force === true)
      : { olusturulmaZamani: Date.now(), kutuphaneler: [] }
  )
  ipcMain.handle(C.searchLibraries, (_e, query: unknown) => service.searchLibraries(bayraksizMetin(query, 'Arama')))

  ipcMain.handle(C.installLibrary, (e, name: unknown, version: unknown, operationId: string) =>
    islemOlaylariIleCalistir(e.sender, 'installLibrary', operationId, async () => {
      await service.installLibrary(
        bayraksizMetin(name, 'Kütüphane adı'),
        istegeBagliBayraksiz(version, 'Sürüm'),
        operationId,
        (satir) =>
          e.sender.send(C.onOperationEvent, {
            operationId,
            kind: 'installLibrary',
            phase: 'log',
            message: satir
          } satisfies ArduinoOperationEvent)
      )
      gecmis?.kutuphaneSembolleri?.onbellegiTemizle()
    })
  )
  ipcMain.handle(C.decodeCrash, (_e, lines: unknown) => {
    if (!Array.isArray(lines) || lines.length > 500 || lines.some((l) => typeof l !== 'string' || l.length > 4000)) {
      throw new Error('Geçersiz seri satırları')
    }
    return service.cokmeCoz(lines as string[])
  })
  ipcMain.handle(C.prepareBoardTest, (_e, fqbn: unknown) => service.kartTestiHazirla(bayraksizMetin(fqbn, 'Kart kimliği')))
  const gunluk = (gonderici: WebContents, operationId: string, kind: ArduinoOperationKind) => (satir: string): void =>
    gonderici.send(C.onOperationEvent, { operationId, kind, phase: 'log', message: satir } satisfies ArduinoOperationEvent)

  ipcMain.handle(C.installZipLibrary, async (e, operationId: string) => {
    const secim = await dialog.showOpenDialog(mainWindow, {
      title: 'ZIP kütüphanesi seçin (yalnızca güvendiğiniz kaynaklardan kurun)',
      filters: [{ name: 'ZIP', extensions: ['zip'] }],
      properties: ['openFile']
    })
    const yol = secim.filePaths[0]
    if (secim.canceled || !yol) return null
    await islemOlaylariIleCalistir(e.sender, 'installLibrary', operationId, () =>
      service.installZipLibrary(yol, operationId, gunluk(e.sender, operationId, 'installLibrary'))
    )
    gecmis?.kutuphaneSembolleri?.onbellegiTemizle()
    return basename(yol)
  })

  ipcMain.handle(C.exportBinary, async (e, sketchPathHam: unknown, fqbnHam: unknown, operationId: string) => {
    const sketchPath = mutlakYol(sketchPathHam, 'Sketch yolu')
    const fqbn = bayraksizMetin(fqbnHam, 'Kart kimliği')
    const secim = await dialog.showOpenDialog(mainWindow, {
      title: 'Derlenmiş dosyaların kaydedileceği klasör',
      properties: ['openDirectory', 'createDirectory']
    })
    const hedef = secim.filePaths[0]
    if (secim.canceled || !hedef) return null
    return mesgulKoruyarakCalistir(e.sender, () =>
      deviceLock.runExclusive(() =>
        islemOlaylariIleCalistir(e.sender, 'compile', operationId, () =>
          service.ikiliDosyaAktar(sketchPath, fqbn, hedef, operationId, gunluk(e.sender, operationId, 'compile'))
        )
      )
    )
  })

  ipcMain.handle(C.uploadFilesystem, (e, sketchPathHam: unknown, fqbnHam: unknown, portHam: unknown, operationId: string) => {
    const sketchPath = mutlakYol(sketchPathHam, 'Sketch yolu')
    const fqbn = bayraksizMetin(fqbnHam, 'Kart kimliği')
    const port = bayraksizMetin(portHam, 'Port', 200)
    return mesgulKoruyarakCalistir(e.sender, () =>
      deviceLock.runUpload(port, () =>
        islemOlaylariIleCalistir(e.sender, 'upload', operationId, () =>
          service.dosyaSistemiYukle(sketchPath, fqbn, port, operationId, gunluk(e.sender, operationId, 'upload'))
        )
      )
    )
  })

  ipcMain.handle(C.getBoardOptions, (_e, fqbn: unknown) => service.kartSecenekleri(bayraksizMetin(fqbn, 'Kart kimliği')))
  ipcMain.handle(C.getPinIdentity, (_e, fqbn: unknown) => service.pinKimligi(bayraksizMetin(fqbn, 'Kart kimliği')))
  ipcMain.handle(C.listUpdatableLibraries, (_e, force?: boolean) => service.guncellenebilirKutuphaneler(force === true))
  ipcMain.handle(C.suggestLibrary, (_e, header: unknown) => service.kutuphaneOner(bayraksizMetin(header, 'Başlık')))
  ipcMain.handle(C.uninstallLibrary, async (_e, name: unknown) => {
    await service.uninstallLibrary(bayraksizMetin(name, 'Kütüphane adı'))
    gecmis?.kutuphaneSembolleri?.onbellegiTemizle()
  })

  ipcMain.handle(C.listExamples, () => service.listExamples())

  ipcMain.handle(C.compile, (e, sketchPathHam: unknown, fqbnHam: unknown, operationId: string) =>
    mesgulKoruyarakCalistir(e.sender, () =>
      deviceLock.runExclusive(() =>
        islemOlaylariIleCalistir(e.sender, 'compile', operationId, () => {
          const sketchPath = mutlakYol(sketchPathHam, 'Sketch yolu')
          const fqbn = bayraksizMetin(fqbnHam, 'Kart kimliği')
          return service
            .compile(sketchPath, fqbn, operationId, (satir) =>
              e.sender.send(C.onOperationEvent, {
                operationId,
                kind: 'compile',
                phase: 'log',
                message: satir
              } satisfies ArduinoOperationEvent)
            )
            .then(async (sonuc) => {
              await derlemeyiKaydet(sketchPath, fqbn, sonuc)
              // Yapay zekâsız kod denetimi: Sorunlar paneli ve editör işaretleri için
              sonuc.denetim = (
                await sketchiDenetle(
                  { kimlikGetir: gecmis?.kimlikGetir, kutuphaneSembolleri: gecmis?.kutuphaneSembolleri },
                  { klasor: sketchPath, board: { fqbn }, sonuc }
                )
              ).kod
              return sonuc
            })
        })
      )
    )
  )

  // Kart simülasyonu için sessiz derleme: Çıktı panelini açmaz, yalnız HEX döner
  ipcMain.handle(C.compileHex, (e, sketchPathHam: unknown, fqbnHam: unknown, operationId: string) => {
    const sketchPath = mutlakYol(sketchPathHam, 'Sketch yolu')
    const fqbn = bayraksizMetin(fqbnHam, 'Kart kimliği')
    return mesgulKoruyarakCalistir(e.sender, () =>
      deviceLock.runExclusive(() => service.simulasyonHex(sketchPath, fqbn, operationId))
    )
  })

  // Not: arduino-cli'nin upload komutu kendi başına ASLA derlemez (yalnızca
  // önceden derlenmiş binary arar, bulamazsa "Compiled sketch not found"
  // hatasıyla başarısız olur — ölçülerek doğrulandı). "Yükle"nin her zaman
  // taze bir derlemeyle başlaması gerekliliği burada DEĞİL, renderer'daki
  // `uploadActive()` içinde sağlanır (önce ayrı bir `compile` çağrısı,
  // başarılıysa bu `upload` çağrısı): böylece derleme adımı bu servisin
  // mutex'ini/port kilidini hiç tutmaz, yalnızca asıl flash adımı sırasında
  // seri port kapatılır.
  ipcMain.handle(C.upload, (e, sketchPathHam: unknown, fqbnHam: unknown, portHam: unknown, operationId: string) => {
    const sketchPath = mutlakYol(sketchPathHam, 'Sketch yolu')
    const fqbn = bayraksizMetin(fqbnHam, 'Kart kimliği')
    const port = bayraksizMetin(portHam, 'Port', 200)
    return mesgulKoruyarakCalistir(e.sender, () =>
      deviceLock.runUpload(port, () =>
        islemOlaylariIleCalistir(e.sender, 'upload', operationId, () =>
          service
            .upload(sketchPath, fqbn, port, operationId, (satir) =>
              e.sender.send(C.onOperationEvent, {
                operationId,
                kind: 'upload',
                phase: 'log',
                message: satir
              } satisfies ArduinoOperationEvent)
            )
            .then(async (sonuc) => {
              if (sonuc.success) {
                await gecmis?.history.yuklemeIsaretle(sketchPath).catch((h) => console.warn('[geçmiş] yükleme işareti yazılamadı:', h instanceof Error ? h.message : h))
              }
              return sonuc
            })
        )
      )
    )
  })

  ipcMain.handle(C.cancelOperation, (_e, operationId: string) => service.cancelOperation(operationId))
}

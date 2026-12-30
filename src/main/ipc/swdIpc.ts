import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/types'
import { SwdDebugService } from '../services/SwdDebugService'

/** SWD hata ayıklama servisini IPC'ye bağlar */
export function swdIpcKaydet(servis: SwdDebugService): void {
  const C = IPC_CHANNELS.swd
  ipcMain.handle(C.baslat, () => servis.baslat())
  ipcMain.handle(C.durum, () => servis.durum())
  ipcMain.handle(C.devam, () => servis.devam())
  ipcMain.handle(C.duraklat, () => servis.duraklat())
  ipcMain.handle(C.adimla, () => servis.adimla())
  ipcMain.handle(C.kayitlar, () => servis.kayitlariOku())
  ipcMain.handle(C.bellekOku, (_e, adres: unknown, uzunluk: unknown) => {
    if (typeof adres !== 'string' || typeof uzunluk !== 'number') throw new Error('Geçersiz bellek isteği')
    return servis.bellekOku(adres, uzunluk)
  })
  ipcMain.handle(C.kesmeEkle, (_e, adres: unknown) => {
    if (typeof adres !== 'string') throw new Error('Geçersiz kesme adresi')
    return servis.kesmeEkle(adres)
  })
  ipcMain.handle(C.kesmeSil, (_e, adres: unknown) => {
    if (typeof adres !== 'string') throw new Error('Geçersiz kesme adresi')
    return servis.kesmeSil(adres)
  })
  ipcMain.handle(C.kesmeler, () => servis.kesmeleriMetneCevir())
  ipcMain.handle(C.kapat, () => servis.kapat())
}

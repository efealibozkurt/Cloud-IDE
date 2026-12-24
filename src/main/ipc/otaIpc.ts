import { BrowserWindow, dialog, ipcMain } from 'electron'
import { otaHedefDogrula } from '@shared/otaTespit'
import { IPC_CHANNELS, type OtaProgressEvent, type OtaStartParams } from '@shared/types'
import type { OtaService } from '../services/OtaService'
import type { SecretsService } from '../services/SecretsService'
import { mutlakYol } from './yolDogrulama'

const OP_ID_DESENI = /^[\w-]{1,80}$/

/** Kullanıcının `browseBin` diyaloğundan seçtiği son .bin yolu; renderer keyfi dosya veremez. */
let sonSecilenBinYolu: string | null = null

export function otaIpcKaydet(mainWindow: BrowserWindow, ota: OtaService, secrets: SecretsService): void {
  const C = IPC_CHANNELS.ota

  ipcMain.handle(C.discover, (_e, timeoutMs?: unknown) => {
    const ms = typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) ? timeoutMs : 2800
    return ota.discover(ms)
  })

  ipcMain.handle(C.browseBin, async () => {
    const sonuc = await dialog.showOpenDialog(mainWindow, {
      title: 'OTA için .bin firmware dosyası seç',
      properties: ['openFile'],
      filters: [{ name: 'Firmware imajı (.bin)', extensions: ['bin'] }]
    })
    if (sonuc.canceled || sonuc.filePaths.length === 0) return null
    sonSecilenBinYolu = sonuc.filePaths[0]
    return sonuc.filePaths[0]
  })

  ipcMain.handle(C.hasSavedPassword, (_e, host: unknown) => {
    if (typeof host !== 'string' || !host.trim()) return false
    const h = otaHedefDogrula(host)
    return h.ok ? secrets.hasOtaPassword(h.host) : false
  })

  ipcMain.handle(C.clearSavedPassword, (_e, host: unknown) => {
    if (typeof host !== 'string' || !host.trim()) return
    const h = otaHedefDogrula(host)
    if (h.ok) secrets.clearOtaPassword(h.host)
  })

  ipcMain.handle(C.cancel, (_e, operationId: unknown) => {
    if (typeof operationId !== 'string' || !OP_ID_DESENI.test(operationId)) return false
    return ota.cancel(operationId)
  })

  ipcMain.handle(C.start, (event, ham: unknown) => {
    if (!ham || typeof ham !== 'object') throw new Error('Geçersiz OTA parametresi')
    const p = ham as Partial<OtaStartParams>
    if (typeof p.operationId !== 'string' || !OP_ID_DESENI.test(p.operationId)) {
      throw new Error('Geçersiz OTA işlem kimliği')
    }
    if (typeof p.host !== 'string') throw new Error('Geçersiz OTA hedef adresi')
    const hedef = otaHedefDogrula(p.host)
    if (!hedef.ok) throw new Error(hedef.hata)

    const port = Number(p.port)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Geçersiz OTA portu')
    if (p.protocol !== 'arduino-ota' && p.protocol !== 'http-update') throw new Error('Geçersiz OTA protokolü')

    let binPath: string | undefined
    if (p.binPath !== undefined && p.binPath !== '') {
      if (typeof p.binPath !== 'string' || !sonSecilenBinYolu || p.binPath !== sonSecilenBinYolu) {
        throw new Error('.bin dosyası yalnızca "Dosya seç" diyaloğu ile seçilebilir.')
      }
      binPath = mutlakYol(p.binPath, '.bin dosyası')
    }

    const sketchPath =
      typeof p.sketchPath === 'string' && p.sketchPath.trim() ? mutlakYol(p.sketchPath, 'Sketch yolu') : undefined
    const fqbn = typeof p.fqbn === 'string' && p.fqbn.trim() ? p.fqbn.trim().slice(0, 200) : undefined
    const httpPath =
      typeof p.httpPath === 'string' && p.httpPath.startsWith('/') ? p.httpPath.slice(0, 120) : undefined
    const password = typeof p.password === 'string' ? p.password.slice(0, 256) : undefined

    const sender = event.sender
    return ota.start(
      {
        operationId: p.operationId,
        host: hedef.host,
        port,
        protocol: p.protocol,
        target: p.target === 'filesystem' ? 'filesystem' : 'firmware',
        httpPath,
        binPath,
        sketchPath,
        fqbn,
        password,
        rememberPassword: p.rememberPassword === true,
        useSavedPassword: p.useSavedPassword === true
      },
      (olay: OtaProgressEvent) => {
        if (!sender.isDestroyed()) sender.send(C.onProgress, olay)
      }
    )
  })
}

import { ipcMain } from 'electron'
import { IPC_CHANNELS } from '@shared/types'
import type { SimulasyonModelService } from '../services/SimulasyonModelService'

/** Simülasyon modeli kurulum/listedeleme IPC uçları */
export function simulasyonModelleriIpcKaydet(service: SimulasyonModelService): void {
  ipcMain.handle(IPC_CHANNELS.simulasyonModelleri.list, () => service.list())
  ipcMain.handle(IPC_CHANNELS.simulasyonModelleri.install, (_e, id: unknown) => {
    if (typeof id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(id)) throw new Error('Geçersiz simülasyon modeli kimliği')
    return service.install(id)
  })
  ipcMain.handle(IPC_CHANNELS.simulasyonModelleri.uninstall, (_e, id: unknown) => {
    if (typeof id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(id)) throw new Error('Geçersiz simülasyon modeli kimliği')
    return service.uninstall(id)
  })
}

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { stlinkCiktiCoz, type StlinkHedefSonucu } from '@shared/stlinkHedefi'

const calistir = promisify(execFile)

/**
 * ST-Link'e bağlı hedef MCU'yu `st-info --probe` ile okur (SWD/JTAG IDCODE).
 * - `st-info` kurulu değilse `arac-yok`
 * - Hedef bağlı değilse/yanıt vermiyorsa `yanit-yok`
 * - Hedef bulunursa chip ID, MCU ailesi, Cortex çekirdeği, Flash/SRAM ile `hedef`
 */
export async function stlinkHedefiOku(): Promise<StlinkHedefSonucu> {
  try {
    const { stdout } = await calistir('st-info', ['--probe'], {
      timeout: 5000,
      encoding: 'utf8',
      maxBuffer: 64 * 1024
    })
    const hedef = stlinkCiktiCoz(String(stdout))
    return hedef ? { durum: 'hedef', hedef } : { durum: 'yanit-yok' }
  } catch (hata) {
    const e = hata as NodeJS.ErrnoException & { stdout?: string | Buffer }
    if (e.code === 'ENOENT') return { durum: 'arac-yok' }
    const stdout = typeof e.stdout === 'string' ? e.stdout : Buffer.isBuffer(e.stdout) ? e.stdout.toString('utf8') : ''
    const hedef = stdout ? stlinkCiktiCoz(stdout) : null
    return hedef ? { durum: 'hedef', hedef } : { durum: 'yanit-yok' }
  }
}

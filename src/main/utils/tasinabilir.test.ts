import { mkdtemp, readdir, readFile, rename, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { ChatService } from '../services/ChatService'
import { ISARET_DOSYASI, tasinabilirKokBul, YolCevirici } from './tasinabilir'

const kok = resolve('CloudIDE')
const exe = join(kok, 'Cloud IDE.exe')

describe('tasinabilirKokBul', () => {
  const isaretVar = (yol: string): boolean => yol === join(kok, ISARET_DOSYASI)

  it('işaret dosyası varsa exe klasörünü döner', () => {
    expect(tasinabilirKokBul(exe, true, 'win32', isaretVar)).toBe(kok)
  })

  it('kurulu sürümde, geliştirmede ve Windows dışında kapalıdır', () => {
    expect(tasinabilirKokBul(exe, true, 'win32', () => false)).toBeNull()
    expect(tasinabilirKokBul(exe, false, 'win32', isaretVar)).toBeNull()
    expect(tasinabilirKokBul(exe, true, 'linux', isaretVar)).toBeNull()
  })
})

describe('YolCevirici', () => {
  const yollar = new YolCevirici(kok)
  const sketch = join(kok, 'Cloud_IDE_Sketches', 'blink')

  it('klasör içindeki yolu göreli saklar, yeni konumda çözer', () => {
    const kayit = yollar.sakla(sketch)
    expect(kayit).toBe('@kok/Cloud_IDE_Sketches/blink')
    const yeniKok = resolve('USB', 'CloudIDE')
    expect(new YolCevirici(yeniKok).coz(kayit)).toBe(join(yeniKok, 'Cloud_IDE_Sketches', 'blink'))
  })

  it('klasör dışındaki yola dokunmaz', () => {
    const disarida = resolve('baska', 'blink')
    expect(yollar.sakla(disarida)).toBe(disarida)
    expect(yollar.coz(disarida)).toBe(disarida)
  })

  it('kurulu sürümde (kök yok) hiçbir şeyi değiştirmez', () => {
    expect(new YolCevirici().sakla(sketch)).toBe(sketch)
    expect(new YolCevirici().coz(sketch)).toBe(sketch)
  })
})

describe('taşınan klasörde sohbetler', () => {
  let gecici = ''
  afterEach(async () => {
    if (gecici) await rm(gecici, { recursive: true, force: true })
  })

  it('klasör yeniden adlandırılınca sohbet bulunur ve aynı dosyaya yazılır', async () => {
    gecici = await mkdtemp(join(tmpdir(), 'cloudide-tasinabilir-'))
    const servis = (klasor: string): ChatService => new ChatService(join(klasor, 'data'), new YolCevirici(klasor))

    const eski = join(gecici, 'eski')
    const oturum = await servis(eski).createSession(join(eski, 'Cloud_IDE_Sketches', 'blink'), 'blink')
    const yeni = join(gecici, 'yeni')
    await rename(eski, yeni)

    const yeniSketch = join(yeni, 'Cloud_IDE_Sketches', 'blink')
    const bulunan = await servis(yeni).getSession(oturum.id)
    expect(bulunan?.sketchPath).toBe(yeniSketch)
    await servis(yeni).saveSession(bulunan!)

    expect(await servis(yeni).getSessions(yeniSketch)).toHaveLength(1)
    const dosyalar = await readdir(join(yeni, 'data', 'chats'))
    expect(dosyalar).toHaveLength(1)
    expect(await readFile(join(yeni, 'data', 'chats', dosyalar[0]), 'utf8')).toContain('@kok/Cloud_IDE_Sketches/blink')
  })
})

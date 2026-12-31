import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { turkceIskelet, turkceKoduCevir } from '@shared/turkceKod'
import { SketchService } from './SketchService'
import { turkceAynaKlasoru, turkceHazirla, turkceSketchMi } from './turkceDerleme'

const TMP = mkdtempSync(join(tmpdir(), 'cloudide-turkce-birim-'))
const KOK = join(TMP, 'ayna')
afterAll(() => rmSync(TMP, { recursive: true, force: true }))

function sketch(ad: string, dosyalar: Record<string, string>): string {
  const klasor = join(TMP, ad)
  for (const [yol, icerik] of Object.entries(dosyalar)) {
    mkdirSync(join(klasor, yol, '..'), { recursive: true })
    writeFileSync(join(klasor, yol), icerik)
  }
  return klasor
}

const ANA = ['// cloudide:türkçe', 'boş kurulum() {}', 'boş döngü() { tam sayaç = 1; bekle(sayaç) }'].join('\n')

describe('turkceHazirla', () => {
  let klasor = ''
  beforeAll(() => {
    klasor = sketch('yanip', {
      'yanip.ino': ANA,
      'sade.h': 'int bekle_say = 1; // Türkçe işareti yok',
      'src/alt.cpp': '// cloudide: turkce\ntam altDeger() { döndür 1; }',
      'data/web.html': '<p>veri</p>'
    })
  })

  it('Türkçe olmayan sketch için null döner', async () => {
    const duz = sketch('duz', { 'duz.ino': 'void setup() {} void loop() {}' })
    expect(await turkceHazirla(duz, KOK)).toBeNull()
    expect(await turkceSketchMi(duz)).toBe(false)
  })

  it('işaretli dosyaları çevirip ayrı klasöre yazar, özgün dosyaya dokunmaz', async () => {
    const t = await turkceHazirla(klasor, KOK)
    expect(t?.klasor).toBe(turkceAynaKlasoru(KOK, klasor))
    const oku = (yol: string): string => readFileSync(join(t!.klasor, yol), 'utf8')
    expect(oku('yanip.ino')).toContain('void loop() { int tr_sayac_g = 1; delay(tr_sayac_g) }')
    expect(oku('src/alt.cpp')).toContain('int altDeger() { return 1; }')
    expect(oku('sade.h')).toContain('bekle_say')
    expect(existsSync(join(t!.klasor, 'data'))).toBe(false)
    expect(readFileSync(join(klasor, 'yanip.ino'), 'utf8')).toBe(ANA)
  })

  it('derleyici çıktısındaki yolu, adı, komutu ve sütunu geri çevirir', async () => {
    const t = (await turkceHazirla(klasor, KOK))!
    const cppSatiri = turkceKoduCevir(ANA).kod.split('\n')[2]
    const dosya = join(t.klasor, 'yanip.ino')
    const sonuc = t.sonucuCevir({
      success: false,
      log: `${dosya}:3:1: error: 'tr_sayac_g'`,
      errors: [
        {
          dosya: dosya.replace(/\\/g, '/'),
          satir: 3,
          sutun: cppSatiri.indexOf('delay') + 1,
          tur: 'error',
          mesaj: "expected ';' before 'tr_sayac_g' in call to 'delay'",
          hamMetin: ''
        }
      ]
    })
    expect(sonuc.log).toBe(`${join(klasor, 'yanip.ino')}:3:1: error: 'sayaç'`)
    const [hata] = sonuc.errors
    expect(hata.dosya.replace(/\\/g, '/')).toBe(join(klasor, 'yanip.ino').replace(/\\/g, '/'))
    expect(hata.sutun).toBe(ANA.split('\n')[2].indexOf('bekle') + 1)
    expect(hata.mesaj).toBe("expected ';' before 'sayaç' in call to 'bekle'")
  })

  it('ayrılmış kelime hatasını özgün dosyayla bildirir', async () => {
    const hatali = sketch('hatali', { 'hatali.ino': '// cloudide:türkçe\ntam bekle = 1;' })
    expect((await turkceHazirla(hatali, KOK))?.hatalar).toMatchObject([{ dosya: join(hatali, 'hatali.ino'), satir: 2, tur: 'error' }])
  })
})

describe('öğrenci modunda yeni sketch', () => {
  it('Türkçe iskeletle açılır ve hatasız çevrilir', async () => {
    const bilgi = await new SketchService().createNew(join(TMP, 'yeni'), 'ilk', true)
    const kod = readFileSync(join(bilgi.folderPath, 'ilk.ino'), 'utf8')
    expect(kod).toBe(turkceIskelet('ilk'))
    expect(turkceKoduCevir(kod).hatalar).toEqual([])
    expect(await turkceSketchMi(bilgi.folderPath)).toBe(true)
  })
})

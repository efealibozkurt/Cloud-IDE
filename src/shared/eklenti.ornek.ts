import type { Blok, BlokDurumu } from './bloktanKod'
import { eklentiBlokTuru, HAZIR_EKLENTILER, type Eklenti } from './eklenti'

const sayi = (NUM: number): { shadow: Blok } => ({ shadow: { type: 'math_number', fields: { NUM } } })
const zincir = (bloklar: Blok[]): Blok => bloklar.reduceRight((sonraki, b) => ({ ...b, next: { block: sonraki } }))
const metin = (TEXT: string): { shadow: Blok } => ({ shadow: { type: 'text', fields: { TEXT } } })

/** Testler için: bir eklentinin bütün komutlarını birer kez çalıştıran program; değer verenler seri porta yazılır */
export function tumKomutlarProgrami(e: Eklenti): BlokDurumu {
  const bloklar = e.komutlar.map((k): Blok => {
    const blok: Blok = {
      type: eklentiBlokTuru(e.id, k.ad),
      inputs: Object.fromEntries(
        k.girdiler.map((g) => [g.ad, g.tur === 'metin' || g.tur === 'herhangi' ? metin(String(g.varsayilan ?? '')) : sayi(Number(g.varsayilan ?? 0))])
      )
    }
    return k.dondurur ? { type: 'bi_yazdir', inputs: { DEGER: { block: blok } } } : blok
  })
  return { eklentiler: [e], blocks: { languageVersion: 0, blocks: [{ type: 'bi_dongu', inputs: { GOVDE: { block: zincir(bloklar) } } }] } }
}

/** Testler için: servo ve OLED eklentilerinin bütün komutlarını kullanan blok programı */
export function ornekEklentiProgrami(): BlokDurumu {
  const [servoEklentisi, oledEklentisi] = HAZIR_EKLENTILER
  const servo = (komut: string, inputs: Blok['inputs'] = {}): Blok => ({ type: `ek.servo.${komut}`, fields: { NESNE: 'servo2' }, inputs })
  const oled = (komut: string, inputs: Blok['inputs'] = {}): Blok => ({ type: `ek.oled_ssd1306.${komut}`, inputs })
  const aciOku = servo('açıOku')
  return {
    eklentiler: [servoEklentisi, oledEklentisi],
    blocks: {
      languageVersion: 0,
      blocks: [
        { type: 'bi_kurulum', inputs: { GOVDE: { block: servo('bağla', { pin: sayi(9) }) } } },
        {
          type: 'bi_dongu',
          inputs: {
            GOVDE: {
              block: zincir([
                servo('açıYap', { derece: sayi(90) }),
                oled('temizle'),
                oled('yazıBoyutu', { boyut: sayi(2) }),
                oled('imleçKoy', { x: sayi(0), y: sayi(0) }),
                oled('satırYaz', { deger: metin('Merhaba') }),
                oled('satırYaz', { deger: { block: aciOku } }),
                oled('çizgiÇiz', { x1: sayi(0), y1: sayi(0), x2: sayi(127), y2: sayi(63) }),
                oled('daireÇiz', { x: sayi(64), y: sayi(32), r: sayi(20) })
              ])
            }
          }
        }
      ]
    }
  }
}

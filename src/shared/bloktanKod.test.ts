import { describe, expect, it } from 'vitest'
import { izliKod,
  blokDosyasiOku,
  blokDosyasiYaz,
  blokIskeleti,
  bloklardanKod,
  blokSatiriniAyir,
  blokSatiriniBirlestir,
  bosIskeletMi,
  type Blok,
  type BlokDurumu
} from './bloktanKod'
import { turkceKoduCevir, turkceMi, turkceIskelet } from './turkceKod'
import { HER_BLOK } from './bloktanKod.ornek'

const program = (kurulum: Blok[], dongu: Blok[], variables: BlokDurumu['variables'] = []): BlokDurumu => {
  const zincir = (b: Blok[]): Blok | undefined =>
    b.reduceRight<Blok | undefined>((sonraki, x) => ({ ...x, next: sonraki && { block: sonraki } }), undefined)
  const kok = (type: string, b: Blok[]): Blok => ({ type, inputs: { GOVDE: { block: zincir(b) } } })
  return { blocks: { blocks: [kok('bi_kurulum', kurulum), kok('bi_dongu', dongu)] }, variables }
}
const sayi = (n: number): { shadow: Blok } => ({ shadow: { type: 'math_number', fields: { NUM: n } } })
const ata = (id: string, block: Blok): Blok => ({ type: 'variables_set', fields: { VAR: { id } }, inputs: { VALUE: { block } } })

describe('bloktanKod', () => {
  it('başlangıç projesi derlenebilir Türkçe kod üretir ve LED pinini kendisi ayarlar', () => {
    const kod = bloklardanKod(blokIskeleti())
    expect(turkceMi(kod)).toBe(true)
    expect(kod).toContain('pinAyarla(DAHİLİ_LED, ÇIKIŞ);')
    expect(kod).toContain('bekle(1000);')
    const ceviri = turkceKoduCevir(kod)
    expect(ceviri.hatalar).toEqual([])
    expect(ceviri.kod).toContain('void loop() {\n  digitalWrite(LED_BUILTIN, HIGH);\n  delay(1000);')
  })

  it('pin ayarı bloğu varsa ikinci kez eklemez; seri portu yazdırma varsa başlatır', () => {
    const kod = bloklardanKod(
      program(
        [{ type: 'bi_pin_mod', fields: { MOD: 'ÇIKIŞ' }, inputs: { PIN: sayi(7) } }],
        [
          { type: 'bi_dijital_yaz', fields: { DEGER: 'DÜŞÜK' }, inputs: { PIN: sayi(7) } },
          { type: 'bi_yazdir', inputs: { DEGER: { shadow: { type: 'text', fields: { TEXT: 'a "b" \\ c' } } } } }
        ]
      )
    )
    expect(kod.match(/pinAyarla/g)).toHaveLength(1)
    expect(kod).toContain('Seri.başlat(115200);')
    expect(kod).toContain('Seri.satırYaz("a \\"b\\" \\\\ c");')
  })

  it('değişken adlarını düzeltir ve atamalardan türünü çıkarır', () => {
    const kod = bloklardanKod(
      program(
        [],
        [
          ata('1', { type: 'bi_gecen_sure' }),
          ata('2', { type: 'variables_get', fields: { VAR: { id: '1' } } }),
          ata('3', { type: 'math_number', fields: { NUM: 2.5 } }),
          ata('4', { type: 'text', fields: { TEXT: 'x' } }),
          ata('5', { type: 'logic_boolean', fields: { BOOL: 'TRUE' } })
        ],
        [
          { id: '1', name: 'başlangıç zamanı' },
          { id: '2', name: 'delay' },
          { id: '3', name: '2. değer' },
          { id: '4', name: 'A0' },
          { id: '5', name: 'eğer' }
        ]
      )
    )
    expect(kod).toContain('işaretsiz uzun başlangıç_zamanı = 0;')
    expect(kod).toContain('işaretsiz uzun delay_2 = 0;')
    expect(kod).toContain('ondalık d_2_değer = 0;')
    expect(kod).toContain('metin A0_2 = "";')
    expect(kod).toContain('mantık eğer_2 = yanlış;')
    expect(turkceKoduCevir(kod).hatalar).toEqual([])
  })

  it('bağlanmamış ve kapatılmış blokları koda katmaz', () => {
    const durum = program([], [{ type: 'bi_ses_kes', enabled: false, inputs: { PIN: sayi(3) } }])
    durum.blocks!.blocks!.push({ type: 'bi_ses_kes', inputs: { PIN: sayi(4) } })
    expect(bloklardanKod(durum)).not.toContain('sesKes')
  })

  it('her blok çevrilebilir kod üretir', () => {
    const kod = bloklardanKod(HER_BLOK)
    expect(turkceKoduCevir(kod).hatalar).toEqual([])
    expect(kod).toContain('için (uzun tekrar = 0; tekrar < 3; tekrar++) {')
    expect(kod).toContain('için (uzun tekrar2 = 0; tekrar2 < 2; tekrar2++) {')
    expect(kod).toContain('} değilse eğer (')
    expect(kod).toContain('* 1000UL);')
  })

  it('blokları dosyada saklar, elle yapılan değişikliği fark eder', () => {
    const icerik = blokDosyasiYaz(blokIskeleti())
    const okunan = blokDosyasiOku(icerik)!
    expect(okunan.elleDegismis).toBe(false)
    expect(okunan.durum).toEqual(blokIskeleti())
    // Windows satır sonu "elle değiştirilmiş" sayılmaz
    expect(blokDosyasiOku(icerik.replace(/\n/g, '\r\n'))!.elleDegismis).toBe(false)
    expect(blokDosyasiOku(icerik.replace('bekle(1000)', 'bekle(10)'))!.elleDegismis).toBe(true)
    expect(blokDosyasiOku('// cloudide:türkçe\nboş kurulum() {}\n')).toBeNull()

    // Yazılı görünüm blok satırını gizler; dokunmadan geri dönüş kayıpsızdır
    const { govde, satir } = blokSatiriniAyir(icerik)!
    expect(govde).not.toContain('cloudide:bloklar')
    expect(turkceMi(govde)).toBe(true)
    expect(blokSatiriniBirlestir(govde, satir)).toBe(icerik)
    // Sonda boş satır açmak gövdede korunur (imleç sıçramaz) ve elle değişiklik sayılmaz
    const bosSatirli = blokSatiriniBirlestir(`${govde}\n\n`, satir)
    expect(blokSatiriniAyir(bosSatirli)!.govde).toBe(`${govde}\n\n`)
    expect(blokDosyasiOku(bosSatirli)!.elleDegismis).toBe(false)
    expect(blokSatiriniAyir('void setup() {}\n')).toBeNull()
  })

  it('dokunulmamış yeni sketch iskeletini tanır', () => {
    expect(bosIskeletMi(turkceIskelet('deneme'))).toBe(true)
    expect(bosIskeletMi('// ad\n\nvoid setup() {\n  // yorum\n  Serial.begin(115200);\n}\n\nvoid loop() {\n\n}\n')).toBe(true)
    expect(bosIskeletMi('void setup() {\n  pinMode(2, OUTPUT);\n}\nvoid loop() {}\n')).toBe(false)
  })
})

describe('izli kod', () => {
  it('her deyimden önce sıra numarasını yazar ve blok kimliklerini aynı sırada verir', () => {
    const { kod, idler } = izliKod({
      blocks: {
        blocks: [
          {
            type: 'bi_dongu',
            inputs: {
              GOVDE: {
                block: {
                  id: 'a',
                  type: 'controls_if',
                  inputs: { DO0: { block: { id: 'b', type: 'bi_dahili_led' } } },
                  next: { block: { id: 'c', type: 'bi_bekle' } }
                }
              }
            }
          }
        ]
      }
    })
    expect(idler).toEqual(['a', 'b', 'c'])
    expect(kod).toMatch(/GPIOR0 = 1;\s+eğer[\s\S]*GPIOR0 = 2;\s+dijitalYaz[\s\S]*GPIOR0 = 3;\s+bekle/)
    expect(turkceKoduCevir(kod).hatalar).toEqual([])
  })
})

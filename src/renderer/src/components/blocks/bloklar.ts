import { RENKLER } from './blokRenkleri'
import * as Blockly from 'blockly/core'
import 'blockly/blocks'
import * as turkceMesajlar from 'blockly/msg/tr'
import * as ingilizceMesajlar from 'blockly/msg/en'
import { cevir as c } from '../../i18n'
import { PIN_GIRDILERI } from '@shared/blokTarifi'
import { ANALOG_PINI, PIN_ADI, type BlokKarti } from '@shared/kartPinAdlari'
import { eklentiBlokTuru, type Eklenti, type EklentiGirdisi } from '@shared/eklenti'

/**
 * Blok tanımları ve araç kutusu. Buradaki blok adları ve alanları
 * `shared/bloktanKod.ts` tarafından okunur; biri değişirse diğeri de değişmeli.
 */

const PIN = { type: 'input_value', name: 'PIN', check: 'Number' }
const sayiGirisi = (name: string): object => ({ type: 'input_value', name, check: 'Number' })
const secim = (name: string, secenekler: [string, string][]): object => ({
  type: 'field_dropdown',
  name,
  options: secenekler.map(([ad, deger]) => [c(ad), deger])
})
/** Seçili ESP32 tabanlı kartın (Deneyap, ESP32) blok ayarları; diğer kartlarda null */
let kart: BlokKarti | null = null
export function blokKartiniAyarla(yeni: BlokKarti | null): void {
  kart = yeni
}

/**
 * Pin listesi seçili karta göre değişir. Projede kayıtlı değer bu kartta olmasa da korunur: listeden
 * düşseydi Blockly onu sessizce başka bir pine çevirirdi.
 */
class PinAlani extends Blockly.FieldDropdown {
  constructor(analog: boolean) {
    super(function (this: Blockly.FieldDropdown): Blockly.MenuOption[] {
      const adlar = analog
        ? [...(kart?.analog ?? ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'])]
        : [...(kart?.pinler?.dijital ?? ['D0']), ...(kart?.pinler?.analog ?? ['A0'])]
      const secili = this.getValue?.()
      if (secili && !adlar.includes(secili)) adlar.push(secili)
      return adlar.map((ad) => [ad, ad])
    })
  }

  override getOptions(): Blockly.MenuOption[] {
    return super.getOptions(false)
  }

  protected override doClassValidation_(yeni?: string): string | null {
    return typeof yeni === 'string' && (PIN_ADI.test(yeni) || ANALOG_PINI.test(yeni)) ? yeni : null
  }

  static override fromJson(ayar: object): PinAlani {
    return new PinAlani((ayar as { analog?: boolean }).analog === true)
  }
}
Blockly.fieldRegistry.register('field_bi_pin', PinAlani)

/** Seçili kartta karşılığı olmayan bloklar uyarı simgesi alır */
export function pinUyarilariniGuncelle(calisma: Blockly.Workspace): void {
  for (const b of calisma.getAllBlocks(false)) {
    let uyari: string | null = null
    if (b.type === 'bi_pin_adi' || b.type === 'bi_analog_oku') {
      const ad = String(b.getFieldValue('PIN'))
      // Uno ve Nano'da A0–A5 vardır; D4 gibi adlar yalnızca Deneyap'ta tanımlıdır
      const var_ = kart?.pinler
        ? [...kart.pinler.dijital, ...kart.pinler.analog].includes(ad)
        : b.type === 'bi_analog_oku' && (kart ? kart.analog.includes(ad) || ad.startsWith('A') : ad.startsWith('A'))
      if (!var_) uyari = c('Seçili kartta {ad} pini yok.', { ad })
    } else if (b.type === 'bi_rgb' || b.type === 'bi_rgb_karisik') {
      if (!kart?.rgb) uyari = c('Seçili kartta RGB LED yok.')
    } else if (b.type === 'bi_buton') {
      if (!kart?.buton) uyari = c('Seçili kartta programdan okunabilen düğme yok.')
    } else continue
    b.setWarningText(uyari)
  }
}

const yuksekDusuk = (): object =>
  secim('DEGER', [
    ['yak', 'YÜKSEK'],
    ['söndür', 'DÜŞÜK']
  ])
const deyim = { previousStatement: null, nextStatement: null, inputsInline: true }

/** Kategori renkleri; bloklar ve yan menü aynı paleti kullanır (beyaz yazı okunacak koyulukta) */

/** Blokların başındaki küçük beyaz simgeler (Lucide çizgileri) */
const simge = (yol: string): object => ({
  type: 'field_image',
  src: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${yol}</svg>`
  )}`,
  width: 16,
  height: 16,
  alt: ''
})

const YOLLAR = {
  kart: '<rect width="20" height="14" x="2" y="5" rx="2"/><circle cx="8" cy="10" r="1.5"/><path d="M13 10h5M6 15h12"/>',
  bayrak: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
  tekrar: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  ampul: '<path d="M15 14c.2-1 .7-1.700 1.500-2.500 1-.9 1.500-2.200 1.500-3.500A6 6 0 0 0 6 8c0 1 .2 2.200 1.500 3.500.7.7 1.300 1.500 1.500 2.500"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  pin: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
  saat: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  hoparlor: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.500 8.500a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
  ekran: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
  soru: '<path d="M9.100 9a3 3 0 0 1 5.800 1c0 2-3 3-3 3"/><path d="M12 17h.01"/><circle cx="12" cy="12" r="10"/>',
  hesap: '<path d="M5 12h14M12 5v14"/>',
  yapboz: '<path d="M10 4a2 2 0 1 1 4 0v2h4v4h2a2 2 0 1 1 0 4h-2v6h-4v-2a2 2 0 1 0-4 0v2H4v-6h2a2 2 0 1 0 0-4H4V6h6z"/>',
  kutu: '<path d="M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>'
}

const temelTanimlar = (): { type: string; message0: string; [alan: string]: unknown }[] => [
  {
    type: 'bi_kurulum',
    message0: '%1 başlangıçta bir kez %2 %3',
    args0: [simge(YOLLAR.bayrak), { type: 'input_dummy' }, { type: 'input_statement', name: 'GOVDE' }],
    style: 'bi_program'
  },
  {
    type: 'bi_dongu',
    message0: '%1 sürekli tekrarla %2 %3',
    args0: [simge(YOLLAR.tekrar), { type: 'input_dummy' }, { type: 'input_statement', name: 'GOVDE' }],
    style: 'bi_program'
  },
  {
    type: 'bi_pin_mod',
    message0: '%1 pin %2 %3 olsun',
    args0: [simge(YOLLAR.pin), 
      PIN,
      secim('MOD', [
        ['çıkış', 'ÇIKIŞ'],
        ['giriş', 'GİRİŞ'],
        ['giriş (iç dirençli)', 'GİRİŞ_PULLUP']
      ])
    ],
    style: 'bi_pin',
    ...deyim
  },
  { type: 'bi_dahili_led', message0: '%1 karttaki LED’i %2', args0: [simge(YOLLAR.ampul), yuksekDusuk()], style: 'bi_pin', ...deyim },
  { type: 'bi_dijital_yaz', message0: '%1 pin %2 %3', args0: [simge(YOLLAR.ampul), PIN, yuksekDusuk()], style: 'bi_pin', ...deyim },
  {
    type: 'bi_dijital_oku',
    message0: '%1 pin %2 %3',
    args0: [simge(YOLLAR.pin), 
      PIN,
      secim('DEGER', [
        ['yüksek mi', 'YÜKSEK'],
        ['düşük mü', 'DÜŞÜK']
      ])
    ],
    output: 'Boolean',
    inputsInline: true,
    style: 'bi_pin'
  },
  {
    type: 'bi_analog_oku',
    message0: '%1 analog oku %2',
    args0: [simge(YOLLAR.pin), { type: 'field_bi_pin', name: 'PIN', analog: true }],
    output: 'Number',
    style: 'bi_pin'
  },
  { type: 'bi_pin_adi', message0: '%1', args0: [{ type: 'field_bi_pin', name: 'PIN' }], output: 'Number', style: 'bi_pin' },
  {
    type: 'bi_rgb',
    message0: '%1 karttaki RGB LED %2',
    args0: [
      simge(YOLLAR.ampul),
      secim('RENK', [
        ['kırmızı', 'KIRMIZI'],
        ['yeşil', 'YESIL'],
        ['mavi', 'MAVI'],
        ['sarı', 'SARI'],
        ['mor', 'MOR'],
        ['turkuaz', 'TURKUAZ'],
        ['beyaz', 'BEYAZ'],
        ['söndür', 'KAPALI']
      ])
    ],
    style: 'bi_kart',
    ...deyim
  },
  {
    type: 'bi_rgb_karisik',
    message0: '%1 RGB LED kırmızı %2 yeşil %3 mavi %4',
    args0: [simge(YOLLAR.ampul), sayiGirisi('K'), sayiGirisi('Y'), sayiGirisi('M')],
    style: 'bi_kart',
    ...deyim
  },
  { type: 'bi_buton', message0: '%1 karttaki düğme basılı mı', args0: [simge(YOLLAR.pin)], output: 'Boolean', style: 'bi_kart' },
  {
    type: 'bi_analog_yaz',
    message0: '%1 pin %2 gücü %3 (0-255)',
    args0: [simge(YOLLAR.pin), PIN, sayiGirisi('DEGER')],
    style: 'bi_pin',
    ...deyim
  },
  {
    type: 'bi_bekle',
    message0: '%1 bekle %2 %3',
    args0: [simge(YOLLAR.saat), 
      sayiGirisi('SURE'),
      secim('BIRIM', [
        ['saniye', 'SANIYE'],
        ['milisaniye', 'MILISANIYE']
      ])
    ],
    style: 'bi_zaman',
    ...deyim
  },
  { type: 'bi_gecen_sure', message0: '%1 geçen süre (ms)', args0: [simge(YOLLAR.saat)], output: 'Number', style: 'bi_zaman' },
  {
    type: 'bi_ses_cal',
    message0: '%1 pin %2 üzerinde %3 Hz ses çal',
    args0: [simge(YOLLAR.hoparlor), PIN, sayiGirisi('FREKANS')],
    style: 'bi_ses',
    ...deyim
  },
  { type: 'bi_ses_kes', message0: '%1 pin %2 sesi kes', args0: [simge(YOLLAR.hoparlor), PIN], style: 'bi_ses', ...deyim },
  {
    type: 'bi_yazdir',
    message0: '%1 ekrana yaz %2',
    args0: [simge(YOLLAR.ekran), { type: 'input_value', name: 'DEGER' }],
    style: 'bi_ekran',
    ...deyim
  },
  {
    type: 'bi_islem',
    message0: '%1 %2 %3',
    args0: [
      sayiGirisi('A'),
      secim('OP', [
        ['+', 'TOPLA'],
        ['−', 'CIKAR'],
        ['×', 'CARP'],
        ['÷', 'BOL'],
        ['bölümünden kalan', 'KALAN']
      ]),
      sayiGirisi('B')
    ],
    output: 'Number',
    inputsInline: true,
    style: 'bi_matematik'
  },
  {
    type: 'bi_rastgele',
    message0: '%1 ile %2 arası rastgele sayı',
    args0: [sayiGirisi('A'), sayiGirisi('B')],
    output: 'Number',
    inputsInline: true,
    style: 'bi_matematik'
  },
  {
    type: 'bi_esle',
    message0: '%1 sayısını %2 - %3 aralığından %4 - %5 aralığına çevir',
    args0: ['X', 'A', 'B', 'C', 'D'].map(sayiGirisi),
    output: 'Number',
    inputsInline: true,
    style: 'bi_matematik'
  }
]

/** Blokları (ve Blockly'nin kendi bloklarını) arayüz dilinde tanımlar; editör her açılışta çağırır */
export function blokDiliniAyarla(): void {
  const mesajlar = c('Derle') === 'Derle' ? turkceMesajlar : ingilizceMesajlar
  Blockly.setLocale(mesajlar as unknown as Record<string, string>)
  const tanimlar = temelTanimlar().map((tanim) => ({ ...tanim, message0: c(tanim.message0) }))
  for (const { type } of tanimlar) delete Blockly.Blocks[type]
  Blockly.defineBlocksWithJsonArray(tanimlar)
}
blokDiliniAyarla()

const sayi = (NUM: number): object => ({ shadow: { type: 'math_number', fields: { NUM } } })
const mantik = { shadow: { type: 'logic_boolean' } }
/** Pin yuvasının araç kutusundaki varsayılanı: ESP32 kartlarında karta uygun pin, diğerlerinde `numara` */
const pinYuvasi = (numara: number, tur: keyof BlokKarti['varsayilan']): object => {
  const pin = kart?.varsayilan[tur] ?? numara
  return typeof pin === 'string' ? { shadow: { type: 'bi_pin_adi', fields: { PIN: pin } } } : sayi(pin)
}
type Oge = Blockly.utils.toolbox.ToolboxItemInfo
const blok = (type: string, inputs?: Record<string, object>): Oge => ({ kind: 'block', type, inputs }) as Oge
const kategori = (name: string, colour: string, contents: Oge[]): Oge => ({
  kind: 'category',
  name,
  colour,
  contents
})

const temelKutu = (): Blockly.utils.toolbox.ToolboxDefinition => ({
  kind: 'categoryToolbox',
  contents: [
    kategori(c('Program'), RENKLER.program, [blok('bi_kurulum'), blok('bi_dongu')]),
    ...(kart
      ? [
          kategori(c('Karttakiler'), RENKLER.kart, [
            blok('bi_dahili_led'),
            ...(kart.rgb ? [blok('bi_rgb'), blok('bi_rgb_karisik', { K: sayi(64), Y: sayi(0), M: sayi(64) })] : []),
            ...(kart.buton ? [blok('bi_buton')] : [])
          ])
        ]
      : []),
    kategori(c('Pinler'), RENKLER.pin, [
      ...(kart ? [] : [blok('bi_dahili_led')]),
      blok('bi_dijital_yaz', { PIN: pinYuvasi(13, 'cikis') }),
      blok('bi_dijital_oku', { PIN: pinYuvasi(2, 'giris') }),
      blok('bi_pin_mod', { PIN: pinYuvasi(2, 'giris') }),
      { kind: 'block', type: 'bi_analog_oku', ...(kart ? { fields: { PIN: kart.analog[0] } } : {}) } as Oge,
      blok('bi_analog_yaz', { PIN: pinYuvasi(9, 'pwm'), DEGER: sayi(128) }),
      ...(kart?.pinler ? [blok('bi_pin_adi')] : [])
    ]),
    kategori(c('Zaman'), RENKLER.zaman, [blok('bi_bekle', { SURE: sayi(1) }), blok('bi_gecen_sure')]),
    kategori(c('Ses'), RENKLER.ses, [blok('bi_ses_cal', { PIN: pinYuvasi(8, 'ses'), FREKANS: sayi(440) }), blok('bi_ses_kes', { PIN: pinYuvasi(8, 'ses') })]),
    kategori(c('Ekran'), RENKLER.ekran, [
      blok('bi_yazdir', { DEGER: { shadow: { type: 'text', fields: { TEXT: c('Merhaba') } } } }),
      blok('text')
    ]),
    kategori(c('Karar'), RENKLER.karar, [
      blok('controls_if', { IF0: mantik }),
      { kind: 'block', type: 'controls_if', extraState: { hasElse: true }, inputs: { IF0: mantik } } as Oge,
      blok('logic_compare', { A: sayi(0), B: sayi(0) }),
      blok('logic_operation'),
      blok('logic_negate'),
      blok('logic_boolean')
    ]),
    kategori(c('Döngü'), RENKLER.dongu, [
      blok('controls_repeat_ext', { TIMES: sayi(10) }),
      blok('controls_whileUntil', { BOOL: mantik })
    ]),
    kategori(c('Matematik'), RENKLER.matematik, [
      blok('math_number'),
      blok('bi_islem', { A: sayi(1), B: sayi(1) }),
      blok('bi_rastgele', { A: sayi(1), B: sayi(10) }),
      // ESP32 tabanlı kartlarda analog okuma 0–4095 verir
      blok('bi_esle', { X: sayi(512), A: sayi(0), B: sayi(kart ? 4095 : 1023), C: sayi(0), D: sayi(255) })
    ]),
    { kind: 'category', name: c('Değişkenler'), colour: RENKLER.degisken, custom: 'VARIABLE' }
  ]
})

/** Yan menü satırı: renkli simge kutusu + ad. Seçiliyken tüm satır renge boyanmaz. */
class Kategori extends Blockly.ToolboxCategory {
  protected override createIconDom_(): Element {
    const kutu = document.createElement('span')
    kutu.className = 'bi-kategori-simge'
    const yol = Object.entries(KATEGORI_SIMGELERI).find(([ad]) => c(ad) === this.getName())?.[1] ?? YOLLAR.yapboz
    {
      kutu.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${yol}</svg>`
    }
    return kutu
  }

  protected override addColourBorder_(colour: string): void {
    this.rowDiv_?.style.setProperty('--kategori', colour)
  }

  override setSelected(isSelected: boolean): void {
    super.setSelected(isSelected)
    if (this.rowDiv_) this.rowDiv_.style.backgroundColor = ''
  }
}

const KATEGORI_SIMGELERI: Record<string, string> = {
  Program: YOLLAR.bayrak,
  Karttakiler: YOLLAR.kart,
  Pinler: YOLLAR.pin,
  Zaman: YOLLAR.saat,
  Ses: YOLLAR.hoparlor,
  Ekran: YOLLAR.ekran,
  Karar: YOLLAR.soru,
  'Döngü': YOLLAR.tekrar,
  Matematik: YOLLAR.hesap,
  'Değişkenler': YOLLAR.kutu
}

Blockly.registry.register(Blockly.registry.Type.TOOLBOX_ITEM, Blockly.ToolboxCategory.registrationName, Kategori, true)

const stil = (renk: string, ek?: object): object => ({ colourPrimary: renk, ...ek })

/** Hazır Blockly blokları (eğer, döngü, sayı, metin, değişken) da aynı paletten renklenir */
export const BLOK_STILLERI = {
  bi_program: stil(RENKLER.program, { hat: 'cap' }),
  bi_pin: stil(RENKLER.pin),
  bi_kart: stil(RENKLER.kart),
  bi_zaman: stil(RENKLER.zaman),
  bi_ses: stil(RENKLER.ses),
  bi_ekran: stil(RENKLER.ekran),
  bi_matematik: stil(RENKLER.matematik),
  logic_blocks: stil(RENKLER.karar),
  loop_blocks: stil(RENKLER.dongu),
  math_blocks: stil(RENKLER.matematik),
  text_blocks: stil(RENKLER.ekran),
  variable_blocks: stil(RENKLER.degisken),
  variable_dynamic_blocks: stil(RENKLER.degisken)
}

const GIRDI_TURU: Partial<Record<EklentiGirdisi['tur'], string>> = { sayı: 'Number', ondalık: 'Number', metin: 'String', mantık: 'Boolean' }

/** Eklentinin komutlarını blok olarak tanımlar; aynı eklenti yeniden tanımlanırsa son hâli geçerlidir */
export function eklentiBloklariniTanimla(eklenti: Eklenti): void {
  for (const k of eklenti.komutlar) {
    const args: object[] = [simge(YOLLAR.yapboz)]
    const nesne = (): object =>
      eklenti.nesneler.length > 1
        ? secim('NESNE', eklenti.nesneler.map((n) => [n, n]))
        : { type: 'field_label', text: eklenti.nesneler[0] }
    // Tek nesneli eklentide ad bloğa yazılmaz, yazı zaten ne olduğunu söyler
    const blok = c(k.blok)
    const yazi = eklenti.nesneler.length > 1 ? blok : blok.replace('{nesne}', '').trim()
    // `%` Blockly'de yer tutucu başlatır; yazıdaki yüzde işareti kaçırılır
    const mesaj = yazi.replace(/%/g, '%%').replace(/\{([^{}]*)\}/g, (_tam, ad: string) => {
      const girdi = k.girdiler.find((g) => g.ad === ad)
      args.push(girdi ? { type: 'input_value', name: ad, check: GIRDI_TURU[girdi.tur] } : nesne())
      return `%${args.length}`
    })
    const tanim = {
      message0: `%1 ${mesaj}`,
      args0: args,
      colour: eklenti.renk,
      inputsInline: true,
      ...(k.dondurur ? { output: GIRDI_TURU[k.dondurur] } : { previousStatement: null, nextStatement: null })
    }
    Blockly.Blocks[eklentiBlokTuru(eklenti.id, k.ad)] = {
      init(this: Blockly.Block) {
        this.jsonInit(tanim)
      }
    }
  }
}

const golge = (g: EklentiGirdisi): object => {
  if (g.tur === 'sayı' || g.tur === 'ondalık') return sayi(Number(g.varsayilan ?? 0))
  if (g.tur === 'mantık') return mantik
  return { shadow: { type: 'text', fields: { TEXT: c(String(g.varsayilan ?? '')) } } }
}

/** Hazır kategoriler ve eklenen her eklenti için bir kategori */
export function aracKutusu(eklentiler: readonly Eklenti[]): Blockly.utils.toolbox.ToolboxDefinition {
  const temel = temelKutu() as { kind: string; contents: Oge[] }
  return {
    ...temel,
    contents: [
      ...temel.contents,
      ...eklentiler.map((e) =>
        kategori(
          c(e.ad),
          e.renk,
          e.komutlar.map((k) =>
            blok(
              eklentiBlokTuru(e.id, k.ad),
              Object.fromEntries(
                k.girdiler.map((g) => [g.ad, PIN_GIRDILERI.includes(g.ad) ? pinYuvasi(Number(g.varsayilan ?? 0), g.ad === 'echo' ? 'giris' : 'cikis') : golge(g)])
              )
            )
          )
        )
      )
    ]
  } as Blockly.utils.toolbox.ToolboxDefinition
}

export { Blockly }

/** Testler için: her blok türünü en az bir kez kullanan program */
import type { Blok, BlokDurumu } from './bloktanKod'

type Giris = { shadow?: Blok; block?: Blok }
const blok = (type: string, fields?: Record<string, unknown>, inputs?: Record<string, Giris>): Blok => ({
  type,
  fields,
  inputs
})
const d = (block: Blok): Giris => ({ block })
const sayi = (n: number): Giris => d(blok('math_number', { NUM: n }))
const oku = (id: string): Giris => d(blok('variables_get', { VAR: { id } }))
const zincir = (...bloklar: Blok[]): Giris =>
  d(bloklar.reduceRight((sonraki, b) => ({ ...b, next: { block: sonraki } })))

export const HER_BLOK: BlokDurumu = {
  variables: [
    { id: 's', name: 'sayaç' },
    { id: 't', name: 'süre' },
    { id: 'm', name: 'mesaj' },
    { id: 'o', name: 'ortalama' }
  ],
  blocks: {
    blocks: [
      blok('bi_kurulum', undefined, {
        GOVDE: zincir(
          blok('bi_pin_mod', { MOD: 'GİRİŞ_PULLUP' }, { PIN: sayi(2) }),
          blok('variables_set', { VAR: { id: 'm' } }, { VALUE: d(blok('text', { TEXT: 'Merhaba' })) }),
          blok('bi_yazdir', undefined, { DEGER: oku('m') })
        )
      }),
      blok('bi_dongu', undefined, {
        GOVDE: zincir(
          blok('variables_set', { VAR: { id: 't' } }, { VALUE: d(blok('bi_gecen_sure')) }),
          blok('variables_set', { VAR: { id: 'o' } }, { VALUE: sayi(1.5) }),
          blok('math_change', { VAR: { id: 's' } }, { DELTA: sayi(1) }),
          {
            ...blok('controls_if', undefined, {
              IF0: d(blok('bi_dijital_oku', { DEGER: 'DÜŞÜK' }, { PIN: sayi(2) })),
              DO0: zincir(
                blok('bi_dahili_led', { DEGER: 'YÜKSEK' }),
                blok('bi_dijital_yaz', { DEGER: 'DÜŞÜK' }, { PIN: sayi(7) })
              ),
              IF1: d(
                blok(
                  'logic_operation',
                  { OP: 'OR' },
                  {
                    A: d(blok('logic_compare', { OP: 'GT' }, { A: oku('s'), B: sayi(10) })),
                    B: d(blok('logic_negate', undefined, { BOOL: d(blok('logic_boolean', { BOOL: 'FALSE' })) }))
                  }
                )
              ),
              DO1: zincir(blok('bi_analog_yaz', undefined, { PIN: sayi(9), DEGER: d(blok('bi_analog_oku', { PIN: 'A0' })) })),
              ELSE: zincir(blok('bi_ses_cal', undefined, { PIN: sayi(8), FREKANS: sayi(440) }))
            }),
            extraState: { elseIfCount: 1, hasElse: true }
          },
          blok('controls_repeat_ext', undefined, {
            TIMES: sayi(3),
            DO: zincir(
              blok('controls_repeat_ext', undefined, {
                TIMES: sayi(2),
                DO: zincir(blok('bi_bekle', { BIRIM: 'MILISANIYE' }, { SURE: sayi(5) }))
              })
            )
          }),
          blok('controls_whileUntil', { MODE: 'UNTIL' }, { BOOL: d(blok('logic_boolean', { BOOL: 'TRUE' })) }),
          blok('bi_bekle', { BIRIM: 'SANIYE' }, { SURE: oku('o') }),
          blok('bi_ses_kes', undefined, { PIN: sayi(8) }),
          blok('bi_yazdir', undefined, {
            DEGER: d(
              blok(
                'bi_islem',
                { OP: 'KALAN' },
                {
                  A: d(blok('bi_rastgele', undefined, { A: sayi(1), B: sayi(6) })),
                  B: d(
                    blok('bi_esle', undefined, {
                      X: oku('s'),
                      A: sayi(0),
                      B: sayi(1023),
                      C: sayi(1),
                      D: sayi(5)
                    })
                  )
                }
              )
            )
          })
        )
      })
    ]
  }
}

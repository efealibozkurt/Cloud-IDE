/** Kodu komutun ait olduğu blok kategorisinin rengiyle boyamak için satırı parçalara ayırır */
import { asciiAd, TURLER } from '@shared/turkceKod'
import type { Eklenti } from '@shared/eklenti'
import { BUTON_KOMUTU, RGB_KOMUTU } from '@shared/kartYardimcilari'
import { RENKLER } from './blokRenkleri'

export type KodGrubu = keyof typeof RENKLER | 'sayi' | 'yazi' | 'yorum'

export interface KodParcasi {
  metin: string
  grup?: KodGrubu
  /** Eklenti komutu: kategori rengi yerine eklentinin rengi */
  renk?: string
}

const GRUP_KELIMELERI: Partial<Record<KodGrubu, string[]>> = {
  program: ['boş', 'void', 'kurulum', 'setup', 'döngü', 'loop'],
  pin: [
    'pinAyarla', 'pinMode', 'dijitalYaz', 'digitalWrite', 'dijitalOku', 'digitalRead',
    'analogOku', 'analogRead', 'analogYaz', 'analogWrite', 'darbeÖlç', 'pulseIn'
  ],
  kart: [RGB_KOMUTU, BUTON_KOMUTU, asciiAd(BUTON_KOMUTU), 'DAHİLİ_LED', 'LED_BUILTIN'],
  zaman: ['bekle', 'delay', 'mikroBekle', 'delayMicroseconds', 'geçenSüre', 'millis'],
  ses: ['sesÇal', 'tone', 'sesKes', 'noTone'],
  ekran: ['Seri', 'Serial'],
  karar: ['eğer', 'if', 'değilse', 'else', 'seç', 'switch', 'durumda', 'case', 'varsayılan', 'default', 'döndür', 'return'],
  dongu: ['için', 'for', 'sürece', 'while', 'yap', 'do', 'kır', 'break', 'devam', 'continue'],
  matematik: ['rastgele', 'random', 'eşle', 'map', 'sınırla', 'constrain'],
  degisken: Object.entries(TURLER).flat().filter((k) => k !== 'boş' && k !== 'void'),
  sayi: ['YÜKSEK', 'HIGH', 'DÜŞÜK', 'LOW', 'GİRİŞ', 'INPUT', 'ÇIKIŞ', 'OUTPUT', 'GİRİŞ_PULLUP', 'INPUT_PULLUP', 'doğru', 'true', 'yanlış', 'false']
}

const KELIME_GRUBU = new Map<string, KodGrubu>(
  Object.entries(GRUP_KELIMELERI).flatMap(([grup, kelimeler]) => kelimeler!.map((k) => [k, grup as KodGrubu]))
)

// Yorum | metin | sayı | ad; aradaki her şey renksiz kalır
const PARCA = /(\/\/.*$)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|(\d+(?:\.\d+)?)|([\p{L}_#][\p{L}\p{N}_]*)/gu

/** Eklentilerin nesne ve tür adları; bunlar ve noktadan sonraki metotları eklentinin rengini alır */
export function eklentiAdRenkleri(eklentiler: readonly Eklenti[]): Map<string, string> {
  return new Map(eklentiler.flatMap((e) => [e.tur, ...e.nesneler].map((ad) => [ad, e.renk] as const)))
}

export function kodParcalari(satir: string, adRenkleri?: ReadonlyMap<string, string>): KodParcasi[] {
  const parcalar: KodParcasi[] = []
  let son = 0
  // `Seri.yazdır`, `ekran1.yaz`: noktadan sonraki ad, öncekinin rengini sürdürür
  let onceki: KodParcasi | null = null
  for (const es of satir.matchAll(PARCA)) {
    const [metin, yorum, yazi, sayi, ad] = es
    if (es.index > son) parcalar.push({ metin: satir.slice(son, es.index) })
    const uye = onceki !== null && satir.slice(son, es.index) === '.'
    const parca: KodParcasi = { metin }
    if (yorum) parca.grup = 'yorum'
    else if (yazi) parca.grup = 'yazi'
    else if (sayi || /^[AD]\d{1,2}$/.test(ad ?? '')) parca.grup = 'sayi'
    else if (uye) Object.assign(parca, { grup: onceki!.grup, renk: onceki!.renk })
    else if (adRenkleri?.has(ad)) parca.renk = adRenkleri.get(ad)
    else parca.grup = KELIME_GRUBU.get(ad)
    parcalar.push(parca)
    onceki = ad ? parca : null
    son = es.index + metin.length
  }
  if (son < satir.length) parcalar.push({ metin: satir.slice(son) })
  return parcalar
}

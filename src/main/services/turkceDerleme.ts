import { createHash } from 'crypto'
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'fs/promises'
import { basename, join, relative } from 'path'
import { KART_BASLIGI_ADI, kartBasligi, kartOnEki } from '@shared/kartYardimcilari'
import type { CompileResult, DerlemeHatasi } from '@shared/types'
import { derleyiciCiktisiniCevir, derleyiciMesajiniCevir, ozgunSutun, turkceKoduCevir, turkceMi, type CeviriSonucu } from '@shared/turkceKod'

/**
 * Türkçe yazılmış sketch'i derlemeden önce C++'a çevirir: sketch'in bir kopyası uygulama verisi altında
 * hazırlanır, derleme ve yükleme bu kopyayla yapılır, çıktıdaki yollar, adlar ve konumlar özgün dosyaya
 * geri döndürülür. Kopyanın yeri sketch yoluna bağlıdır; arduino-cli derleme önbelleğini yola göre tuttuğu
 * için "Derle"den sonra gelen "Yükle" aynı kopyayı bulur.
 */

const KAYNAK = /\.(ino|h|hpp|cpp|c)$/i

interface Dosya {
  /** Sketch klasörüne göre yol */
  yol: string
  icerik: string
  ceviri: CeviriSonucu
}

export interface TurkceHazirlik {
  /** arduino-cli'ye verilecek klasör */
  klasor: string
  /** Derlemeye geçmeden bildirilmesi gereken çeviri hataları */
  hatalar: DerlemeHatasi[]
  metniCevir: (metin: string) => string
  sonucuCevir: (sonuc: CompileResult) => CompileResult
}

export function turkceAynaKlasoru(kok: string, sketchPath: string): string {
  const anahtar = process.platform === 'win32' ? sketchPath.toLowerCase() : sketchPath
  return join(kok, createHash('sha1').update(anahtar).digest('hex').slice(0, 12), basename(sketchPath))
}

/** Kök dizindeki ve `src/` altındaki Türkçe kaynak dosyalar (arduino-cli'nin derledikleri) */
async function turkceDosyalar(sketchPath: string): Promise<Dosya[]> {
  const adlar = (await readdir(sketchPath, { withFileTypes: true }).catch(() => [])).filter((g) => g.isFile()).map((g) => g.name)
  const alt = await readdir(join(sketchPath, 'src'), { recursive: true }).catch(() => [] as string[])
  const dosyalar: Dosya[] = []
  for (const yol of [...adlar, ...alt.map((a) => join('src', String(a)))]) {
    if (!KAYNAK.test(yol)) continue
    const icerik = await readFile(join(sketchPath, yol), 'utf8').catch(() => null)
    if (icerik !== null && turkceMi(icerik)) dosyalar.push({ yol, icerik, ceviri: turkceKoduCevir(icerik) })
  }
  return dosyalar
}

export async function turkceSketchMi(sketchPath: string): Promise<boolean> {
  return (await turkceDosyalar(sketchPath)).length > 0
}

/** Metindeki kopya klasör yollarını (her iki ayraçla, Windows'ta harf ayrımsız) özgün klasöre çevirir */
function yolDegistirici(ayna: string, ozgun: string): (metin: string) => string {
  const parcalar = ayna.split(/[\\/]+/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const desen = new RegExp(parcalar.join('[\\\\/]+'), process.platform === 'win32' ? 'gi' : 'g')
  return (metin) => metin.replace(desen, () => ozgun)
}

/** Sketch'te Türkçe dosya yoksa null: derleme her zamanki gibi özgün klasörle yapılır */
export async function turkceHazirla(sketchPath: string, kok: string): Promise<TurkceHazirlik | null> {
  const dosyalar = await turkceDosyalar(sketchPath)
  if (dosyalar.length === 0) return null

  const klasor = turkceAynaKlasoru(kok, sketchPath)
  await rm(klasor, { recursive: true, force: true })
  await mkdir(klasor, { recursive: true })
  await cp(sketchPath, klasor, {
    recursive: true,
    // `data` karta yazılan dosyalardır, derlemeye girmez; gizli klasörler de gerekmez
    filter: (kaynak) => {
      const ilk = relative(sketchPath, kaynak).split(/[\\/]/)[0]
      return ilk !== 'data' && !ilk.startsWith('.')
    }
  })
  let kartBasligiGerek = false
  for (const d of dosyalar) {
    // Başlık dosyaları hazırlık almaz; onları kullanan .ino zaten almıştır
    const { onEk, baslik } = /\.(ino|cpp)$/i.test(d.yol) ? kartOnEki(d.ceviri.kod) : { onEk: '', baslik: false }
    kartBasligiGerek ||= baslik
    await writeFile(join(klasor, d.yol), onEk + d.ceviri.kod, 'utf8')
  }
  if (kartBasligiGerek) await writeFile(join(klasor, KART_BASLIGI_ADI), kartBasligi(), 'utf8')

  const adlar: Record<string, string> = Object.assign({}, ...dosyalar.map((d) => d.ceviri.adlar))
  const yolCevir = yolDegistirici(klasor, sketchPath)
  const metniCevir = (metin: string): string => derleyiciCiktisiniCevir(yolCevir(metin), adlar)

  const normal = (yol: string): string => yol.replace(/\\/g, '/').toLowerCase()
  const dosyaBul = (yol: string): Dosya | undefined => dosyalar.find((d) => normal(yol) === normal(join(sketchPath, d.yol)) || normal(yol) === normal(d.yol))

  const hatayiCevir = (h: DerlemeHatasi): DerlemeHatasi => {
    const dosya = yolCevir(h.dosya)
    const kaynak = dosyaBul(dosya)
    return {
      ...h,
      dosya,
      sutun: kaynak ? ozgunSutun(kaynak.ceviri, h.satir, h.sutun) : h.sutun,
      mesaj: derleyiciMesajiniCevir(yolCevir(h.mesaj), adlar, kaynak?.icerik.split('\n')[h.satir - 1]),
      hamMetin: metniCevir(h.hamMetin),
      baglam: h.baglam?.map(metniCevir)
    }
  }

  return {
    klasor,
    hatalar: dosyalar.flatMap((d) =>
      d.ceviri.hatalar.map((h) => {
        const dosya = join(sketchPath, d.yol)
        return { dosya, satir: h.satir, sutun: 1, tur: 'error' as const, mesaj: h.mesaj, hamMetin: `${dosya}:${h.satir}:1: error: ${h.mesaj}` }
      })
    ),
    metniCevir,
    sonucuCevir: (sonuc) => ({
      ...sonuc,
      errors: sonuc.errors.map(hatayiCevir),
      log: metniCevir(sonuc.log),
      topLevelError: sonuc.topLevelError && metniCevir(sonuc.topLevelError)
    })
  }
}

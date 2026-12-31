import { readdir, readFile } from 'fs/promises'
import { join } from 'path'
import type { CompileResult, KodDenetimSonucu, KutuphaneSembolIndeksi } from '@shared/types'
import { izKonumuBul } from '@shared/kodDenetimi'
import { cppKarsiligi } from '@shared/turkceKod'
import { anlamsalDenetle, type DenetimSonucu } from './agent/anlamsalDenetim'
import type { BoardContext } from './BoardSkillEngine'
import type { KartKimligi } from './kartKimligi'

export interface KodDenetimiBagimliliklari {
  /** Kurulu çekirdekten kart kimliği */
  kimlikGetir?: (board: BoardContext) => Promise<KartKimligi | null>
  /** Kurulu kütüphanelerin sınıf/metot imzaları */
  kutuphaneSembolleri?: { sembolleriGetir: () => Promise<KutuphaneSembolIndeksi> }
}

/**
 * Derlenen sketch'i kart kimliği ve kurulu kütüphanelerle anlamsal olarak denetler. Hem agent (modele
 * geri bildirim) hem de normal derleme (Sorunlar paneli, editör işaretleri) bunu kullanır; yapay zekâ
 * ya da internet gerektirmez. Herhangi bir hata olursa boş sonuç döner (derlemeyi asla bozmaz).
 */
export async function sketchiDenetle(
  d: KodDenetimiBagimliliklari,
  girdi: { klasor: string; board: BoardContext; sonuc: CompileResult; istek?: string }
): Promise<{ denetim: DenetimSonucu; kod: KodDenetimSonucu }> {
  const bos = { denetim: { ipuclari: [], uyarilar: [], uyariIzleri: [] }, kod: { ipuclari: [], uyarilar: [] } }
  try {
    const kimlik = (await d.kimlikGetir?.(girdi.board).catch(() => null)) ?? null
    // Kütüphane imzaları yalnızca derleme hatası varsa gerekir
    const kutuphaneler =
      !girdi.sonuc.success && d.kutuphaneSembolleri
        ? ((await d.kutuphaneSembolleri.sembolleriGetir().catch(() => null))?.kutuphaneler ?? [])
        : []
    if (!kimlik && kutuphaneler.length === 0) return bos
    const dosyalar: Array<{ dosya: string; icerik: string }> = []
    // Ana .ino önce: uyarının yeri önce orada aranır
    const adlar = (await readdir(girdi.klasor)).filter((a) => /\.(ino|cpp|c|h|hpp)$/i.test(a)).sort((a, b) => Number(!a.endsWith('.ino')) - Number(!b.endsWith('.ino')) || a.localeCompare(b))
    for (const ad of adlar) dosyalar.push({ dosya: join(girdi.klasor, ad), icerik: cppKarsiligi(await readFile(join(girdi.klasor, ad), 'utf-8')) })
    const hatalar = [...girdi.sonuc.errors.filter((e) => e.tur === 'error').map((e) => e.mesaj), girdi.sonuc.topLevelError ?? '']
    const denetim = anlamsalDenetle({
      kaynak: dosyalar.map((f) => f.icerik).join('\n'),
      hatalar,
      kimlik,
      istek: girdi.istek,
      kutuphaneler
    })
    const uyarilar = denetim.uyarilar.map((mesaj, i) => {
      const iz = denetim.uyariIzleri?.[i]
      const konum = iz ? izKonumuBul(dosyalar, iz) : null
      return konum ? { mesaj, ...konum } : { mesaj }
    })
    return { denetim, kod: { ipuclari: denetim.ipuclari, uyarilar } }
  } catch {
    return bos
  }
}

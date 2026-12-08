import type { EgitimIzAdimi, EgitimIzi, EgitimKaliteNotu } from '@shared/types'
import type { ToolCall } from './llmTypes'

/** Bir yanıtın izi en fazla bu kadar yer kaplar; sohbet dosyaları şişmesin */
export const IZ_SINIRI = 250_000
const BAGLAM_SINIRI = 16_000
const ARGUMAN_SINIRI = 60_000
const CIKTI_SINIRI = 6_000
const KISA_CIKTI_SINIRI = 800

function kirp(s: string, sinir: number): string {
  return s.length > sinir ? `${s.slice(0, sinir)}\n…(kısaltıldı)` : s
}

function argumanlariKirp(a: Record<string, unknown>): Record<string, unknown> {
  const sonuc: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(a)) sonuc[k] = typeof v === 'string' ? kirp(v, ARGUMAN_SINIRI) : v
  return sonuc
}

/**
 * Asistanın bir çalışmada modelle yaptığı konuşmayı (metin, araç çağrıları, araç sonuçları,
 * otomatik derleme geri bildirimi) sırayla kaydeder. Bağlam bütçesi için kırpılan model
 * mesajlarından bağımsızdır; böylece eğitim verisi modelin gerçekte ne yaptığını gösterir.
 */
export class EgitimIzKaydedici {
  private adimlar: EgitimIzAdimi[] = []
  private notlar: EgitimKaliteNotu[] = []

  constructor(
    private model: string,
    private baglam: string,
    private kart?: string
  ) {}

  asistan(metin: string, cagrilar: ToolCall[]): void {
    this.adimlar.push({
      tur: 'asistan',
      metin,
      araclar: cagrilar.length ? cagrilar.map((c) => ({ id: c.id, ad: c.name, argumanlar: argumanlariKirp(c.args) })) : undefined
    })
  }

  /** Sonradan geçersiz sayılan son asistan adımını siler (örn. boş yanıt) */
  sonuGeriAl(): void {
    if (this.adimlar[this.adimlar.length - 1]?.tur === 'asistan') this.adimlar.pop()
  }

  arac(id: string, ad: string, cikti: string): void {
    this.adimlar.push({ tur: 'arac', id, ad, cikti: kirp(cikti, CIKTI_SINIRI) })
  }

  geribildirim(metin: string): void {
    this.adimlar.push({ tur: 'geribildirim', metin: kirp(metin, CIKTI_SINIRI) })
  }

  /** Modele gösterilmeyen kalite notu ekler (eğitim verisinde yanıtın öğretilmemesi için) */
  kaliteNotu(not: EgitimKaliteNotu): void {
    if (!this.notlar.includes(not)) this.notlar.push(not)
  }

  /** Boyut sınırına sığan izi döndürür; hiç asistan adımı yoksa ya da sığmıyorsa undefined */
  sonuc(): EgitimIzi | undefined {
    if (!this.adimlar.some((a) => a.tur === 'asistan')) return undefined
    const iz: EgitimIzi = {
      model: this.model,
      kart: this.kart,
      baglam: kirp(this.baglam, BAGLAM_SINIRI),
      adimlar: this.adimlar,
      ...(this.notlar.length ? { kaliteNotlari: [...this.notlar] } : {})
    }
    if (JSON.stringify(iz).length <= IZ_SINIRI) return iz
    // Önce araç çıktıları kısaltılır (dosya okuma sonuçları gibi); yazılan kod korunur
    const kisa: EgitimIzi = {
      ...iz,
      kisaltildi: true,
      adimlar: iz.adimlar.map((a) => (a.tur === 'arac' ? { ...a, cikti: kirp(a.cikti, KISA_CIKTI_SINIRI) } : a))
    }
    return JSON.stringify(kisa).length <= IZ_SINIRI ? kisa : undefined
  }
}

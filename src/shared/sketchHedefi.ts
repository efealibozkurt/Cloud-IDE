import type { DetectedPort, SketchTarget, SketchTargets } from './types'
import { portTuru } from './portTanima'

/**
 * Her sketch'in kendi kartını ve portunu hatırlaması. Birden fazla kart takılıyken tek bir
 * genel seçim, bir sketch'in kodunun başka karta yüklenmesine yol açıyordu.
 */

export const MAX_SKETCH_HEDEFI = 200

export function hedefAnahtari(klasor: string): string {
  return klasor.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

/**
 * Yalnızca cihazı gerçekten ayırt eden seri numaralarını döndürür. Ucuz çeviriciler hep aynı
 * değeri ("0001") bildirir; Windows ise seri numarası olmayan aygıtlara USB yuvasına bağlı,
 * `&` içeren bir kimlik uydurur. İkisi de kartı tanımak için kullanılamaz.
 */
export function kaliciSeri(seri?: string): string | undefined {
  if (!seri || seri.length < 8 || seri.includes('&') || new Set(seri).size < 3) return undefined
  return seri
}

export function portSerisi(port: string | null, portlar: DetectedPort[]): string | undefined {
  return kaliciSeri(portlar.find((p) => p.address === port)?.serialNumber)
}

/**
 * Hatırlanan kartın şu an hangi portta olduğunu söyler. Kart takılı değilse kayıtlı port aynen
 * döner (arayüz "takılı değil" gösterir); o portta artık başka bir kart varsa `null` döner.
 */
export function portuCoz(hedef: SketchTarget | undefined, portlar: DetectedPort[]): string | null {
  if (!hedef?.port) return null
  if (!hedef.serialNumber) return hedef.port
  const eslesen = portlar.filter((p) => kaliciSeri(p.serialNumber) === hedef.serialNumber)
  if (eslesen.length === 1) return eslesen[0].address
  const yerindeki = portSerisi(hedef.port, portlar)
  return yerindeki && yerindeki !== hedef.serialNumber ? null : hedef.port
}

/** Kaydı en sona taşıyarak yazar; harita sınırı aşınca en eski kayıtlar düşer */
export function hedefYaz(harita: SketchTargets, klasor: string, hedef: SketchTarget): SketchTargets {
  const anahtar = hedefAnahtari(klasor)
  const kalan = Object.entries(harita).filter(([k]) => k !== anahtar)
  return Object.fromEntries([...kalan, [anahtar, hedef]].slice(-MAX_SKETCH_HEDEFI))
}

export function hedefTasi(harita: SketchTargets, eskiKlasor: string, yeniKlasor: string): SketchTargets {
  const eski = hedefAnahtari(eskiKlasor)
  const hedef = harita[eski]
  if (!hedef) return harita
  const { [eski]: _tasinan, ...kalan } = harita
  return hedefYaz(kalan, yeniKlasor, hedef)
}

function cokKartTakili(portlar: DetectedPort[]): boolean {
  return portlar.filter((p) => portTuru(p) === 'kart').length >= 2
}

/** Bir sketch'e geçildiğinde seçili olması gereken kart ve port */
export function secimiHesapla(g: {
  hedef: SketchTarget | undefined
  fqbn: string | null
  port: string | null
  /** Çalışma alanındaki diğer sketch'lerin hatırlanan hedefleri */
  digerleri: SketchTarget[]
  portlar: DetectedPort[]
}): { fqbn: string | null; port: string | null } {
  const fqbn = g.hedef?.fqbn ?? g.fqbn
  if (g.hedef?.port) return { fqbn, port: portuCoz(g.hedef, g.portlar) }
  // Kendi portu olmayan sketch, birden fazla kart varken başka sketch'in portunu devralmaz
  const sahipli = cokKartTakili(g.portlar) && g.digerleri.some((h) => portuCoz(h, g.portlar) === g.port)
  return { fqbn, port: sahipli ? null : g.port }
}

/**
 * Bir sketch'ten ayrılırken onun için hatırlanacak hedef. Port yalnızca karışıklık mümkünse
 * (birden fazla kart takılıyken) kendiliğinden bağlanır; tek kartta seçim serbest kalır.
 */
export function ayrilirkenHedef(
  mevcut: SketchTarget | undefined,
  fqbn: string | null,
  port: string | null,
  portlar: DetectedPort[]
): SketchTarget | null {
  const bagla = !mevcut?.port && !!port && cokKartTakili(portlar)
  if (!bagla && (mevcut?.fqbn || !fqbn)) return null
  return {
    fqbn: mevcut?.fqbn ?? fqbn,
    port: bagla ? port : (mevcut?.port ?? null),
    serialNumber: bagla ? portSerisi(port, portlar) : mevcut?.serialNumber
  }
}

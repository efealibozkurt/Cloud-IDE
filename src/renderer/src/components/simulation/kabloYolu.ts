/** Köşeleri yuvarlatılmış dik açılı SVG yolu */
export function kosemliYol(noktalar: Array<[number, number]>, yaricap = 5): string {
  let yol = `M ${noktalar[0][0]} ${noktalar[0][1]}`
  for (let i = 1; i < noktalar.length - 1; i++) {
    const [x, y] = noktalar[i]
    const yaklas = ([hx, hy]: [number, number]): string => {
      const uzunluk = Math.hypot(hx - x, hy - y) || 1
      const d = Math.min(yaricap, uzunluk / 2)
      return `${x + ((hx - x) / uzunluk) * d} ${y + ((hy - y) / uzunluk) * d}`
    }
    yol += ` L ${yaklas(noktalar[i - 1])} Q ${x} ${y} ${yaklas(noktalar[i + 1])}`
  }
  const son = noktalar[noktalar.length - 1]
  return `${yol} L ${son[0]} ${son[1]}`
}

/** Pinin kartın hangi kenarına baktığı: kablo o yönden yaklaşır */
export type KartKenari = 'ust' | 'alt' | 'sol' | 'sag'

export function pinKenari(
  mega: boolean,
  pin: { x: number; y: number },
  board: { x: number; y: number; w: number; h: number }
): KartKenari {
  const uzakliklar: Record<KartKenari, number> = {
    ust: pin.y - board.y,
    alt: board.y + board.h - pin.y,
    sol: pin.x - board.x,
    sag: board.x + board.w - pin.x
  }
  // Mega'nın sağdaki çift sırasında en üstteki pinler de yandan çıkar
  if (mega && uzakliklar.sag < 35 && uzakliklar.ust > 14) return 'sag'
  return (Object.keys(uzakliklar) as KartKenari[]).reduce((a, b) => (uzakliklar[b] < uzakliklar[a] ? b : a))
}

/** Bileşen kartının üst kenarındaki güç ucunun karta göre x konumu */
export const gucUcuX = (guc: 'GND' | '5V' | '3V3', kartGenisligi: number): number => kartGenisligi - (guc === 'GND' ? 44 : 66)

/**
 * GND ve besleme kablosu: karttaki güç pininden çıkar, bileşenlerin üstündeki ortak hattan ilerler.
 * Alt satırlardaki bileşenlere, kartların arasından görünür kalsın diye kenar boşluğundan iner.
 */
export function gucKabloYolu(
  guc: 'GND' | '5V' | '3V3',
  pinler: ReadonlyArray<{ x: number; y: number }>,
  kart: { x: number; y: number; w: number },
  board: { x: number; y: number; w: number; h: number },
  baslangic: number,
  genislik: number
): { yol: string; pin: { x: number; y: number } } | null {
  if (pinler.length === 0) return null
  // Alt kenardaki pin varsa o; yoksa bileşenin bulunduğu taraftaki
  const alttakiler = pinler.filter((p) => pinKenari(false, p, board) === 'alt')
  const orta = kart.x + kart.w / 2
  const pin = [...(alttakiler.length ? alttakiler : pinler)].sort((a, b) => Math.abs(a.x - orta) - Math.abs(b.x - orta))[0]
  const gnd = guc === 'GND'
  const hat = gnd ? 12.5 : 16
  const ucX = kart.x + gucUcuX(guc, kart.w)
  const kenar = pinKenari(false, pin, board)
  const noktalar: Array<[number, number]> = [[pin.x, pin.y]]
  if (kenar === 'sol' || kenar === 'sag') {
    const bosluk = gnd ? 4 : 8
    const yanX = kenar === 'sol' ? board.x - bosluk : board.x + board.w + bosluk
    noktalar.push([yanX, pin.y], [yanX, baslangic - hat])
  } else {
    noktalar.push([pin.x, baslangic - hat])
  }
  if (kart.y > baslangic) {
    const pay = gnd ? 12 : 6
    const kenarX = orta < genislik / 2 ? pay : genislik - pay
    noktalar.push([kenarX, baslangic - hat], [kenarX, kart.y - hat])
  }
  noktalar.push([ucX, kart.y - hat], [ucX, kart.y])
  return { yol: kosemliYol(noktalar, 4), pin }
}

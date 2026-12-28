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

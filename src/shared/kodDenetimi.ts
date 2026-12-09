/**
 * Yapay zekâsız kod denetiminin arayüz yardımcıları (ana süreç ve renderer ortak): ipucunu ilgili
 * derleme hatasına bağlamak ve uyarının kodda geçtiği satırı bulmak. Saf fonksiyonlar.
 */

/** İpucunda adı geçen tanımlayıcılar: tırnak içindekiler ve baştaki ad ("DHT sınıfında…", "rgbLedWrite bu…") */
export function ipucuAdlari(ipucu: string): string[] {
  const adlar = new Set<string>()
  for (const m of ipucu.matchAll(/[‘'`"]([A-Za-z_]\w*)[’'`"]/g)) adlar.add(m[1])
  const bas = ipucu.match(/^([A-Za-z_]\w*)(?:[\s,:]|::)/)
  if (bas) adlar.add(bas[1])
  return [...adlar]
}

/**
 * Her ipucunu, iletisinde ipucundaki bir adın tırnak içinde geçtiği İLK derleme hatasına bağlar.
 * `hataIpuclari[i]`: i. hatanın altında gösterilecek ipuçları; `bagimsiz`: hiçbir hataya bağlanamayanlar.
 */
export function ipuclariniEslestir(hatalar: Array<{ mesaj: string }>, ipuclari: string[]): { hataIpuclari: string[][]; bagimsiz: string[] } {
  const hataIpuclari: string[][] = hatalar.map(() => [])
  const bagimsiz: string[] = []
  for (const ip of ipuclari) {
    const adlar = ipucuAdlari(ip)
    const i = hatalar.findIndex((h) => adlar.some((ad) => new RegExp(`[‘'\`"](?:class |struct )?${ad}(?:::\\w+)?[’'\`"(]`).test(h.mesaj)))
    if (i >= 0) hataIpuclari[i].push(ip)
    else bagimsiz.push(ip)
  }
  return { hataIpuclari, bagimsiz }
}

/** İfadenin kodda (yorum satırı olmayan) ilk geçtiği yer; bulunamazsa null */
export function izKonumuBul(
  dosyalar: Array<{ dosya: string; icerik: string }>,
  iz: string
): { dosya: string; satir: number; sutun: number } | null {
  const desen = new RegExp(`\\b${iz.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
  for (const d of dosyalar) {
    let blokYorumda = false
    const satirlar = d.icerik.split(/\r?\n/)
    for (let i = 0; i < satirlar.length; i++) {
      let s = satirlar[i]
      if (blokYorumda) {
        const son = s.indexOf('*/')
        if (son < 0) continue
        s = ' '.repeat(son + 2) + s.slice(son + 2)
        blokYorumda = false
      }
      s = s.replace(/\/\*.*?\*\//g, (m) => ' '.repeat(m.length))
      const bas = s.indexOf('/*')
      if (bas >= 0) {
        blokYorumda = true
        s = s.slice(0, bas)
      }
      const yorum = s.indexOf('//')
      if (yorum >= 0) s = s.slice(0, yorum)
      // #include <Adafruit_NeoPixel.h> gibi önişlemci satırları kullanım yeri değildir
      if (/^\s*#/.test(s)) continue
      const m = desen.exec(s)
      if (m) return { dosya: d.dosya, satir: i + 1, sutun: m.index + 1 }
    }
  }
  return null
}

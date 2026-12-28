/**
 * Intel HEX dosyasını (AVR flash) ham bayt dizisine çözer.
 * Kayıt tipleri: 00 veri, 01 dosya sonu, 02 genişletilmiş segment, 04 genişletilmiş doğrusal adres.
 * Sağlama toplamı tutmayan satırlar atlanır; bozuk satır tüm çözümü bozmaz.
 */
export function intelHexCoz(hexMetin: string, boyut = 65536): Uint8Array {
  const bellek = new Uint8Array(boyut)
  let ustAdres = 0
  for (const hamSatir of hexMetin.split(/\r?\n/)) {
    const satir = hamSatir.trim()
    if (!satir.startsWith(':') || satir.length < 11) continue
    const baytlar: number[] = []
    let gecerli = true
    for (let i = 1; i + 1 < satir.length; i += 2) {
      const deger = Number.parseInt(satir.slice(i, i + 2), 16)
      if (Number.isNaN(deger)) {
        gecerli = false
        break
      }
      baytlar.push(deger)
    }
    if (!gecerli || baytlar.length < 5) continue
    const uzunluk = baytlar[0]
    const adres = (baytlar[1] << 8) | baytlar[2]
    const tip = baytlar[3]
    const veri = baytlar.slice(4, 4 + uzunluk)
    if (veri.length !== uzunluk) continue
    let toplam = 0
    for (const b of baytlar.slice(0, 4 + uzunluk)) toplam = (toplam + b) & 0xff
    const saglama = baytlar[4 + uzunluk]
    if (((toplam + saglama) & 0xff) !== 0) continue
    if (tip === 0) {
      const bas = ustAdres + adres
      for (let i = 0; i < veri.length; i++) {
        if (bas + i < bellek.length) bellek[bas + i] = veri[i]
      }
    } else if (tip === 1) {
      break
    } else if (tip === 2 && veri.length >= 2) {
      ustAdres = ((veri[0] << 8) | veri[1]) << 4
    } else if (tip === 4 && veri.length >= 2) {
      ustAdres = ((veri[0] << 8) | veri[1]) << 16
    }
  }
  return bellek
}

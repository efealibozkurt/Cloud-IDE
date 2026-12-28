/** Karşılaştırma için yol biçimini sadeleştirir (ayraç yönü, baştaki "/" ve büyük/küçük harf farkını yok sayar). */
export function normalizeYol(yol: string): string {
  return yol.trim().replace(/\\/g, '/').replace(/^\//, '').toLowerCase()
}

/** İki dosya/klasör yolunun aynı yeri gösterip göstermediğini (Windows uyumlu) söyler. */
export function ayniDosyaMi(a: string, b: string): boolean {
  return normalizeYol(a) === normalizeYol(b)
}

/**
 * Yolun klasörün kendisi ya da içindeki bir öğe olup olmadığını söyler. Düz önek karşılaştırması
 * `verici` klasörünü `verici_2/verici_2.ino` dosyasının da sahibi sanırdı; ayraç sınırı şart.
 */
export function klasorIcindeMi(yol: string, klasor: string): boolean {
  const hedef = normalizeYol(yol)
  const kok = normalizeYol(klasor).replace(/\/+$/, '')
  return hedef === kok || hedef.startsWith(`${kok}/`)
}

/**
 * İşletim sistemi mutlak dosya yolunu Monaco'nun model kayıt defterinde kullanılabilecek
 * geçerli bir file:// adresine çevirir. POSIX yolu `/` ile başlar: `file:///` + `/home`
 * `file:////home` gibi geçersiz bir adres üretir. Windows sürücü harfi `C:/...` ise
 * `file:///C:/...` olur; UNC yolu `//sunucu/paylasim` ise `file://sunucu/paylasim` olur.
 */
export function monacoYolunaCevir(osYolu: string): string {
  const yol = osYolu.replace(/\\/g, '/')
  if (yol.startsWith('//')) {
    const [sunucu, ...kalan] = yol.slice(2).split('/')
    return `file://${encodeURIComponent(sunucu)}/${kalan.map(encodeURIComponent).join('/')}`
  }
  const surucu = /^[A-Za-z]:/.test(yol) ? yol.slice(0, 2) : ''
  const govde = surucu ? yol.slice(2) : yol
  const kodlu = govde.split('/').map(encodeURIComponent).join('/')
  return surucu ? `file:///${surucu}${kodlu}` : `file://${kodlu}`
}

/** Kısa, çakışma ihtimali düşük mesaj/öğe kimliği üretir. */
export function yeniKimlik(onek = 'id'): string {
  return `${onek}_${crypto.randomUUID()}`
}

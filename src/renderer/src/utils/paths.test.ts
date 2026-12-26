import { describe, expect, it } from 'vitest'
import { ayniDosyaMi, monacoYolunaCevir, normalizeYol } from './paths'

describe('paths', () => {
  it('ayraç yönü ve büyük/küçük harf farkını yok sayar', () => {
    expect(ayniDosyaMi(String.raw`C:\Users\Kullanici\Blink\Blink.ino`, 'c:/users/kullanici/blink/blink.ino')).toBe(true)
  })

  it('farklı dosyaları ayırır', () => {
    expect(ayniDosyaMi('C:/a/b.ino', 'C:/a/c.ino')).toBe(false)
  })

  it('baştaki / işaretini atar', () => {
    expect(normalizeYol('/C:/a')).toBe('c:/a')
  })

  it('Monaco için POSIX, Windows ve UNC yollarını geçerli file:// adresine çevirir', () => {
    const posix = monacoYolunaCevir('/home/birol/Proje/Blink/Blink.ino')
    expect(posix).toBe('file:///home/birol/Proje/Blink/Blink.ino')
    expect(new URL(posix).pathname).toBe('/home/birol/Proje/Blink/Blink.ino')
    expect(posix).not.toContain('file:////')

    expect(monacoYolunaCevir('C:\\Users\\Kullanici\\Blink\\Blink.ino')).toBe('file:///C:/Users/Kullanici/Blink/Blink.ino')
    expect(monacoYolunaCevir('C:\\Users\\Kullanici\\Blink 1\\a#b.ino')).toBe('file:///C:/Users/Kullanici/Blink%201/a%23b.ino')
    expect(monacoYolunaCevir('//sunucu/paylasim/Blink/Blink.ino')).toBe('file://sunucu/paylasim/Blink/Blink.ino')
  })
})

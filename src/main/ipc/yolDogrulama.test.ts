import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { bayraksizMetin, disAdresMi, httpAdresi, mutlakYol, okunabilirDosya, yazilabilirDosya } from './yolDogrulama'

const KOK = process.platform === 'win32' ? 'C:\\' : '/'
const yol = (...parcalar: string[]): string => join(KOK, ...parcalar)

describe('yolDogrulama', () => {
  it('mutlak olmayan, NUL içeren ve metin olmayan yolları reddeder', () => {
    expect(() => mutlakYol('goreli/yol.ino')).toThrow()
    expect(() => mutlakYol(yol('a\0b.ino'))).toThrow()
    expect(() => mutlakYol(42)).toThrow()
    expect(() => mutlakYol('')).toThrow()
  })

  it('yazma yalnızca kaynak uzantılarına, NOTLAR.md ve BAGLANTI.json dosyalarına izin verir', () => {
    const ino = yol('p', 'p.ino')
    const notlar = yol('p', 'NOTLAR.md')
    const baglanti = yol('p', 'BAGLANTI.json')
    expect(yazilabilirDosya(ino)).toBe(ino)
    expect(yazilabilirDosya(notlar)).toBe(notlar)
    expect(yazilabilirDosya(baglanti)).toBe(baglanti)
    expect(() => yazilabilirDosya(yol('Windows', 'sistem.dll'))).toThrow()
    expect(() => yazilabilirDosya(yol('p', 'baska.md'))).toThrow()
    expect(() => yazilabilirDosya(yol('p', 'diger.json'))).toThrow()
    expect(() => yazilabilirDosya(yol('p', 'a.bat'))).toThrow()
  })

  it('okuma kütüphane başlıklarını, notları ve BAGLANTI.json dosyasını kabul eder, rastgele json ve ikili dosyaları reddeder', () => {
    const baglanti = yol('p', 'BAGLANTI.json')
    expect(okunabilirDosya(yol('lib', 'x.h'))).toBeTruthy()
    expect(okunabilirDosya(yol('p', 'NOTLAR.md'))).toBeTruthy()
    expect(okunabilirDosya(baglanti)).toBe(baglanti)
    expect(() => okunabilirDosya(yol('Users', 'a', '.ssh', 'id_rsa'))).toThrow()
    expect(() => okunabilirDosya(yol('x', 'secrets.json'))).toThrow()
  })

  it('bayraksizMetin "-" ile başlayan ve satır sonu içeren değerleri reddeder', () => {
    expect(bayraksizMetin('arduino:avr:nano:cpu=atmega328')).toBeTruthy()
    expect(bayraksizMetin('COM3')).toBe('COM3')
    expect(bayraksizMetin('')).toBe('')
    expect(() => bayraksizMetin('--config-file=x')).toThrow()
    expect(() => bayraksizMetin(' -v')).toThrow()
    expect(() => bayraksizMetin('a\nb')).toThrow()
    expect(() => bayraksizMetin(undefined)).toThrow()
  })

  it('httpAdresi yalnızca http/https kabul eder', () => {
    expect(httpAdresi('https://dl.espressif.com/x.json')).toBeTruthy()
    expect(() => httpAdresi('file:///C:/x.json')).toThrow()
    expect(() => httpAdresi('javascript:alert(1)')).toThrow()
    expect(() => httpAdresi('bozuk')).toThrow()
  })

  it('disAdresMi şema beyaz listesi uygular', () => {
    expect(disAdresMi('https://github.com/a')).toBe(true)
    expect(disAdresMi('mailto:a@b.co')).toBe(true)
    expect(disAdresMi('file:///C:/Windows/System32/calc.exe')).toBe(false)
    expect(disAdresMi('smb://host/x')).toBe(false)
    expect(disAdresMi('ms-msdt:/id')).toBe(false)
    expect(disAdresMi('göreli')).toBe(false)
  })
})

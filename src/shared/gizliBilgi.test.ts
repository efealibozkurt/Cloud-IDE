import { describe, it, expect } from 'vitest'
import {
  akisAcici,
  disaAktarimTemizleyici,
  gizliBasligaTasi,
  gizliDegerleriBul,
  gizliMaskeOlustur,
  gizliyiGeriAc
} from './gizliBilgi'

const KOD = `#include <WiFi.h>
const char* ssid = "EvAgim";
const char* password = "cokGizli123";
#define API_TOKEN "tkn_abcdef123456"
void setup() {
  const char* durum = "Baglandi";
  WiFi.begin(ssid, password);
}
`

describe('gizli bilgi', () => {
  it('parola, anahtar ve ağ adını bulur; örnek değerleri ve sıradan metni atlar', () => {
    expect(gizliDegerleriBul([KOD]).map((g) => g.deger).sort()).toEqual(['EvAgim', 'cokGizli123', 'tkn_abcdef123456'])
    expect(gizliDegerleriBul(['const char* password = "WIFI_SIFRE";', 'const char* ssid = "your_ssid";'])).toEqual([])
    expect(gizliDegerleriBul(['WiFi.begin("Ofis", "parolam99!");', 'wifi şifrem: abcd1234efg.']).map((g) => g.deger).sort())
      .toEqual(['Ofis', 'abcd1234efg', 'parolam99!'])
  })

  it('maskeler ve geri açar; ağ adını yalnızca tırnak içinde gizler', () => {
    const maske = gizliMaskeOlustur([KOD])
    const gizli = maske.maskele(`${KOD}\nSeri: cokGizli123 EvAgim`)
    expect(gizli).not.toContain('cokGizli123')
    expect(gizli).not.toContain('"EvAgim"')
    expect(gizli).toContain('Seri: <GIZLI_')
    expect(gizli.endsWith(' EvAgim')).toBe(true)
    expect(gizliyiGeriAc(gizli)).toBe(`${KOD}\nSeri: cokGizli123 EvAgim`)
  })

  it('akışta bölünen yer tutucuyu birleştirir', () => {
    const yer = gizliMaskeOlustur([KOD]).maskele('cokGizli123')
    const a = akisAcici()
    let cikti = ''
    for (const harf of `if (a < b) x = "${yer}"; <tool`) cikti += a.isle(harf)
    expect(cikti + a.bosalt()).toBe('if (a < b) x = "cokGizli123"; <tool')
  })

  it('dışa aktarımda değerleri siler', () => {
    const temizle = disaAktarimTemizleyici([KOD])
    expect(temizle(KOD)).toContain('password = "GIZLI_BILGI"')
    expect(temizle(KOD)).not.toContain('cokGizli123')
  })

  it('dosya düzeyindeki tanımları gizli.h dosyasına taşır', () => {
    const r = gizliBasligaTasi(KOD)!
    expect(r.adlar).toEqual(['ssid', 'password', 'API_TOKEN'])
    expect(r.kod).toContain('#include <WiFi.h>\n#include "gizli.h"')
    expect(r.kod).not.toContain('cokGizli123')
    expect(r.kod).toContain('const char* durum = "Baglandi";')
    expect(r.baslik).toContain('#pragma once')
    expect(r.baslik).toContain('const char* password = "cokGizli123";')
    expect(gizliBasligaTasi(r.kod)).toBeNull()
  })
})

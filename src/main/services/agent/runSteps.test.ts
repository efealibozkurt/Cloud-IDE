import { describe, expect, it, vi } from 'vitest'
import * as toolsMod from './tools'
import {
  ARDISIK_BILGI_SINIRI,
  PARALEL_OKUNUR_ARACLAR,
  TEKRAR_SINIRI,
  aracCagrilariniCalistir,
  bilgiButcesi,
  sorguImzasi,
  tekrarMi
} from './runSteps'

describe('tekrarMi', () => {
  const cagri = (name: string, args: Record<string, unknown>) => ({ id: 'x', name, args })

  it('aynı çağrıyı sınıra kadar tekrar saymaz, sonra reddeder', () => {
    const sayac = new Map<string, number>()
    const c = cagri('read_file', { path: 'a.ino' })
    for (let i = 1; i < TEKRAR_SINIRI; i++) expect(tekrarMi(sayac, c).asildi).toBe(false)
    expect(tekrarMi(sayac, c).asildi).toBe(true)
  })

  it('farklı argümanlar ayrı sayılır', () => {
    const sayac = new Map<string, number>()
    for (let i = 0; i < 10; i++) expect(tekrarMi(sayac, cagri('read_file', { path: `f${i}.ino` })).asildi).toBe(false)
  })

  it('compile hiçbir zaman tekrar nedeniyle reddedilmez', () => {
    const sayac = new Map<string, number>()
    for (let i = 0; i < 10; i++) expect(tekrarMi(sayac, cagri('compile', {})).asildi).toBe(false)
  })
})

describe('bilgiButcesi', () => {
  const cagri = (name: string, args: Record<string, unknown> = {}) => ({ id: 'x', name, args })
  const yeniDurum = () => ({ ardisikBilgi: 0, aramalar: new Set<string>() })

  it('sorguImzasi büyük/küçük harf, noktalama ve kelime sırasını yok sayar; kaynak ayrı tutulur', () => {
    expect(sorguImzasi('Deneyap RGB LED?')).toBe(sorguImzasi('led  rgb, DENEYAP'))
    expect(sorguImzasi('İMU sıcaklık')).toBe(sorguImzasi('imu Sıcaklık'))
    expect(sorguImzasi('rgb led', 'library')).not.toBe(sorguImzasi('rgb led', 'example'))
  })

  it('aynı aramayı ikinci kez çalıştırmaz', () => {
    const d = yeniDurum()
    expect(bilgiButcesi(d, cagri('search_docs', { query: 'Deneyap RGB LED' }))).toBeNull()
    expect(bilgiButcesi(d, cagri('search_docs', { query: 'rgb led deneyap' }))).toMatch(/zaten yaptın/)
    expect(bilgiButcesi(d, cagri('search_docs', { query: 'rgb led deneyap', source: 'library' }))).toBeNull()
  })

  it('arada yazma/derleme yoksa sınırdan sonraki bilgi araçlarını reddeder; yazma sayacı sıfırlar', () => {
    const d = yeniDurum()
    for (let i = 0; i < ARDISIK_BILGI_SINIRI; i++) {
      expect(bilgiButcesi(d, cagri(i % 2 ? 'search_libraries' : 'search_docs', { query: `soru ${i}` }))).toBeNull()
    }
    expect(bilgiButcesi(d, cagri('search_code', { pattern: 'x' }))).toMatch(/KART KİMLİĞİ/)
    expect(bilgiButcesi(d, cagri('write_file', { path: 'a', content: 'b' }))).toBeNull()
    expect(d.ardisikBilgi).toBe(0)
    expect(bilgiButcesi(d, cagri('search_docs', { query: 'yeni soru' }))).toBeNull()
  })

  it('read_file sayacı sıfırlamaz (arama-okuma sırasıyla bütçe aşılamaz); compile sıfırlar', () => {
    const d = { ardisikBilgi: ARDISIK_BILGI_SINIRI, aramalar: new Set<string>() }
    expect(bilgiButcesi(d, cagri('read_file', { path: 'a' }))).toBeNull()
    expect(bilgiButcesi(d, cagri('search_docs', { query: 'q' }))).toMatch(/çalıştırılmadı/)
    expect(bilgiButcesi(d, cagri('compile'))).toBeNull()
    expect(bilgiButcesi(d, cagri('search_docs', { query: 'q2' }))).toBeNull()
  })

  it('bilgi aracı olmayanlar hiçbir zaman reddedilmez', () => {
    const d = { ardisikBilgi: 99, aramalar: new Set<string>() }
    for (const ad of ['compile', 'edit_file', 'read_file', 'ask_user', 'update_plan']) expect(bilgiButcesi(d, cagri(ad))).toBeNull()
  })
})

describe('aracCagrilariniCalistir paralellik', () => {
  it('ardışık salt okunur araçları paralel çalıştırır ve sonuç sırasını korur', async () => {
    expect(PARALEL_OKUNUR_ARACLAR.has('read_file')).toBe(true)
    expect(PARALEL_OKUNUR_ARACLAR.has('write_file')).toBe(false)

    const olaylar: string[] = []
    let aktifEsZamanli = 0
    let tepeEsZamanli = 0

    const spy = vi.spyOn(toolsMod, 'aracCalistir').mockImplementation(async (_ctx, name, args) => {
      olaylar.push(`start:${name}:${String(args.id)}`)
      aktifEsZamanli++
      tepeEsZamanli = Math.max(tepeEsZamanli, aktifEsZamanli)
      await new Promise((resolve) => setTimeout(resolve, name === 'read_file' && args.id === '1' ? 40 : 10))
      aktifEsZamanli--
      olaylar.push(`end:${name}:${String(args.id)}`)
      return { ok: true, label: `${name}:${String(args.id)}`, output: `out:${String(args.id)}` }
    })

    const sahteCtx = {
      emit: () => {},
      durum: { derlenmemis: new Set<string>(), derlemeSayaci: 0, ardisikBilgi: 0, aramalar: new Set<string>(), atlananBilgi: 0 }
    } as unknown as toolsMod.ToolContext
    const sahteWs = { degisiklikler: [] } as unknown as Parameters<typeof aracCagrilariniCalistir>[1]['ws']
    const adimlar: Parameters<typeof aracCagrilariniCalistir>[1]['adimlar'] = []

    const sonuclar = await aracCagrilariniCalistir(
      [
        { id: 'c1', name: 'read_file', args: { id: '1' } },
        { id: 'c2', name: 'search_docs', args: { id: '2' } },
        { id: 'c3', name: 'write_file', args: { id: '3' } }
      ],
      {
        ctx: sahteCtx,
        ws: sahteWs,
        runId: 'r1',
        sinyal: new AbortController().signal,
        izinliAraclar: new Set(['read_file', 'search_docs', 'write_file']),
        cagriSayac: new Map(),
        adimlar
      }
    )

    spy.mockRestore()
    expect(tepeEsZamanli).toBe(2)
    expect(sonuclar.map((s) => s.cikti)).toEqual(['out:1', 'out:2', 'out:3'])
    expect(adimlar.map((a) => a.callId)).toEqual(['c1', 'c2', 'c3'])
    // write_file önceki okuma grubu tamamen bitmeden başlamamalı
    const writeStart = olaylar.indexOf('start:write_file:3')
    expect(writeStart).toBeGreaterThan(olaylar.indexOf('end:read_file:1'))
    expect(writeStart).toBeGreaterThan(olaylar.indexOf('end:search_docs:2'))
  })
})

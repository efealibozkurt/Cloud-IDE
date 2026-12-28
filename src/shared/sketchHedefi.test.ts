import { describe, expect, it } from 'vitest'
import type { DetectedPort, SketchTarget } from './types'
import { ayrilirkenHedef, hedefAnahtari, hedefTasi, hedefYaz, kaliciSeri, portuCoz, secimiHesapla } from './sketchHedefi'

const port = (address: string, serialNumber?: string): DetectedPort => ({
  address,
  label: address,
  protocol: 'serial',
  protocolLabel: 'Serial',
  matchingBoards: [],
  vendorId: '303A',
  serialNumber
})

const alici: SketchTarget = { fqbn: 'esp32:esp32:esp32', port: 'COM5', serialNumber: 'AABBCC112233' }

describe('sketch hedefi', () => {
  it('ayırt etmeyen seri numaralarını yok sayar', () => {
    expect(kaliciSeri('0001')).toBeUndefined()
    expect(kaliciSeri('5&2c8e1b0&0&2')).toBeUndefined()
    expect(kaliciSeri('000000000000')).toBeUndefined()
    expect(kaliciSeri('AABBCC112233')).toBe('AABBCC112233')
  })

  it('COM numarası değişen kartı seri numarasından bulur', () => {
    expect(portuCoz(alici, [port('COM9', 'AABBCC112233')])).toBe('COM9')
  })

  it('kart takılı değilse kayıtlı portu korur, yerinde başka kart varsa port vermez', () => {
    expect(portuCoz(alici, [port('COM7', 'FFEEDD998877')])).toBe('COM5')
    expect(portuCoz(alici, [port('COM5', 'FFEEDD998877')])).toBeNull()
  })

  it('iki kart takılıyken portsuz sketch başka sketch’in portunu devralmaz', () => {
    const portlar = [port('COM5', 'AABBCC112233'), port('COM7')]
    const sonuc = secimiHesapla({ hedef: undefined, fqbn: alici.fqbn, port: 'COM5', digerleri: [alici], portlar })
    expect(sonuc).toEqual({ fqbn: alici.fqbn, port: null })
  })

  it('tek kart takılıyken port her sketch’te aynı kalır', () => {
    const portlar = [port('COM5', 'AABBCC112233')]
    const sonuc = secimiHesapla({ hedef: undefined, fqbn: alici.fqbn, port: 'COM5', digerleri: [alici], portlar })
    expect(sonuc.port).toBe('COM5')
  })

  it('ayrılırken portu yalnızca birden fazla kart varsa bağlar', () => {
    expect(ayrilirkenHedef(undefined, 'a:b:c', 'COM5', [port('COM5')])?.port).toBeNull()
    expect(ayrilirkenHedef(undefined, 'a:b:c', 'COM5', [port('COM5'), port('COM7')])?.port).toBe('COM5')
    expect(ayrilirkenHedef(alici, 'a:b:c', 'COM7', [port('COM5'), port('COM7')])).toBeNull()
  })

  it('yeniden adlandırmada kaydı taşır ve yol biçimini önemsemez', () => {
    const harita = hedefYaz({}, 'C:\\Sketches\\Alici', alici)
    const yeni = hedefTasi(harita, 'C:/Sketches/alici', 'C:/Sketches/verici')
    expect(yeni).toEqual({ [hedefAnahtari('C:/Sketches/verici')]: alici })
  })
})

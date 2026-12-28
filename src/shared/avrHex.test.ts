import { describe, expect, it } from 'vitest'
import { intelHexCoz } from './avrHex'

describe('intelHexCoz', () => {
  it('veri kayıtlarını adresine yazar, dosya sonunda durur', () => {
    // :020000040000FA -> üst adres 0; :0400100001020304E2 -> 0x10'a 01 02 03 04; :00000001FF
    const hex = ':020000040000FA\n:0400100001020304E2\n:00000001FF\n:04000000AABBCCDD99\n'
    const bellek = intelHexCoz(hex, 64)
    expect([...bellek.slice(0x10, 0x14)]).toEqual([1, 2, 3, 4])
    expect([...bellek.slice(0, 4)]).toEqual([0, 0, 0, 0])
  })

  it('genişletilmiş doğrusal adres (tip 04) ve sağlama toplamı hatasını yönetir', () => {
    const hex = ':020000040001F9\n:020000001234B8\n'
    const bellek = intelHexCoz(hex, 0x10004)
    expect([...bellek.slice(0x10000, 0x10002)]).toEqual([0x12, 0x34])
    // yanlış sağlama toplamı olan satır yazılmaz
    const bozuk = ':0100000099FF\n'
    expect([...intelHexCoz(bozuk, 4)]).toEqual([0, 0, 0, 0])
  })

  it('boş metin ve geçersiz satırlar güvenle yok sayılır', () => {
    expect(intelHexCoz('', 8).length).toBe(8)
    expect([...intelHexCoz('saçma\n:ZZ\n:00000001FF\n', 8)]).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
  })
})

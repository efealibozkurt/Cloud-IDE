import { describe, expect, it } from 'vitest'
import { bloklardanKod, type BlokDurumu } from '@shared/bloktanKod'
import { tariftenBloklar } from '@shared/blokTarifi'
import { HER_KOMUT } from '@shared/blokTarifi.ornek'
import { Blockly } from './bloklar'

/** Yapay zekânın kurduğu program editörde açılınca hiçbir blok kopmamalı */
describe('blok tarifi ↔ Blockly', () => {
  it('yükleyip geri kaydedince aynı kodu üretir', () => {
    const durum = tariftenBloklar(HER_KOMUT)
    const alan = new Blockly.Workspace()
    Blockly.serialization.workspaces.load(durum as Record<string, unknown>, alan)
    const geri = Blockly.serialization.workspaces.save(alan) as BlokDurumu
    alan.dispose()

    expect(geri.blocks?.blocks).toHaveLength(2)
    expect(bloklardanKod(geri)).toBe(bloklardanKod(durum))
  })
})

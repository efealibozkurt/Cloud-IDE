import { mkdtemp, readFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SimulasyonModelService } from './SimulasyonModelService'

describe('SimulasyonModelService', () => {
  let klasor: string
  let servis: SimulasyonModelService

  beforeEach(async () => {
    klasor = await mkdtemp(join(tmpdir(), 'cloudide-model-test-'))
    servis = new SimulasyonModelService(klasor)
  })

  afterEach(async () => {
    await rm(klasor, { recursive: true, force: true })
  })

  it('başlangıçta hiçbir model kurulu değildir', async () => {
    const liste = await servis.list()
    expect(liste.length).toBeGreaterThanOrEqual(13)
    expect(liste.every((d) => !d.installed)).toBe(true)
  })

  it('model kurar, manifest yazar ve tekrar kaldırır', async () => {
    const kurulu = await servis.install('bme280')
    expect(kurulu.find((d) => d.model.id === 'bme280')?.installed).toBe(true)
    expect(kurulu.find((d) => d.model.id === 'ntc-sicaklik')?.installed).toBe(false)
    const manifest = JSON.parse(await readFile(join(klasor, 'simulasyon-modelleri', 'bme280.json'), 'utf8'))
    expect(manifest.model.id).toBe('bme280')

    const kaldirilmis = await servis.uninstall('bme280')
    expect(kaldirilmis.find((d) => d.model.id === 'bme280')?.installed).toBe(false)
  })

  it('katalogda olmayan model kimliğini reddeder', async () => {
    await expect(servis.install('olmayan-model')).rejects.toThrow('bulunamadı')
  })
})

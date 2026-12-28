import { mkdir, readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import {
  SIMULASYON_MODEL_KATALOGU,
  simulasyonModeliBul,
  type SimulasyonModelDurumu
} from '@shared/simulasyonModelleri'

/**
 * İndirilebilir simülasyon modellerinin kurulu durumunu kullanıcı verisinde saklar.
 * Her model kurulduğunda `simulasyon-modelleri/<id>.json` manifesti yazılır ve
 * `simulasyon-modelleri/kurulu.json` kurulu kimlik listesini tutar. Model
 * katalogu uygulamayla birlikte gelir; ileride uzak katalog eklenirse aynı arayüz korunur.
 */
export class SimulasyonModelService {
  private klasor: string
  private durumDosyasi: string

  constructor(userDataDir: string) {
    this.klasor = join(userDataDir, 'simulasyon-modelleri')
    this.durumDosyasi = join(this.klasor, 'kurulu.json')
  }

  private async kuruluIdleri(): Promise<Set<string>> {
    try {
      const ham = JSON.parse(await readFile(this.durumDosyasi, 'utf8')) as unknown
      if (!Array.isArray(ham)) return new Set()
      return new Set(ham.filter((x): x is string => typeof x === 'string' && Boolean(simulasyonModeliBul(x))))
    } catch {
      return new Set()
    }
  }

  async list(): Promise<SimulasyonModelDurumu[]> {
    const kurulu = await this.kuruluIdleri()
    return SIMULASYON_MODEL_KATALOGU.map((model) => ({ model, installed: kurulu.has(model.id) }))
  }

  async install(id: string): Promise<SimulasyonModelDurumu[]> {
    const model = simulasyonModeliBul(id)
    if (!model) throw new Error(`Simülasyon modeli bulunamadı: ${id}`)
    const kurulu = await this.kuruluIdleri()
    kurulu.add(model.id)
    await mkdir(this.klasor, { recursive: true })
    await writeFile(
      join(this.klasor, `${model.id}.json`),
      JSON.stringify({ model, kurulumTarihi: new Date().toISOString() }, null, 2),
      'utf8'
    )
    await writeFile(this.durumDosyasi, JSON.stringify([...kurulu].sort(), null, 2), 'utf8')
    return this.list()
  }

  async uninstall(id: string): Promise<SimulasyonModelDurumu[]> {
    const kurulu = await this.kuruluIdleri()
    kurulu.delete(id)
    await writeFile(this.durumDosyasi, JSON.stringify([...kurulu].sort(), null, 2), 'utf8')
    return this.list()
  }
}

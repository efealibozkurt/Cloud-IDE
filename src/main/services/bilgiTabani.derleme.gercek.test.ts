import { execFile } from 'child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'path'
import { promisify } from 'util'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

/**
 * Bilgi tabanındaki hazır Deneyap parçalarını ve varsayılan IMU becerisini kullanıcının makinesinde
 * kurulu GERÇEK Deneyap çekirdeğiyle, ilgili her kart için derler. Yavaştır (ESP32 derlemesi);
 * yalnızca BILGI_DERLEME=1 verildiğinde ve çekirdek + arduino-cli bulunduğunda çalışır:
 *   BILGI_DERLEME=1 npx vitest run src/main/services/bilgiTabani.derleme.gercek.test.ts
 */

const { TMP } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { mkdtempSync: mk } = require('fs') as typeof import('fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { tmpdir: td } = require('os') as typeof import('os')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join: j } = require('path') as typeof import('path')
  return { TMP: mk(j(td(), 'cloudide-bilgi-derle-')) }
})
vi.mock('electron', () => ({
  app: { getPath: () => TMP, getAppPath: () => process.cwd(), isPackaged: false },
  shell: { openPath: async () => '' }
}))

import { RagService } from './RagService'
import { CustomSkillService } from './CustomSkillService'
import { resolveArduinoCliPath } from '../utils/cliPath'

const UYGULAMA = join(process.env.APPDATA ?? '', 'Cloud IDE')
const VERI = join(UYGULAMA, 'arduino-cli-data')

function ayarlardakiCli(): string | null {
  try {
    return (JSON.parse(readFileSync(join(UYGULAMA, 'settings.json'), 'utf-8')) as { arduinoCliPath?: string | null }).arduinoCliPath ?? null
  } catch {
    return null
  }
}

let CLI: string | null = null
const etkin = process.env.BILGI_DERLEME === '1' && existsSync(join(VERI, 'packages', 'deneyap'))

afterAll(() => rmSync(TMP, { recursive: true, force: true }))

describe.runIf(etkin)('bilgi tabanı parçaları gerçek Deneyap çekirdeğiyle derlenir', () => {
  beforeAll(async () => {
    // Uygulamanın kendisiyle aynı arama sırası: ayar → paketlenmiş → Arduino IDE → PATH
    CLI = await resolveArduinoCliPath(ayarlardakiCli())
    if (!CLI) throw new Error('arduino-cli bulunamadı')
  })
  const yaml = join(TMP, 'arduino-cli.yaml')
  writeFileSync(
    yaml,
    [
      'directories:',
      `  data: '${VERI}'`,
      `  downloads: '${join(VERI, 'staging')}'`,
      `  user: '${join(VERI, 'user')}'`,
      'updater:',
      '  enable_notification: false',
      ''
    ].join('\n')
  )

  async function derle(ad: string, kaynak: string, fqbn: string): Promise<{ ok: boolean; cikti: string }> {
    const klasor = join(mkdtempSync(join(TMP, 'sk-')), ad)
    mkdirSync(klasor)
    writeFileSync(join(klasor, `${ad}.ino`), kaynak)
    try {
      await promisify(execFile)(CLI!, ['compile', '--fqbn', fqbn, '--config-file', yaml, klasor], { maxBuffer: 32 * 1024 * 1024 })
      return { ok: true, cikti: '' }
    } catch (e) {
      const h = e as { stderr?: string; stdout?: string }
      return { ok: false, cikti: `${h.stderr ?? ''}\n${h.stdout ?? ''}`.split('\n').filter((s) => /error/i.test(s)).slice(0, 8).join('\n') }
    }
  }

  async function hazirParcalar(): Promise<Array<{ title: string; content: string }>> {
    const rag = new RagService(undefined)
    ;(rag as unknown as { ensureModelLoaded: () => Promise<boolean> }).ensureModelLoaded = async () => false
    await rag.search('deneyap', undefined, 1)
    return rag.listChunks().filter((c) => c.id.startsWith('core_snippet_'))
  }

  const parca = async (baslik: RegExp): Promise<string> => (await hazirParcalar()).find((c) => baslik.test(c.title))!.content

  const durumlar: Array<[string, RegExp, string[]]> = [
    // RGB + buton: hem adreslenebilir hem ayrık LED'li kartlarda
    ['rgb_buton', /RGB LED ve Buton/, ['deneyapkart', 'deneyapmini', 'deneyapminiv2', 'deneyapkartg', 'deneyapkart1A', 'deneyapkart1Av2', 'deneyapkartv2']],
    ['imu', /IMU \(LSM6DSM\)/, ['deneyapkart']],
    ['cip_sicakligi', /Çip Sıcaklığı/, ['deneyapkart1A', 'deneyapminiv2', 'deneyapkartg']],
    ['ledc', /LEDC/, ['deneyapkart', 'deneyapminiv2']]
  ]

  for (const [ad, baslik, kartlar] of durumlar) {
    for (const kart of kartlar) {
      it(`${ad} → deneyap:esp32:${kart}`, async () => {
        const r = await derle(ad, await parca(baslik), `deneyap:esp32:${kart}`)
        expect(r.ok, r.cikti).toBe(true)
      }, 300_000)
    }
  }

  it('varsayılan IMU becerisi → deneyap:esp32:deneyapkart', async () => {
    const kok = mkdtempSync(join(TMP, 'beceri-'))
    const imu = (await new CustomSkillService(kok).list()).find((b) => b.title.includes('IMU'))!
    const r = await derle('beceri_imu', imu.content, 'deneyap:esp32:deneyapkart')
    expect(r.ok, r.cikti).toBe(true)
  }, 300_000)
})

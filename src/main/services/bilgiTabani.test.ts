import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, describe, expect, it, vi } from 'vitest'

// Ajanın bilgi tabanındaki hazır parçalar ve varsayılan beceriler: eski sürümlerin bıraktığı
// derlenmeyen içeriğin (D_RGB, deneyap.h + IMU nesnesi, readAcceleration) temizlendiğini doğrular.

const { TMP } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { mkdtempSync: mk } = require('fs') as typeof import('fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { tmpdir: td } = require('os') as typeof import('os')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join: j } = require('path') as typeof import('path')
  return { TMP: mk(j(td(), 'cloudide-bilgi-')) }
})

vi.mock('electron', () => ({ app: { getPath: () => TMP }, shell: { openPath: async () => '' } }))

import { RagService } from './RagService'
import { CustomSkillService } from './CustomSkillService'

const YANLIS = /\bD_RGB\b|#include\s*<deneyap\.h>|IMU\.readAcceleration|IMU\.readGyroscope|rgbLedWrite/

/** Uyarı yorumları ("D_RGB diye bir ad YOKTUR") yanlış kullanım sayılmasın: yalnız kod satırlarına bak */
function kod(metin: string): string {
  return metin.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
}

function modelsiz(rag: RagService): RagService {
  ;(rag as unknown as { ensureModelLoaded: () => Promise<boolean> }).ensureModelLoaded = async () => false
  return rag
}

afterAll(() => rmSync(TMP, { recursive: true, force: true }))

describe('RagService hazır parçalar', () => {
  it('hiçbir hazır parça bilinen yanlış API içermez; sıcaklık uyarısı ve IMU başlığı var', async () => {
    const rag = modelsiz(new RagService(undefined))
    await rag.search('deneyap', undefined, 1)
    const hazir = rag.listChunks().filter((c) => c.id.startsWith('core_snippet_'))
    expect(hazir.length).toBeGreaterThanOrEqual(7)
    for (const c of hazir) expect(kod(c.content), c.title).not.toMatch(YANLIS)
    const metin = hazir.map((c) => c.content).join('\n')
    expect(metin).toContain('#include "lsm6dsm.h"')
    expect(metin).toContain('neopixelWrite(RGB_BUILTIN')
    expect(metin).toMatch(/temperatureRead\(\)[^\n]*ÇİPİNİN/)
    expect(metin).toContain('ledcAttachPin(pwmPin, kanal)')
  })

  it('depodaki eski (hatalı) hazır parça açılışta güncel sürümle yenilenir, vektörü düşer', async () => {
    const klasor = mkdtempSync(join(tmpdir(), 'cloudide-bilgi-depo-'))
    const eskiDepo = {
      version: 2,
      model: 'x',
      dim: 384,
      updatedAt: 1,
      chunks: [
        {
          id: 'core_snippet_1',
          sourceFile: 'deneyap_rgb_builtin.h',
          sourceOwner: 'Deneyap Core',
          title: 'Deneyap Dahili RGB LED ve Buton (GPKEY) Kullanımı',
          boardFamily: 'deneyap',
          kind: 'snippet',
          mtime: 1,
          content: '#include <deneyap.h>\nvoid setup(){ pinMode(D_RGB, OUTPUT); }',
          embedding: new Array(384).fill(0.01)
        }
      ]
    }
    writeFileSync(join(klasor, 'rag_store.json'), JSON.stringify(eskiDepo))
    const ozelYol = vi.spyOn(await import('electron').then((m) => m.app), 'getPath').mockReturnValue(klasor)
    const rag = modelsiz(new RagService(undefined))
    await rag.search('rgb', undefined, 1)
    ozelYol.mockRestore()
    const c = rag.listChunks().find((x) => x.id === 'core_snippet_1')!
    expect(kod(c.content)).not.toMatch(YANLIS)
    expect(c.content).toContain('neopixelWrite(RGB_BUILTIN')
    const ham = (rag as unknown as { chunks: Array<{ id: string; embedding?: unknown }> }).chunks.find((x) => x.id === 'core_snippet_1')!
    expect(ham.embedding).toBeUndefined()
    rmSync(klasor, { recursive: true, force: true })
  })

  it('syncCustomSkills içeriği değişen beceriyi yeniler, değişmeyene dokunmaz', async () => {
    const rag = modelsiz(new RagService(undefined))
    const beceri = { id: 's1', title: 'IMU', type: 'snippet', boardFamily: 'deneyap', content: '#include <deneyap.h>', updatedAt: 1 }
    await rag.syncCustomSkills([beceri as never])
    const ilk = rag.listChunks().find((c) => c.id === 'custom_s1')!
    expect(ilk.content).toBe('#include <deneyap.h>')
    await rag.syncCustomSkills([{ ...beceri, content: '#include "lsm6dsm.h"' } as never])
    expect(rag.listChunks().find((c) => c.id === 'custom_s1')!.content).toBe('#include "lsm6dsm.h"')
    expect(rag.listChunks().filter((c) => c.id === 'custom_s1')).toHaveLength(1)
  })
})

// v0.1.8'in ilk kurulumda yazdığı becerinin dosyadaki birebir hali
const ESKI_DOSYA = `---
id: "skill_jem94h2_1788437956753"
title: "Deneyap Kart Dahili IMU (LSM6DSM) Okuma"
boardFamily: "deneyap"
type: "snippet"
description: "Deneyap Kart dahili 6-eksenli ivmeölçer ve jiroskop sensörünü I2C üzerinden okur."
createdAt: 1788437956753
updatedAt: 1788437956753
---

// Deneyap Kart dahili 6-eksenli hareket sensöründen ivme ve jiroskop okuma
#include <deneyap.h>

void setup() {
  Serial.begin(115200);
  delay(1000);

  if (!IMU.begin()) {
    Serial.println("LSM6DSM IMU sensoru baslatilamadi!");
    while (1);
  }
  Serial.println("LSM6DSM IMU basariyla hazirlandi.");
}

void loop() {
  float ax, ay, az;
  float gx, gy, gz;

  if (IMU.readAcceleration(ax, ay, az) && IMU.readGyroscope(gx, gy, gz)) {
    Serial.printf("Ivme [G]: X=%.2f Y=%.2f Z=%.2f | Jiro [dps]: X=%.2f Y=%.2f Z=%.2f\\n",
                  ax, ay, az, gx, gy, gz);
  }
  delay(100);
}
`

describe('CustomSkillService varsayılan beceriler', () => {
  it('boş klasöre yazılan varsayılan beceriler bilinen yanlış API içermez', async () => {
    const kok = mkdtempSync(join(tmpdir(), 'cloudide-beceri-bos-'))
    const s = new CustomSkillService(kok)
    const liste = await s.list()
    expect(liste.length).toBeGreaterThan(0)
    for (const b of liste) expect(kod(b.content), b.title).not.toMatch(YANLIS)
    expect(liste.find((b) => b.title.includes('IMU'))!.content).toContain('LSM6DSM IMU;')
    rmSync(kok, { recursive: true, force: true })
  })

  it('değiştirilmemiş eski beceri yerinde düzeltilir (aynı dosya, aynı kimlik), CRLF de tanınır', async () => {
    for (const satirSonu of ['\n', '\r\n']) {
      const kok = mkdtempSync(join(tmpdir(), 'cloudide-beceri-eski-'))
      mkdirSync(join(kok, 'skills'))
      writeFileSync(join(kok, 'skills', 'deneyap-kart-dahili-imu-lsm6dsm-okuma.md'), ESKI_DOSYA.replace(/\n/g, satirSonu))
      const liste = await new CustomSkillService(kok).list()
      expect(readdirSync(join(kok, 'skills'))).toEqual(['deneyap-kart-dahili-imu-lsm6dsm-okuma.md'])
      expect(liste).toHaveLength(1)
      expect(liste[0].id).toBe('skill_jem94h2_1788437956753')
      expect(liste[0].createdAt).toBe(1788437956753)
      expect(kod(liste[0].content)).not.toMatch(YANLIS)
      expect(liste[0].content).toContain('#include "lsm6dsm.h"')
      expect(liste[0].content).toContain('Sicaklik: %.1f C\\n"')
      rmSync(kok, { recursive: true, force: true })
    }
  })

  it('kullanıcının değiştirdiği beceriye dokunulmaz', async () => {
    const kok = mkdtempSync(join(tmpdir(), 'cloudide-beceri-ozel-'))
    mkdirSync(join(kok, 'skills'))
    const degismis = ESKI_DOSYA.replace('delay(100);', 'delay(250); // benim ayarım')
    const yol = join(kok, 'skills', 'deneyap-kart-dahili-imu-lsm6dsm-okuma.md')
    writeFileSync(yol, degismis)
    await new CustomSkillService(kok).list()
    expect(readFileSync(yol, 'utf-8')).toBe(degismis)
    rmSync(kok, { recursive: true, force: true })
  })
})

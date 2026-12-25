import { createHash } from 'crypto'
import { createSocket } from 'dgram'
import { mkdtemp, rm, writeFile } from 'fs/promises'
import { createServer as createHttpServer } from 'http'
import { connect } from 'net'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { OtaService } from './OtaService'

function md5(veri: string | Buffer): string {
  return createHash('md5').update(veri).digest('hex')
}

async function sahteEspOtaCihazi(parola?: string): Promise<{
  port: number
  alinan: () => Buffer
  kapat: () => Promise<void>
}> {
  const udp = createSocket('udp4')
  let toplanan: Buffer[] = []
  let beklenenMd5 = ''
  let bekliyorNonce = ''

  udp.on('message', (msg, rinfo) => {
    const satir = msg.toString('utf8').trim()
    const parcalar = satir.split(/\s+/)
    const cmd = Number(parcalar[0])

    if (cmd === 0) {
      const localPort = Number(parcalar[1])
      beklenenMd5 = parcalar[3]
      if (parola && !bekliyorNonce) {
        bekliyorNonce = 'rastgele-nonce-123'
        udp.send(`AUTH ${bekliyorNonce}`, rinfo.port, rinfo.address)
        return
      }
      udp.send('OK', rinfo.port, rinfo.address)
      toplanan = []
      const sock = connect(localPort, '127.0.0.1')
      sock.on('data', (c) => toplanan.push(c))
      sock.on('end', () => {
        if (!sock.writableEnded) sock.end('OK')
      })
      setTimeout(() => {
        if (sock.writableEnded) return
        const birlesik = Buffer.concat(toplanan)
        if (md5(birlesik) === beklenenMd5) sock.write('OK')
        else sock.write('ERROR md5 mismatch')
        sock.end()
      }, 60)
      return
    }

    if (cmd === 200 && parola) {
      const cnonce = parcalar[1]
      const yanit = parcalar[2]
      const beklenen = md5(`${md5(parola)}:${bekliyorNonce}:${cnonce}`)
      if (yanit !== beklenen) {
        udp.send('ERROR Auth Failed', rinfo.port, rinfo.address)
        return
      }
      udp.send('OK', rinfo.port, rinfo.address)
      const localPort = Number(satir.split(/\s+/)[0]) === 200 ? sonLocalPort : 0
      if (localPort) {
        toplanan = []
        const sock = connect(localPort, '127.0.0.1')
        sock.on('data', (c) => toplanan.push(c))
        setTimeout(() => {
          if (sock.writableEnded) return
          const birlesik = Buffer.concat(toplanan)
          if (md5(birlesik) === beklenenMd5) sock.write('OK')
          else sock.write('ERROR md5')
          sock.end()
        }, 60)
      }
    }
  })

  // AUTH sonrası cihazın geri bağlanacağı portu hatırlamak için ilk mesajda sakla
  let sonLocalPort = 0
  udp.on('message', (msg) => {
    const p = msg.toString('utf8').trim().split(/\s+/)
    if (Number(p[0]) === 0) sonLocalPort = Number(p[1])
  })

  await new Promise<void>((resolve) => udp.bind(0, '127.0.0.1', () => resolve()))
  const addr = udp.address()
  return {
    port: addr.port,
    alinan: () => Buffer.concat(toplanan),
    kapat: () => new Promise<void>((resolve) => udp.close(() => resolve()))
  }
}

describe('OtaService (sahte cihazlarla e2e)', () => {
  let klasor = ''
  let binYolu = ''
  const icerik = Buffer.from('CLOUD-IDE-SAHTE-FIRMWARE-BIN-DATA-'.repeat(120))

  beforeEach(async () => {
    klasor = await mkdtemp(join(tmpdir(), 'cloud-ide-ota-test-'))
    binYolu = join(klasor, 'test.ino.bin')
    await writeFile(binYolu, icerik)
  })

  afterEach(async () => {
    await rm(klasor, { recursive: true, force: true })
  })

  it('internet (public) IP hedeflerini güvenlik nedeniyle reddeder', async () => {
    const ota = new OtaService()
    const sonuc = await ota.start({
      operationId: 'op_pub',
      host: '8.8.8.8',
      port: 3232,
      protocol: 'arduino-ota',
      binPath: binYolu
    })
    expect(sonuc.success).toBe(false)
    expect(sonuc.error).toContain('yerel ağ')
  })

  it('parolasız sahte ArduinoOTA cihazına .bin dosyasını MD5 doğrulamalı yükler', async () => {
    const cihaz = await sahteEspOtaCihazi()
    try {
      const ota = new OtaService(undefined, undefined, { allowLoopback: true })
      const asamalar: string[] = []
      const sonuc = await ota.start(
        {
          operationId: 'op_ok',
          host: '127.0.0.1',
          port: cihaz.port,
          protocol: 'arduino-ota',
          binPath: binYolu
        },
        (e) => asamalar.push(e.phase)
      )
      expect(sonuc.success).toBe(true)
      expect(sonuc.bytesSent).toBe(icerik.length)
      expect(cihaz.alinan().equals(icerik)).toBe(true)
      expect(asamalar).toContain('uploading')
      expect(asamalar[asamalar.length - 1]).toBe('done')
    } finally {
      await cihaz.kapat()
    }
  })

  it('parolalı ArduinoOTA cihazında MD5 AUTH yapar ve yanlış parolayı reddeder', async () => {
    const cihaz = await sahteEspOtaCihazi('gizli123')
    try {
      const ota = new OtaService(undefined, undefined, { allowLoopback: true })
      const yanlis = await ota.start({
        operationId: 'op_bad',
        host: '127.0.0.1',
        port: cihaz.port,
        protocol: 'arduino-ota',
        binPath: binYolu,
        password: 'yanlis-parola'
      })
      expect(yanlis.success).toBe(false)
      expect(yanlis.error).toContain('Kimlik doğrulama reddedildi')

      const dogru = await ota.start({
        operationId: 'op_good',
        host: '127.0.0.1',
        port: cihaz.port,
        protocol: 'arduino-ota',
        binPath: binYolu,
        password: 'gizli123'
      })
      expect(dogru.success).toBe(true)
      expect(cihaz.alinan().equals(icerik)).toBe(true)
    } finally {
      await cihaz.kapat()
    }
  })

  it('sahte HTTP /update sunucusuna multipart .bin ve Basic Auth ile yükler', async () => {
    let gelenAuth = ''
    let gelenContentType = ''
    let gelenGovde = Buffer.alloc(0)
    const server = createHttpServer((req, res) => {
      gelenAuth = String(req.headers.authorization ?? '')
      gelenContentType = String(req.headers['content-type'] ?? '')
      const parcalar: Buffer[] = []
      req.on('data', (c) => parcalar.push(c))
      req.on('end', () => {
        gelenGovde = Buffer.concat(parcalar)
        res.writeHead(200, { 'Content-Type': 'text/plain' })
        res.end('OK')
      })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
    const port = (server.address() as { port: number }).port

    try {
      const ota = new OtaService(undefined, undefined, { allowLoopback: true })
      const sonuc = await ota.start({
        operationId: 'op_http',
        host: '127.0.0.1',
        port,
        protocol: 'http-update',
        binPath: binYolu,
        password: 'sifre'
      })
      expect(sonuc.success).toBe(true)
      expect(gelenContentType).toContain('multipart/form-data')
      expect(gelenAuth).toBe(`Basic ${Buffer.from('admin:sifre').toString('base64')}`)
      expect(gelenGovde.includes(icerik)).toBe(true)
      expect(gelenGovde.toString('utf8')).toContain('name="firmware"')
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
  })
})

/**
 * Ajan değerlendirmesini gerçek modellerle çalıştırır.
 *
 *   npm run eval:ajan -- <sağlayıcı> <model1,model2> [görev1,görev2] [tekrar]
 *   npm run eval:ajan -- evren deepseek-v4.1-flash
 *   npm run eval:ajan -- evren deepseek-v4.1-flash,glm-5.3 miniv2-rgb,kart-imu-sicaklik 2
 *
 * Electron içinde çalışır: API anahtarı uygulamanın şifreli deposundan (safeStorage) yalnızca bu
 * bilgisayarda çözülür ve vitest sürecine ortam değişkeniyle verilir; ekrana yazılan her satırda
 * anahtar maskelenir. Rapor `degerlendirme/` klasörüne (git dışı) yazılır.
 * Not: Her görev gerçek model çağrısı yapar ve sağlayıcı hesabınızdan ücret/kota düşer.
 */
const { app, safeStorage } = require('electron')
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')

const [saglayici = 'evren', modeller = '', gorevler = '', tekrar = '1'] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const kok = path.resolve(__dirname, '..')
app.setPath('userData', path.join(process.env.APPDATA || app.getPath('appData'), 'Cloud IDE'))

app.whenReady().then(() => {
  const secretsYolu = path.join(app.getPath('userData'), 'secrets.json')
  let anahtar = ''
  try {
    const sifreli = JSON.parse(fs.readFileSync(secretsYolu, 'utf8')).encryptedKeys?.[saglayici]
    if (sifreli) anahtar = safeStorage.decryptString(Buffer.from(sifreli, 'base64'))
  } catch (e) {
    console.error(`Anahtar okunamadı: ${e.message}`)
  }
  if (!anahtar) {
    console.error(`"${saglayici}" için kayıtlı API anahtarı yok. Önce uygulamada Ayarlar > AI bölümünden girin.`)
    app.exit(1)
    return
  }
  const maskele = (s) => s.split(anahtar).join('<ANAHTAR>')
  const ortam = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '',
    AJAN_DEGERLENDIRME: '1',
    AJAN_EVAL_ANAHTAR: anahtar,
    AJAN_EVAL_SAGLAYICI: saglayici,
    AJAN_EVAL_MODELLER: modeller,
    AJAN_EVAL_GOREVLER: gorevler,
    AJAN_EVAL_TEKRAR: tekrar,
    AJAN_EVAL_VERI: app.getPath('userData'),
    AJAN_EVAL_CIKTI: path.join(kok, 'degerlendirme')
  }
  const surec = spawn('npx', ['vitest', 'run', 'src/main/services/agent/AjanDegerlendirme.gercek.test.ts', '--reporter=dot'], {
    cwd: kok,
    env: ortam,
    shell: true
  })
  surec.stdout.on('data', (d) => process.stdout.write(maskele(d.toString())))
  surec.stderr.on('data', (d) => process.stderr.write(maskele(d.toString())))
  surec.on('close', (kod) => app.exit(kod ?? 0))
})

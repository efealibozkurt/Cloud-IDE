import { safeStorage } from 'electron'
import Store from 'electron-store'
import { AIProviderId } from '@shared/types'

interface SecretsSemasi {
  /** Sağlayıcı başına, base64'e çevrilmiş `safeStorage.encryptString()` çıktısı */
  encryptedKeys: Partial<Record<AIProviderId, string>>
  /** OTA hedef cihaz başına (host), base64'e çevrilmiş `safeStorage.encryptString()` çıktısı */
  encryptedOtaPasswords: Record<string, string>
}

/**
 * API anahtarlarını işletim sistemi düzeyinde şifreleyerek saklayan servis.
 * `settings.json`'dan (SettingsService) BİLİNÇLİ olarak ayrı bir dosyada
 * (`secrets.json`) tutulur ki genel ayarlar `settings:get` ile renderer'a
 * toptan gönderilirken anahtarlar asla bu akışa karışmasın. Aynı sebeple bu
 * sınıfın bir "getApiKey" metodu YOKTUR — şifre çözme (v0.2'de gerçek bir AI
 * çağrısı yapılacağı zaman main process içinde, IPC'ye hiç çıkmadan)
 * ihtiyaç doğduğunda eklenecektir; bugün için yalnızca yazma ve "ayarlı mı"
 * sorgusu yeterlidir.
 *
 * `safeStorage` Windows'ta DPAPI, macOS'ta Keychain, Linux'ta Secret
 * Service/kwallet kullanır; şifrelenmiş veri yalnızca aynı bilgisayardaki
 * aynı kullanıcı hesabıyla çözülebilir.
 */
export class SecretsService {
  private store = new Store<SecretsSemasi>({
    name: 'secrets',
    defaults: { encryptedKeys: {}, encryptedOtaPasswords: {} }
  })

  setApiKey(provider: AIProviderId, apiKey: string): void {
    const guvenliAnahtar = apiKey.trim()
    if (!guvenliAnahtar) {
      throw new Error('API anahtarı boş olamaz')
    }
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error(
        'Bu bilgisayarda güvenli (şifreli) depolama kullanılamıyor; API anahtarı güvenlik nedeniyle kaydedilmedi.'
      )
    }
    const sifrelenmis = safeStorage.encryptString(guvenliAnahtar).toString('base64')
    const tumAnahtarlar = this.store.get('encryptedKeys')
    this.store.set('encryptedKeys', { ...tumAnahtarlar, [provider]: sifrelenmis })
  }

  clearApiKey(provider: AIProviderId): void {
    const tumAnahtarlar = { ...this.store.get('encryptedKeys') }
    delete tumAnahtarlar[provider]
    this.store.set('encryptedKeys', tumAnahtarlar)
  }

  /** Hangi sağlayıcılar için bir anahtar kayıtlı olduğunu döner (anahtarların kendisini DEĞİL) */
  getConfiguredProviders(): AIProviderId[] {
    const tumAnahtarlar = this.store.get('encryptedKeys')
    return (Object.keys(tumAnahtarlar) as AIProviderId[]).filter((id) => this.cozulebilirMi(tumAnahtarlar[id]))
  }

  /** Klasör başka bir bilgisayara taşındıysa anahtar kayıtlı görünür ama çözülemez: yok sayılır */
  private cozulebilirMi(sifreli: string | undefined): boolean {
    if (!sifreli) return false
    try {
      safeStorage.decryptString(Buffer.from(sifreli, 'base64'))
      return true
    } catch {
      return false
    }
  }

  /**
   * Yalnızca main process içindeki servislerin (LlmService) kullanımına sunulan
   * ve işletim sistemi düzeyinde çözülen API anahtarını döner. Renderer'a ASLA gönderilmez.
   */
  getDecryptedApiKey(provider: AIProviderId): string | null {
    const tumAnahtarlar = this.store.get('encryptedKeys')
    const sifreli = tumAnahtarlar[provider]
    if (!sifreli) {
      if (provider === 'lmstudio') {
        return 'lm-studio' // Yerel LM Studio sunucusu için varsayılan token
      }
      return null
    }
    try {
      if (!safeStorage.isEncryptionAvailable()) {
        return null
      }
      const buffer = Buffer.from(sifreli, 'base64')
      return safeStorage.decryptString(buffer)
    } catch (err) {
      console.error(`API anahtarı çözülemedi (${provider}):`, err)
      return null
    }
  }

  private otaAnahtari(host: string): string {
    return host.trim().toLowerCase()
  }

  setOtaPassword(host: string, password: string): void {
    const anahtar = this.otaAnahtari(host)
    if (!anahtar) throw new Error('OTA cihaz adresi boş olamaz')
    const temiz = password.trim()
    if (!temiz) {
      this.clearOtaPassword(anahtar)
      return
    }
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('Bu bilgisayarda güvenli (şifreli) depolama kullanılamıyor; OTA parolası kaydedilmedi.')
    }
    const sifreli = safeStorage.encryptString(temiz).toString('base64')
    const tum = this.store.get('encryptedOtaPasswords') ?? {}
    this.store.set('encryptedOtaPasswords', { ...tum, [anahtar]: sifreli })
  }

  hasOtaPassword(host: string): boolean {
    const tum = this.store.get('encryptedOtaPasswords') ?? {}
    return this.cozulebilirMi(tum[this.otaAnahtari(host)])
  }

  clearOtaPassword(host: string): void {
    const tum = { ...(this.store.get('encryptedOtaPasswords') ?? {}) }
    delete tum[this.otaAnahtari(host)]
    this.store.set('encryptedOtaPasswords', tum)
  }

  /** Yalnızca main process (OtaService) için; renderer'a asla dönmez. */
  getDecryptedOtaPassword(host: string): string | null {
    const tum = this.store.get('encryptedOtaPasswords') ?? {}
    const sifreli = tum[this.otaAnahtari(host)]
    if (!sifreli || !safeStorage.isEncryptionAvailable()) return null
    try {
      return safeStorage.decryptString(Buffer.from(sifreli, 'base64'))
    } catch (err) {
      console.error(`OTA parolası çözülemedi (${host}):`, err)
      return null
    }
  }
}

import Store from 'electron-store'
import {
  AppSettings,
  DEFAULT_BAUD_RATE,
  DEFAULT_BOARD_MANAGER_URLS,
  DEFAULT_EDITOR_FONT_SIZE,
  DEFAULT_EDITOR_THEME,
  SketchTargets
} from '@shared/types'
import { hedefAnahtari, hedefTasi } from '@shared/sketchHedefi'
import { YolCevirici } from '../utils/tasinabilir'

const VARSAYILAN_AYARLAR: AppSettings = {
  arduinoCliPath: null,
  boardManagerUrls: [...DEFAULT_BOARD_MANAGER_URLS],
  selectedFqbn: null,
  selectedPort: null,
  selectedBaud: DEFAULT_BAUD_RATE,
  recentSketches: [],
  lastOpenedSketch: null,
  editorFontSize: DEFAULT_EDITOR_FONT_SIZE,
  editorTheme: DEFAULT_EDITOR_THEME,
  selectedAiProvider: null,
  selectedModelPerProvider: {},
  selectedReasoningEffort: 'medium',
  customContextLimits: {},
  aiBaseUrls: {},
  customAiProviders: [],
  agentPermissionMode: 'ask',
  agentAutoCompile: true,
  gizliBilgiKorumasi: true,
  localToolMode: 'auto',
  historyAutoSnapshot: true,
  historyMaxAuto: 50,
  autoUpdateCheck: true,
  arayuzModu: 'gelismis',
  kodDili: 'cpp',
  yeniProjeTuru: 'sor',
  boardOptions: {},
  sketchTargets: {}
}

/**
 * electron-store üzerinden kalıcı ayarları okuyup yazan ince servis.
 * IPC'den bağımsızdır; diğer servisler (ArduinoCliService, DeviceLock vb.)
 * bu sınıfı doğrudan çağırarak ayarlara erişebilir.
 */
export class SettingsService {
  private store: Store<AppSettings>

  constructor(private readonly yollar = new YolCevirici()) {
    this.store = new Store<AppSettings>({
      name: 'settings',
      defaults: VARSAYILAN_AYARLAR
    })
  }

  getAll(): AppSettings {
    return {
      arduinoCliPath: this.get('arduinoCliPath'),
      boardManagerUrls: this.store.get('boardManagerUrls'),
      selectedFqbn: this.store.get('selectedFqbn'),
      selectedPort: this.store.get('selectedPort'),
      selectedBaud: this.store.get('selectedBaud'),
      recentSketches: this.get('recentSketches'),
      lastOpenedSketch: this.get('lastOpenedSketch'),
      editorFontSize: this.store.get('editorFontSize'),
      editorTheme: this.store.get('editorTheme'),
      selectedAiProvider: this.store.get('selectedAiProvider'),
      selectedModelPerProvider: this.store.get('selectedModelPerProvider') || {},
      selectedReasoningEffort: this.store.get('selectedReasoningEffort') || 'medium',
      customContextLimits: this.store.get('customContextLimits') || {},
      aiBaseUrls: this.store.get('aiBaseUrls') || {},
      customAiProviders: this.store.get('customAiProviders') || [],
      agentPermissionMode: this.store.get('agentPermissionMode') || 'ask',
      agentAutoCompile: this.store.get('agentAutoCompile') ?? true,
      gizliBilgiKorumasi: this.store.get('gizliBilgiKorumasi') ?? true,
      localToolMode: this.store.get('localToolMode') || 'auto',
      historyAutoSnapshot: this.store.get('historyAutoSnapshot') ?? true,
      historyMaxAuto: this.store.get('historyMaxAuto') ?? 50,
      autoUpdateCheck: this.store.get('autoUpdateCheck') ?? true,
      arayuzModu: this.store.get('arayuzModu') ?? 'gelismis',
      kodDili: this.store.get('kodDili') ?? 'cpp',
      yeniProjeTuru: this.store.get('yeniProjeTuru') ?? 'sor',
      boardOptions: this.store.get('boardOptions') ?? {},
      sketchTargets: this.get('sketchTargets') ?? {}
    }
  }

  get<K extends keyof AppSettings>(anahtar: K): AppSettings[K] {
    return this.yolCevir(anahtar, this.store.get(anahtar), (y) => this.yollar.coz(y))
  }

  set<K extends keyof AppSettings>(anahtar: K, deger: AppSettings[K]): AppSettings {
    this.store.set(anahtar, this.yolCevir(anahtar, deger, (y) => this.yollar.sakla(y)))
    return this.getAll()
  }

  /** Son açılan sketch listesine ekler; en yeni başta, en fazla 10 kayıt tutulur */
  sonAcilanaEkle(sketchKlasoru: string): void {
    const mevcut = this.get('recentSketches').filter((yol) => yol !== sketchKlasoru)
    const guncellenmis = [sketchKlasoru, ...mevcut].slice(0, 10)
    this.set('recentSketches', guncellenmis)
    this.set('lastOpenedSketch', sketchKlasoru)
  }

  /** Sketch klasörü yeniden adlandırıldığında eski yolu yenisiyle günceller */
  eskiSketchYolunuGuncelle(eskiYol: string, yeniYol: string): void {
    const mevcut = this.get('recentSketches').map((yol) => (yol === eskiYol ? yeniYol : yol))
    this.set('recentSketches', mevcut)
    this.set('sketchTargets', hedefTasi(this.get('sketchTargets') ?? {}, eskiYol, yeniYol))
    if (this.get('lastOpenedSketch') === eskiYol) {
      this.set('lastOpenedSketch', yeniYol)
    }
  }

  /** Yol tutan ayarları saklarken göreli, okurken tam yola çevirir (yalnızca zip sürümünde fark eder) */
  private yolCevir<K extends keyof AppSettings>(anahtar: K, deger: AppSettings[K], cevir: (yol: string) => string): AppSettings[K] {
    if (!deger) return deger
    if (anahtar === 'arduinoCliPath' || anahtar === 'lastOpenedSketch') return cevir(deger as string) as AppSettings[K]
    if (anahtar === 'recentSketches') return (deger as string[]).map(cevir) as AppSettings[K]
    if (anahtar === 'sketchTargets') {
      // Anahtarlar hedefAnahtari biçiminde: '/' ayraçlı ve küçük harf
      const girdiler = Object.entries(deger as SketchTargets).map(([k, v]) => [hedefAnahtari(cevir(k)), v])
      return Object.fromEntries(girdiler) as AppSettings[K]
    }
    return deger
  }
}

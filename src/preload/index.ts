import { contextBridge, ipcRenderer } from 'electron'
import type {
  AgentAPI,
  AgentEvent,
  ArduinoCliAPI,
  ArduinoOperationEvent,
  ChatAPI,
  DretAPI,
  DiagnosticsAPI,
  TrainingAPI,
  HistoryAPI,
  OtaAPI,
  SwdAPI,
  SwdOlay,
  OtaProgressEvent,
  UpdateStatus,
  UpdaterAPI,
  SecretsAPI,
  SerialAPI,
  SerialDataChunk,
  SerialStatus,
  SettingsAPI,
  SketchAPI,
  SkillsAPI,
  SimulasyonModelleriAPI,
  WindowAPI
} from '@shared/types'
import { IPC_CHANNELS } from '@shared/types'

/**
 * main->renderer olaylarına abone olmak için ortak yardımcı. ipcRenderer'ı
 * doğrudan dışarı vermek yerine, her zaman bir "abonelikten çık" (unsubscribe)
 * fonksiyonu döner; bileşenler unmount olduğunda dinleyiciyi temizleyebilir.
 */
function olayaAbolOl<T>(kanal: string, dinleyici: (veri: T) => void): () => void {
  const sarmalayici = (_event: Electron.IpcRendererEvent, veri: T): void => dinleyici(veri)
  ipcRenderer.on(kanal, sarmalayici)
  return () => ipcRenderer.removeListener(kanal, sarmalayici)
}

const arduinoCli: ArduinoCliAPI = {
  getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.getStatus),
  browseForCliPath: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.browseForCliPath),
  setCliPath: (path) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.setCliPath, path),
  getBoardManagerUrls: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.getBoardManagerUrls),
  addBoardManagerUrl: (url) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.addBoardManagerUrl, url),
  removeBoardManagerUrl: (url) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.removeBoardManagerUrl, url),
  updateIndex: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.updateIndex),
  listCores: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.listCores),
  searchCores: (query) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.searchCores, query),
  installCore: (id, operationId) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.installCore, id, operationId),
  uninstallCore: (id) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.uninstallCore, id),
  listPorts: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.listPorts),
  listAllBoards: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.listAllBoards),
  probeBoard: (port) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.probeBoard, port),
  resetTarget: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.resetTarget),
  stm32Yedekleri: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.stm32Yedekleri),
  stm32YedekGeriYukle: (operationId, dosya) =>
    ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.stm32YedekGeriYukle, operationId, dosya),
  listLibraries: (force) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.listLibraries, force),
  getLibrarySymbols: (force) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.getLibrarySymbols, force),
  searchLibraries: (query) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.searchLibraries, query),
  getBoardOptions: (fqbn) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.getBoardOptions, fqbn),
  getPinIdentity: (fqbn) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.getPinIdentity, fqbn),
  decodeCrash: (lines) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.decodeCrash, lines),
  installZipLibrary: (operationId) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.installZipLibrary, operationId),
  exportBinary: (sketchPath, fqbn, operationId) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.exportBinary, sketchPath, fqbn, operationId),
  uploadFilesystem: (sketchPath, fqbn, port, operationId) =>
    ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.uploadFilesystem, sketchPath, fqbn, port, operationId),
  prepareBoardTest: (fqbn) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.prepareBoardTest, fqbn),
  listUpdatableLibraries: (force) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.listUpdatableLibraries, force),
  suggestLibrary: (header) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.suggestLibrary, header),
  installLibrary: (name, version, operationId) =>
    ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.installLibrary, name, version, operationId),
  uninstallLibrary: (name) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.uninstallLibrary, name),
  listExamples: () => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.listExamples),
  compile: (sketchPath, fqbn, operationId) =>
    ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.compile, sketchPath, fqbn, operationId),
  compileHex: (sketchPath, fqbn, operationId) =>
    ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.compileHex, sketchPath, fqbn, operationId),
  upload: (sketchPath, fqbn, port, operationId) =>
    ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.upload, sketchPath, fqbn, port, operationId),
  cancelOperation: (operationId) => ipcRenderer.invoke(IPC_CHANNELS.arduinoCli.cancelOperation, operationId),
  onOperationEvent: (dinleyici) =>
    olayaAbolOl<ArduinoOperationEvent>(IPC_CHANNELS.arduinoCli.onOperationEvent, dinleyici),
  onBusyChanged: (dinleyici) => olayaAbolOl<boolean>(IPC_CHANNELS.arduinoCli.onBusyChanged, dinleyici)
}

const simulasyonModelleri: SimulasyonModelleriAPI = {
  list: () => ipcRenderer.invoke(IPC_CHANNELS.simulasyonModelleri.list),
  install: (id) => ipcRenderer.invoke(IPC_CHANNELS.simulasyonModelleri.install, id),
  uninstall: (id) => ipcRenderer.invoke(IPC_CHANNELS.simulasyonModelleri.uninstall, id)
}

const sketch: SketchAPI = {
  createFromTemplate: (name, code) => ipcRenderer.invoke(IPC_CHANNELS.sketch.createFromTemplate, name, code),
  createNew: (name) => ipcRenderer.invoke(IPC_CHANNELS.sketch.createNew, name),
  createSiblingSketch: (baseFolderPath, sketchName, initialCode) =>
    ipcRenderer.invoke(IPC_CHANNELS.sketch.createSiblingSketch, baseFolderPath, sketchName, initialCode),
  getInitialSketchPath: () => ipcRenderer.invoke(IPC_CHANNELS.sketch.getInitialSketchPath),
  openDialog: () => ipcRenderer.invoke(IPC_CHANNELS.sketch.openDialog),
  openPath: (folderPath) => ipcRenderer.invoke(IPC_CHANNELS.sketch.openPath, folderPath),
  saveAsDialog: (currentFolderPath) => ipcRenderer.invoke(IPC_CHANNELS.sketch.saveAsDialog, currentFolderPath),
  readFile: (filePath) => ipcRenderer.invoke(IPC_CHANNELS.sketch.readFile, filePath),
  writeFile: (filePath, content) => ipcRenderer.invoke(IPC_CHANNELS.sketch.writeFile, filePath, content),
  listFiles: (folderPath) => ipcRenderer.invoke(IPC_CHANNELS.sketch.listFiles, folderPath),
  addFile: (folderPath, fileName) => ipcRenderer.invoke(IPC_CHANNELS.sketch.addFile, folderPath, fileName),
  deleteFile: (filePath) => ipcRenderer.invoke(IPC_CHANNELS.sketch.deleteFile, filePath),
  renameFile: (filePath, newName) => ipcRenderer.invoke(IPC_CHANNELS.sketch.renameFile, filePath, newName),
  getRecent: () => ipcRenderer.invoke(IPC_CHANNELS.sketch.getRecent),
  getLastOpened: () => ipcRenderer.invoke(IPC_CHANNELS.sketch.getLastOpened)
}

const serial: SerialAPI = {
  listPorts: () => ipcRenderer.invoke(IPC_CHANNELS.serial.listPorts),
  listUsbDevices: () => ipcRenderer.invoke(IPC_CHANNELS.serial.listUsbDevices),
  stlinkHedef: () => ipcRenderer.invoke(IPC_CHANNELS.serial.stlinkHedef),
  open: (port, baud) => ipcRenderer.invoke(IPC_CHANNELS.serial.open, port, baud),
  close: (port) => ipcRenderer.invoke(IPC_CHANNELS.serial.close, port),
  write: (data, lineEnding, port) => ipcRenderer.invoke(IPC_CHANNELS.serial.write, data, lineEnding, port),
  isOpen: () => ipcRenderer.invoke(IPC_CHANNELS.serial.isOpen),
  onData: (dinleyici) => olayaAbolOl<SerialDataChunk>(IPC_CHANNELS.serial.onData, dinleyici),
  onStatusChanged: (dinleyici) => olayaAbolOl<SerialStatus>(IPC_CHANNELS.serial.onStatusChanged, dinleyici)
}

const settings: SettingsAPI = {
  get: () => ipcRenderer.invoke(IPC_CHANNELS.settings.get),
  set: (key, value) => ipcRenderer.invoke(IPC_CHANNELS.settings.set, key, value)
}

const training: TrainingAPI = {
  summary: (secenekler) => ipcRenderer.invoke(IPC_CHANNELS.training.summary, secenekler),
  export: (secenekler) => ipcRenderer.invoke(IPC_CHANNELS.training.export, secenekler)
}

const diagnostics: DiagnosticsAPI = {
  collect: () => ipcRenderer.invoke(IPC_CHANNELS.diagnostics.collect),
  saveReport: (metin) => ipcRenderer.invoke(IPC_CHANNELS.diagnostics.saveReport, metin),
  openIssue: (baslik, govde) => ipcRenderer.invoke(IPC_CHANNELS.diagnostics.openIssue, baslik, govde)
}

const updater: UpdaterAPI = {
  getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.updater.getStatus),
  check: () => ipcRenderer.invoke(IPC_CHANNELS.updater.check),
  download: () => ipcRenderer.invoke(IPC_CHANNELS.updater.download),
  install: () => ipcRenderer.invoke(IPC_CHANNELS.updater.install),
  openReleases: () => ipcRenderer.invoke(IPC_CHANNELS.updater.openReleases),
  onStatus: (dinleyici) => olayaAbolOl<UpdateStatus>(IPC_CHANNELS.updater.onStatus, dinleyici)
}

const history: HistoryAPI = {
  status: (p) => ipcRenderer.invoke(IPC_CHANNELS.history.status, p),
  list: (p, dal) => ipcRenderer.invoke(IPC_CHANNELS.history.list, p, dal),
  diff: (p, a, b) => ipcRenderer.invoke(IPC_CHANNELS.history.diff, p, a, b),
  commit: (p, mesaj, otomatik) => ipcRenderer.invoke(IPC_CHANNELS.history.commit, p, mesaj, otomatik),
  restore: (p, id, dosyalar) => ipcRenderer.invoke(IPC_CHANNELS.history.restore, p, id, dosyalar),
  tag: (p, id, ad) => ipcRenderer.invoke(IPC_CHANNELS.history.tag, p, id, ad),
  untag: (p, ad) => ipcRenderer.invoke(IPC_CHANNELS.history.untag, p, ad),
  createBranch: (p, ad, id) => ipcRenderer.invoke(IPC_CHANNELS.history.createBranch, p, ad, id),
  checkout: (p, ad) => ipcRenderer.invoke(IPC_CHANNELS.history.checkout, p, ad),
  deleteBranch: (p, ad) => ipcRenderer.invoke(IPC_CHANNELS.history.deleteBranch, p, ad),
  exportPackage: (p) => ipcRenderer.invoke(IPC_CHANNELS.history.exportPackage, p),
  importPackage: () => ipcRenderer.invoke(IPC_CHANNELS.history.importPackage)
}

const secrets: SecretsAPI = {
  setApiKey: (provider, apiKey) => ipcRenderer.invoke(IPC_CHANNELS.secrets.setApiKey, provider, apiKey),
  clearApiKey: (provider) => ipcRenderer.invoke(IPC_CHANNELS.secrets.clearApiKey, provider),
  getConfiguredProviders: () => ipcRenderer.invoke(IPC_CHANNELS.secrets.getConfiguredProviders)
}

const chat: ChatAPI = {
  getSessions: (sketchPath: string) => ipcRenderer.invoke(IPC_CHANNELS.chat.getSessions, sketchPath),
  getSession: (sessionId: string) => ipcRenderer.invoke(IPC_CHANNELS.chat.getSession, sessionId),
  createSession: (sketchPath: string, sketchName: string, baslik?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.chat.createSession, sketchPath, sketchName, baslik),
  saveSession: (session) => ipcRenderer.invoke(IPC_CHANNELS.chat.saveSession, session),
  deleteSession: (sessionId: string) => ipcRenderer.invoke(IPC_CHANNELS.chat.deleteSession, sessionId),
  renameSession: (sessionId: string, yeniBaslik: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.chat.renameSession, sessionId, yeniBaslik),
  clearSessions: (sketchPath: string) => ipcRenderer.invoke(IPC_CHANNELS.chat.clearSessions, sketchPath),
  migrateSessions: (oldSketchPath: string, newSketchPath: string, newSketchName: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.chat.migrateSessions, oldSketchPath, newSketchPath, newSketchName),
  getProviderModels: (provider) => ipcRenderer.invoke(IPC_CHANNELS.chat.getProviderModels, provider),
  compactSession: (params) => ipcRenderer.invoke(IPC_CHANNELS.chat.compactSession, params),
  generateTitle: (params) => ipcRenderer.invoke(IPC_CHANNELS.chat.generateTitle, params)
}

const agent: AgentAPI = {
  run: (params) => ipcRenderer.invoke(IPC_CHANNELS.agent.run, params),
  abort: (runId) => ipcRenderer.invoke(IPC_CHANNELS.agent.abort, runId),
  reply: (runId, callId, reply) => ipcRenderer.invoke(IPC_CHANNELS.agent.reply, runId, callId, reply),
  undo: (checkpointId) => ipcRenderer.invoke(IPC_CHANNELS.agent.undo, checkpointId),
  onEvent: (dinleyici) => olayaAbolOl<AgentEvent>(IPC_CHANNELS.agent.onEvent, dinleyici),
  testProvider: (provider, model) => ipcRenderer.invoke(IPC_CHANNELS.agent.testProvider, provider, model)
}

const skills: SkillsAPI = {
  getSkillsInfo: (boardContext) => ipcRenderer.invoke(IPC_CHANNELS.skills.getSkillsInfo, boardContext),
  listCustomSkills: () => ipcRenderer.invoke(IPC_CHANNELS.skills.listCustomSkills),
  addCustomSkill: (skill) => ipcRenderer.invoke(IPC_CHANNELS.skills.addCustomSkill, skill),
  deleteCustomSkill: (id) => ipcRenderer.invoke(IPC_CHANNELS.skills.deleteCustomSkill, id),
  reindexRag: () => ipcRenderer.invoke(IPC_CHANNELS.skills.reindexRag),
  getSkillsDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.skills.getSkillsDirectory),
  openSkillsFolder: () => ipcRenderer.invoke(IPC_CHANNELS.skills.openSkillsFolder),
  saveBoardModel: (family, model) => ipcRenderer.invoke(IPC_CHANNELS.skills.saveBoardModel, family, model),
  addBoardModel: (family, model) => ipcRenderer.invoke(IPC_CHANNELS.skills.addBoardModel, family, model),
  deleteBoardModel: (family, modelId) => ipcRenderer.invoke(IPC_CHANNELS.skills.deleteBoardModel, family, modelId),
  resetBoardModel: (family, modelId) => ipcRenderer.invoke(IPC_CHANNELS.skills.resetBoardModel, family, modelId)
}

/**
 * Kapatma isteği tek bir kalıcı dinleyiciden dağıtılır. Arayüz hiç yüklenemediyse (boş pencere) dinleyen
 * olmaz: o zaman pencere hemen kapanır. Dinleyen varsa önce "aldım" denir, böylece ana süreç
 * kullanıcının onay penceresini beklerken pencereyi zorla kapatmaz.
 */
const kapatmaDinleyicileri = new Set<() => void>()
ipcRenderer.on(IPC_CHANNELS.window.onCloseRequested, () => {
  if (kapatmaDinleyicileri.size === 0) {
    ipcRenderer.send(IPC_CHANNELS.window.replyCloseRequest, true)
    return
  }
  ipcRenderer.send(IPC_CHANNELS.window.closeRequestReceived)
  kapatmaDinleyicileri.forEach((d) => d())
})

const windowApi: WindowAPI = {
  onCloseRequested: (dinleyici) => {
    const sarmalayici = (): void => dinleyici()
    kapatmaDinleyicileri.add(sarmalayici)
    return () => {
      kapatmaDinleyicileri.delete(sarmalayici)
    }
  },
  replyCloseRequest: (proceed) => ipcRenderer.send(IPC_CHANNELS.window.replyCloseRequest, proceed),
  openNewWindow: (sketchPath) => ipcRenderer.invoke(IPC_CHANNELS.window.openNewWindow, sketchPath)
}

const ota: OtaAPI = {
  discover: (timeoutMs) => ipcRenderer.invoke(IPC_CHANNELS.ota.discover, timeoutMs),
  browseBin: () => ipcRenderer.invoke(IPC_CHANNELS.ota.browseBin),
  start: (params) => ipcRenderer.invoke(IPC_CHANNELS.ota.start, params),
  cancel: (operationId) => ipcRenderer.invoke(IPC_CHANNELS.ota.cancel, operationId),
  hasSavedPassword: (host) => ipcRenderer.invoke(IPC_CHANNELS.ota.hasSavedPassword, host),
  clearSavedPassword: (host) => ipcRenderer.invoke(IPC_CHANNELS.ota.clearSavedPassword, host),
  onProgress: (dinleyici) => olayaAbolOl<OtaProgressEvent>(IPC_CHANNELS.ota.onProgress, dinleyici)
}

/**
 * Renderer'a expose edilecek tipli API. Renderer bu nesne dışında hiçbir
 * Node.js veya Electron API'sine erişemez (contextIsolation: true,
 * nodeIntegration: false). Yeni bir yetenek eklenirken önce
 * src/shared/types.ts içindeki DretAPI arayüzü genişletilmeli, sonra
 * burada gerçek implementasyon yazılmalıdır.
 */
const swd: SwdAPI = {
  baslat: () => ipcRenderer.invoke(IPC_CHANNELS.swd.baslat),
  durum: () => ipcRenderer.invoke(IPC_CHANNELS.swd.durum),
  devam: () => ipcRenderer.invoke(IPC_CHANNELS.swd.devam),
  duraklat: () => ipcRenderer.invoke(IPC_CHANNELS.swd.duraklat),
  adimla: () => ipcRenderer.invoke(IPC_CHANNELS.swd.adimla),
  kayitlar: () => ipcRenderer.invoke(IPC_CHANNELS.swd.kayitlar),
  bellekOku: (adres, uzunluk) => ipcRenderer.invoke(IPC_CHANNELS.swd.bellekOku, adres, uzunluk),
  kesmeEkle: (adres) => ipcRenderer.invoke(IPC_CHANNELS.swd.kesmeEkle, adres),
  kesmeSil: (adres) => ipcRenderer.invoke(IPC_CHANNELS.swd.kesmeSil, adres),
  kesmeler: () => ipcRenderer.invoke(IPC_CHANNELS.swd.kesmeler),
  kapat: () => ipcRenderer.invoke(IPC_CHANNELS.swd.kapat),
  onOlay: (dinleyici) => olayaAbolOl<SwdOlay>(IPC_CHANNELS.swd.onOlay, dinleyici)
}

const api: DretAPI = {
  swd,
  app: {
    getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.app.getVersion),
    platform: process.platform
  },
  arduinoCli,
  sketch,
  serial,
  settings,
  diagnostics,
  training,
  updater,
  history,
  secrets,
  chat,
  agent,
  skills,
  window: windowApi,
  ota,
  simulasyonModelleri
}

contextBridge.exposeInMainWorld('api', api)


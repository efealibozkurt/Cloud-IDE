import { BrowserWindow, dialog, ipcMain } from 'electron'
import { writeFile } from 'fs/promises'
import { homedir, userInfo } from 'os'
import { IPC_CHANNELS, type EgitimVerisiOzeti } from '@shared/types'
import { metniTemizle } from '@shared/tanilama'
import type { ChatService } from '../services/ChatService'
import { egitimVerisiOlustur, type EgitimSecenekleri } from '../services/egitimVerisi'
import { TEMEL_KIMLIK } from '../services/agent/prompt'
import { TOOL_DEFS } from '../services/agent/tools'

function regexKacir(m: string): string {
  return m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function secenekleriOku(g: unknown): EgitimSecenekleri {
  const s = g as Partial<EgitimSecenekleri> | null
  const nesne = Boolean(s && typeof s === 'object')
  return { yalnizcaKodlu: nesne && s?.yalnizcaKodlu === true, bicim: nesne && s?.bicim === 'gemma4' ? 'gemma4' : 'openai' }
}

/** Kişisel bilgileri silen temizleyici: önce sketchbook klasörü, sonra "Sorun bildir"deki kurallar */
export function egitimTemizleyicisi(sketchbookDir: string, anaDizin: string, kullaniciAdi: string): (s: string) => string {
  const duz = sketchbookDir.replace(/[\\/]+$/, '')
  const kalip = duz.length > 3 ? new RegExp(duz.split(/[\\/]/).map(regexKacir).join('(?:\\\\+|/)'), 'gi') : null
  return (s) => metniTemizle(kalip ? s.replace(kalip, '<sketchbook>') : s, { anaDizin, kullaniciAdi })
}

/**
 * Cloud AI sohbetlerini ince ayar için JSONL olarak dışa aktarır. Veri yalnızca kullanıcının seçtiği
 * dosyaya yazılır; hiçbir yere gönderilmez.
 */
export function egitimIpcKaydet(chat: ChatService, sketchbookDir: string): void {
  const c = IPC_CHANNELS.training
  let kullaniciAdi = ''
  try {
    kullaniciAdi = userInfo().username
  } catch {
    // kullanıcı adı alınamazsa yalnızca yol kuralları uygulanır
  }
  const temizle = egitimTemizleyicisi(sketchbookDir, homedir(), kullaniciAdi)

  const olustur = async (g: unknown): Promise<ReturnType<typeof egitimVerisiOlustur>> =>
    egitimVerisiOlustur(await chat.tumOturumlar(), TEMEL_KIMLIK, TOOL_DEFS, temizle, secenekleriOku(g))

  ipcMain.handle(c.summary, async (_e, g: unknown): Promise<EgitimVerisiOzeti> => (await olustur(g)).ozet)

  ipcMain.handle(c.export, async (e, g: unknown) => {
    const secim = secenekleriOku(g)
    const veri = await olustur(secim)
    if (!veri.jsonl) return { yol: '', ozet: veri.ozet }
    const pencere = BrowserWindow.fromWebContents(e.sender)
    const tarih = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    const secenekler = {
      title: 'Eğitim verisini kaydet',
      defaultPath: `cloud-ai-egitim-${secim.bicim === 'gemma4' ? 'gemma4-' : ''}${tarih}.jsonl`,
      filters: [{ name: 'JSON Lines', extensions: ['jsonl'] }]
    }
    const sonuc = pencere ? await dialog.showSaveDialog(pencere, secenekler) : await dialog.showSaveDialog(secenekler)
    if (sonuc.canceled || !sonuc.filePath) return null
    await writeFile(sonuc.filePath, veri.jsonl, 'utf8')
    // Her satırın hangi kart ve modelden geldiği ayrı künye dosyasında (sağlayıcı şartlarına göre süzmek için).
    // Veri setiyle karışmasın diye ".jsonl" ile bitmez; i. öğe veri setinin i. satırını anlatır.
    const kunyeYolu = sonuc.filePath.replace(/\.jsonl$/i, '') + '.kunye.json'
    await writeFile(kunyeYolu, JSON.stringify(veri.bilgiler, null, 2) + '\n', 'utf8')
    return { yol: sonuc.filePath, ozet: veri.ozet }
  })
}

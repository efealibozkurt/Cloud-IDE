import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import { conf, language } from 'monaco-editor/esm/vs/basic-languages/cpp/cpp'
import { cppKarsiligi, SERI_UYELERI, TURKCE_SOZLUK, TURLER } from '@shared/turkceKod'
import { tamamlamaOnerileriUret } from '@shared/kodTamamlama'

/** Türkçe yazılmış dosyalar için Monaco dili: C++ renklendirmesi + Türkçe kelimeler ve tamamlama */
export const TURKCE_DIL = 'cpp-turkce'

const HARF = 'a-zA-Z_çğıöşüÇĞİÖŞÜ'
const SABITLER = ['YÜKSEK', 'DÜŞÜK', 'GİRİŞ', 'ÇIKIŞ', 'GİRİŞ_PULLUP', 'DAHİLİ_LED', 'doğru', 'yanlış']
const AKIS = ['eğer', 'değilse', 'için', 'sürece', 'yap', 'seç', 'durumda', 'varsayılan', 'kır', 'devam', 'döndür']
const KOMUTLAR = Object.keys(TURKCE_SOZLUK).filter((k) => !SABITLER.includes(k) && !AKIS.includes(k) && !Object.hasOwn(TURLER, k))

const KALIPLAR: Array<[string, string]> = [
  ['eğer … değilse', 'eğer (${1:koşul}) {\n\t$2\n} değilse {\n\t$0\n}'],
  ['için döngüsü', 'için (tam ${1:i} = 0; ${1:i} < ${2:10}; ${1:i}++) {\n\t$0\n}'],
  ['sürece döngüsü', 'sürece (${1:koşul}) {\n\t$0\n}'],
  ['kurulum ve döngü', 'boş kurulum() {\n\t$1\n}\n\nboş döngü() {\n\t$0\n}']
]

let kuruldu = false

export function turkceDilKur(): void {
  if (kuruldu) return
  kuruldu = true

  // C++ kurallarındaki ad deseni yalnızca ASCII tanır; Türkçe harfler eklenmiş hâliyle değiştirilir
  const kok = (language.tokenizer.root as unknown[]).map((kural) => {
    if (!Array.isArray(kural) || !(kural[0] instanceof RegExp) || kural[0].source !== '[a-zA-Z_]\\w*') return kural
    return [
      new RegExp(`[${HARF}][${HARF}0-9]*`),
      {
        cases: {
          '@turkceKomutlar': 'predefined',
          '@turkceSabitler': 'constant',
          '@turkceAnahtarlar': 'keyword',
          '@keywords': { token: 'keyword.$0' },
          '@default': 'identifier'
        }
      }
    ]
  })

  monaco.languages.register({ id: TURKCE_DIL })
  monaco.languages.setLanguageConfiguration(TURKCE_DIL, conf)
  monaco.languages.setMonarchTokensProvider(TURKCE_DIL, {
    ...language,
    turkceKomutlar: KOMUTLAR,
    turkceSabitler: SABITLER,
    turkceAnahtarlar: [...AKIS, ...Object.keys(TURLER)],
    tokenizer: { ...language.tokenizer, root: kok }
  } as monaco.languages.IMonarchLanguage)

  monaco.languages.registerCompletionItemProvider(TURKCE_DIL, {
    triggerCharacters: ['.'],
    provideCompletionItems(model, position) {
      const kelime = model.getWordUntilPosition(position)
      const range: monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: kelime.startColumn,
        endColumn: kelime.endColumn
      }
      const once = model.getLineContent(position.lineNumber).slice(0, kelime.startColumn - 1)
      const oneri = (label: string, kind: monaco.languages.CompletionItemKind, detail?: string, insertText = label): monaco.languages.CompletionItem => ({
        label,
        kind,
        detail,
        insertText,
        range
      })

      if (/\bSeri\s*\.$/.test(once)) {
        return {
          suggestions: Object.entries(SERI_UYELERI).map(([tr, cpp]) =>
            oneri(tr, monaco.languages.CompletionItemKind.Method, `Serial.${cpp}`)
          )
        }
      }

      // Kütüphane nesnelerinin metotları İngilizcedir: C++ tamamlaması çevrilmiş kod üzerinde çalışır
      if (/(\.|->)$/.test(once)) {
        const uyeler = tamamlamaOnerileriUret({
          kod: cppKarsiligi(model.getValue()),
          satir: position.lineNumber,
          sutun: cppKarsiligi(model.getLineContent(position.lineNumber).slice(0, position.column - 1)).length + 1,
          fqbn: null,
          kutuphaneIndeksi: null,
          projeBasliklari: []
        })
        return { suggestions: uyeler.map((o) => oneri(o.etiket, monaco.languages.CompletionItemKind.Method, o.detay)) }
      }

      const sozluk = Object.entries(TURKCE_SOZLUK).map(([tr, cpp]) =>
        oneri(tr, monaco.languages.CompletionItemKind.Keyword, `C++: ${cpp}`)
      )
      const kaliplar = KALIPLAR.map(([ad, metin]) => ({
        ...oneri(ad, monaco.languages.CompletionItemKind.Snippet, undefined, metin),
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
      }))
      // Dosyadaki kullanıcı adları (değişkenler, fonksiyonlar)
      const adlar = new Set(model.getValue().match(new RegExp(`(?<![${HARF}0-9])[${HARF}][${HARF}0-9]{2,}`, 'g')) ?? [])
      adlar.delete(kelime.word)
      const kullanici = [...adlar]
        .filter((a) => !Object.hasOwn(TURKCE_SOZLUK, a))
        .map((a) => oneri(a, monaco.languages.CompletionItemKind.Text))
      return { suggestions: [...sozluk, ...kaliplar, ...kullanici] }
    }
  })

  monaco.languages.registerHoverProvider(TURKCE_DIL, {
    provideHover(model, position) {
      const kelime = model.getWordAtPosition(position)
      if (!kelime || !Object.hasOwn(TURKCE_SOZLUK, kelime.word)) return null
      return { contents: [{ value: `**${kelime.word}**, C++ dilinde \`${TURKCE_SOZLUK[kelime.word]}\` demektir.` }] }
    }
  })
}

/**
 * Blok projesini bloklarının üstündeki yazılarla, girintili satırlar olarak anlatır. Asistanın onay
 * kartında kod yerine bu gösterilir: blokla çalışan kullanıcı ne değişeceğini kendi diliyle görür.
 */
import { gecerliEklentiler } from '@shared/eklenti'
import { blokDosyasiOku } from '@shared/bloktanKod'
import { Blockly, eklentiBloklariniTanimla } from './bloklar'
import { eklentileriBirlestir } from './eklentiDeposu'

const girdiYazisi = (girdi: Blockly.Input): string[] => girdi.fieldRow.map((alan) => alan.getText())

/** Bloğun kendi satırı; içine takılan değer blokları da yazılır, gövdeler yazılmaz */
function satir(blok: Blockly.Block): string {
  return blok.inputList
    .filter((girdi) => girdi.type !== Blockly.inputs.inputTypes.STATEMENT)
    .flatMap((girdi) => {
      const deger = girdi.connection?.targetBlock()
      return [...girdiYazisi(girdi), ...(deger ? [satir(deger)] : [])]
    })
    .filter(Boolean)
    .join(' ')
}

function zincir(ilk: Blockly.Block | null, derinlik: number): string[] {
  const satirlar: string[] = []
  for (let blok = ilk; blok; blok = blok.getNextBlock()) {
    const girinti = '    '.repeat(derinlik)
    satirlar.push(girinti + satir(blok))
    for (const girdi of blok.inputList) {
      if (girdi.type !== Blockly.inputs.inputTypes.STATEMENT) continue
      // "değilse" gibi gövdeyi ayıran yazılar ayrı satırda; "yap" bir şey eklemiyor
      const baslik = girdiYazisi(girdi).filter((y) => y && y !== 'yap' && y !== 'ise').join(' ')
      if (baslik) satirlar.push(girinti + baslik)
      satirlar.push(...zincir(girdi.connection?.targetBlock() ?? null, derinlik + 1))
    }
  }
  return satirlar
}

/** Blok projesi değilse null */
export function blokOzeti(icerik: string): string | null {
  const dosya = blokDosyasiOku(icerik)
  if (!dosya) return null
  eklentileriBirlestir(gecerliEklentiler(dosya.durum.eklentiler)).forEach(eklentiBloklariniTanimla)
  const alan = new Blockly.Workspace()
  try {
    Blockly.serialization.workspaces.load(dosya.durum, alan)
    return alan.getTopBlocks(true).flatMap((blok) => zincir(blok, 0)).join('\n') + '\n'
  } finally {
    alan.dispose()
  }
}

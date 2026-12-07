import { useEffect, useState, type ReactElement } from 'react'
import type { EgitimBicimi, EgitimVerisiOzeti } from '@shared/types'
import { useT } from '../../i18n'
import { AyarBolumu, AyarSatiri, Anahtar, BIRINCIL_DUGME, SECICI } from './AyarBilesenleri'

/**
 * Ayarlar › Yapay zekâ › Eğitim verisi: Cloud AI sohbetlerini ince ayar için çok turlu JSONL olarak dışa aktarır.
 * Yalnızca bu bilgisayardaki sohbetler kullanılır, kişisel bilgiler silinir ve dosya hiçbir yere gönderilmez.
 */
function EgitimVerisiBolumu(): ReactElement {
  const t = useT()
  const [yalnizcaKodlu, setYalnizcaKodlu] = useState(false)
  const [bicim, setBicim] = useState<EgitimBicimi>('openai')
  const [ozet, setOzet] = useState<EgitimVerisiOzeti | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const [sonuc, setSonuc] = useState<{ tur: 'tamam' | 'hata'; metin: string } | null>(null)

  useEffect(() => {
    let iptal = false
    setOzet(null)
    setSonuc(null)
    window.api.training
      .summary({ yalnizcaKodlu, bicim })
      .then((o) => {
        if (!iptal) setOzet(o)
      })
      .catch(() => {
        if (!iptal) setOzet(null)
      })
    return () => {
      iptal = true
    }
  }, [yalnizcaKodlu, bicim])

  const disaAktar = async (): Promise<void> => {
    setMesgul(true)
    setSonuc(null)
    try {
      const r = await window.api.training.export({ yalnizcaKodlu, bicim })
      if (r === null) return
      if (!r.yol) {
        setSonuc({ tur: 'hata', metin: t('Dışa aktarılacak iyi bir yanıt bulunamadı.') })
        return
      }
      setOzet(r.ozet)
      setSonuc({ tur: 'tamam', metin: t('Veri seti kaydedildi ({n} örnek): {yol}', { n: r.ozet.ornek, yol: r.yol }) })
    } catch (e) {
      setSonuc({ tur: 'hata', metin: (e as Error).message })
    } finally {
      setMesgul(false)
    }
  }

  const modeller = ozet ? Object.entries(ozet.modeller).sort((a, b) => b[1] - a[1]) : []

  return (
    <AyarBolumu
      baslik={t('Eğitim verisi')}
      aciklama={t('Kendi modelinizi eğitmek (ince ayar) için Cloud AI sohbetlerinizi dışa aktarın. Yalnızca bu bilgisayardaki sohbetler kullanılır; dosya yolları, kullanıcı adı, API anahtarları, Wi-Fi şifreleri ve e-postalar silinir. Hiçbir şey internete gönderilmez.')}
    >
      <AyarSatiri
        baslik={t('Yalnızca kod yazan yanıtları öğret')}
        aciklama={t('Kapalıyken kodsuz açıklamalar da öğretilir. Kod yazan yanıtlar her durumda derlemeyi geçmiş olmalıdır.')}
      >
        <Anahtar acik={yalnizcaKodlu} etiket={t('Yalnızca kod yazan yanıtlar')} onDegis={setYalnizcaKodlu} />
      </AyarSatiri>
      <AyarSatiri
        baslik={t('Biçim')}
        aciklama={
          bicim === 'gemma4'
            ? t('Gemma 4 sohbet şablonunun yapısı (Hugging Face / TRL). Şablon ağırlık tanımadığı için öğretilmeyecek yanıtlar dosyaya hiç girmez; sohbet iyi yanıtlardan oluşan parçalara bölünür.')
            : t('OpenAI ince ayar biçimi. Öğretilmeyecek yanıtlar bağlam olarak kalır ve weight: 0 alır.')
        }
      >
        <select value={bicim} onChange={(e) => setBicim(e.target.value as EgitimBicimi)} aria-label={t('Biçim')} className={`${SECICI} w-44`}>
          <option value="openai">OpenAI</option>
          <option value="gemma4">Gemma 4</option>
        </select>
      </AyarSatiri>
      <AyarSatiri
        baslik={t('Sohbetleri dışa aktar')}
        aciklama={
          ozet
            ? bicim === 'gemma4'
              ? t('{oturum} sohbetten {ornek} örnek, {iyi} öğretilecek yanıt. Geri alınan, derlenmeyen ya da beğenilmeyen {zayif} yanıt dışarıda kalır.', {
                  oturum: ozet.oturum,
                  ornek: ozet.ornek,
                  iyi: ozet.iyiYanit,
                  zayif: ozet.zayifYanit
                })
              : t('{oturum} sohbet, {iyi} öğretilecek yanıt. Geri alınan, derlenmeyen ya da beğenilmeyen {zayif} yanıt yalnızca bağlam olarak kalır.', {
                  oturum: ozet.oturum,
                  iyi: ozet.iyiYanit,
                  zayif: ozet.zayifYanit
                })
            : t('Sohbetler sayılıyor…')
        }
        alt={
          <div className="space-y-1.5 text-[11.5px] leading-relaxed text-gray-500">
            {ozet && ozet.izsizYanit > 0 && (
              <p>{t('Bu özellikten önceki {n} yanıtta kod kaydı olmadığı için öğretilmez.', { n: ozet.izsizYanit })}</p>
            )}
            {modeller.length > 0 && (
              <p>
                {t('Yanıtların geldiği modeller:')}{' '}
                <span className="font-mono text-gray-400">{modeller.map(([m, n]) => `${m} (${n})`).join(', ')}</span>
              </p>
            )}
            <p>{t('Veri setinin yanına, her satırın kartını ve modelini gösteren bir .kunye.json dosyası da yazılır.')}</p>
            <p>{t('Bazı sağlayıcıların kullanım şartları, çıktılarıyla model eğitmeyi kısıtlar. Eğitimden önce şartlarına bakın.')}</p>
            {sonuc && (
              <p role="status" className={`break-all ${sonuc.tur === 'tamam' ? 'text-emerald-400' : 'text-amber-400'}`}>
                {sonuc.metin}
              </p>
            )}
          </div>
        }
      >
        <button onClick={() => void disaAktar()} disabled={mesgul || !ozet || ozet.oturum === 0} className={BIRINCIL_DUGME}>
          {mesgul ? t('Hazırlanıyor…') : t('JSONL olarak kaydet')}
        </button>
      </AyarSatiri>
    </AyarBolumu>
  )
}

export default EgitimVerisiBolumu

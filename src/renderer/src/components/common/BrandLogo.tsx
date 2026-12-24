import type { ReactElement } from 'react'
import { cn } from '../../utils/cn'
import openaiSvg from '../../assets/logos/openai.svg'
import anthropicSvg from '../../assets/logos/anthropic.svg'
import claudeSvg from '../../assets/logos/claude.svg'
import geminiSvg from '../../assets/logos/gemini.svg'
import deepseekSvg from '../../assets/logos/deepseek.svg'
import kimiSvg from '../../assets/logos/kimi.svg'
import nvidiaSvg from '../../assets/logos/nvidia.svg'
import ollamaSvg from '../../assets/logos/ollama.svg'
import lmstudioSvg from '../../assets/logos/lmstudio.svg'
import arduinoSvg from '../../assets/logos/arduino.svg'
import espressifSvg from '../../assets/logos/espressif.svg'
import raspberrypiSvg from '../../assets/logos/raspberrypi.svg'
import qwenSvg from '../../assets/logos/qwen.svg'
import zhipuSvg from '../../assets/logos/zhipu.svg'
import gemmaSvg from '../../assets/logos/gemma.svg'
import metaSvg from '../../assets/logos/meta.svg'
import mistralSvg from '../../assets/logos/mistral.svg'
// evren.ssyz.org.tr sitesindeki resmî "E" işareti
import evrenPng from '../../assets/logos/evren.png'

export type BrandId =
  | 'openai'
  | 'anthropic'
  | 'claude'
  | 'gemini'
  | 'deepseek'
  | 'kimi'
  | 'nvidia'
  | 'ollama'
  | 'lmstudio'
  | 'evren'
  | 'qwen'
  | 'zhipu'
  | 'gemma'
  | 'meta'
  | 'mistral'
  | 'arduino'
  | 'espressif'
  | 'raspberrypi'

interface LogoMeta {
  src: string
  alt: string
  /** Tek renkli SVG'ler `mask-image` + `currentColor` ile açık/koyu temaya otomatik uyar */
  mono: boolean
  /** Renkli logoya özel ek sınıf (ör. koyu temada okunurluk) */
  sinif?: string
}

const LOGOS: Record<BrandId, LogoMeta> = {
  openai: { src: openaiSvg, alt: 'OpenAI', mono: true },
  anthropic: { src: anthropicSvg, alt: 'Anthropic', mono: true },
  claude: { src: claudeSvg, alt: 'Claude', mono: false },
  gemini: { src: geminiSvg, alt: 'Google Gemini', mono: false },
  deepseek: { src: deepseekSvg, alt: 'DeepSeek', mono: false },
  kimi: { src: kimiSvg, alt: 'Kimi AI', mono: true },
  nvidia: { src: nvidiaSvg, alt: 'NVIDIA', mono: false },
  ollama: { src: ollamaSvg, alt: 'Ollama', mono: true },
  lmstudio: { src: lmstudioSvg, alt: 'LM Studio', mono: true },
  arduino: { src: arduinoSvg, alt: 'Arduino', mono: true },
  espressif: { src: espressifSvg, alt: 'Espressif', mono: true },
  raspberrypi: { src: raspberrypiSvg, alt: 'Raspberry Pi', mono: true },
  qwen: { src: qwenSvg, alt: 'Qwen', mono: false },
  zhipu: { src: zhipuSvg, alt: 'GLM (Zhipu)', mono: false },
  gemma: { src: gemmaSvg, alt: 'Gemma', mono: false },
  meta: { src: metaSvg, alt: 'Meta Llama', mono: false },
  mistral: { src: mistralSvg, alt: 'Mistral', mono: false },
  // Koyu lacivert işaret koyu zeminde seçilsin diye parlatılır
  evren: { src: evrenPng, alt: 'EVREN (SSB)', mono: false, sinif: 'dark:brightness-[1.7]' }
}

interface BrandLogoProps {
  id: string
  size?: number
  className?: string
  /** true ise renkli SVG'ler bile tek renk (currentColor) maskeyle çizilir */
  forceMono?: boolean
  label?: string
}

/**
 * Yerel olarak paketlenmiş doğrulanmış resmi marka SVG'lerini (@lobehub/icons-static-svg & simple-icons)
 * tema uyumlu biçimde gösterir. Tanınmayan/özel sağlayıcılarda temiz tipografik monogram döner.
 */
export function BrandLogo({ id, size = 16, className, forceMono = false, label }: BrandLogoProps): ReactElement {
  const key = id.toLowerCase() as BrandId
  const meta = LOGOS[key]
  if (!meta) {
    const ch = (label || id || '?').trim().charAt(0).toUpperCase()
    return (
      <span
        aria-label={label ?? id}
        style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.56)) }}
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-[4px] border border-hairline bg-elevated font-semibold leading-none text-ink-secondary',
          className
        )}
      >
        {ch}
      </span>
    )
  }

  if (meta.mono || forceMono) {
    return (
      <span
        role="img"
        aria-label={label ?? meta.alt}
        className={cn('inline-block shrink-0 bg-current align-middle', className)}
        style={{
          width: size,
          height: size,
          maskImage: `url("${meta.src}")`,
          WebkitMaskImage: `url("${meta.src}")`,
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskSize: 'contain',
          WebkitMaskSize: 'contain',
          maskPosition: 'center',
          WebkitMaskPosition: 'center'
        }}
      />
    )
  }

  return (
    <img
      src={meta.src}
      alt={label ?? meta.alt}
      width={size}
      height={size}
      draggable={false}
      className={cn('inline-block shrink-0 object-contain', meta.sinif, className)}
      style={{ width: size, height: size }}
    />
  )
}

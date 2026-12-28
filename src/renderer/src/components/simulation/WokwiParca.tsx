import { createElement, useLayoutEffect, useRef, type ReactElement } from 'react'
import '@wokwi/elements/dist/esm/arduino-uno-element.js'
import '@wokwi/elements/dist/esm/arduino-mega-element.js'
import '@wokwi/elements/dist/esm/esp32-devkit-v1-element.js'
import '@wokwi/elements/dist/esm/led-element.js'
import '@wokwi/elements/dist/esm/pushbutton-element.js'
import '@wokwi/elements/dist/esm/buzzer-element.js'
import '@wokwi/elements/dist/esm/servo-element.js'
import '@wokwi/elements/dist/esm/potentiometer-element.js'
import '@wokwi/elements/dist/esm/rgb-led-element.js'
import '@wokwi/elements/dist/esm/hc-sr04-element.js'
import '@wokwi/elements/dist/esm/lcd1602-element.js'

/** Çizimlerin doğal boyutları (CSS px); kutuya bu orana göre sığdırılır */
const BOYUTLAR = {
  'wokwi-arduino-uno': { w: 274.32, h: 201.6 },
  'wokwi-arduino-mega': { w: 388, h: 192 },
  'wokwi-esp32-devkit-v1': { w: 106.6, h: 204.3 },
  'wokwi-led': { w: 40, h: 50 },
  'wokwi-pushbutton': { w: 67.3, h: 45.4 },
  'wokwi-buzzer': { w: 64.3, h: 75.6 },
  'wokwi-servo': { w: 170.1, h: 119.5 },
  'wokwi-potentiometer': { w: 75.6, h: 75.6 },
  'wokwi-rgb-led': { w: 42.1, h: 72.6 },
  'wokwi-hc-sr04': { w: 170.1, h: 94.5 },
  'wokwi-lcd1602': { w: 259, h: 64 }
} as const

interface Props {
  etiket: keyof typeof BOYUTLAR
  x: number
  y: number
  w: number
  h: number
  /** Öğeye doğrudan atanan özellikler (React 18 özel öğelerde yalnız metin öznitelik geçirir) */
  ozellikler?: Record<string, unknown>
}

/**
 * Wokwi web bileşenini (MIT, github.com/wokwi/wokwi-elements) SVG içine yerleştirir.
 * Yalnız görseldir: tıklama, odak ve erişilebilirlik çevresindeki SVG öğelerindedir.
 */
function WokwiParca({ etiket, x, y, w, h, ozellikler }: Props): ReactElement {
  const ref = useRef<HTMLElement>(null)
  const kapRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (ref.current && ozellikler) Object.assign(ref.current, ozellikler)
  })
  useLayoutEffect(() => {
    // Öğelerin kendi içindeki odaklanabilir düğmeler sekme sırasına girmesin
    kapRef.current?.setAttribute('inert', '')
  }, [])

  const dogal = BOYUTLAR[etiket]
  const olcek = Math.min(w / dogal.w, h / dogal.h)
  return (
    <foreignObject x={x} y={y} width={w} height={h} pointerEvents="none" aria-hidden="true">
      <div
        ref={kapRef}
        style={{
          width: dogal.w,
          height: dogal.h,
          lineHeight: 0,
          transformOrigin: '0 0',
          transform: `translate(${(w - dogal.w * olcek) / 2}px, ${(h - dogal.h * olcek) / 2}px) scale(${olcek})`
        }}
      >
        {createElement(etiket, { ref })}
      </div>
    </foreignObject>
  )
}

export default WokwiParca

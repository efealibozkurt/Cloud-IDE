import { type ReactElement } from 'react'
import type { KartSimulasyonTanimı } from '@shared/kartSimulasyonu'
import DeneyapKarti from './DeneyapKarti'
import WokwiParca from './WokwiParca'
import Stm32Karti from './Stm32Karti'

interface Props {
  tanim: KartSimulasyonTanimı
  parlakliklar?: Readonly<Record<string, number>>
  calisiyor?: boolean
  txAktif?: boolean
}

/**
 * Kartın kendisi (pin halkaları ve kablolar hariç), `tanim.board` alanına çizilir.
 * Simülasyon görünümü ve bağlantı şeması aynı çizimi kullanır.
 */
function KartGovdesi({ tanim, parlakliklar = {}, calisiyor = false, txAktif = false }: Props): ReactElement {
  const board = tanim.board
  const d13 = calisiyor && (parlakliklar.D13 ?? 0) > 0.08

  if (tanim.tur === 'stm32f407') {
    return <Stm32Karti board={board} parlakliklar={parlakliklar} calisiyor={calisiyor} />
  }

  if (tanim.tur === 'deneyap-mini-v2') {
    return <DeneyapKarti board={board} parlakliklar={parlakliklar} calisiyor={calisiyor} />
  }

  if (tanim.tur === 'esp32') {
    return (
      <g>
        <WokwiParca
          etiket="wokwi-esp32-devkit-v1"
          {...board}
          ozellikler={{ led1: calisiyor && (parlakliklar.GPIO2 ?? 0) > 0.08, ledPower: calisiyor }}
        />
        <text x={board.x + board.w * 0.78} y={board.y + board.h * 0.84} textAnchor="middle" fontSize={8} fill="#ffffff" fontFamily="ui-monospace, monospace">
          GPIO0
        </text>
      </g>
    )
  }

  if (tanim.tur === 'mega') {
    return (
      <g>
        <WokwiParca
          etiket="wokwi-arduino-mega"
          {...board}
          ozellikler={{ led13: d13, ledTX: false, ledRX: false, ledPower: calisiyor }}
        />
        {/* Hazır çizimde yazmayan 22–53: çift numara başlığın soluna, tek numara sağına */}
        <g fill="#ffffff" fontSize={7} fontWeight={700} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
          {tanim.pinler
            .filter((p) => p.numara >= 22 && p.numara <= 53)
            .map((p) => (
              <text key={p.id} x={p.numara % 2 === 0 ? p.x - 7 : p.x + 7} y={p.y + 2.5} textAnchor={p.numara % 2 === 0 ? 'end' : 'start'}>
                {p.numara}
              </text>
            ))}
        </g>
      </g>
    )
  }

  return (
    <WokwiParca
      etiket="wokwi-arduino-uno"
      {...board}
      ozellikler={{ led13: d13, ledTX: txAktif, ledRX: false, ledPower: calisiyor }}
    />
  )
}

export default KartGovdesi

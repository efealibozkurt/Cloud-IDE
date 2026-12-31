/** Her "yeni proje" girişi (Ctrl+N, +, karşılama ekranı, komut paleti) aynı pencereyi açar */
export const YENI_PROJE_OLAYI = 'cloudide:yeni-proje'

export const yeniProjeSor = (): void => void window.dispatchEvent(new Event(YENI_PROJE_OLAYI))

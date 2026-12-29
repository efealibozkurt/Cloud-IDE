import { describe, expect, it } from 'vitest'
import {
  BILESEN_TURLERI,
  EN_FAZLA_BILESEN,
  analogGirisleri,
  analogKanalNo,
  basitKurallariCikar,
  bilesenEklenebilirMi,
  bilesenKartKutusu,
  bilesenRolEtiketi,
  desteklenenBilesenler,
  girisSeviyeleri,
  kartSimulasyonuTanimla,
  kartPinKonumlari,
  koddaKullanilanPinler,
  kuralCikislariHesapla,
  bilesenPinUygunMu,
  simulasyonKartTuru,
  simulasyonYuksekligi,
  varsayilanBilesenPinleri,
  yeniBilesen,
  zamanliDeseniCikar,
  type SimBilesen
} from './kartSimulasyonu'

describe('kartSimulasyonu', () => {
  it('FQBN eşleşmesi: Uno ve klasik ESP32 tanınır, diğerleri tanınmaz', () => {
    expect(simulasyonKartTuru('arduino:avr:uno')).toBe('uno')
    expect(simulasyonKartTuru('arduino:avr:uno:cpu=atmega328')).toBe('uno')
    expect(simulasyonKartTuru('arduino:avr:nano')).toBeNull()
    expect(simulasyonKartTuru('esp32:esp32:esp32')).toBe('esp32')
    expect(simulasyonKartTuru('esp32:esp32:esp32doit-devkit-v1')).toBe('esp32')
    expect(simulasyonKartTuru('esp32:esp32:esp32s3')).toBeNull()
    expect(simulasyonKartTuru(null)).toBeNull()
  })

  it('ESP32 DevKit tanımı 28 GPIO pini (flash pinleri hariç) ve görsel motor içerir', () => {
    const tanim = kartSimulasyonuTanimla('esp32:esp32:esp32')!
    expect(tanim).not.toBeNull()
    expect(tanim.tur).toBe('esp32')
    expect(tanim.motor).toBe('gorsel')
    // DevKit'te olmayan GPIO37/38 gösterilmez
    expect(tanim.pinler).toHaveLength(26)
    expect(tanim.bilesenBaslangici).toBeGreaterThan(318)
    for (const yasak of [6, 7, 8, 9, 10, 11]) {
      expect(tanim.pinler.some((p) => p.numara === yasak)).toBe(false)
    }
    const gpio2 = tanim.pinler.find((p) => p.id === 'GPIO2')!
    const gpio36 = tanim.pinler.find((p) => p.id === 'GPIO36')!
    expect(gpio2.x).toBeGreaterThan(tanim.board.x + tanim.board.w / 2)
    expect(gpio36.x).toBeLessThan(tanim.board.x + tanim.board.w / 2)
    expect(bilesenKartKutusu(0, tanim.bilesenBaslangici).y).toBe(tanim.bilesenBaslangici)
  })

  it('Arduino Mega 2560 tanımı 70 pini, görsel motoru ve 4 bileşeni içerir', () => {
    expect(simulasyonKartTuru('arduino:avr:mega')).toBe('mega')
    expect(simulasyonKartTuru('arduino:avr:megaADK')).toBe('mega')
    const tanim = kartSimulasyonuTanimla('arduino:avr:mega')!
    expect(tanim).not.toBeNull()
    expect(tanim.tur).toBe('mega')
    expect(tanim.ad).toBe('Arduino Mega 2560')
    expect(tanim.motor).toBe('gorsel')
    expect(tanim.pinler).toHaveLength(70)
    expect(tanim.pinler.find((p) => p.id === 'D53')).toBeDefined()
    expect(tanim.pinler.find((p) => p.id === 'A15')).toBeDefined()
    expect(tanim.pinler.find((p) => p.id === 'D20')!.ozellikler).toContain('i2c')
    expect(tanim.pinler.find((p) => p.id === 'D21')!.ozellikler).toContain('i2c')
    expect(tanim.pinler.find((p) => p.id === 'D53')!.ozellikler).toContain('spi')
    expect(desteklenenBilesenler(tanim)).toEqual(['led', 'buton', 'role', 'buzzer'])
    const kod = 'pinMode(13, OUTPUT); digitalWrite(13, HIGH); int x = analogRead(A0); Serial1.begin(9600);'
    const kullanilan = koddaKullanilanPinler(kod, tanim)
    expect(kullanilan.has('D13')).toBe(true)
    expect(kullanilan.has('A0')).toBe(true)
  })

  it('Uno tanımı 20 pini (D0-D13, A0-A5) doğru konumlarla içerir', () => {
    const tanim = kartSimulasyonuTanimla('arduino:avr:uno')
    expect(tanim).not.toBeNull()
    expect(tanim!.tur).toBe('uno')
    expect(tanim!.pinler).toHaveLength(20)
    const d13 = tanim!.pinler.find((p) => p.id === 'D13')
    expect(d13).toBeDefined()
    expect(d13!.numara).toBe(13)
    // Gerçek karttaki gibi: dijital pinler üst kenarda, analog pinler alt kenarda
    const d0 = tanim!.pinler.find((p) => p.id === 'D0')
    expect(d13!.y).toBeLessThan(tanim!.board.y + tanim!.board.h / 2)
    expect(d0!.x).toBeGreaterThan(d13!.x)
    const a5 = tanim!.pinler.find((p) => p.id === 'A5')
    expect(a5).toBeDefined()
    expect(a5!.numara).toBe(19)
    expect(a5!.y).toBeGreaterThan(tanim!.board.y + tanim!.board.h / 2)
    expect(new Set(tanim!.pinler.map((p) => p.id)).size).toBe(20)
  })

  it('bileşen sınırı ve aynı pine aynı tür ekleme engellenir', () => {
    const bos: SimBilesen[] = []
    expect(bilesenEklenebilirMi(bos, 'led', 'D13')).toBeNull()
    const bir = [yeniBilesen(bos, 'led', 'D13')]
    expect(bir[0].tur).toBe('led')
    expect(bir[0].renk).toBe('sari')
    expect(bir[0].etiket).toBe('LED')
    expect(bir[0].id).toBeTruthy()
    expect(bilesenEklenebilirMi(bir, 'led', 'D13')).toContain('zaten')
    expect(bilesenEklenebilirMi(bir, 'led', 'D12')).toBeNull()
    expect(bilesenEklenebilirMi(bir, 'buton', 'D13')).toBeNull()
    const dolu = Array.from({ length: EN_FAZLA_BILESEN }, (_, i) => yeniBilesen(bos, 'led', `D${i}`))
    expect(bilesenEklenebilirMi(dolu, 'buton', 'D13')).toContain('En fazla')
    const ikinci = yeniBilesen([...bir, yeniBilesen(bir, 'led', 'D12')], 'led', 'D11')
    expect(ikinci.etiket).toBe('LED 3')
    const buton = yeniBilesen(bos, 'buton', 'D2')
    expect(buton.gerilim).toBe('gnd')
  })

  it('giriş seviyeleri: GND butonu boşta yüksek/basılı düşük, VCC butonu tersi', () => {
    const tanim = kartSimulasyonuTanimla('arduino:avr:uno')!
    const gndButon = yeniBilesen([], 'buton', 'D2')
    const led = yeniBilesen([gndButon], 'led', 'D13')
    expect(girisSeviyeleri([gndButon, led], tanim.pinler, new Set()).D2).toBe(true)
    expect(girisSeviyeleri([gndButon, led], tanim.pinler, new Set([gndButon.id])).D2).toBe(false)
    const vccButon: SimBilesen = { ...yeniBilesen([], 'buton', 'D3'), gerilim: 'vcc' }
    expect(girisSeviyeleri([vccButon], tanim.pinler, new Set()).D3).toBe(false)
    expect(girisSeviyeleri([vccButon], tanim.pinler, new Set([vccButon.id])).D3).toBe(true)
    // bileşen olmayan pinler boşta yüksek (pull-up varsayımı)
    expect(girisSeviyeleri([], tanim.pinler, new Set()).D4).toBe(true)
  })

  it('Deneyap Mini v2 tanımı 23 pini (D0-D14, A0-A7), görsel motor ve takma ad taramasını içerir', () => {
    expect(simulasyonKartTuru('deneyap:esp32:deneyapminiv2')).toBe('deneyap-mini-v2')
    expect(simulasyonKartTuru('deneyap:esp32:deneyapminiv2:PartitionScheme=default')).toBe('deneyap-mini-v2')
    expect(simulasyonKartTuru('deneyap:esp32:deneyapmini')).toBeNull()
    const tanim = kartSimulasyonuTanimla('deneyap:esp32:deneyapminiv2')!
    expect(tanim).not.toBeNull()
    expect(tanim.tur).toBe('deneyap-mini-v2')
    expect(tanim.motor).toBe('gorsel')
    expect(tanim.ad).toBe('Deneyap Mini v2')
    expect(tanim.pinler).toHaveLength(23)
    expect(tanim.pinler.find((p) => p.id === 'D0')).toMatchObject({ numara: 44 })
    expect(tanim.pinler.find((p) => p.id === 'D14')).toMatchObject({ numara: 33 })
    expect(tanim.pinler.find((p) => p.id === 'D13')).toMatchObject({ numara: 0 })
    expect(tanim.pinler.find((p) => p.id === 'A7')).toMatchObject({ numara: 16 })
    expect(tanim.pinler.find((p) => p.id === 'D7')!.ozellikler).toContain('i2c')
    expect(tanim.pinler.find((p) => p.id === 'D4')!.ozellikler).toContain('spi')
    expect(tanim.bilesenBaslangici).toBeGreaterThan(318)
    const kod = 'void setup(){ pinMode(LED_BUILTIN, OUTPUT); digitalWrite(RGB_BUILTIN, HIGH); digitalRead(GPKEY); Serial.begin(115200); }'
    const kullanilan = koddaKullanilanPinler(kod, tanim)
    expect(kullanilan.has('D14')).toBe(true) // LED_BUILTIN / RGB_BUILTIN
    expect(kullanilan.has('D13')).toBe(true) // GPKEY
    expect(kullanilan.has('A0')).toBe(false)
    expect(koddaKullanilanPinler('// D4 yorumda\nint x = 1;', tanim).has('D4')).toBe(false)
  })

  it('basit kural motoru: ESP32 ve Deneyap buton kodunda çıkışları sürer', () => {
    const esp = kartSimulasyonuTanimla('esp32:esp32:esp32')!
    const espKod = `
      const int BUTON = 4;
      const int LED = 2;
      const int ROLE = 5;
      void loop() {
        if (digitalRead(BUTON) == LOW) {
          digitalWrite(LED, HIGH);
          digitalWrite(ROLE, HIGH);
        } else {
          digitalWrite(LED, LOW);
          digitalWrite(ROLE, LOW);
        }
        delay(50);
      }`
    const espKurallar = basitKurallariCikar(espKod, esp)
    expect(espKurallar).toHaveLength(1)
    expect(espKurallar[0]).toMatchObject({ girisPin: 'GPIO4', beklenen: 'LOW', esitMi: true })
    expect(kuralCikislariHesapla(espKurallar, { GPIO4: true })).toMatchObject({ GPIO2: false, GPIO5: false })
    expect(kuralCikislariHesapla(espKurallar, { GPIO4: false })).toMatchObject({ GPIO2: true, GPIO5: true })

    const dny = kartSimulasyonuTanimla('deneyap:esp32:deneyapminiv2')!
    const dnyKod = `
      const int ROLE = D10;
      void loop() {
        if (digitalRead(GPKEY) == LOW) {
          digitalWrite(RGB_BUILTIN, HIGH);
          digitalWrite(ROLE, HIGH);
        } else {
          digitalWrite(RGB_BUILTIN, LOW);
          digitalWrite(ROLE, LOW);
        }
      }`
    const dnyKurallar = basitKurallariCikar(dnyKod, dny)
    expect(dnyKurallar).toHaveLength(1)
    expect(dnyKurallar[0].girisPin).toBe('D13')
    expect(kuralCikislariHesapla(dnyKurallar, { D13: false })).toMatchObject({ D14: true, D10: true })
    expect(kuralCikislariHesapla(dnyKurallar, { D13: true })).toMatchObject({ D14: false, D10: false })
  })

  it('iki butonlu kural: anlık buton basılı tutunca, mandallı buton her basışta çıkışı açar/kapar', () => {
    const mega = kartSimulasyonuTanimla('arduino:avr:mega')!
    const kod = `
      const int BUTON_ANLIK = 2;
      const int BUTON_MANDAL = 3;
      const int CIKIS = 8;
      void loop() {
        if (digitalRead(BUTON_ANLIK) == LOW) { digitalWrite(CIKIS, HIGH); }
        if (digitalRead(BUTON_MANDAL) == LOW) { digitalWrite(CIKIS, HIGH); }
      }
    `
    const kurallar = basitKurallariCikar(kod, mega)
    expect(kurallar).toHaveLength(2)
    // GND butonlarda basılı = LOW = false; bırakılmış = HIGH = true
    expect(kuralCikislariHesapla(kurallar, { D2: true, D3: true })).toEqual({ D8: false })
    expect(kuralCikislariHesapla(kurallar, { D2: false, D3: true })).toEqual({ D8: true })
    expect(kuralCikislariHesapla(kurallar, { D2: true, D3: false })).toEqual({ D8: true })
    expect(kuralCikislariHesapla(kurallar, { D2: false, D3: false })).toEqual({ D8: true })

    // Mandallı butonun giriş seviyesi basılıIdler kümesinden gelir
    const mandal: SimBilesen = { ...yeniBilesen([], 'buton', 'D3'), davranis: 'mandalli' }
    expect(girisSeviyeleri([mandal], mega.pinler, new Set()).D3).toBe(true)
    expect(girisSeviyeleri([mandal], mega.pinler, new Set([mandal.id])).D3).toBe(false)
  })

  it('bileşen kartları iki sütunda yerleşir ve yükseklik büyür', () => {
    expect(bilesenKartKutusu(0)).toMatchObject({ x: 20, y: 318 })
    expect(bilesenKartKutusu(1)).toMatchObject({ x: 218, y: 318 })
    expect(bilesenKartKutusu(2).y).toBeGreaterThan(318)
    expect(simulasyonYuksekligi(0)).toBeLessThan(simulasyonYuksekligi(3))
    expect(simulasyonYuksekligi(3)).toBeGreaterThan(simulasyonYuksekligi(0))
    expect(simulasyonYuksekligi(5)).toBeGreaterThan(simulasyonYuksekligi(4))
  })

  it('Uno 10 bileşen sunar; ESP32 ve Deneyap temel üçlüyle kalır', () => {
    const uno = kartSimulasyonuTanimla('arduino:avr:uno')!
    expect(desteklenenBilesenler(uno)).toEqual(BILESEN_TURLERI)
    expect(desteklenenBilesenler(uno)).toHaveLength(10)
    const esp = kartSimulasyonuTanimla('esp32:esp32:esp32')!
    expect(desteklenenBilesenler(esp)).toEqual(['led', 'buton', 'role'])
    const dny = kartSimulasyonuTanimla('deneyap:esp32:deneyapminiv2')!
    expect(desteklenenBilesenler(dny)).toEqual(['led', 'buton', 'role'])
  })

  it('çok pinli bileşenler varsayılan pin haritası ve değerle eklenir', () => {
    const lcdPinler = varsayilanBilesenPinleri('lcd16x2')
    expect(lcdPinler).toEqual({ rs: 'D12', e: 'D11', d4: 'D5', d5: 'D4', d6: 'D3', d7: 'D2' })
    // Dönen harita kopyadır; çağıran taraf değiştirse bile varsayılan bozulmaz
    lcdPinler!.rs = 'D9'
    expect(varsayilanBilesenPinleri('lcd16x2')!.rs).toBe('D12')

    const lcd = yeniBilesen([], 'lcd16x2', 'D12', varsayilanBilesenPinleri('lcd16x2')!)
    expect(lcd.pinler).toMatchObject({ rs: 'D12', e: 'D11', d7: 'D2' })
    expect(lcd.pin).toBe('D12')
    expect(bilesenRolEtiketi('lcd16x2', 'e')).toBe('E (Enable)')
    expect(bilesenEklenebilirMi([lcd], 'lcd16x2', 'D12')).toContain('zaten')
    expect(varsayilanBilesenPinleri('led')).toBeNull()

    const hc = yeniBilesen([], 'hc-sr04', 'D9', { trig: 'D9', echo: 'D10' })
    expect(hc.deger).toBe(100)
    const pot = yeniBilesen([], 'potansiyometre', 'A0')
    expect(pot.deger).toBe(50)
  })

  it('analog girişler A0-A5 kanallarını 0-5 V voltaja çevirir', () => {
    expect(analogKanalNo('A0')).toBe(0)
    expect(analogKanalNo('A5')).toBe(5)
    expect(analogKanalNo('D0')).toBeNull()
    const pot: SimBilesen = { ...yeniBilesen([], 'potansiyometre', 'A0'), deger: 50 }
    const ldr: SimBilesen = { ...yeniBilesen([pot], 'ldr', 'A1'), deger: 100 }
    const led = yeniBilesen([pot, ldr], 'led', 'D9')
    expect(analogGirisleri([pot, ldr, led])).toEqual([
      { kanal: 0, voltaj: 2.5 },
      { kanal: 1, voltaj: 5 }
    ])
    // Dijital pine bağlı potansiyometre analog kanal üretmez
    const yanlis = yeniBilesen([], 'potansiyometre', 'D7')
    expect(analogGirisleri([yanlis])).toEqual([])

    // İndirilebilir analog sensör modeli 0–100 değerini ADC voltajına çevirir
    const ntc: SimBilesen = {
      id: 'm1',
      tur: 'analog-sensor',
      modelId: 'ntc-sicaklik',
      pin: 'A2',
      etiket: 'NTC Sıcaklık Sensörü',
      deger: 50
    }
    expect(analogGirisleri([ntc])).toEqual([{ kanal: 2, voltaj: 2.5 }])
  })

  it('dijital sensör modeli pin seviyesini degerine göre HIGH/LOW yapar', () => {
    const tanim = kartSimulasyonuTanimla('arduino:avr:uno')!
    const sensor: SimBilesen = {
      id: 'd1',
      tur: 'dijital-sensor',
      modelId: 'alev-sensoru',
      pin: 'D7',
      etiket: 'Alev Sensörü',
      deger: 0
    }
    expect(girisSeviyeleri([sensor], tanim.pinler, new Set()).D7).toBe(false)
    expect(girisSeviyeleri([{ ...sensor, deger: 100 }], tanim.pinler, new Set()).D7).toBe(true)
  })
})

describe('bağlantı şemasındaki pin yerleri', () => {
  const uno = kartSimulasyonuTanimla('arduino:avr:uno')!
  const yeri = (tanim: typeof uno, id: string) => {
    const p = tanim.pinler.find((x) => x.id === id)!
    return [{ x: p.x, y: p.y }]
  }

  it('pin yazısını, parantezli ve takma adlı yazımları çözer', () => {
    expect(kartPinKonumlari(uno, 'D13')).toEqual(yeri(uno, 'D13'))
    expect(kartPinKonumlari(uno, 'A4 (SDA)')).toEqual(yeri(uno, 'A4'))
    const esp = kartSimulasyonuTanimla('esp32:esp32:esp32')!
    expect(kartPinKonumlari(esp, 'GPIO21 (SDA)')).toEqual(yeri(esp, 'GPIO21'))
    const dny = kartSimulasyonuTanimla('deneyap:esp32:deneyapminiv2')!
    expect(kartPinKonumlari(dny, 'SDA')).toEqual(yeri(dny, 'D8'))
  })

  it('Cloud AI kılavuzundaki serbest yazımları da tanır', () => {
    expect(kartPinKonumlari(uno, 'Pin 9')).toEqual(yeri(uno, 'D9'))
    expect(kartPinKonumlari(uno, 'Dijital Pin ~9')).toEqual(yeri(uno, 'D9'))
    expect(kartPinKonumlari(uno, 'Analog A0')).toEqual(yeri(uno, 'A0'))
    expect(kartPinKonumlari(uno, 'SDA')).toEqual(yeri(uno, 'A4'))
    const mega = kartSimulasyonuTanimla('arduino:avr:mega')!
    expect(kartPinKonumlari(mega, 'SCL')).toEqual(yeri(mega, 'D21'))
    const esp = kartSimulasyonuTanimla('esp32:esp32:esp32')!
    expect(kartPinKonumlari(esp, 'SDA')).toEqual(yeri(esp, 'GPIO21'))
    expect(kartPinKonumlari(uno, '+3.3V').length).toBeGreaterThan(0)
  })

  it('güç uçlarını her kartta bulur, tanınmayan yazıda boş döner', () => {
    for (const fqbn of ['arduino:avr:uno', 'arduino:avr:mega', 'esp32:esp32:esp32', 'deneyap:esp32:deneyapminiv2']) {
      const tanim = kartSimulasyonuTanimla(fqbn)!
      for (const ad of ['GND', '5V', '3.3V']) expect(kartPinKonumlari(tanim, ad).length).toBeGreaterThan(0)
    }
    expect(kartPinKonumlari(uno, 'Harici kaynak')).toEqual([])
  })
})

describe('STM32F407 / pin modları', () => {
  it('koşulsuz digitalWrite çağrıları çıkışları koddaki gibi HIGH yapar (reset sonrası da)', () => {
    const tanim = kartSimulasyonuTanimla('STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG')!
    const kod = `void setup() {
  pinMode(PD12, OUTPUT);
  pinMode(PD13, OUTPUT);
}
void loop() {
  digitalWrite(PD12, HIGH);
  digitalWrite(PD13, HIGH);
}`
    const kurallar = basitKurallariCikar(kod, tanim)
    expect(kurallar.some((k) => k.kosulsuz)).toBe(true)
    expect(kuralCikislariHesapla(kurallar, {})).toEqual({ PD12: true, PD13: true })
  })

  it('if bloğu içindeki digitalWrite koşulsuz sayılmaz; dışındaki sayılır', () => {
    const tanim = kartSimulasyonuTanimla('STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG')!
    const kod = `void loop() {
  if (digitalRead(PA0) == HIGH) { digitalWrite(PD12, HIGH); }
  digitalWrite(PD13, HIGH);
}`
    const kurallar = basitKurallariCikar(kod, tanim)
    expect(kurallar.filter((k) => k.kosulsuz)).toHaveLength(1)
    expect(kuralCikislariHesapla(kurallar, { PA0: false })).toEqual({ PD12: false, PD13: true })
    expect(kuralCikislariHesapla(kurallar, { PA0: true })).toEqual({ PD12: true, PD13: true })
  })

  it('loop içindeki digitalWrite + delay polis flaşörü desenine dönüşür', () => {
    const tanim = kartSimulasyonuTanimla('STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG')!
    const kod = `void setup() {
  pinMode(PD14, OUTPUT);
  pinMode(PD15, OUTPUT);
}
void loop() {
  digitalWrite(PD14, HIGH);
  digitalWrite(PD15, LOW);
  delay(120);
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, LOW);
  delay(60);
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, HIGH);
  delay(120);
  digitalWrite(PD14, LOW);
  digitalWrite(PD15, LOW);
  delay(180);
}`
    const desen = zamanliDeseniCikar(kod, tanim)
    expect(desen).not.toBeNull()
    expect(desen!.adimlar).toHaveLength(4)
    expect(desen!.adimlar[0]).toEqual({
      yazimlar: [
        { pin: 'PD14', seviye: 'HIGH' },
        { pin: 'PD15', seviye: 'LOW' }
      ],
      gecikmeMs: 120
    })
    expect(desen!.adimlar[2].yazimlar).toContainEqual({ pin: 'PD15', seviye: 'HIGH' })
    expect(desen!.toplamMs).toBe(480)
    expect(zamanliDeseniCikar('void loop() { digitalWrite(PD14, HIGH); }', tanim)).toBeNull()
  })

  it('STM32 pin uygunluğu: potansiyometre ADC, servo PWM, LED OUT dijital, buton IN dijital', () => {
    const tanim = kartSimulasyonuTanimla('STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG')!
    const pa5 = tanim.pinler.find((p) => p.id === 'PA5')!
    const pc13 = tanim.pinler.find((p) => p.id === 'PC13')!
    expect(pa5.ozellikler).toContain('dac')
    expect(bilesenPinUygunMu('potansiyometre', pa5, { yon: 'in', sinyali: 'analog' })).toBeNull()
    expect(bilesenPinUygunMu('potansiyometre', pc13, { yon: 'in', sinyali: 'analog' })).not.toBeNull()
    expect(bilesenPinUygunMu('servo', pa5, { yon: 'out', sinyali: 'pwm' })).toBeNull()
    expect(bilesenPinUygunMu('servo', pc13, { yon: 'out', sinyali: 'pwm' })).not.toBeNull()
    expect(bilesenPinUygunMu('led', pa5, { yon: 'out', sinyali: 'dijital' })).toBeNull()
    expect(bilesenPinUygunMu('led', pa5, { yon: 'in', sinyali: 'dijital' })).not.toBeNull()
    expect(bilesenPinUygunMu('buton', pa5, { yon: 'in', sinyali: 'dijital' })).toBeNull()
    expect(bilesenPinUygunMu('buton', pa5, { yon: 'out', sinyali: 'dijital' })).not.toBeNull()
  })

  it('STM32F407 tanımı 82 pini, görsel motoru ve 4 bileşeni içerir', () => {
    expect(simulasyonKartTuru('STMicroelectronics:stm32:GenF4')).toBe('stm32f407')
    expect(simulasyonKartTuru('STMicroelectronics:stm32:DiscoF407VG')).toBe('stm32f407')
    const tanim = kartSimulasyonuTanimla('STMicroelectronics:stm32:GenF4:pnum=BLACK_F407VG')!
    expect(tanim).not.toBeNull()
    expect(tanim.tur).toBe('stm32f407')
    expect(tanim.ad).toBe('STM32F407')
    expect(tanim.motor).toBe('gorsel')
    expect(tanim.pinler).toHaveLength(82)
    const pa5 = tanim.pinler.find((p) => p.id === 'PA5')!
    expect(pa5).toBeDefined()
    expect(pa5.x).toBe(46)
    expect(pa5.y).toBe(116 + 5 * 17)
    expect(tanim.pinler.find((p) => p.id === 'PB0')!.y).toBe(116 + 16 * 17)
    expect(tanim.pinler.find((p) => p.id === 'PD12')!.x).toBe(374)
    expect(tanim.pinler.find((p) => p.id === 'PE0')!.y).toBe(672)
    expect(tanim.pinler.find((p) => p.id === 'PH1')!.y).toBe(724)
    expect(desteklenenBilesenler(tanim)).toEqual(['led', 'buton', 'role', 'buzzer', 'potansiyometre', 'servo'])
    const kullanilan = koddaKullanilanPinler(
      'pinMode(PA5, OUTPUT); digitalWrite(PA5, HIGH); if (digitalRead(PC13) == LOW) digitalWrite(PB0, HIGH); analogRead(PA0);',
      tanim
    )
    expect(kullanilan.has('PA5')).toBe(true)
    expect(kullanilan.has('PC13')).toBe(true)
    expect(kullanilan.has('PB0')).toBe(true)
    expect(kullanilan.has('PA0')).toBe(true)
  })
})

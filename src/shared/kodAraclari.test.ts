import { describe, it, expect } from 'vitest'
import { bicimlendir, projedeAra, tanimBul } from './kodAraclari'

const DUZGUN = `#include <WiFi.h>
#define LED 2

class Sayac {
public:
  int deger = 0;
  void artir() {
    deger++;
  }
};

const char sayfa[] = R"rawliteral(
<style>
    body { margin: 0; }
</style>
)rawliteral";

/* açıklama {
      girinti korunur */
void setup() {
  Serial.begin(115200);  // {
  if (a)
    b();
  else
    c();
  for (int i = 0; i < 3; i++) {
    switch (i) {
      case 0:
        d("}");
        break;
      case 1: {
        e();
        break;
      }
      default:
        break;
    }
  }
  uzunCagri(bir,
      iki);
  server.on("/", []() {
    server.send(200);
  });
  int dizi[] = {
    1, 2
  };
#ifdef LED
  f();
#endif
  if (x) {
    g();
  } else if (y) {
    h();
  } else {
    k();
  }
}`

describe('bicimlendir', () => {
  it('düzgün kodu değiştirmez', () => {
    expect(bicimlendir(DUZGUN)).toBe(DUZGUN)
  })

  it('dağınık girintiyi düzeltir, ham metne dokunmaz', () => {
    const daginik = DUZGUN.split('\n')
      .map((s) => (/body|style|girinti/.test(s) ? s : s.trim()))
      .join('\n')
    expect(bicimlendir(daginik)).toBe(DUZGUN)
  })

  it('yalnızca boşluk değiştirir ve CRLF satır sonunu korur', () => {
    const kod = 'void loop(){\r\n\t\t\tif(x){y();}   \r\n   }'
    expect(bicimlendir(kod)).toBe('void loop(){\r\n  if(x){y();}\r\n}')
  })
})

const DOSYALAR = [
  {
    path: 'a.ino',
    name: 'a.ino',
    icerik: '#include "b.h"\nint sayac = 0;\nvoid yak(int pin);\nvoid setup() {\n  yak(LED);\n  return yak(sayac);\n}\n'
  },
  { path: 'b.h', name: 'b.h', icerik: '#define LED 2\nstruct Ayar {\n  int a;\n};\nvoid yak(int pin) {\n}\n' }
]

describe('projedeAra ve tanimBul', () => {
  it('büyük/küçük harfe bakmadan satırları bulur', () => {
    expect(projedeAra(DOSYALAR, 'led').map((s) => `${s.name}:${s.satir}`)).toEqual(['a.ino:5', 'b.h:1'])
    expect(projedeAra(DOSYALAR, '  ')).toEqual([])
  })

  it('işlev gövdesini prototipe ve çağrıya tercih eder', () => {
    expect(tanimBul(DOSYALAR, 'yak')).toEqual({ path: 'b.h', satir: 5 })
    expect(tanimBul(DOSYALAR, 'LED')).toEqual({ path: 'b.h', satir: 1 })
    expect(tanimBul(DOSYALAR, 'Ayar')).toEqual({ path: 'b.h', satir: 2 })
    expect(tanimBul(DOSYALAR, 'sayac')).toEqual({ path: 'a.ino', satir: 2 })
    expect(tanimBul(DOSYALAR, 'yokBoyleBirSey')).toBeNull()
  })
})

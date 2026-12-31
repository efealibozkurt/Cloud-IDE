/** Testler için: tarifin her komutunu ve ifade türünü en az bir kez kullanan program */
const sayac = { degisken: 'sayaç' }

export const HER_KOMUT = {
  kurulum: [
    { blok: 'pin_modu', pin: 2, mod: 'giriş_pullup' },
    { blok: 'ata', degisken: 'sayaç', deger: 0 },
    { blok: 'ata', degisken: 'mesaj', deger: 'Merhaba' },
    { blok: 'yaz', deger: { degisken: 'mesaj' } }
  ],
  dongu: [
    { blok: 'artir', degisken: 'sayaç', miktar: 1 },
    { blok: 'ata', degisken: 'süre', deger: { gecen_sure: true } },
    {
      blok: 'eger',
      kosul: { ve: [{ pin_oku: 2, durum: 'düşük' }, { degil: false }] },
      yap: [
        { blok: 'dahili_led', durum: 'yak' },
        { blok: 'pin_yaz', pin: 7, durum: 'söndür' }
      ],
      degilse_eger: [
        {
          kosul: { veya: [{ karsilastir: '>', a: sayac, b: 10 }, true] },
          yap: [{ blok: 'pin_gucu', pin: 9, deger: { esle: [{ analog_oku: 'A0' }, 0, 1023, 0, 255] } }]
        }
      ],
      degilse: [{ blok: 'ses_cal', pin: 8, frekans: { islem: '+', a: 400, b: { rastgele: [1, 100] } } }]
    },
    { blok: 'tekrarla', kez: 3, yap: [{ blok: 'bekle', sure: 100, birim: 'milisaniye' }] },
    { blok: 'surece', kosul: { pin_oku: 2, durum: 'yüksek' }, olana_kadar: true, yap: [] },
    { blok: 'ses_kes', pin: 8 },
    { blok: 'bekle', sure: 1 }
  ]
}

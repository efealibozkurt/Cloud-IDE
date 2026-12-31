# Türkçe kod ve blok kodlama (deneysel)

Başında `// cloudide:türkçe` satırı olan kaynak dosyalar derlemeden önce Arduino C++'a çevrilir
([turkceKod.ts](../src/shared/turkceKod.ts)). Uzantı `.ino` kalır; kaydetme, sürüm geçmişi ve paylaşım
her zamanki gibi çalışır.

Kullanıcı rehberi: [turkce-arduino-rehberi.html](turkce-arduino-rehberi.html) ([PDF](turkce-arduino-rehberi.pdf)).
Bu dosya işin teknik tarafını anlatır.

Örnek: [ornek-turkce-yanip-sonen.ino](ornek-turkce-yanip-sonen.ino)

## Uygulamada nasıl çalışır?

- Derle, Yükle, OTA, ikili dosya aktarma ve kart simülasyonu, sketch'in uygulama verisi altındaki
  çevrilmiş bir kopyasını kullanır ([turkceDerleme.ts](../src/main/services/turkceDerleme.ts)).
  Derleyici çıktısındaki yol, ad, satır ve sütun özgün dosyaya geri döndürülür.
- Editör Türkçe kelimeleri renklendirir ve tamamlar; "C++ karşılığını göster" iki kodu yan yana açar.
- Pin denetimi, bağlantı kılavuzu, bellek haritası ve kart denetimi çevrilmiş kodu okur.

## Basit ve Gelişmiş mod

İlk açılışta sorulur, Ayarlar › Genel'den değiştirilir. Kilit değildir; Cloud AI iki modda da açıktır.

- **Basit:** yeni sketch'ler Türkçe iskeletle açılır, OTA gizlenir. Arayüz
  Türkçeyse sık görülen derleme hatalarının altında açıklama çıkar. Arayüz İngilizceyken yeni sketch'ler
  C++ açılır.
- **Gelişmiş:** **Kod dili** ayarı (Arduino C++ / Türkçe) yeni sketch'lerin dilini belirler. Var olan
  dosyaların dili işaret satırından anlaşılır, ayardan etkilenmez.

Modu daha önce seçmemiş (güncellemeyle gelen) kullanıcılar Gelişmiş + C++ ile devam eder ve bu soruyu görmez.

## Blok kodlama

**Yeni proje** penceresinde (Ctrl+N, Projeler'deki **+**, karşılama ekranı ya da komut paleti) **Bloklarla**
seçilince hazır bir yanıp sönme programı açılır. Gelişmiş modda **Bir daha sorma** işaretlenirse ya da
**Ayarlar › Genel › Yeni proje** bir türe alınırsa pencere açılmadan o tür oluşur. Bloklar Türkçe kod üretir ([bloktanKod.ts](../src/shared/bloktanKod.ts)); sağda canlı görünür ve
yazılı Türkçe kodla aynı yoldan derlenir.

- Ayrı dosya yoktur: bloklar `.ino` dosyasının sonunda `// cloudide:bloklar` yorum satırında saklanır.
- Editörün üstündeki **Blok / Yazılı** düğmesiyle aynı program iki görünümde açılır. Yazılı görünüm bu
  satırı göstermez; koda dokunmadan bloklara dönmek kayıpsızdır.
- Yazılı görünümde (ya da başka bir yerde) kod değiştirilirse proje yazılı kalır. Bloklara dönmek onay ister
  ve elle yapılan değişiklikleri siler, çünkü yazılı kod bloklara çevrilemez.
- Unutulan `Seri.başlat` ve sabit pin numaralı `pinAyarla(…, ÇIKIŞ)` kuruluma kendiliğinden eklenir.
- Bölme C++'taki gibidir: iki tam sayıda küsurat atılır (7 ÷ 2 = 3).
- Kütüphane blokları eklentiyle gelir ([blok-eklentisi.md](blok-eklentisi.md)). Kullanıcı tanımlı fonksiyon bloğu yoktur.
- Blok yazıları arayüz İngilizceyken de Türkçedir.

## Deneyap ve ESP32 kartları

- **Deneyap** seçiliyken pinler numarayla değil kartın üstündeki adlarla yazılır (`D4`, `A0`). Eski bir
  projedeki numaralar açılışta adlarına çevrilir (Kart G'de 8 → `D4`); program aynı kalır.
- **Karttakiler** kategorisi karttaki LED, RGB LED ve düğme bloklarını verir. Yazılı Türkçe kodda da aynı
  komutlar hazırdır: `rgbYak(kırmızı, yeşil, mavi)` (0-255, söndürmek için `rgbYak(0, 0, 0)`) ve
  `butonBasılıMı()`. Kütüphane gerekmez; tanımları yalnızca derleme kopyasına eklenir
  ([kartYardimcilari.ts](../src/shared/kartYardimcilari.ts)).
- **ESP32** seçiliyken araç kutusu güvenli pinlerle gelir (klasik ESP32'de GPIO 6–11 kullanılmaz), analog
  okuma listesi GPIO numarasıdır ve `LED_BUILTIN` tanımsız kartlarda karttaki LED GPIO 2 sayılır.
- DHT11, OLED ve diğer parçalar eklentiyle gelir ([blok-eklentisi.md](blok-eklentisi.md)).
- Wi-Fi blokları henüz yoktur.

## Cloud AI hangi biçimde yazar?

Ekranda ne görüyorsan onu: blok projesi **Blok** görünümündeyken yalnızca blok kurar (eklenti blokları dahil)
ve onay kartında blok yazılarını gösterir; yazılı görünümde Türkçe kod (Türkçe derleyici seçili değilse
Arduino C++) yazar. Bloklarla yapılamayan bir iş istenirse kod yazmak yerine **Yazılı**'ya geçmeni söyler.

## Çalışan bloğu görmek

Blok projesinde kart **Arduino Uno ya da Nano** seçiliyken Kart simülasyonunu başlatınca o an çalışan blok
sarı çerçeveyle işaretlenir. Hız: **Normal**, **Yavaş** ya da **Adım adım** (**Sonraki blok** ile). Bunun
için derlenen kopyaya her bloktan önce bir iz satırı eklenir; `.ino` dosyası değişmez. Deneyap ve ESP32
simülasyonu kodu çalıştırmadığı için bu kartlarda blok işaretlenmez.

## Öğretmen dersleri

**Hazır dersler** bölmesinde (Gelişmiş modda) **Bu projeden ders hazırla** ile açık proje dersin çözümü olur.
Başlık, parçalar, bağlantı ve adımlar yazılır; her adım seçilen satır öğrencinin programında görününce
işaretlenir. **Dosya olarak kaydet** ile `.json` dosyası alınır, öğrenci **Ders dosyası yükle** ile açar
(iki modda da). Dersler bu bilgisayarda saklanır.

## Sözlük

| Grup | Türkçe → C++ |
| --- | --- |
| Türler | `boş` void, `tam` int, `uzun` long, `işaretsiz` unsigned, `ondalık` float, `mantık` bool, `karakter` char, `bayt` byte, `metin` String, `sabit` const |
| Akış | `eğer` if, `değilse` else, `için` for, `sürece` while, `yap` do, `seç` switch, `durumda` case, `varsayılan` default, `kır` break, `devam` continue, `döndür` return, `doğru` true, `yanlış` false |
| İskelet | `kurulum` setup, `döngü` loop |
| Komutlar | `pinAyarla`, `dijitalYaz`, `dijitalOku`, `analogOku`, `analogYaz`, `bekle`, `mikroBekle`, `geçenSüre` (millis), `rastgele`, `eşle` (map), `sınırla`, `sesÇal`, `sesKes`, `darbeÖlç` (pulseIn) |
| Sabitler | `YÜKSEK`, `DÜŞÜK`, `GİRİŞ`, `ÇIKIŞ`, `GİRİŞ_PULLUP`, `DAHİLİ_LED` |
| Seri port | `Seri.başlat`, `Seri.yaz`, `Seri.satırYaz`, `Seri.oku`, `Seri.hazır` |

## Kurallar

- Tanınmayan kelime değişmez; C++ komutları Türkçe kodun içinde de yazılabilir.
- Kütüphane metotları (`kol.write`) İngilizce kalır: `.`, `->` ve `::` sonrası çevrilmez (`Seri.` hariç).
- Sözlükteki kelimeler ayrılmıştır; değişken ya da fonksiyon adı olamaz.
- Yorumlar, metinler ve `#include <...>` satırları değişmez.
- Türkçe harfli adlar derleyiciye ASCII olarak gider (`sayaç` → `tr_sayac_g`), çünkü Uno (avr-gcc 7.3)
  ve Deneyap (gcc 8.4) derleyicileri bu harfleri adlarda kabul etmez.
- Satır sayısı değişmez; derleyici hataları doğru satırı gösterir.

## Bilinen sınırlar

- İşaret satırı her dosyaya ayrı konur; işareti olmayan dosya C++ sayılır.
- Derleyici hata mesajlarının metni İngilizcedir; adlar Türkçe hâline döndürülür. Çıktı panelindeki kod
  alıntıları C++ hâliyle görünür.
- Cloud AI'a sözlük, açık dosya Türkçeyse ya da kod dili Türkçeyse sistem istemiyle verilir
  ([prompt.ts](../src/main/services/agent/prompt.ts)).
- Hazır şablonlar ve örnekler C++'tır.
- Bir kütüphane sözlükteki bir kelimeyi serbest fonksiyon ya da tür adı olarak kullanıyorsa, o ad da çevrilir.

## Sınama

```bash
npx vitest run src/shared/turkceKod.test.ts src/shared/bloktanKod.test.ts src/main/services/turkceDerleme.test.ts
TURKCE_DERLEME=1 npx vitest run src/main/services/turkceKod.derleme.gercek.test.ts
```

İkinci komut gerçek derleyiciyi kullanır. Uno'da Türkçe örnek ile elle yazılmış C++ karşılığının `.hex`
dosyası birebir aynıdır; Deneyap Mini v2'de program ve değişken boyutları aynıdır.

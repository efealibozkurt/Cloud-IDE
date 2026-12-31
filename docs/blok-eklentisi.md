# Blok eklentisi yazmak

Blok eklentisi, bir Arduino kütüphanesini Cloud IDE'nin blok editörüne Türkçe komutlarla ekleyen tek bir `.json` dosyasıdır. Program yazmazsın: hangi komutun kütüphanenin hangi metodunu çağırdığını tarif edersin. C++ kodunu Cloud IDE üretir.

Örnek: [ornek-eklenti-dht22.json](ornek-eklenti-dht22.json)

Cloud IDE ile hazır gelenler: servo, OLED (SSD1306), HC-SR04 mesafe, DHT11, NeoPixel, I2C LCD ve Deneyap modülleri (sıcaklık-nem, mesafe/ışık, toprak nemi, röle, kumanda kolu, motor sürücü). Tanımları [src/shared/eklentiler](../src/shared/eklentiler) klasöründedir. Röle ve kumanda kolu kütüphaneleri Arduino Uno’da derlenmez.

## Denemek

1. Gelişmiş modda bir blok projesi aç.
2. Sol menüde **Kütüphane yöneticisi → Eklentiler → Dosyadan yükle** ile `.json` dosyanı seç.
3. Açılan ekranda kurulacak kütüphaneyi ve üretilecek C++ kodunu kontrol et, **Ekle**'ye bas.

Dosyayı değiştirip yeniden yüklediğinde açık projedeki bloklar yeni tanıma geçer. Bir komutu sildiysen ya da girdisini değiştirdiysen ve proje o bloğu kullanıyorsa proje eski tanımla kalır.

## Alanlar

| Alan | Anlamı |
|---|---|
| `cloudidePaketi` | Her zaman `1` |
| `id` | Küçük harf, rakam ve `_`. Hazır eklentilerin kimliği kullanılamaz |
| `ad`, `aciklama` | Listede ve menüde görünen yazılar |
| `renk` | Blok rengi, `#rrggbb` |
| `simge` | İsteğe bağlı liste simgesi: `motor`, `ekran`, `sensor`, `isik`, `ses` |
| `kutuphane` | Kütüphane Yöneticisi'ndeki `ad` ve `#include` edilecek `basliklar` |
| `kartaOzel` | İsteğe bağlı: `esp32` / `esp8266` için farklı kütüphane |
| `sinif` | Kütüphanedeki C++ sınıfı |
| `tur` | Sınıfı saran Türkçe tür adı (`sinif` ile aynı olamaz) |
| `nesneler` | Hazır tanımlanacak nesne adları; birden fazlaysa blokta seçim listesi çıkar |
| `kurucu` | Nesne kurulurken verilecek değerler |
| `komutlar` | Aşağıda |

## Komutlar

```json
{
  "ad": "satırYaz",
  "blok": "OLED’e {deger} yaz",
  "girdiler": [{ "ad": "deger", "tur": "herhangi", "varsayilan": "Merhaba" }],
  "cagrilar": [["println", "deger"], ["display"]]
}
```

- `ad`: Türkçe kodda görünen komut adı (`oled.satırYaz("Merhaba")`).
- `blok`: Bloğun üstündeki yazı. Her girdi `{ad}` olarak bir kez geçer; `{nesne}` seçili nesnedir.
- `girdiler`: `tur` şunlardan biri: `sayı`, `ondalık`, `metin`, `mantık`, `herhangi`.
- `cagrilar`: Sırayla çağrılacak metotlar. Her çağrı `["metot", argüman, ...]`.
- `dondurur`: Değer okuyan komutlarda `sayı`, `ondalık` ya da `mantık`. Tek çağrı olmalı.
- `yenidenKur`: Komut, nesneyi bu değerlerle yeniden kurar (`cihaz = Sinif(...)`); pin numarasını bloktan almak için. Sonrasında `cagrilar` çalışır (boş olabilir). `dondurur` ile kullanılamaz.
- `baslatir`: `true` ise bu komutu kullanan nesne için `otomatik` komutlar eklenmez; hazırlığı bu komut yapar.
- `otomatik`: `true` ise programda yoksa kurulum'a kendiliğinden eklenir (sensör ya da ekran başlatmak gibi). Girdisi olamaz.

## Kurallar

- Argüman ve `kurucu` değeri yalnızca girdi adı (argümanlarda), sayı, `BÜYÜK_HARFLİ` sabit ya da `&Wire` olabilir. Kod, metin ya da ifade yazılamaz.
- Kütüphane yalnızca Kütüphane Yöneticisi'nden kurulur; adres ya da zip verilemez.
- Dosyadan yüklenen eklenti "Doğrulanmamış" görünür ve Basit modda eklenemez.

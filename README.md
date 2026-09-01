# Market Hafızam

**Aldığın her şeyin hafızası.**

Market Hafızam, kişisel market alışverişlerinin fiyat hafızasını tutan local-first bir mobil uygulamadır.

Bu bir expense tracker değildir. Amaç bütçe kategorileri veya harcama raporları üretmek değil; aldığın ürünlerin fiyatını zaman içinde hatırlamak, karşılaştırmak ve fişleri düzenlemektir.

## Ana özellikler

- **Fiş ekleme** — kamera / galeri veya manuel giriş
- **Ürün fiyat hafızası** — aynı ürünün geçmiş birim fiyatları
- **Fiyat geçmişi** — ürün bazında zaman çizelgesi
- **Kişisel fiyat değişimi** — senin alışverişlerine göre değişim yüzdesi
- **Fiş bölme** — satırları kişiler arasında paylaştırma (kuruş hassasiyetiyle)

## Teknoloji

| Katman | Seçim |
| --- | --- |
| Framework | Expo (SDK 54) |
| UI | React Native |
| Dil | TypeScript |
| Navigasyon | Expo Router |
| Veri | Expo SQLite |
| Durum | Zustand |

### Local-first

Tüm fiş, ürün ve bölüşüm verisi cihazındaki SQLite veritabanında yaşar. Ağ bağlantısı, hesap veya sunucu gerekmez. Sync / backend sonraki aşamaların konusu.

## Çalıştırma (iPhone Development Build)

Apple Vision OCR **Expo Go’da çalışmaz**. Native module için Development Build gerekir.

```bash
npm install
cp .env.example .env   # EXPO_PUBLIC_RECEIPT_PARSER=apple
```

### İlk native derleme (Mac + Xcode)

1. iPhone’u USB ile bağla, Geliştirici Modu açıksa onayla.
2. Xcode kurulu olsun (App Store).
3:

```bash
npx expo run:ios --device
```

Bu komut `prebuild` + Xcode derlemesi + cihaza kurulum + Metro’yu çalıştırır.

- **Ücretsiz Apple ID** ile local development genelde mümkündür (kişisel team, ~7 gün imza yenileme).
- **EAS ile App Store / cihaz için cloud imzalı build** için ücretli [Apple Developer Program](https://developer.apple.com) gerekir.

### Sonraki JS/TS değişiklikleri

Native kod değişmediyse yeniden native build gerekmez:

```bash
npx expo start
```

Development Build uygulamasını aç → aynı Wi‑Fi’deki Metro’ya bağlan.

### Ne zaman yeniden `npx expo run:ios --device`?

- `modules/market-receipt-ocr` Swift / podspec değişti
- `app.json` plugin / bundle id değişti
- Yeni native bağımlılık eklendi (`expo-dev-client` vb.)
- `npx expo prebuild --clean` sonrası

Swift değişince: `npx pod-install` (ios klasörü varsa) ardından yeniden `run:ios`.

### Parser modları

| Mod | Ne zaman |
| --- | --- |
| **apple** (önerilen) | iPhone on-device Apple Vision + `LocalReceiptParser` |
| **mock** | Fixture / UI geliştirme |
| **remote** | Opsiyonel cloud OCR (`server/` + API key yalnızca sunucuda) |

```bash
# .env
EXPO_PUBLIC_RECEIPT_PARSER=apple
```

Factory: `services/receiptParser.ts` → `getReceiptParser()`.

OCR debug (yalnızca `__DEV__`): Ayarlar → OCR Debug.

## Local-first OCR pipeline

```
Fiş fotoğrafı
  → Apple Vision (cihaz içi, modules/market-receipt-ocr)
  → OCR satırları (layout sıralı)
  → LocalReceiptParser (TypeScript)
  → ParsedReceipt
  → Receipt Review
```

Fotoğraf / OCR metni sunucuya **gönderilmez**. Apple OCR başarısız olursa **sessizce mock’a düşülmez**; manuel Review’a geçilir.

## Opsiyonel: remote OCR backend

Ayrı Node sunucusu: `server/` (OpenAI adapter). Uygulama için zorunlu değil.
## Veritabanı (özet)

Migration V1 şeması:

| Tablo | Rol |
| --- | --- |
| `receipts` | Fiş üst bilgisi (market, tarih, toplam, görsel) |
| `products` | Normalize edilmiş ürün kimliği / görünen ad |
| `receipt_items` | Fiş satırları (adet, birim / satır fiyatı) |
| `split_people` | Fişe özel kişiler |
| `split_allocations` | Satır → kişi / ortak paylaştırma |

Şema sürümü `PRAGMA user_version` ile yönetilir (`db/migrations.ts`).

## Klasör yapısı

```
app/                 # Expo Router ekranları
components/          # UI ve fiş bileşenleri
constants/           # tema, config
db/                  # SQLite client, migrations, repositories, seed
hooks/               # bootstrap vb.
services/            # ReceiptParser factory (mock / apple / remote)
modules/             # Local Expo native modules (Apple Vision OCR)
server/              # Optional cloud parse backend (not required)
store/               # Zustand store
types/               # paylaşılan tipler
utils/               # para, normalize, product matching, tarih
__tests__/           # birim testler
```

## Development scripts

```bash
npm run typecheck
npm run lint
npm test
npm run ios:device   # Development Build → fiziksel iPhone
npm run server:dev   # opsiyonel remote OCR
```

## Mevcut durum

**MVP** — iPhone on-device Apple Vision OCR + LocalReceiptParser, canonical product matching, manuel birleştir/ayır, fiş bölme. OpenAI zorunlu değil.

### Henüz yok

- cloud sync
- kullanıcı hesabı
- ortak ev
- Android on-device OCR (ML Kit)

## Roadmap

1. Gerçek Türkiye fişleriyle OCR debug / parser iyileştirme
2. Personal price index
3. Ortak ev / paylaşılan alışveriş

---

Licensed under the project `LICENSE` file.

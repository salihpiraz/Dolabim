# Dolabım — Sunucusuz (Local-First) Akıllı Gardırop & Kombin Asistanı

## 1. Proje Özeti
**Dolabım**, kullanıcıların kıyafetlerini cihaz içi arka plan temizleme ile dijitalleştirdiği, sunucu veya harici veritabanı maliyeti olmadan (0 TL) tamamen tarayıcıda çalışan, mobil öncelikli bir Web Uygulamasıdır (PWA). Mimari, ileride **Capacitor** ile Google Play Store ve App Store'a paketlenmeye uygun şekilde tasarlanmıştır.

## 2. Tasarım Dili & UI
- **Tema:** Sade, şık koyu tema (Dark Mode).
  - Arka plan: `#09090B` (Zinc-950)
  - Kart yüzeyleri: `#18181B` (Zinc-900) ve ince kenarlıklar (`#27272A`)
  - Vurgu rengi: Sıcak krem/altın (`#E4D5B7`) veya saf beyaz (`#FAFAFA`) yüksek kontrastlı metinler.
- **Yerleşim:** Mobil öncelikli (max-width: 480px ortalanmış veya tam ekran mobil görünüm), alt navigasyon çubuğu (Bottom Navigation Bar).
- **Dil:** Türkçe arayüz.

## 3. Teknoloji Yığını (0 TL Altyapı)
- **Framework:** React (Vite) + Tailwind CSS + `lucide-react` (ikonlar)
- **Yerel Veritabanı:** `IndexedDB` (`dexie` ve `dexie-react-hooks` ile) — Görseller `Blob` olarak saklanır.
- **Arka Plan Silme:** `@imgly/background-removal` (Tamamen tarayıcı içi / WebAssembly, sunucuya veri göndermez).
- **Yayınlama:** Vercel (Ücretsiz) + PWA manifest desteği.

## 4. Kıyafet Kategorileri (5 Temel Kategori)
1. `ust` — Üst (Tişört, gömlek, polo, kazak, sweatshirt)
2. `alt` — Alt (Pantolon, jean, jogger, şort)
3. `dis_giyim` — Dış Giyim (Ceket, mont, kaban, hırka)
4. `ayakkabi` — Ayakkabı (Sneaker, loafer, bot, klasik)
5. `aksesuar` — Aksesuar (Saat, gözlük, kemer, şapka)

## 5. Veri Modeli (Dexie.js / IndexedDB)

### `clothes` Tablosu
- `id`: `++id` (Auto-increment)
- `imageBlob`: `Blob` (Arka planı temizlenmiş veya orijinal PNG/WebP görsel)
- `category`: `'ust' | 'alt' | 'dis_giyim' | 'ayakkabi' | 'aksesuar'`
- `color`: `'siyah' | 'beyaz' | 'gri' | 'antrasit' | 'lacivert' | 'bej' | 'krem' | 'kahverengi' | 'haki' | 'bordo' | 'yesil' | 'mavi' | 'diger'`
- `styles`: `string[]` (Örn: `['old_money', 'smart_casual']`)
- `weather`: `string[]` (Örn: `['sicak', 'ilik']` — Çoklu seçim destekli)
- `createdAt`: `Date`

### `savedOutfits` Tablosu
- `id`: `++id`
- `itemIds`: `number[]` (Kombini oluşturan kıyafet ID'leri)
- `style`: `string`
- `weather`: `string`
- `score`: `number`
- `createdAt`: `Date`

## 6. Akıllı Kombin Motoru (Kural & Puanlama Tabanlı — API'siz)
Kullanıcı **Tarz** ve **Hava Durumu** (`Sıcak`, `Ilık`, `Soğuk`, `Yağmurlu`) seçtiğinde motor, dolaptaki geçerli `(Üst + Alt + Ayakkabı + [isteğe bağlı Dış Giyim/Aksesuar])` kombinasyonlarını 100 üzerinden puanlar ve en yüksek puanlı ilk 3 kombini sunar.

### Tarz Profilleri & Öncelikli Renkler
- **Old Money / Klasik:** Bej, krem, lacivert, beyaz, kahverengi, koyu yeşil.
- **Smart-Casual:** Haki, antrasit, lacivert, bej, beyaz, siyah.
- **Sportif:** Lacivert, beyaz, siyah, gri, haki.
- **Minimalist:** Monokrom tonlar (siyah-gri-beyaz veya krem-bej).
- **Sokak Stili:** Siyah, antrasit, gri + 1 kontrast/canlı renk.

### Puanlama Kuralları
- **Tarz Eşleşmesi (+40 puan):** Parçaların seçilen tarz etiketine uyması.
- **Renk Uyumu (+35 puan):**
  - Nötr renkler (`siyah, beyaz, gri, antrasit, lacivert, bej, krem`) her renkle uyumludur.
  - Bir kombinde en fazla 1 canlı/vurgu rengi bulunmalıdır (2+ canlı renk puan kırar).
  - Sandviç kuralı: Ayakkabı ile üst veya dış giyim renginin aynı/yakın tonda olması (+10 bonus).
- **Hava Durumu Uyumu (+25 puan):** Seçilen hava durumuna uygunluk (`Soğuk` veya `Yağmurlu` seçiliyse `dis_giyim` eklenmesi zorunlu/önceliklidir).

## 7. MVP Ekran Akışı
1. **Dolabım (Ana Ekran):** 5 kategori sekmesi, renk/mevsim filtresi, koyu kartlarda arka planı temizlenmiş kıyafet ızgarası (grid) ve silme/detay modalı.
2. **Kıyafet Ekle (Modal / Sekme):** Fotoğraf yükleme (kamera/galeri), otomatik tarayıcı içi arka plan silme (ilerleme göstergesi + "Orijinali Kullan" seçeneği), kategori, renk, tarz ve hava durumu etiket seçimi.
3. **Kombin Öner (Akıllı Motor):** Tarz ve hava durumu seçimi → "Kombin Oluştur" butonu → En yüksek puanlı 3 kombin kartı (uyum skoru ve neden uyumlu olduğuna dair kısa etiketlerle) → "Favorilere Kaydet" aksiyonu.

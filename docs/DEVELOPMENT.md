# Telefonda geliştirme

Android tarayıcısında GitHub üzerinden bu depoyu aç. Küçük düzenlemeler için [github.dev](https://github.dev/DrabornEagle/DraBornKingdom) yeterli. Oyunu çalıştırmak istiyorsan [Codespaces](https://github.com/codespaces/new?repo=1513154469) ile bir geliştirme ortamı aç. Codespaces kullanımı GitHub hesabının kotasına bağlıdır. Depodaki ortam ayarı Node 24 ile bağımlılıkları kurar.

Terminalde `npm run dev -- --host 0.0.0.0` çalıştır. Ports sekmesinde 5173 numaralı bağlantıyı aç. WebGL desteği için güncel Chrome kullan. Canlı sunucudan bağımsız oynamak için **Tek oyuncu** seç.

## Dosyalar

| Konu | Dosya |
| --- | --- |
| Başlatıcı, hesap ve arkadaş ekranları | [main.js](../src/main.js), [ui.js](../src/ui.js), [style.css](../src/style.css) |
| Hareket, etkileşim ve envanter | [game.js](../src/game.js), [hud.css](../src/hud.css) |
| Üretim, savaş ve evreler | [rules.js](../src/rules.js) |
| Arazi ve mağaralar | [land.js](../src/land.js) |
| Modeller, blok dokuları ve ışık | [models.js](../src/models.js), [tiles.js](../src/tiles.js), [view.js](../src/view.js) |
| Gece, hava olayları ve boss saldırıları | [events.js](../src/events.js), [effects.js](../src/effects.js) |
| Telefon yerleşimi, tam ekran ve tema | [layout.js](../src/layout.js), [fullscreen.js](../src/fullscreen.js), [season.css](../src/season.css) |
| 3D harita | [map.js](../src/map.js) |
| Web güncelleyici | [sw.js](../public/sw.js), [manifest.js](../scripts/manifest.js) |
| Android uygulaması | [Launcher.java](../android/src/Launcher.java), [AndroidManifest.xml](../android/AndroidManifest.xml) |
| Cloudflare ve ortak dünya | [Sunucu rehberi](../server/README.md) |

## Kontrol et ve yayımla

1. Yeni bilgisayarda Node 24 ile `npm ci` çalıştır. `npm test` araziyi, görevleri, bossları, kayıt ve arkadaşlığı, beş bağlantıyı, ortak blokları ve oda sınırını yerel olarak sınar.
2. `npm run qa` ekran boyutları, giriş, harita, üretim ve hareket için Chromium açar. `npm run qa:mobile` ekran dönüşü, tam ekran, düğme düzeni, hortum ve harita hareketlerini sınar. Chrome kurulu değilse `npx playwright install chromium` kullan. Görüntüler `test-results` dizinine yazılır.
3. `npm run build` çıktısı `dist` içine gider. `npm run worker` sunucuyu ayrıca paketler. Ortak oyun kurallarını veya araziyi değiştirdiğinde sunucu paketini de dağıt.
4. Kaynağı `main` dalına gönder. [Oyun ve Android iş akışı](../.github/workflows/kingdom.yml) testlerden ve derlemeden sonra `client` dizinini günceller. `client` üretilen çıktıdır. Elle değişiklik yapacaksan `src` ve `public` altından başla.
5. İlk web yüklemesi [DrabornEagle_Web/DraBornKingdom](https://github.com/DrabornEagle/DrabornEagle_Web/tree/main/DraBornKingdom) dizininden gelir. Sonraki içerikler GitHub’daki `client/build.json` üzerinden alınır. Dosyaların SHA-256 değerleri doğrulanır. Eksik indirmede eski istemci korunur. Web servis çalışanının kapsamı sadece `/DraBornKingdom/` altındadır. Servis çalışanı kodu veya ilk kurulum paketi değişirse `dist` içeriğini web deposunun bu dizinine de eşitle.
6. Web uygulamasının ilk açılışında önbelleğin dolması için internet gerekir. APK ilk oyun paketini içerir. Cihaz çevrimiçi olduğunda yeni içeriği denetler. Oyun esnasında hazır olan güncelleme sonraki açılışa kalabilir.

## Yeni Android sürümü

APK imzalamak için Android SDK Platform 35, Build Tools 35.0.0 ve JDK 21 kullan. `ANDROID_HOME` SDK dizinini göstermeli. `npm run build` ve ardından `npm run android` çalıştır. Yerel imza ayarında `DBK_KEYSTORE` özel PKCS12 dosyasının yolu, `DBK_PASSWORD` parolası, anahtar adı `kingdom` olur.

İmzalama dosyasını ve parolayı GitHub deposuna koyma. GitHub Actions ile imzalama istenirse depo sırları `DBK_KEYSTORE_BASE64` ve `DBK_PASSWORD` tanımlanabilir. Sırlar ayarlanana kadar otomatik derleme imzasız çıktı verir. Kurulabilir v0.2 paketi [Releases](https://github.com/DrabornEagle/DraBornKingdom/releases/tag/v0.2) altında imzalıdır.

Yerel Android kodunu değiştirirken sürüm kodunu ve sürüm adını manifestte artır. v0.2 için Android manifestindeki `versionCode` ve oyun paketindeki `nativeVersionCode` değeri 2’dir. `build.json` içindeki `androidCode` paket biçimini belirtir. Eski başlatıcıların yeni içeriği okuyabilmesi için bu alan 1 olarak kalır. Güncellemeyi mevcut kurulumun üzerine yapabilmek için aynı anahtarı kullan. Yeni imzalı APK, SHA256SUMS.txt ve notes.md dosyalarını `releases/vX.Y` içinde hazırla. İlgili Git etiketini gönderdiğinde [yayın iş akışı](../.github/workflows/release.yml) imzalayan sertifikayı ve özeti doğrulayıp GitHub Releases kaydını oluşturur.

## Görsel ve ses

Karakterler, silahlar, canavarlar ve blok dokuları kodda üretilir. Başlatıcı, portreler, logo ve depo kapağı proje için üretildi. Özgün enstrümantal müzikler Sound ile hazırlandı ve oyun için MP3 olarak paketlendi. Keşif, gece, savaş ve fırtına müzikleri ile uğultu, gök gürültüsü, yağmur ve volkan kayıtları `public/score` içindedir.

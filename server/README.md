# DraBorn çevrimiçi hizmeti

Üretim adresi `https://draborn-kingdom.draborneagle.workers.dev`. Sağlık denetimi için `GET /health` kullanılır. Sunucunun sürümü 0.2, oda sınırı beş bağlantıdır.

Her oda için ayrı bir SQLite Durable Object, her hesap için ayrı bir Account nesnesi bulunur. Adları birbirinden ayırmak için odalarda hayatta kalma modunda `A-`, eğlence modunda `F-` öneki kullanılır. Karakter hesabı, arkadaşlık ve blok değişiklikleri başka bir projeyle tablo paylaşmaz.

## Geliştirme ve yayın

- Node 24 ile `npm ci`, ardından `npm test` çalıştır. Testler gerçek Durable Object sınıflarını yerel Miniflare içinde açar. Geçici test hesapları canlı kayıtlara yazılmaz.
- `npm run worker` komutu `.cache/server.js` paketini hazırlar. Cloudflare Worker adı `draborn-kingdom`, giriş modülü `worker.js`, uyumluluk tarihi `2025-10-01`. Bağlar `USERS → Account` ve `ROOMS → Kingdom`.
- İlk kurulumda iki sınıf SQLite olarak `v1` geçişiyle oluşturuldu. Sıradan kod güncellemelerinde mevcut bağları koru, ilk geçişi tekrar uygulama. Yerel testler canlı üretim ayarlarına dokunmaz.
- Web ve Android istemcileri farklı bir sunucuya yöneltilecekse derlemeden önce `VITE_SERVER` değişkenini HTTPS kök adresine ayarla. Gerekli kaynağı Worker izin listesine ekle.
- Ücretsiz planın istek, çalışma süresi ve depolama kotaları hesap düzeyindedir. Yeni ücretli hizmet gerekmez. Kotalar dolarsa tek oyuncu seçeneği kullanılabilir.

## Model ve sınırlar

Şifreler rastgele tuz ve PBKDF2-SHA256 ile türetilir. Oturum 30 gün geçerlidir. Yeni giriş önceki API oturumunun yerini alır. 30 saniyelik tek kullanımlık oda bileti WebSocket alt protokolüyle aktarılır. Karşılıklı onaylı arkadaşlar etkin oda kodunu görür. Oda kodunu bilen herkes girebilir.

Gece biçimi, hava olayları, hortumun yolu ve uyarı çemberleri odada hesaplanır. Her durum iletisinde aynı `weather` ve `zones` alanları iletilir. Odaya sonradan giren oyuncu da güncel durumu alır. Eski kayıtlarda eksik alanlar için açık hava ve boş uyarı listesi kullanılır. Hava olaylarını elle değiştirme yalnızca Eğlence odalarında açıktır.

Bağlantıların konum mesajları simülasyonu ilerletir. Son oyuncu çıktığında dünya durur. Blok düzenlemeleri anında, yaratıklar ve saat düzenli aralıklarla saklanır. Bir odada en fazla 10.000 farklı blok konumu değiştirilebilir. Konum, kişisel envanter, deneyim ve can verileri istemciye güvenir. Bu sürüm arkadaş grubuyla ortak oyun içindir. Rekabetçi bir ekonomi için sunucunun bu verileri de doğrulaması gerekir.

Oyunda e-posta alınmaz. Kullanıcı adını, oturum belirtecini ve oyuncu ilerlemesini tarayıcıda tutan cihazdan ayrılmadan önce hesap menüsünden çıkış yap. Bu sürümde e-posta ile parola kurtarma yoktur.

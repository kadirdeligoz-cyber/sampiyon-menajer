# Champions Manager TR 26-27 — by Deligoz

Mobil (dikey) futbol menajerliği oyunu. Bağımlılıksız HTML5/JS; tek dosyaya derlenir, telefon tarayıcısında veya ana ekrana eklenerek oynanır.

## Yapı
| Dosya | İçerik |
|---|---|
| `src/core.js` | Oyun çekirdeği (DOM'suz): veri modeli, dünya üretimi, fikstür, maç motoru, transfer, sezon sonu, kayıt formatı |
| `src/ui.js` | 14 ekranlık arayüz, yönlendirme, yerel kayıt (LZ sıkıştırmalı localStorage) |
| `src/style.css`, `src/index.html` | Görünüm ve şablon |
| `build.js` | `dist/index.html` (bağımsız) ve `dist/artifact.html` üretir |
| `tests/core.test.js` | Çekirdek doğrulama (2 tam sezon, 3.800 maç) |
| `tests/e2e.js` | Playwright ile uçtan uca arayüz testi |

## Komutlar
```bash
npm install
node build.js
node tests/core.test.js
node tests/e2e.js
node tests/balance.js 2 2500   # 2 sezon otomatik simülasyon + 2.500 maçlık kontrollü deneyler (sezon=0 ise yalnız deneyler)
```

## Tasarım kararları
- **Güç modeli:** 19 özellik (1-20) → mevkiye göre ağırlıklı "yetenek" (1-100). Yabancı mevki: uyum katsayısı (0.25–0.9).
- **Maç motoru:** dakika bazlı. Orta saha gücü → topa sahip olma; hücum/savunma oranı → pozisyon; bitiricilik/kaleci → gol. Kondisyon, moral, form, diziliş, oyun anlayışı, iç saha avantajı ve kırmızı kart (eksik oyuncu) gücü doğrudan değiştirir.
- **Küme düşme:** Her ligin 5 takımlık alt lig havuzu var (oynanmaz); düşen 3 takım havuza iner, havuzdan en güçlü 3 takım çıkar. Liglerdeki takım sayısı her zaman 100.
- **Transfer dönemleri:** 1-5. (2 hafta hazırlık + ilk 3 lig haftası) ve 20-23. haftalar (ekranda gösterilen hafta numarası). Serbest oyuncular her zaman imzalanabilir. Kapalı dönemde de oyuncularınıza teklif gelir (yarı sıklıkta); kabul ederseniz anlaşma kaydedilir, oyuncu dönem açılınca (ara dönem ya da yeni sezon başı) ayrılır.


## Gerçek veri (2026-27)
- `src/data/ENG.js, ESP.js, ITA.js, GER.js, TUR.js`: lig başına bir dosya, elle düzenlenebilir.
- Takım satırı: `[ad, kısa ad, renk1, renk2, itibar(0-100), "oyuncular", stadyum kapasitesi?]` (7. alan isteğe bağlı).
- Oyuncu: `Ad Soyad,MEVKİ,yaş,yetenek(1-100),ülke` — `;` ile ayrılır. Mevkiler: GK DR DC DL DM MR MC ML AMR AMC AML ST.
- `pool`: alt lig havuzu (son sezon küme düşenler + adaylar); kadroları üretilir.
- 22 oyuncudan az kadrolar eksik mevkilerde kurgusal oyuncularla tamamlanır. Altyapı ve serbest oyuncular kurgusaldır.
- **Süper Lig**: 18 kulübün kadrosu Eylül 2026 güncel kadrolarına göre (yaz 2026 transferleri, yükselen Erzurumspor / Amed / Çorum dahil), gerçek stadyum kapasiteleriyle. Kaynak: Wikipedia kulüp ve oyuncu sayfaları (kadro, uyruk, doğum tarihi, mevki); Erzurumspor, Galatasaray, Beşiktaş ve Trabzonspor için Transfermarkt kadro ekranı (yaş, mevki, piyasa değeri). Kadrolar oyunun sınırına göre en fazla 25 oyuncuya kısaltılır (en düşük altyapı oyuncuları çıkarılır).
  - Önceki veride olan oyuncuların yetenekleri korunur. Yeni oyuncuların yetenekleri **tahmindir**: tanınan oyuncular elle; Transfermarkt ekranı olan kulüplerde piyasa değerinden regresyonla (`64,75 + 3,01·log2(değer) + 1,85·(yaş−29)⁺ − 1,12·(23−yaş)⁺`; eski verideki 51 oyuncuya uydurulmuş, R² 0,81, hata ±2,4); diğerleri yaşa göre ayarlanıp kulübün ilk 16 ortalaması Transfermarkt 26/27 ortalama piyasa değerine (`66 + 3,2·log2(ort. değer, Mn €)`) yaklaşacak şekilde kalibre edilir.
- **Teknik kadrolar** (`src/data/STAFF.js`): 96 kulübün teknik direktörü Wikipedia kulüp sayfalarından (Aralık 2026). Yardımcı/kaleci/kondisyon antrenörü ve analist yalnız kaynakta kadro tablosu olan kulüplerde var (Aston Villa, Fulham, Tottenham, Leeds, Coventry, Sunderland, Konyaspor). Kulübü devraldığınızda eski hoca ayrılır (haber); kulüp değiştirirseniz eski kulübünüze yeni kulübün eski hocası geçer. Görüntü: kulüp seçimi, maç öncesi, rakip analizi, Yönetim → Teknik kadro.
  - Süper Lig'e transfer olan diğer lig oyuncuları (ör. Salah, Vlahović, Leão, Lukaku) eski kulüplerinden çıkarıldı. Diğer dört ligin kadroları 2025-26 sezon sonu bilgisine dayanır; yaz 2026 transferleri eksik olabilir.
- Almanya ve Türkiye 18 takım (34 maç); kalan boş haftalar kupa turu / milli ara olarak dağıtılır.
- Logolar kullanılmaz; armalar kulüp renklerinden üretilen genel şekillerdir.

## Oynamak
GitHub Pages açıksa: https://kadirdeligoz-cyber.github.io/sampiyon-menajer/ (kök `index.html` oyunu `dist/` klasörüne yönlendirir).

## Kulüp yönetimi ve kupalar
- **Bütçe:** Transfer → maaş (haftalık €1 = €100), maaş → transfer (yalnız boş alan, €1 = €50). Oranlar asimetrik; gidip gelerek para üretilemez.
- **Yönetim:** Hedef sezon başında sabitlenir (Şampiyonluk ≤2., İlk 4, İlk yarı, Orta sıralar, Ligde kalmak). Üst üste 2 sezon tutmazsa ya da küme düşülürse kovulma; yeni kulüpte sayaç sıfırlanır.
- **Altyapı:** Tesis ve gençlik scoutu 1-5. seviye; genç sayısı, başlangıç kalitesi/potansiyel, büyük yetenek şansı, 21 yaş altı gelişim hızı.
- **Pazarlık:** Bonservis 3, sözleşme 4 deneme; ardından 1 revize "son teklif" (biraz daha esnek eşik, sonuç kesin).
- **Takvim:** 41 hafta. İlk 2 hafta **hazırlık dönemi** (lig maçı yok, transfer açık, teklifler alınır); 0. hafta Türkiye Süper Kupası (lig şampiyonu – kupa galibi; kupa galibi aynı takımsa ya da ligde değilse lig ikincisi; tarafsız saha). Lig 3. haftada başlar.
- **Türkiye Kupası:** 18 Süper Lig + 5 alt lig takımı; itibarı en yüksek 9 kulüp 1. turu oynamaz. 5 tur tek maç eleme (Süper Lig'in boş haftalarında), beraberlikte penaltılar, final tarafsız saha. Kupa golleri lig istatistiğine sayılmaz.

## Oyuncu gelişimi ve moral
- **Kadro rolü** (Yıldız / İlk 11 / Rotasyon / Yedek / Genç) pozisyona göre ideal 11'den 4 haftada bir hesaplanır; her rolün oynama süresi beklentisi vardır.
- Son 8 maçtaki oynama süresi beklentinin altında kalırsa moral düşer → **şikâyet** → **transfer talebi** (bonservis ~%15 düşer, teklifler artar).
- **Görüşme** (4 haftada bir): forma sözü (6 hafta; tutulmazsa transfer talebi), övgü, eleştiri — etkisi form ve kişiliğe bağlı.
- **Antrenman yoğunluğu**: Hafif / Normal / Yoğun → gençlerin gelişim hızı, maç içi sakatlık riski ve süresi, haftalık toparlanma.
- **Gelişim**: 22. haftada ve sezon sonunda; yaş, potansiyel, oynama süresi, antrenman ve altyapı tesisleri belirler.
- **Performans gelişimi**: maç puanı ve gol+asist/maç, mevki grubunun ortalamasına (0) ve ilk %10'una (1) göre bir **performans endeksine** çevrilir (oyuncu ekranında "Sezon performansı"). Düzenli oynayan (maçların %40'ı, en az 5 maç) ve endeksi 0,4'ün üstünde olan oyuncu ek gelişim alır: gençlerde daha çok, 30+ yaşta düşüşü yavaşlatır. Düzenli oynayıp −0,2'nin altında kalanın gelişimi hafifçe yavaşlar (lig geneli yetenek enflasyonunu sınırlamak için; 3 sezonluk simülasyonda ilk 11 ortalaması +1,3 yerine +2,0 arttı). Sezonun iki yarısında da "Çok iyi" (≥0,6) kalan oyuncuya sezon sonunda **istikrar bonusu** (×1,5) ve gerekirse potansiyel artışı; kulübünüzdeyse haber düşer. Eşikler simülasyondan ölçüldü (ör. forvet: puan 6,80 → 7,37, G+A/maç 0,32 → 0,63).
- **Sakatlık dönüşü**: uzun sakatlık sonrası düşük kondisyon; 29+ yaşta 6+ haftalık sakatlıkta fiziksel kayıp riski.
- **Soyunma odası** uyumu ortalama moral ve mutsuz oyuncu sayısından hesaplanır; moral maç performansını ±%6 etkiler.

## Transfer ve sözleşmeler
- **Teklif ekranı** (rakip oyuncu → "Teklif ekranı"): kulübün tavrı, oyuncunun ilgisi ve sizdeki muhtemel rolü, serbest kalma bedeli, görüşme geçmişi.
  - **Kalıcı**: toplam bonservis + ödeme planı (peşin / %50+1 yıl / 3 taksit) + satıştan pay (%10-30) + koşullu bonus (20 lig maçı). Kulüp taksiti iskontolu, satıştan payı gençlerde daha değerli sayar. Taksitler sonraki sezon başlarında bütçeden düşer (Bütçe ekranında listelenir).
  - **Kiralık**: kiralama bedeli, maaş katkısı (%25-100), satın alma opsiyonu. Kilit / ilk 11 oyuncu kiralanmaz; oyuncu forma bulamayacaksa gelmez. Kiralıklar sezon sonunda döner.
  - **Serbest kalma bedeli**: ödenirse kulüp onayı gerekmez (İspanya'da her sözleşmede zorunlu).
- **Sözleşme maddeleri**: imza parası, serbest kalma bedeli, rol vaadi. Hepsi maaş talebini düşürür; düşük madde rakiplerin oyuncuyu kapmasına, tutulmayan rol vaadi daha hızlı moral kaybına yol açar.
- **Kiralığa gönderme**: oyuncuyu "Kiralık listesine koy" → transfer döneminde birinci veya alt lig kulüplerinden teklif gelir.
- **Piyasa değeri** sezon performansı (ortalama puan) ve kalan sözleşme süresine göre de değişir. **Takip listesi** Transfer → Takip.
- **Ön sözleşme**: sözleşmesinin son yılındaki oyuncuyla 20. haftadan itibaren (ara transfer dönemiyle) bonservissiz anlaşılır, oyuncu sezon sonunda katılır (maaş talebi ~%10 yüksek). Rakipler de sözleşmesi biten (özellikle mutsuz) oyuncularınızla ön sözleşme yapabilir; sonra yenileme mümkün olmaz.
- **Karşı teklif**: oyuncunuza gelen teklife en fazla 3 kez karşı teklif verebilirsiniz (Transfer → Teklifler). Alıcının gizli bir üst sınırı vardır: talep altındaysa satış hemen olur; üstündeyse kulüp teklifini yükseltir ya da talep ne kadar aşırıysa o kadar yüksek ihtimalle görüşmeden çekilir (sınırın %60 üstü: kesin). Son turda kulüp üst sınırını "son teklif" olarak masada bırakır.
- **Alımda pazarlık**: satıcı kulüp teklifinizi beğenmezse bir karşı talep (bonservis) bildirir. Talebi tek dokunuşla kabul edebilir ya da son teklifinizle talep arasında bir değer önerebilirsiniz; kulüp her turda talebini kendi gizli tabanına doğru düşürür (satılık/ayrılmak isteyen oyuncuda taban daha düşük, kilit oyuncuda daha yüksek), tabana gelince "daha aşağı inmeyiz" der.
- **Sözleşme yenileme**: seçilen süre içinde bulunulan sezonun sonundan itibaren işler (1 yıl kalan oyuncuya 2 yıl → 3 sezon). Süre seçeneklerinde bitiş tarihi gösterilir.
- **Takas**: teklif ekranında kadronuzdan bir oyuncuyu bonservise ekleyin. Karşı kulüp onu mevki ihtiyacına, yaşına ve kadrosuna katkısına göre değerler; oyuncu gitmeye razı olmalıdır.

## Ekonomi ve kulüp yönetimi
- **Haftalık nakit akışı** transfer bütçesine işlenir: maç günü geliri (kapasite × doluluk × bilet), sponsorluk, galibiyet/hedef primleri, tesis ve stadyum giderleri. Bütçe ekranında bu sezon / geçen sezon gelir tablosu.
- **Doluluk**: itibar, son 5 maç formu, taraftar memnuniyeti ve bilet fiyatı (Düşük / Normal / Yüksek).
- **Sponsorluk**: her sezon 3 teklif (garantili / performans primli / 3 sezonluk sabit). 2. haftaya kadar seçilmezse garantili teklif imzalanır. Taraftar memnuniyeti teklif tutarını etkiler.
- **Tesisler**: antrenman tesisi (23 yaş altı gelişim, sakatlık süresi), stadyum genişletme (+%10 kapasite, yönetim onayı), altyapı ve scout. Her seviye bakım gideri getirir.
- **Taraftar memnuniyeti**: sonuçlar, bilet fiyatı, yıldız satışı / büyük transfer, kupa.
- **Yönetimin güveni (0-100)**: hedefe göre sıralama (8. haftadan itibaren haftalık), finansal disiplin (eksi bütçe, maaş aşımı), taraftar, kupalar; sezon sonunda hedef sonucu. Sezon sonunda 25 altı → kovulma (küme düşme ve üst üste 2 hedef kaçırma kuralları devam eder). 75 üstü → güven primi. Talepler: ek transfer bütçesi (güven ≥ 65, sezonda bir), stadyum genişletme (güven ≥ 55).

## Taktik
- **Takım talimatları** (her biri 3 kademe): pres, tempo, genişlik, savunma çizgisi, kanat koşuları, uzaktan şut. Maç motoru bunları top kapma, kontra atak, kanat payı, pozisyon kalitesi, ofsayt/arkaya top riski ve kondisyon tüketimi olarak işler. Taktik ekranında "Taktik profili" kartı ayarın beklenen etkisini (topa sahip olma, atak sayısı, kanat kullanımı, yorgunluk, savunma riski) gösterir.
- **Oyuncu rolleri**: her mevkide 2-4 rol (örn. bek / hücum beki, ön libero / oyun kurucu, kanat / ters kanat, hedef forvet / sahte 9). Rol uygunluğu oyuncunun anahtar özelliklerine göre hesaplanır; düşük uygunlukta rol kazanımı azalır.
- **Rakip yapay zekâ**: favori takımlar önde basar, zayıf takımlar derin blok kurar; 68'den sonra gerideyse hücuma, 80'den sonra 1 farkla öndeyse savunmaya geçer.
- **Maç içi görselleştirme**: canlı maçta 5 dakikalık momentum grafiği (taktik/oyuncu değişikliği ve gol işaretleriyle), topla oynama, xG, şut, top kapma. Maç sonunda "Maçın akışı", atak bölgeleri (sol/orta/sağ) ve her taktik değişikliğinin öncesi/sonrası etkisi.

### Oyuncu hareketleri (oklar)
- Taktik tahtasında mevkiye dokunup **Hareket** seçilir. Seçenekler: ileri koşu, serbest dolaş, içe kat (yalnız kanat), çizgiye aç (yalnız kanat) ve geriye düş. Kalecide hareket yok. Seçilen hareket sahada okla gösterilir.
- Her hareket oyuncunun savunma, orta saha ve hücum katkısını değiştirir; örneğin ileri koşu ×[0,90; 1; 1,12]. Kazanç, hareketi besleyen niteliklere göre ölçeklenir (ileri koşuda hız ve çalışkanlık). Bedel sabittir. Hareketler yorgunluğu da etkiler.
- Diziliş değişince hareketler sıfırlanır. Maç içinde mevki değiştiren oyuncunun hareketi kalkar.

### Taktiksel Etkinlik
Taktiksel Etkinlik 0-100 arası bir puandır ve dört göstergenin ağırlıklı toplamından çıkar:

| Gösterge | Ağırlık | Ne ölçer |
|---|---|---|
| Anlama | 0,35 | Aynı diziliş ve zihniyetle her hafta artar. Artış yardımcı antrenör ve "Taktik ağırlıklı" antrenmanla (×1,7) hızlanır, hazırlık döneminde ×1,5'tir. Diziliş değişince ×0,62, zihniyet değişince ×0,85 olur; talimat değişikliği −4 getirir; yeni sezonda ×0,85 olur. |
| Yeterlilik | 0,25 | İlk 11'in rol ve mevki uyumu |
| Benimseme | 0,20 | Soyunma odası morali |
| Rakip analizi | 0,20 | Analist puanı; o hafta Rakip analizi ekranına bakmak +22 ekler |

- **Karmaşıklık**: talimat sayısı, varsayılan dışı roller (×0,5), hareketler (×0,6) ve maç planı (×0,5) toplanır. Kapasite ilk 11'in karar, pozisyon alma ve vizyon ortalamasından hesaplanır. Kapasiteyi aşan her birim etkinlikten 7 puan düşer.
- **Maç etkisi**: takım gücü × (1 + (TE − 60) × 0,002). Bu yaklaşık −12% ile +8% arasındadır (denge testiyle 0,0012'den yükseltildi).
- **Rakip uyumu**: 10 haftadan uzun süre aynı diziliş oynanırsa rakip analistler tarzı çözer ve rakibe %2,5'e kadar bonus verir.
- **Gösterildiği yerler**: Taktik ve Antrenman ekranları (4 hafta önceki değere göre trend oku, antrenman başına tahmini anlama artışı), maç öncesi ekranı, rakip analizi notları, basın toplantısı (TE < 45 ya da ≥ 80 olunca taktik sorusu), transfer haberleri ("sisteme uyum") ve oyuncu sayfasındaki gözlemci raporu (artı/eksi).

### Kanat koşuları ve uzaktan şut
- **Kanat koşuları** (Ayağa / Karışık / Arkaya): "Arkaya" seçilince kanat oyuncularının (kanat yoksa bek/kanat bekinin) hızı merkez atakların pozisyon kalitesini artırır. Etki rakip savunma çizgisi öndeyse ×2,4, derindeyse ×0,3 olur. Bedeli var: ofsayt riski taban %4'tür (karar niteliği düşürür, rakip çizgisi öndeyse ×1,4), kanatlar ×1,07 yorulur, ortalarda karşı kanat oyuncusu arka direğe girer. "Ayağa" seçilince orta saha katkısı artar, kanat atakları zayıflar.
- **Uzaktan şut** (Az / Normal / Sık): sonuçsuz kalan atakta uzaktan deneme olasılığı taban %20'dir. "Sık" ×1,5 yapar, derin bloka karşı ×1,5 daha ekler ve erken şut denemesini açar. "Az" ×0,25 yapar ve sabırlı oyunla pozisyon şansını ×1,1 artırır. Uzaktan şut kalitesini teknik, bitiricilik ve soğukkanlılık belirler. Mevki ağırlığı en yüksek olanlar 10 numara ve merkez orta sahadır. İsabet ve gol olasılıkları düşüktür (yaklaşık %3 dönüşüm).
- **Yardımcı antrenör ve dokunuşlar**: rakip çizgisi önde ve kanat hızı ≥ 13 ise "Arkaya koş" önerilir. Rakip derinde ve xG düşükse "Uzaktan dene", 4'ten fazla ofsayt varsa "Ayağa oyna" önerilir.

### Denge testi ve gerçek veri kalibrasyonu
Ana menüde ya da oyun içi menüde **Denge testi** bulunur. Test 1-3 sezonu ayrı bir dünyada tek tuşla otomatik oynatır. Mevcut kariyer yedeklenir ve test bitince ya da durdurulunca geri yüklenir; test sırasında kayıt yapılmaz. Kullanıcı kulübü otomatik pilottadır: kadroyu otomatik seçer ve kilit oyuncuların sözleşmesini uzatır.

**Referans veri** (`REAL_STATS`, `src/core.js`):
- **Maç verisi:** [football-data.co.uk](https://www.football-data.co.uk), 2021-22 → 2025-26 sezonları, Premier League, LaLiga, Serie A, Bundesliga ve Süper Lig. Toplam 25 lig-sezon ve 8.980 maç.
- **Uzaktan şut:** Opta, Premier League 2024-25: şutların %31,7'si, gollerin %11,5'i ceza sahası dışından.
- **VAR:** ESPN, Premier League 2020-21 → 2022-23: sezonda 42-55 gol iptali.

**Hedef bandı:** gerçek ortalama ± 2·SS/√k. SS lig-sezonlar arası standart sapmadır; k simüle edilen lig-sezon sayısıdır. Sim gerçek dağılımdan geliyorsa değer %95 olasılıkla bu banttadır. Sıralama uyumu için alt sınır "önceki sezon sırası" (0,67), üst sınır "bahis oranlarından beklenen sıra" (0,88) uyumudur. Hoca korelasyonu model içidir; gerçek karşılığı yoktur.

**Sonuç** (4 tohum × 3 sezon, son katsayılar):

| Ölçüt | Gerçek (5 lig, 5 sezon) | Sim (aralık) |
|---|---|---|
| Gol/maç | 2,83 | 2,78–2,85 |
| Ev sahibi galibiyeti % | 44 | 43–44 |
| Beraberlik % | 25,4 | 25–27 |
| 0-0 % | 6,3 | 6,9–7,9 (yüksek eğilimli) |
| Şut/maç | 25,2 | 25,3–25,6 |
| İsabetli şut/maç | 8,8 | 8,6–8,8 |
| Gol/şut % | 11,2 | 11,0–11,2 |
| Korner/maç | 9,7 | 9,6–9,7 |
| Sarı kart/maç | 4,21 | 4,1–4,2 |
| Kırmızı kart/maç | 0,19 | 0,17–0,18 |
| Faul/maç | 24,0 | 23,8–24,0 |
| Şampiyon puan/maç | 2,37 | 2,28–2,37 |
| Puan dağılımı (SS/maç) | 0,462 | 0,44–0,49 |
| Sıra kalıcılığı (önceki sezon ↔ bu sezon) | 0,67 | 0,64–0,74 |
| Uzaktan şut / gol payı % | 31,7 / 11,5 (PL) | 32–33 / 12–13 |
| VAR gol iptali / 100 maç | ~12,7 (PL) | ~11 |

4 × 19 = 76 kontrolün 71'i bantta kaldı. Bantlar %95 olduğundan, sim gerçekle birebir uyumlu olsa bile ~4 rastgele ret beklenir. Lig bazında gol/maç farkı ±0,15'in içindedir: İngiltere 2,81 (gerçek 2,93), İspanya 2,56 (2,60), İtalya 2,64 (2,61), Almanya 3,31 (3,18), Türkiye 2,88 (2,85).

**Katsayılar** (`CAL`, `src/core.js`):

| Katsayı | Önce | Sonra | Gerekçe |
|---|---|---|---|
| Pozisyon olasılığı | 1 | 0,72 | Şut/maç 28,2 → 25,3 |
| İsabet / gol olasılığı | 1 / 1 | 0,93 / 1,56 | İsabet oranı 0,38 → 0,35, gol/şut %9,8 → %11,2 |
| Lig gol çarpanı | 1 | İNG 0,855 · İSP 0,855 · İTA 0,91 · ALM 1,115 · TÜR 1,07 | Simde güçlü liglerde gol fazla, zayıflarda azdı; gerçekte lig seviyesi farklı |
| Korner / korner sonrası şut | 1 / 0,28 | 1,47 / 0,20 | Korner/maç 6,8 → 9,7 |
| Faul / sarı / ikinci sarı / direkt kırmızı | 1 / 1 / 1 / 1 | 1,15 / 1,52 / 0,26 / 0,45 | Sarı kart 2,7 → 4,2; kırmızı 0,6'ya patlamadan 0,18 |
| Ev sahibi avantajı | 1,075 | 1,07 | %44 |
| Güç oranı üssü | 1,12 | 0,97 | Puan dağılımı 0,49 → 0,46 |
| Skor etkisi (geride / önde) | yok | ×1,12 / ×0,95 | Gerideki takım açılır, önde olan çekilir |
| Geç beraberlik temkini (78'+, skor eşit) | yok | ×0,88 (0-0'da ×0,94) | Beraberlik %23 → %25 |
| Uzaktan şut tabanı / gol | 0,20 / 0,12 | 0,22 / 0,20 | Uzaktan şut payı %21 → %32, uzaktan gol payı %6 → %12 |

**Kalibrasyonun ortaya çıkardığı hatalar** (düzeltildi):
- **Kalecisiz kulüpler:** Kadro tamamlama yalnız toplam oyuncu sayısına bakıyordu; yapay zekâ son kalecisini satıp kadrodan çıkarabiliyordu. 3 sezonda 27 kulüp tek kaleciye ya da hiç kaleciye düştü. Artık her yapay zekâ kulübünde en az 2 kaleci var; kullanıcı kulübünde kaleci kalmazsa altyapıdan bir kaleci gelir.
- **Kaleci yaşlanması:** Kaleciler saha oyuncularıyla aynı yaşta düşüşe geçip emekli oluyordu. Bu yüzden sezon başına kaleci gücü ~1 puan düşüyor, gol/maç sezonlar içinde artıyordu (İngiltere 3,1 → 3,9). Artık kaleciler 33'e kadar zirvede kalır ve 3 yıl geç emekli olur.

Kontrol: `node tests/balance.js 3` (3 sezon + kontrollü deneyler), oyun içi Denge testi ekranı ("Sim / Gerçek / Hedef" sütunları ve lig bazlı tablo).

**Kontrollü deneyler** (`tests/balance.js`): Samsunspor (4-3-3) ile Göztepe karşılaşır, maçlar iç saha ve deplasman olarak dönüşümlü oynanır. Tablodaki fark maç başı puandır; parantez içinde xG farkı verilir. Puan farkının standart hatası ≈ ±0,04'tür; bu yüzden puan farkları %95 güvenle ±0,07 içinde gürültüdür ve xG farkı daha güvenilir göstergedir.

| Karşılaştırma | Fark |
|---|---|
| Hoca 18 vs 5 | +0,08 (+0,12) |
| Taktiksel etkinlik 95 vs 25 | +0,23 (+0,15) |
| Arkaya koşu, rakip çizgisi önde | +0,04 (+0,04) |
| Arkaya koşu, rakip derin | +0,02 (0,00) |
| Uzaktan sık, rakip derin | +0,17 (+0,18) |
| Uzaktan sık, rakip normal | 0,00 (+0,02) |

Sonuç (gerçek veri kalibrasyonundan sonra): sık uzaktan şut yalnız derin bloka karşı belirgin kazanç sağlar (+0,17 puan); arkaya koşunun önde savunma çizgisine karşı etkisi küçüktür (+0,04 puan, gürültü sınırında). Taktiksel Etkinlik uç değerlerde (95'e karşı 25) +0,23 puanlık fark yaratır. Hiçbir talimat her rakibe karşı baskın değildir.

### Maç içi
- **Taktiksel dokunuşlar**: oyun durmadan tek dokunuşla tempo, pres, genişlik ve savunma çizgisi değiştirilir. 85. dakikadan sonra kaleci öne gönderilebilir.
- **Yardımcı antrenör tavsiyesi**: yalnız uygulanabilir öneriler gösterilir ve "Uygula" ile hemen devreye girer. Önerilerin isabeti yardımcı antrenörün puanına bağlıdır.
- **VAR**: atılan gollerin yaklaşık %3,5'i bir sonraki dakikada VAR ile iptal edilir. Gol önce skora yazılır, sonra skordan düşer.

### Teknik kadro (puanlar ve piyasa)
Her kulübün teknik direktörü, yardımcı antrenörü, kaleci antrenörü, kondisyoneri ve analisti için 1-20 arası bir puanı vardır. Puan kulüp itibarından tahmin edilir. Yönetim ekranında sayı ya da kelime gösterimi seçilebilir.

| Personel | Etkisi |
|---|---|
| Teknik direktör | Yapay zekâ kulüplerinde ±%2 takım gücü |
| Yardımcı antrenör | Anlama hızı ve tavsiye isabeti |
| Kaleci antrenörü | Kalecilerin gelişimi (×0,8–1,3) ve kurtarışlar (±%3) |
| Kondisyoner | Haftalık toparlanma ±5 ve sakatlık süresi |
| Analist | Rakip analizi göstergesi |

- **Piyasa**: personel piyasası 6 haftada bir yenilenir; adaylar kurgusaldır. Yeni personelin maaşı maaş giderine eklenir. Eski personele 8 haftalık maaş tutarında tazminat ödenir.
- **Hoca değişimleri**: beklentisinin 6 ya da daha fazla sıra gerisinde kalan yapay zekâ kulübü hocasını kovabilir. Kovulan hocalar havuza girer ve başka kulüplere gider.

### Menajer kimliği
Dengeli, Hücum futbolu, Savunma disiplini ya da Gençlik projesi seçilebilir. Seçim, kulübünüzdeki oyuncuların mevkiye ve yaşa göre gelişim hızını değiştirir ve sezonda bir kez değiştirilebilir.

### Haberler ve dünya
- **Sekmeler**: Senin için, Dünya ve Transferler.
- **Sezon olayları**: sezon önü tahmini, sezon ortası karnesi, şampiyonluk ve küme düşme yarışları, kulis/iş spekülasyonları, hoca kovulmaları ve büyük transferler.
- **Haber akışı**: Basitleştirilmiş (yalnız kulübünüz ve transferler), Dengeli ya da Geniş özet.
- **Kulüp sayfası**: teknik direktör, kadro değeri, gol kralları, en yüksek performans, son transferler ve haberler. Puan tablosundan, maç öncesinden ya da rakip analizinden açılır.
- **Lig ekranı**: istatistik liderleri (gol, asist, ortalama puan, maçın oyuncusu) ve Haftanın Takımı (4-3-3).

### Transfer dönemi
- **Kapanış günü**: her pencerenin son haftası (yaz: 5. hafta, kış: 23. hafta). Yapay zekâ alımları ve size gelen teklifler iki katına çıkar.
- **Temsilci önerileri**: pencere boyunca gelir, kapanış gününde 5'e çıkar. Transfer → Temsilciler sekmesinde söylentiler ve sezonun büyük transferleriyle birlikte görünür.
- **Satıştan pay borcu**: eski kulübüne satıştan pay borcu olan oyuncunun kulübü daha yüksek bonservis ister (+pay × 0,6). Bu durum gözlemci raporunda görünür.
- **Genç oyuncular (≤23)**: forma şansına bakar. Yedek kalacağı kulüpten %25 fazla maaş ister; ilk 11'de oynadığı kulübünü yedeklik için bırakmaz. 19 yaş ve altının maaş talebi %15 düşüktür.

### Kupa kurası
Türkiye Kupası turlarında kullanıcının takımı kuradaysa ana ekranda kura kartı çıkar. Eşleşmeler tek tek ya da topluca açılır.

## Maaşlar ve nakit akışı
- Transfer bütçesi kulübün **kasasıdır**. Maaşlar her hafta kasadan düşer; maaş bütçesi yalnızca yönetimin izin verdiği üst sınırdır.
- **Yayın ve ticari gelir** (haftalık): itibarla artan pay + ligin eşit dağıtılan havuzu. Ligdeki medyan maaş/gelir oranı ≈ %60; Real Madrid, Barcelona, Galatasaray gibi yüksek bordrolu kulüpler başlangıçta zararda.
- **Sıralama ödülü** ligin ortalama gelir tabanına orantılı (şampiyon ≈ %55, son ≈ %3); yapay zekâ kasalarının sezonlar içinde şişmesi engellendi. Ekside kalan yapay zekâ kulübünün kasasını sezon başında sahibi kapatır.
- Bütçe ekranı: tahmini haftalık net, sezonluk gelir tablosunda maaşlar ve maaş/gelir oranı. Maaş sınırı aktarımı: +€1/hf sınır = €20 kasa, −€1/hf = +€10.

## Avrupa kupaları
- **Şampiyonlar Ligi** ve **Avrupa Ligi**, 16'şar takım. Katılım geçen sezon lig sıralamasına göre; ilk sezonda kulüp itibarı sırası kullanılır (gerçek 2025-26 sıralaması değil):

  | Lig | Şampiyonlar Ligi | Avrupa Ligi |
  |---|---|---|
  | ENG | 1-4 | 5-7 |
  | ESP | 1-4 | 5-7 |
  | ITA | 1-3 | 4-6 |
  | GER | 1-3 | 4-6 |
  | TUR | 1-2 | 3-6 |

- **Format**: 4 torbalı kura (aynı ülkeden takımlar mümkünse ayrı gruplarda) → 4 grup, çift devre (5-15. haftalar) → ilk 2 çeyrek finale çıkar; grup birincisi, başka gruptan bir grup ikincisiyle eşleşir. Çeyrek ve yarı final iki maç (beraberlikte penaltı), final tarafsız sahada tek maç (37. hafta).
- **Hafta içi maç**: Avrupa maçı haftanın lig/kupa maçından önce oynanır. Aynı hafta iki maç olduğu için kondisyon ve rotasyon önem kazanır; hafta ortasında kısmi toparlanma olur. Avrupa'da görülen kart cezaları lige taşınmaz, sakatlıklar taşınır.
- **Gelir**: katılım payı, galibiyet ve beraberlik primi, tur primleri, şampiyonluk primi ve Avrupa gecesi bilet geliri. Tutarlar gerçek UEFA dağıtımına yakın, ama kesin rakamlar değil:

  | Kalem | Şampiyonlar Ligi | Avrupa Ligi |
  |---|---|---|
  | Katılım | €15M | €4,3M |
  | Galibiyet | €2,1M | €0,45M |

  Bu tutarlar Türk kulüpleri için bütçe dengesini değiştirir.
- **Yönetim, taraftar ve itibar**: tur atlamak yönetimin güvenini ve taraftar memnuniyetini artırır. Şampiyonluk itibarı artırır ve kupa sayısına eklenir.

## Basın ve medya
- **Maç öncesi basın toplantısı**: isteğe bağlı, her maç için 1-3 soru. Sorular, cevaplar ve etkileri:

  | Soru | Cevaplar | Etki |
  |---|---|---|
  | **Maçın çerçevesi** (derbi / favori / zor deplasman / dengeli) | Üç puan bizim olacak | Takım morali artar; söz verilmiş olur |
  | | Rakibe saygı | Güvenli; risk yok |
  | | Rakip bizden korksun | Takımın morali daha çok artar, ama rakip de motive olur ve medya baskısı yükselir |
  | **Form** (kötü seri) | Güven / Herkes daha fazlasını vermeli / Sorumluluk bende | "Herkes daha fazlasını vermeli" cevabında karakterli oyuncular toparlanır, diğerlerinin morali bozulur |
  | **Form** (iyi seri) | Zirve iddiası / Maç maç | İddia, sonuç gelmezse medya baskısı olarak geri döner |
  | **Gündemdeki oyuncu** (ayrılmak isteyen, formda olan, formsuz yıldız) | Örneğin "Satılık değil" | Oyuncuyu "satılık değil" dedikten sonra aynı sezon satarsanız taraftar tepki gösterir |

- **Söz kontrolü**: iddialı sözler maç sonucuyla birlikte taraftar ve medya baskısına yansır. Derbilerde etki 1,5 katıdır.
- **Maç sonu sorusu**:
  - Kırmızı kart görüp kazanamadığınızda hakem sorusu gelir. Hakemi eleştirirseniz %40 ihtimalle federasyon para cezası verir ve yönetimin güveni düşer.
  - Mağlubiyetten ve büyük galibiyetlerden sonra da birer soru gelir.
- **Medya baskısı (0-100)**:
  - Artar: mağlubiyetler (büyük kulüp ve derbide daha çok), hedefin gerisinde kalmak, iddialı sözler.
  - Her hafta kendiliğinden ortalamaya geri çekilir.
  - 70'in üzerinde: soğukkanlılığı düşük oyuncuların morali ve yönetimin güveni her hafta aşınır.
- **Basınla ilişki**:
  - Toplantıya katılmak ilişkiyi güçlendirir; maç oynadığınız halde toplantıya katılmamak zayıflatır.
  - İlişki düşükse mağlubiyet sonrası baskı daha hızlı birikir.
- **Manşetler**: derbi, farklı skor, üst üste yenilgi, Avrupa galibiyeti ve iddialı açıklamalar ana ekranda kurgusal gazetelerin manşetlerine dönüşür.

## Rakip analizi ve maç planı
- **Rakip analizi** (maç öncesi): diziliş, son form, beklenen oyun (yapay zekânın talimat kuralından), hat hat güç karşılaştırması, forvet/savunma hızı, iki takımın kondisyonu, kilit oyuncular ve eksikler.
- **Öneriler** yalnızca maç motorunda etkisi olan faktörlere dayanır ve simülasyonla kalibre edildi. Her talimat 4 farklı eşleşmede, eşleşme başına 500 maçla tek tek test edildi:
  - Önde çizgi ve pres güçlüyken iyi.
  - Derin çizgi ve dar oyun zayıfken iyi.
  - Düşük pres her senaryoda zararlı.
  - Tempo etkisi gürültü düzeyinde.
  - Rakibin dizilişinin kanatları zayıfsa geniş oyun önerilir.
  - Kondisyon düşükse pres önerilmez.
  - Öneri olmayan talimatta mevcut ayar korunur.
- **Kalibre planın sonucu**: 8 eşleşmede, eşleşme başına 500 maçta ortalama 1,34 → 1,45 puan/maç. En büyük kazanç zayıf takımın güçlüye karşı derin ve dar oynamasında.
- **Maç planı** (otomatik):
  - "Gerideyken yüklen" (65' ya da 50'den sonra) ve "Öndeyken skoru koru" (75' ya da 60'tan sonra).
  - Maç başına bir kez devreye girer, maçın akışına işaretlenir.
  - Taktik ekranında ve rakip analizinde ayarlanır.

## Görsel arayüz (v20)

Tür konvansiyonları (koyu panel, yan menü, yoğun kadro tablosu, 2B maç görünümü) kullanıldı; hiçbir ticari oyunun arayüzü, logosu veya görselleri kopyalanmadı.

- **Kulüp teması:** seçilen kulübün renkleri (`--club1/--club2`) üst bar, arka plan ışımaları ve hub kartlarına uygulanır; çok açık renkte otomatik takas.
- **Masaüstü (≥1024px):** sol yan menü (ana sekmeler + ikincil ekranlar), 2 sütunlu ekran düzeni, canlı maçta akış sağda, taktikte saha sabit.
- **Kadro tablosu (masaüstü):** 8 renk kodlu özellik ekseni, kondisyon çubuğu, moral, form, maç/gol, değer, sözleşme, durum. Mobilde kart listesi.
- **Oyuncu profili:** 8 eksenli radar (kaleciye özel eksen seti, kadrodaki aynı pozisyon grubu ortalaması kesikli çizgiyle) ve pozisyon haritası.
- **2B maç görünümü:** motorun yalnızca görsel `m.vis` durumu (top tarafı, bölge, olay türü) ile oyuncu dizilimi ve top hareketi; rastgelelik tüketmez, maç sonuçlarını değiştirmez.
- **Portreler:** oyuncu id'sinden türetilen prosedürel, kurgusal SVG yüzler (gerçek kişilere benzetme amacı yok), kulüp renginde forma.
- **Maç öncesi kartı:** iki arma, iç saha/deplasman/tarafsız etiketi.

## Maç sonu analizi ve ana sayfa kartları (v21)

- **Şut haritası:** motor her şutu (tür, sonuç, xG, oyuncu) görsel olarak kaydeder (`m.shots`; rastgelelik tüketmez). Konum şut türüne göre yaklaşık yerleştirilir, kesin koordinat değildir. Gol, kurtarış ve auta/blok ayrı çizilir; yarıçap xG ile orantılıdır.
- **xG akışı:** iki takım için dakikaya göre kümülatif xG, gol işaretleriyle.
- **Ana sayfa:** "Lig durumu" (kendi sıramız çevresi, son 5 form noktaları) ve "Son maçlar" (rakip arması, skor, sonuç rengi).
- **Mobil:** kadro listesinde yaş/form/kondisyon tek satıra sığar.
- **Marka:** oyun adı Champions Manager TR, altında "by Deligoz".

## Menajerlik araçları, maç günü formu, mod paketi (v22)

- **Tutarlılık (gizli, 1–20):** her oyuncuya maç başında gün formu `F ~ N(1, 0.12·(1−(K−1)/25))`, `[0.82, 1.18]` atılır; kondisyon/moral/form çarpanlarının yanına eklenir. Etkisi `CAL.dayF = 0.6` ile ölçeklidir (tam şiddette şampiyon puanı bandın altına iniyordu). Kayıtlı oyuncularda değer yoksa özelliklerden türetilir.
- **Fog of war:** kendi kulüp, kendi lig, kiralık ve **takip listesi** oyuncuları tam görünür; diğerleri aralık (`~9–13`) olarak. Aralık genişliği Analist becerisine göre `max(1, ⌊(24−beceri)/4⌋)`; aralık oyuncu+özellik+beceriden türetilir, ekran yenilense de titremez. Kulüp dışı oyuncuda radar/pozisyon uyumu/potansiyel gizlenir.
- **Fiyat:** kullanıcıya satılan oyuncunun istenen bedeli kulüp itibarına bağlıdır (`(0.55+0.008·itibar)/1.07`, 0.82–1.2): küçük kulübün oyuncusu daha ucuz (gizli cevher avı). Yapay zekâ–yapay zekâ ticareti etkilenmez (denge bandı korunur).
- **Pratik araçlar:** oyuncu karşılaştırma ekranı (radar + özellik farkları), kişisel oyuncu notu, ≥8 hafta sakatlıkta ameliyat kararı (süre ×0.6, %12 komplikasyon).
- **Maç günü:** spiker havuzu `{text, tags}` + bağlam etiketleri (`opener`, `equalizer`, `lead`, `winner`, `late`, `hattrick`), son 12 olayda tekrar önleme, öncelik seviyesi (gol/penaltı/kırmızı kritik: renkli şerit, 1 sn duraksama, ses). `CM.setCommentary(pool)` ile dışarıdan genişletilir. Son 5 dakika baskı çubuğu ve rakip baskı uyarısı. WebAudio ses efektleri (kapatılabilir).
- **Özellik renkleri:** 1–9 gri, 10–14 sarı-beyaz, 15–17 turuncu, 18–20 kırmızı-altın.
- **Mod paketi (Mod paketi ekranı):** dünya JSON olarak dışa aktarılır; harici editörle düzenlenip içe aktarılınca kulüp (ad, kısa ad, renk, itibar, bütçe, diziliş) ve oyuncu (ad, yaş, mevki, özellikler, PA, tutarlılık, sözleşme) kayıtları id ile güncellenir. Yeni kulüp/oyuncu ekleme ve SQLite desteği yok.
- **Olay oranları (tests/events_check.js):** penaltı/maç ~0.30, penaltı dönüşümü ~%76, oyun içi sakatlık ~0.22/maç. **Güçlü-zayıf (tests/strong_weak.js):** ligin ilk 3'ü son 3'e karşı %66–77 galibiyet. **tests/spec_check.js:** şartname formüllerinin birebir referans simülasyonu (kendi sabitleriyle eşit takımlarda ~1.2 gol, 4.7 şut/takım; güçlü %85–88 → hedeflerin dışında; kalibrasyon gerektirir).

## Masaüstü menüsü ve canlı maç sekmeleri (v23)

- **Sol menü (≥1024px):** tarih, büyük "Maça git / Haftayı geç / Sezonu bitir" (Devam Et) butonu ve bekleyen teklif/kura için yanıp sönen "yeni mesaj" uyarısı.
- **Canlı maç (mobil):** sekmeler Maç özeti | İstatistikler | Aksiyon bölgeleri | Taktik; saha, skor ve baskı çubuğu hep görünür, maç duraklatılmadan geçilir. Masaüstünde sekme yok, hepsi birlikte görünür.

## Topsuz diziliş — WIBWOB (v24)

Rakip atak yaparken oyuncuların savunma fazındaki mevkisi ayrı seçilir (Taktik ekranı ve maç içi taktik penceresi; sahada turkuaz oklar).

| Seçenek | Yer değiştirme | Etki |
|---|---|---|
| Aynı | – | Önceki davranış (bit-bit aynı sonuç) |
| Kompakt blok | AMR/AML/AMC → MR/ML/MC | Savunma +%9, hücum −%1 −geçiş cezası |
| 5'li blok | + DM → DC | Savunma +%12, orta saha −%3, hücum −%2 −geçiş cezası, baskı kazanımı −%10 |
| Yüksek baskı | DM → MC, MR/ML → AMR/AML | Savunma −%9, hücum +%4, orta saha +%3, baskı kazanımı +%60 |

**Sömürü önlemleri:** yer değiştiren oyuncu %15 fazla yorulur; yer değiştiren başına hücum gücü −%1.5 (en çok −%6); oyuncunun mevkideki uyumu ve karar/pozisyon alma becerisi savunma katkısını ölçekler; seçim taktik karmaşıklığına +1.5 ekler (Taktiksel Etkinlik sınırı aşılırsa mevcut ceza devreye girer). Savunma çarpanı `CAL.wobK = 1.6` ile ölçeklenir.

**Deney (tests/wob_check.js, 1000+ maç, aynı iki takım):** etkiler küçük ve duruma bağlıdır; hiçbir seçenek her rakibe karşı üstün değildir. Örn. Samsunspor 4-3-3, Galatasaray'a karşı kompakt blok xG farkı −1.38 → −1.23; Göztepe'ye karşı +0.32 → +0.37; yüksek baskı güçlü rakibe karşı kazanç sağlamaz.

**Yapay zekâ:** `CAL.aiWob = 0` (varsayılan) — yapay zekâ topsuz diziliş kullanmaz. Denemede (`aiWob 0.4`) 0-0 oranını ve beraberlikleri gerçek bandın üstüne çıkardı, şampiyon puanını düşürdü.

## v25 — 5×5 ızgara ↔ koşu okları, yapay zekâ WIBWOB kalibrasyonu
- **Izgara:** her slotun sanal hücresi var (`GRID`, sütun 0–4 × satır 0–4; satır 0 = rakip kale). Ok hücreyi kaydırır (`cellOf`): ileri koşu −1 satır, serbest −0.5, çizgiye aç −0.5, içe kat sütunu merkeze, geriye düş +1. Bölge katkısı hücre satırının profilinden (`ROWP`) türer; çarpan `gridMul`, ağırlık `CAL.gridK` (0.3). Ok yoksa çarpan 1 (yapay zekâ maçları bit-bit aynı).
- **Topsuz diziliş ile birleşme:** topsuz fazda hücre = WIBWOB'un kaydırdığı mevki + okun "çıkış" kayması (ileri koşan oyuncu geri dönemez → savunma katkısı düşer).
- **Kanat/merkez eğilimi:** `s.wideF` oklardan (çizgiye aç ↑, içe kat ↓) gelir, kanat atağı olasılığını ±%15 içinde ölçekler.
- **Taktik tahtası:** soluk 5×5 ızgara; oklu oyuncunun topla hücresi turuncu, WIBWOB hücresi turkuaz.
- **Deney:** `node tests/grid_check.js` (Samsunspor 4-3-3, 500 maç): hiçbir ok/WOB birleşimi baskın değil (puan/maç 1.52–1.63; gürültü ≈ ±0.07).
- **Yapay zekâ WIBWOB kalibrasyonu:** `node tests/aiwob_sweep.js <aiWob> <seed,..> [comp,back5,press]`. 4 sezon × 4 seed: aiWob 0.1–0.25 ve olasılık kombinasyonları şampiyon puanını bandın altına (2.24–2.29), 0-0 oranını üstüne (7.3–7.7) iter; yani **bandı koruyan bir değer bulunamadı**. Varsayılan `CAL.aiWob = 0` (kapalı) kaldı; `AI_WOB_P` ve `CAL.aiWobP` ile ayarlanabilir. Taban çizgisi bile bazı seed'lerde sınırda (seed 21/33), yani ölçüm gürültüsü ≈ bir band kenarı.

## v26 — AI-WIBWOB açıldı, scout seviyeleri, tatil
- **AI-WIBWOB (varsayılan açık):** `CAL.aiWob = 0.25`, `AI_WOB_P = {comp .1, back5 0, press .4}`, `CAL.chance 0.72 → 0.725`. Araç: `node tests/aiwob_sweep.js <aiWob> <seed,..> <comp,back5,press> <sezon> '{"chance":..}'`. Taramalar (4 sezon × seed 7/11/21/33, bant dışı sayısı toplamı): baz (kapalı) 4; comp/back5 ağırlıklı kullanım ≥9 (0-0 ↑, şampiyon puanı ↓); chance 0.75–0.78 şutu/golü bandın üstüne çıkardı; **seçilen ayar 7** (kalan sapmalar bant kenarında: şut/maç 25.9 [≤25.7], şampiyon puanı 2.27–2.30 [≥2.30], 0-0 %7.6). Yani bant tam korunmuyor; kapatmak için `CAL.aiWob = 0`. Güven: orta (tek koşu/seed, ölçüm gürültüsü bant genişliğinde).
- **Izgara ağırlığı (`gridK`) duyarlılık:** gerçek maç verisinde (football-data.co.uk) pozisyon/koşu verisi yok, bu yüzden gerçek veriyle sınanamaz. Bunun yerine k=0/0.3/0.6 karşılaştırıldı (800 maç): k=0'da oklar bedavaydı (puan +0.0–0.1); k≥0.3'te ileri koşu/çizgiye aç ile 5'li blok/yüksek baskı birleşimleri bedel öder (puan 1.43–1.50 vs 1.57 baz). 0.3 korundu. Güven: düşük (kalibrasyon hedefi yok).
- **Scout seviyeleri:** `orderScout(pid, lvl)`; 1 = kısa gözlem (3–5 gün ≈ 1 hf, aralık yarıya iner, 20 bin), 2 = tam rapor (14 gün ≈ 2 hf, kesin değerler, 70 bin; Analist ≥15 ise 1 hf). Eşzamanlı kapasite `1+⌊Analist/6⌋`. Takip listesi artık yalnızca dar aralık verir (kesin değil). Rapor hazır olunca haber düşer. Bilgi seviyeleri: 1 / 1.5 / 2.
- **Tatil:** `vacation(hafta)`; yardımcı antrenör kadroyu seçer, otomatik değişiklik yapar, transfer/teklif cevabı yok, taktik uyumu cezası (≈%0.5–%4.5 güç, yardımcı kalitesine göre). Üst üste 3 yenilgi veya 5 sakatta geri çağırır. Hub ve yan menüden erişilir, rapor ekranı var.

## v27 — ince ayar, bildirimler, masaüstü canlı maç
- **Kalibrasyon:** `chance 0.725 → 0.715`, `goal 1.56 → 1.58` (aiWob 0.25 açık). Seed 7/11/21/33 + yeni 42/77: bant dışı 3,1,1,2 ve 2,1 (önceki ayarda 2,2,2,1). Şut ve şampiyon puanı genelde bantta; kalan sapmalar çoğunlukla SS/maç, sıra kalıcılığı ve hoca-puanı r (baz ayarda da görülen gürültü metrikleri). 0-0 seed 42'de %7.4 (bant ≤7.1). Güven: orta.
- **Mesajlar:** `userAlerts()` teklif, kura, sakatlık, sözleşme bitişi (28. haftadan sonra), hazır gözlem raporu. Sayaç sidebar'da; tıklayınca Mesajlar ekranı açılır, görülen bildirimler silinir (teklif/kura çözülene dek kalır).
- **Masaüstü canlı maç:** 2. sütun artık canlı anlatım (saha yüksekliğinde, kaydırmalı) + altında istatistikler; bölgeler ve taktik 1. sütunda.

## v27.1
- Mod paketi dışa aktarımı artifact'ta `downloads` yeteneğiyle kaydedilir (`window.claude.use('downloads')`); yoksa klasik indirme bağlantısına döner.
- Test: tatil, Avrupa/kupa haftaları dahil 3 seed'de tüm sezonu yardımcı antrenörle oynatır.

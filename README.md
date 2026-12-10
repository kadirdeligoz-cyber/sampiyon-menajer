# Şampiyon Menajer 26-27 — MVP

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

### Denge testi
Ana menüde ya da oyun içi menüde **Denge testi** bulunur. Test 1-3 sezonu ayrı bir dünyada tek tuşla otomatik oynatır. Mevcut kariyer yedeklenir ve test bitince ya da durdurulunca geri yüklenir; test sırasında kayıt yapılmaz. Kullanıcı kulübü otomatik pilottadır: kadroyu otomatik seçer ve kilit oyuncuların sözleşmesini uzatır.

| Ölçüt | Hedef | Ölçülen (2-3 sezon, 3 tohum) |
|---|---|---|
| Gol/maç | 2,5–2,95 | 2,71–2,80 |
| Ev sahibi galibiyeti % | 42–48 | 45–47 |
| Beraberlik % | 22–29 | 23–25 |
| Uzaktan şut payı % | 20–38 | 21 |
| Uzaktan gol payı % | 5–14 | 6 |
| VAR iptali / 100 maç | 2–15 | ~11 |
| Spearman (beklenen ↔ gerçek sıra) | 0,60–0,88 | 0,75–0,83 |
| Hoca puanı ↔ beklenti üstü (r) | 0,02–0,35 | −0,02 … 0,27 (gürültülü) |

Hedef aralıklar Avrupa liglerinin uzun dönem ortalamalarına göre yaklaşıktır (tahmini).

Bu turda ayarlanan katsayılar:

| Katsayı | Önce | Sonra |
|---|---|---|
| Ev sahibi avantajı | 1,04 | 1,075 |
| TE çarpanı | 0,0012 | 0,002 |
| Yapay zekâ hoca etkisi (puan başına) | 0,0022 | 0,0035 |
| Uzaktan şut tabanı | 0,07 | 0,20 |

**Kontrollü deneyler** (`tests/balance.js`): Samsunspor (4-3-3) ile Göztepe karşılaşır, maçlar iç saha ve deplasman olarak dönüşümlü oynanır. Tablodaki fark maç başı puandır; parantez içinde xG farkı verilir. Puan farkının standart hatası ≈ ±0,04'tür; bu yüzden puan farkları %95 güvenle ±0,07 içinde gürültüdür ve xG farkı daha güvenilir göstergedir.

| Karşılaştırma | Fark |
|---|---|
| Hoca 18 vs 5 | +0,08 (+0,13) |
| Taktiksel etkinlik 95 vs 25 | +0,07 (+0,11) |
| Arkaya koşu, rakip çizgisi önde | +0,03 (+0,07) |
| Arkaya koşu, rakip derin | +0,06 (0,00) |
| Uzaktan sık, rakip derin | +0,07 (+0,09) |
| Uzaktan sık, rakip normal | +0,05 (+0,01) |

Sonuç: xG'ye göre arkaya koşu yalnız önde savunma çizgisine, sık uzaktan şut yalnız derin bloka karşı kazanç sağlar; hiçbir talimat her rakibe karşı baskın değildir.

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

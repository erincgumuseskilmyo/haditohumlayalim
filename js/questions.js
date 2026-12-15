// questions.js
// Klinik vaka veritabanı — Bugün Tohumlanır mı? simülasyonu
//
// Her vaka şu yapıdadır:
//   animalNo    -> Hayvan numarası (vaka kartı başlığında gösterilir)
//   difficulty  -> 1 (kolay) / 2 (orta) / 3 (zor)
//   vitals      -> Irk, Laktasyon, Doğum Sonrası Gün, İştah, Süt Verimi,
//                  Dış Kızgınlık Belirtileri, İç Kızgınlık Belirtileri
//   correct     -> doğru karar
//   explanation -> klinik gerekçe
//
// correct değerleri:
//   "today"   -> Bugün Tohumla
//   "wait12"  -> 12 Saat Bekle
//   "monitor" -> Takip Et/Tedavi Et      (hasta hayvanlar ve ovaryum kistli hayvanlar için)
//   "noAI"    -> Tohumlama Yapma
//
// Not: "Dış Kızgınlık Belirtileri" gözle ve elle muayenede (davranış, vulva,
// dışarıdan görülen akıntı) saptanan bulguları; "İç Kızgınlık Belirtileri" ise
// rektal palpasyon / vajinal muayenede saptanan bulguları (uterus tonusu,
// serviks, ovaryum, folikül/kist gelişimi) ifade eder.

const DECISIONS = {
  today: "Bugün Tohumla",
  wait12: "12 Saat Bekle",
  monitor: "Takip Et/Tedavi Et",
  noAI: "Tohumlama Yapma",
};

const questions = [
  {
    id: 1,
    difficulty: 1,
    animalNo: "TR-0452",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "2. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "62 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "32 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Belirgin huzursuzluk, sık böğürme. Diğer inekleri atlıyor ve atlanmaya izin verip hareketsiz duruyor (durma refleksi). Vulvada hafif ödem ve kızarıklık; kuyruk çevresinde berrak, uzayan, yumurta akı kıvamında bol mukus akıntısı.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Rektal muayenede uterus tonusu belirgin şekilde artmış, serviks gevşek ve hafif açık. Sağ ovaryumda olgun, gerginlik gösteren büyük bir folikül palpe ediliyor.",
      },
    ],
    correct: "today",
    explanation:
      "Dış ve iç muayene bulguları birbiriyle tam uyumludur: durma refleksi, bol berrak mukus, artmış uterus tonusu ve olgun bir folikül aynı anda mevcuttur. Bu, klasik ve net bir östrus tablosudur. Ovulasyon, durma refleksinin başlangıcından yaklaşık 24-32 saat sonra gerçekleştiğinden, bu belirtiler görüldüğü gün tohumlama yapılması önerilir.",
  },
  {
    id: 2,
    difficulty: 1,
    animalNo: "TR-0388",
    vitals: [
      { label: "Irk", value: "Simental" },
      { label: "Laktasyon", value: "1. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "58 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "24 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Ara sıra huzursuz, diğer inekleri kokluyor ancak henüz durma refleksi göstermiyor. Vulvada hafif kızarıklık; az miktarda ince kıvamlı berrak mukus akıntısı.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Uterus tonusunda hafif bir artış başlamış ancak henüz zirve düzeyde değil. Sol ovaryumda orta boyda, henüz olgunlaşmamış bir folikül gelişmekte.",
      },
    ],
    correct: "wait12",
    explanation:
      "Bulgular kızgınlığın erken evresine işaret etmektedir: mukus miktarı sınırlı, durma refleksi henüz yok ve iç muayenede folikül olgunlaşma sürecinin başındadır. Bu tabloda tohumlamak için erkendir; 12 saat içinde tekrar değerlendirme yapılarak durma refleksinin yerleşip yerleşmediği ve folikülün olgunlaşma düzeyi kontrol edilmelidir.",
  },
  {
    id: 3,
    difficulty: 1,
    animalNo: "TR-0511",
    vitals: [
      { label: "Irk", value: "Montofon" },
      { label: "Laktasyon", value: "3. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "130 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "26 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Doğumdan bu yana hiçbir kızgınlık belirtisi kaydedilmemiş; hayvan sürekli sakin, hiç huzursuzluk, mukus akıntısı ya da durma refleksi gözlenmemiş (uzun süreli sessizlik).",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Rektal muayenede sol ovaryumda 3 cm çapında, ince duvarlı, yumuşak ve dalgalanma hissi veren tek bir kistik yapı palpe edildi. Korpus luteum yok, uterus tonusu düşük.",
      },
    ],
    correct: "monitor",
    explanation:
      "Doğumdan bu yana uzun süredir hiçbir kızgınlık belirtisinin görülmemesi ve iç muayenede korpus luteum bulunmadan saptanan büyük, ince duvarlı kistik yapı, foliküler ovaryum kisti (kistik ovaryum hastalığı) ile uyumludur. Bu durumda ne tohumlama yapılabilir ne de basitçe 'belirti yok' denilip geçilebilir; hayvan veteriner hekim tarafından hormonal tedaviye alınmalı ve siklusun düzelip düzelmediği takip edilmelidir.",
  },
  {
    id: 4,
    difficulty: 1,
    animalNo: "TR-0297",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "2. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "70 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "30 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value: "Herhangi bir kızgınlık davranışı gözlenmiyor; sakin, sürü rutinine tam uyumlu. Mukus akıntısı yok.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Rektal muayenede uterus tonusu düşük ve gevşek. Ovaryumlarda aktif bir folikül veya belirgin bir korpus luteum saptanmadı; siklus dışı sakin bir görünüm mevcut, kistik bir yapı yok.",
      },
    ],
    correct: "noAI",
    explanation:
      "Bu inekte kızgınlığa işaret eden hiçbir dış ya da iç bulgu yoktur ve ovaryumlarda kistik bir yapı da saptanmamıştır: davranış değişikliği, mukus akıntısı, uterus tonusunda artış veya aktif folikül gelişimi gözlenmemiştir. Kızgınlık belirtisi olmayan bir hayvanın tohumlanması gebelik şansını artırmaz, aksine kaynak israfına yol açar. Bu inek düzenli kızgınlık takibi programına alınmalıdır.",
  },
  {
    id: 5,
    difficulty: 1,
    animalNo: "TR-0605",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "3. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "80 gün" },
      { label: "İştah", value: "Azalmış" },
      { label: "Süt Verimi", value: "18 L/gün (belirgin düşüş)" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Huzursuz, bazı inekleri atlamaya çalışıyor; ancak genel durumu durgun ve isteksiz. Az miktarda berrak mukus var.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Rektal muayenede vücut sıcaklığı 40.1°C ölçüldü (ateşli). Uterus tonusu belirsiz; tablo, östrustan çok sistemik bir hastalıkla örtüşüyor.",
      },
    ],
    correct: "monitor",
    explanation:
      "Kızgınlığa benzer davranışlar görülse de rektal muayenede saptanan 40.1°C ateş, iştah kaybı ve süt veriminde ani düşüş sistemik bir hastalığa (örn. akut enfeksiyon, mastitis, metritis) işaret etmektedir. Ateşli ve hasta bir hayvan tohumlanamaz; hayvan veteriner hekim tarafından tedaviye alınmalı, iyileşme süreci ve sonraki siklusu yakından takip edilmelidir.",
  },
  {
    id: 6,
    difficulty: 1,
    animalNo: "TR-0839",
    vitals: [
      { label: "Irk", value: "Simental" },
      { label: "Laktasyon", value: "2. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "68 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "25 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Hafif huzursuzluk, ara sıra diğer inekleri kokluyor; henüz durma refleksi tam yerleşmemiş. Mukus miktarı artmaya başlamış, berrak kıvamda.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Uterus tonusu artmakta, serviks hafifçe gevşemeye başlamış. Sağ ovaryumda gelişmekte olan orta-büyük boyda bir folikül palpe ediliyor, henüz tam olgun değil.",
      },
    ],
    correct: "wait12",
    explanation:
      "Hem dış hem iç bulgular kızgınlığın ilerlemekte olduğunu ancak zirveye henüz ulaşmadığını göstermektedir: durma refleksi tam yerleşmemiş ve folikül olgunlaşmasını tamamlamamıştır. 12 saat içinde tekrar değerlendirme yapılıp durma refleksi ve folikül olgunluğu doğrulandığında tohumlama planlanmalıdır.",
  },
  {
    id: 7,
    difficulty: 1,
    animalNo: "TR-0721",
    vitals: [
      { label: "Irk", value: "Jersey" },
      { label: "Laktasyon", value: "1. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "66 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "21 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Diğer inekleri sürekli atlıyor, atlanmaya izin verip hareketsiz duruyor (durma refleksi net). Sık böğürme; vulvada belirgin ödem ve bol, berrak, uzayan mukus akıntısı.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value: "Uterus tonusu belirgin şekilde artmış, serviks açık. Ovaryumda büyük, gerginlik gösteren olgun bir folikül palpe ediliyor.",
      },
    ],
    correct: "today",
    explanation:
      "Bu vaka da dış ve iç muayenede birbirini doğrulayan güçlü ve tipik bir östrus tablosu sunmaktadır: net durma refleksi, bol mukus, artmış uterus tonusu ve olgun folikül. Sağlık durumu normal olduğundan bu inek bugün tohumlanmalıdır.",
  },
  {
    id: 8,
    difficulty: 2,
    animalNo: "TR-0812",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "3. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "78 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "42 L/gün (çok yüksek verim)" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Çok yüksek aktivite, sürekli hareket halinde; diğer inekleri atlıyor ve durma refleksi açıkça gözleniyor. Bol, berrak, uzayan mukus akıntısı mevcut.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value: "Uterus tonusu güçlü, serviks açık; ovaryumda büyük ve olgun bir folikül net şekilde palpe ediliyor. Genel sağlık durumu iyi.",
      },
    ],
    correct: "today",
    explanation:
      "Yüksek süt verimi negatif enerji dengesi ve östrus şiddetinde azalma riskini artıran bir faktör olsa da, bu vakada durma refleksi, bol mukus ve iç muayenede doğrulanan olgun folikül ile güçlü ve net bir klinik tablo mevcuttur. Yüksek verim tek başına tohumlamayı engelleyen bir neden değildir; klinik bulgular net olduğu için bugün tohumlama yapılmalıdır.",
  },
  {
    id: 9,
    difficulty: 2,
    animalNo: "TR-1502",
    vitals: [
      { label: "Irk", value: "Holstein Düve" },
      { label: "Laktasyon", value: "Laktasyon yok (henüz doğurmamış düve)" },
      { label: "Doğum Sonrası Gün", value: "Uygulanamaz — 13 aylık düve" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "Uygulanamaz (düve, henüz laktasyonda değil)" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Belirgin huzursuzluk, diğer düveleri atlıyor ve atlanmaya izin verip hareketsiz duruyor (durma refleksi net). Vulvada hafif ödem, berrak mukus akıntısı mevcut.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Uterus tonusu artmış, ovaryumda olgun bir folikül palpe ediliyor — klinik olarak tipik bir östrus tablosu. Ancak canlı ağırlık ve vücut gelişimi yaşına göre yetersiz.",
      },
    ],
    correct: "noAI",
    explanation:
      "Kızgınlık bulguları (durma refleksi, mukus, olgun folikül) klinik olarak tamamen tipik olsa da bu hayvan henüz 13 aylık, yani sığır yetiştiriciliğinde önerilen tohumlama yaşının (genellikle 15 ay ve üzeri, yeterli canlı ağırlığa ulaşmış düveler) altındadır. Çok erken yaşta ve düşük vücut ağırlığında tohumlanan düvelerde güç doğum (distosi), büyüme geriliği ve ileriki laktasyonlarda verim kaybı riski artar. Bu düve tohumlanmamalı; hedef canlı ağırlığa ve en az 15 aylık yaşa ulaşana kadar büyüme takibi yapılmalıdır.",
  },
  {
    id: 10,
    difficulty: 2,
    animalNo: "TR-1077",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "3. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "90 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "31 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Son 3 haftadır neredeyse her gün diğer inekleri atlıyor, sürekli huzursuz ve sık böğürüyor; ancak hiçbir zaman kendisi durma refleksi göstermiyor. Kuyruk kökü belirgin şekilde kalkık, davranışları erkeksi bir görünüm kazanmış.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Rektal muayenede sağ ovaryumda 2.8 cm çapında, kalın duvarlı kistik bir yapı palpe edildi. Uterus tonusu belirgin şekilde azalmış, gevşek.",
      },
    ],
    correct: "monitor",
    explanation:
      "Haftalarca süren sürekli atlama davranışı, hiç durma refleksi göstermeme, kalkık kuyruk kökü ve erkeksi görünüm; kalın duvarlı ovaryum kisti ile birlikte klasik nimfomani (kistik ovaryum hastalığı) tablosudur. Bu hayvan tohumlanamaz çünkü gerçek bir östrus döngüsünde değildir; veteriner hekim tarafından hormonal tedaviye alınmalı ve siklusun normale dönüp dönmediği yakından takip edilmelidir.",
  },
  {
    id: 11,
    difficulty: 2,
    animalNo: "TR-1021",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "4. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "80 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "36 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value: "Gözle takip edilen davranışlar zayıf; sessiz kızgınlık şüphesi. Çok az miktarda berrak mukus.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value: "Uterus tonusunda hafif bir artış var. Ovaryumda orta boyda gelişmekte olan bir folikül palpe ediliyor, henüz olgunlaşmamış.",
      },
    ],
    correct: "wait12",
    explanation:
      "Yüksek verimli ineklerde sessiz kızgınlık (dışarıdan zayıf davranışsal belirtiler) sık görülür. İç muayenede uterus tonusunun artmakta olması ve gelişmekte olan bir folikülün varlığı, östrusun başladığına ancak henüz zirve yapmadığına işaret eder. 12 saat sonra tekrar değerlendirilip folikül olgunluğu doğrulandığında tohumlama yapılmalıdır.",
  },
  {
    id: 12,
    difficulty: 2,
    animalNo: "TR-1108",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "3. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "58 gün" },
      {
        label: "İştah",
        value: "Azalmış; hayvan zayıflamış ve durgun (kritik derecede düşük vücut kondisyonu, aşırı zayıf görünüm)",
      },
      { label: "Süt Verimi", value: "38 L/gün (çok yüksek, ağır negatif enerji dengesi riski)" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value: "Durma refleksi net şekilde gözlendi, diğer inekleri atlıyor; berrak mukus mevcut.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value: "Uterus tonusu artmış, ovaryumda olgun bir folikül palpe ediliyor; klinik olarak tipik östrus bulguları mevcut.",
      },
    ],
    correct: "noAI",
    explanation:
      "Dış ve iç muayene tipik bir östrusu doğrulasa da, hayvanın kritik derecede düşük vücut kondisyonu ciddi bir negatif enerji dengesi işaretidir. Böylesine ağır bir kondisyon kaybında oosit kalitesi ve embriyo tutunma şansı çok düşüktür, üstelik hayvanın genel sağlığı risktedir. Öncelik beslenme müdahalesi olmalı; bu siklusta tohumlama önerilmez.",
  },
  {
    id: 13,
    difficulty: 2,
    animalNo: "TR-1150",
    vitals: [
      { label: "Irk", value: "Montofon" },
      { label: "Laktasyon", value: "2. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "100 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "28 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value: "Orta düzey huzursuzluk, ara sıra diğer inekleri kokluyor; durma refleksi henüz kısa süreli ve tutarsız.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value: "Uterus tonusu artmakta; ovaryumda orta-büyük boyda bir folikül gelişmekte, henüz maksimum boyutuna ulaşmamış.",
      },
    ],
    correct: "wait12",
    explanation:
      "Kızgınlık süreci ilerlemekte ancak henüz zirve noktasında değildir: durma refleksi kısa süreli ve tutarsız, folikül de maksimum boyutuna ulaşmamıştır. 12 saat içinde tekrar değerlendirme yapılarak durma refleksinin kalıcı hale gelip gelmediği kontrol edilmelidir.",
  },
  {
    id: 14,
    difficulty: 2,
    animalNo: "TR-1204",
    vitals: [
      { label: "Irk", value: "Montofon" },
      { label: "Laktasyon", value: "2. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "95 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "28 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Önceki tohumlamadan tam 21 gün sonra tipik kızgınlık belirtileri tekrar ortaya çıktı: durma refleksi net, bol berrak mukus, sık böğürme.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value: "Uterus tonusu güçlü, serviks açık; ovaryumda büyük, olgun bir folikül palpe ediliyor.",
      },
    ],
    correct: "today",
    explanation:
      "Önceki tohumlamadan tam 21 gün sonra (bir östrus siklusu süresi) tipik ve güçlü kızgınlık belirtilerinin tekrar ortaya çıkması, ineğin gebe kalmadığını ve normal siklusuna döndüğünü gösterir. Durma refleksi ve iç muayenedeki olgun folikül ile doğrulanan bu tabloda, ineğin tekrar tohumlanması uygundur; bugün tohumlama yapılmalıdır.",
  },
  {
    id: 15,
    difficulty: 3,
    animalNo: "TR-1266",
    vitals: [
      { label: "Irk", value: "Jersey" },
      { label: "Laktasyon", value: "2. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "65 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "21 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value: "Ara sıra huzursuz; kuyruk çevresinde bulanık, kötü kokulu bir akıntı fark ediliyor.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Vajinal muayenede koyu kıvamlı, pürülan (irinli) ve kötü kokulu akıntı saptandı; uterus duvarında kalınlaşma ve hassasiyet mevcut — aktif enfeksiyon bulgusu.",
      },
    ],
    correct: "monitor",
    explanation:
      "Pürülan (irinli) ve kötü kokulu akıntı ile uterus duvarındaki kalınlaşma ve hassasiyet, östrus mukusu değil endometritis (rahim iç zarı enfeksiyonu) bulgusudur. Bu tabloda görülen huzursuzluk kızgınlıktan değil enfeksiyondan kaynaklanıyor olabilir. Hasta bir hayvan tohumlanamaz; öncelik tedavi olmalı ve iyileşme süreci veteriner hekim tarafından yakından takip edilmelidir.",
  },
  {
    id: 16,
    difficulty: 3,
    animalNo: "TR-1310",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "3. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "115 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "27 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Bugün diğer inekleri birkaç kez atladığı gözlendi; ancak kendisi hiçbir zaman durma refleksi göstermedi, atlanmaya izin vermiyor. (Not: Bu inekte yaklaşık 6 hafta önce yapılan gebelik muayenesinden bu yana yeniden değerlendirme yapılmamış.)",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Rektal muayenede uterus büyüklüğü ve tonusu net bir gebelik ya da net bir östrus tablosuyla tam örtüşmüyor; ovaryumlarda sınırları belirsiz, küçük düzensiz yapılar palpe ediliyor.",
      },
    ],
    correct: "monitor",
    explanation:
      "Sadece atlama davranışı gösterip hiç durma refleksi göstermeyen inekler gerçek standing heat döneminde değildir; bu davranış kalıbı sıklıkla kistik ovaryum hastalığı veya hormonal dengesizlikle ilişkilidir. Üstelik son gebelik muayenesinin üzerinden haftalar geçmiş olması, güncel gebelik durumunun kesin olmadığı anlamına gelir — gebe bir hayvanın tohumlanması ciddi bir hatadır. Bu belirsiz ve riskli tabloda tohumlama yapılmamalı; hayvan veteriner hekim tarafından hem gebelik durumu hem de ovaryum yapısı açısından yeniden muayene edilip takibe alınmalıdır.",
  },
  {
    id: 17,
    difficulty: 3,
    animalNo: "TR-1345",
    vitals: [
      { label: "Irk", value: "Simental" },
      { label: "Laktasyon", value: "1. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "25 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "24 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Durma refleksi net, diğer inekleri atlıyor, bol berrak mukus akıntısı — tipik ve güçlü bir kızgınlık tablosu.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Uterus involüsyonu tamamlanmamış; uterus hâlâ büyük ve gevşek, serviks kısmen açık kalmış — doğum sonrası erken döneme özgü bulgular.",
      },
    ],
    correct: "noAI",
    explanation:
      "Dış muayenede kızgınlık belirtileri tipik ve güçlü olsa da doğumdan sadece 25 gün geçmiştir; iç muayene de uterusun henüz normal boyutuna dönmediğini (involüsyonun tamamlanmadığını) doğrulamaktadır. Bu süre dolmadan yapılan tohumlamalarda gebe kalma oranı düşük, embriyo kaybı riski yüksektir. Bu, ilk postpartum kızgınlık olabilir; kayıt altına alınıp bir sonraki siklusta (yaklaşık 21 gün sonra) tohumlama planlanmalıdır.",
  },
  {
    id: 18,
    difficulty: 3,
    animalNo: "TR-1402",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "2. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "70 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "31 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value: "Sakin, durma refleksi yok. 2-3 gün önce güçlü kızgınlık belirtileri gözlenmişti, şimdi geçmiş durumda.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Vajinal muayenede hafif kanla karışık mukus saptandı (metöstrus kanaması). Uterus tonusu normale dönmeye başlamış, ovaryumda yeni oluşan bir korpus luteum palpe ediliyor.",
      },
    ],
    correct: "noAI",
    explanation:
      "Hafif kanla karışık akıntı (metöstrus kanaması) ve yeni oluşan korpus luteum, durma refleksinin görüldüğü günden 2-3 gün sonra, ovulasyondan hemen sonra ortaya çıkan normal bir bulgudur. Bu, kızgınlığın yeni başladığının değil, tam tersine kızgınlık penceresinin kapandığının işaretidir. Bu vakada tohumlama penceresi geçmiştir; hayvan bir sonraki siklusta izlenmelidir.",
  },
  {
    id: 19,
    difficulty: 3,
    animalNo: "TR-1421",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "2. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "70 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "29 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Gece saatlerinde huzursuzluk fark edilmiş; sabah muayenesinde durma refleksi hafif ve kısa süreli, tam yerleşmemiş.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Uterus tonusu artmaya başlamış ancak henüz zirve düzeyde değil; ovaryumda gelişmekte olan orta boy bir folikül var, olgun değil.",
      },
    ],
    correct: "wait12",
    explanation:
      "Gece fark edilen huzursuzluk kızgınlığın başladığına işaret etse de, sabah muayenesinde durma refleksi henüz tam yerleşmemiş ve iç muayenede folikül olgunlaşmasını tamamlamamıştır. Bu, sürecin erken evresidir; 20. vakadaki gibi zaten olgunlaşmış bir folikülle karıştırılmamalıdır. 12 saat sonra tekrar değerlendirilip folikül olgunluğu doğrulandığında tohumlama planlanmalıdır.",
  },
  {
    id: 20,
    difficulty: 3,
    animalNo: "TR-1460",
    vitals: [
      { label: "Irk", value: "Holstein" },
      { label: "Laktasyon", value: "2. Laktasyon" },
      { label: "Doğum Sonrası Gün", value: "64 gün" },
      { label: "İştah", value: "Normal" },
      { label: "Süt Verimi", value: "30 L/gün" },
      {
        label: "Dış Kızgınlık Belirtileri",
        value:
          "Gece saat 02:00 civarında durma refleksi net şekilde gözlenmiş; sabah muayenesinde belirtiler hafifliyor ancak mukus akıntısı akşama kadar sürebilecek düzeyde devam ediyor.",
      },
      {
        label: "İç Kızgınlık Belirtileri",
        value:
          "Uterus tonusu güçlü, serviks açık; ovaryumda büyük ve olgun bir folikül net şekilde palpe ediliyor — ovulasyon yakın.",
      },
    ],
    correct: "today",
    explanation:
      "Durma refleksinin gece yarısı (yaklaşık 02:00) başladığı ve iç muayenede olgun bir folikülün doğrulandığı bu vakada, sabah belirtilerin hafiflemesi östrusun bittiği değil ilerlediği anlamına gelir. Sığırcılıkta yaygın kullanılan Sabah-Akşam Kuralı gereği, kızgınlığı sabah tespit edilen ve iç muayenede folikülü olgun bulunan inekler o günün akşamı (yani 'bugün') tohumlanır.",
  },
];

window.DECISIONS = DECISIONS;
window.QUESTIONS_BANK = questions;

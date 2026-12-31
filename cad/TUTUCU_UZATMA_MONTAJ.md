# Tutucu uzatma uçları: baskı, montaj ve açılar

Çizim ikizde denendi, gerçek kolda henüz denenmedi. Yükseklikler kol tabanının durduğu yüzeyden ölçülür.

## 1. Baskı

- `cad/stl/tutucu_uzatma/` içindeki dört STL aynı tablaya, dosyadaki yönde konur (bacaklar yukarı).
- 0,2 mm katman, 4 duvar, destek yok. Tek ayar olsun diye dördü de %100 basılabilir (yaklaşık 25 g).

## 2. Montaj (servo gücü kapalı)

1. Parmağı uzatmanın yuvasına alttan oturt. Bacak aşağı, bacağın düz dik yüzü küpe (içeri) bakar.
2. Oturmuyorsa zorlama; yuvanın kenarını hafif zımparala.
3. Kapağı üstüne koy, 2 adet M3 x 10 ile sık. Vida plastiğe diş açar: yavaş çevir, sıkışınca dur. Kapak ile uç arasında yaklaşık 0,5 mm aralık kalması normaldir.
4. Diğer parmağa aynısını yap.
5. Parmakları elle zorlamadan kontrol et: uç oynamıyor, dişlilere değmiyor.

## 3. Açıları bulma (kalibrasyon paneli)

Kol, zemindeki yerine vidalı olmalı. Önce `hiz 15`. Her konumda `durum` yaz ve çıkan satırı kaydet: yazdığın değil, `durum`daki açı geçerlidir (güvenlik kuralı omuzu değiştirebilir).

| Konum | Tutucunun yeri | Bacakların altı | Tutucu |
|---|---|---|---|
| Bekleme | cebin üstü | en az 85 mm | açık |
| Cep | küpün ortası | yaklaşık 41 mm | açık |
| Tut | aynı | aynı | küpe değince 2-3 derece daha |
| Hazne üstü | haznenin bir köşesinin üstü | en az 85 mm | kapalı |
| Bırak | aynı | yaklaşık 62 mm | kapalı, sonra açık |

1. Bekleme konumunu bul. Güç verince kol 90'lara gider; bu duruşta cepte küp olmasın.
2. Omuz ve dirseği 2-3 derecelik adımlarla değiştirip küpsüz cebe in. Bacaklar cebin kenarlarına değmemeli.
3. Cebe küp koy, tekrar in, tutucuyu 2 derecelik adımlarla kapat. Küp kalkıyorsa o açıyı kaydet.
4. Önce yukarı kaldır, sonra tabanı döndür. Cepteyken taban dönmez.
5. Haznede bırak, aç, yukarı çık, beklemeye dön.

Kurallar:
- Tutucuyu küp yokken tam kapatma: kapaklar tutucu tabanına, uçlar birbirine çarpar.
- İtici çalışırken kol bekleme yüksekliğinde olmalı, yoksa bacaklar küpün yolunu keser.
- Servo vızıldarsa son adımı geri al; geçmezse gücü kes.

## 4. Kaydedilecek satırlar

```text
bekleme    = git ... ... ... ...
cep        = git ... ... ... ...
tut        = git ... ... ... ...
hazne ustu = git ... ... ... ...
birak      = git ... ... ... ...
```

Sıra: taban, omuz, dirsek, tutucu.

## 5. Ölçülenler (30 Aralık 2026)

- Kullanıcının panelden verdiği cep açıları: `git 51 154 55 90`. Tek uzatmayla ve kol vidalanmadan bulundu; kol sabitlenince ve ikinci uzatma takılınca yeniden denenecek.
- Kol vidalanmadan yeri değişirse bu açılar geçersizdir.

"""SQLite katmanı. Şema fabrika_maketi_proje.md Bölüm 11 ile aynıdır."""
import sqlite3
import threading
from datetime import datetime, timedelta

import ayarlar as A

SEMA = """
CREATE TABLE IF NOT EXISTS urun (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  giris_zamani TEXT,
  sonuc TEXT,
  guven REAL,
  raf_no TEXT,
  depolama_zamani TEXT
);
CREATE TABLE IF NOT EXISTS sensor_olcum (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  zaman TEXT,
  kaynak TEXT,
  tip TEXT,
  deger REAL
);
CREATE TABLE IF NOT EXISTS olay (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  zaman TEXT,
  seviye TEXT,
  kaynak TEXT,
  mesaj TEXT
);
CREATE TABLE IF NOT EXISTS kullanici (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ad TEXT UNIQUE,
  sifre_hash TEXT,
  rol TEXT
);
CREATE TABLE IF NOT EXISTS raf (
  raf_no TEXT PRIMARY KEY,
  dolu INTEGER,
  urun_id INTEGER
);
CREATE INDEX IF NOT EXISTS sensor_tip_zaman ON sensor_olcum (tip, zaman);
"""


def simdi():
    return datetime.now().isoformat(timespec="seconds")


class Veritabani:
    """Tek bağlantı + kilit: bütün iş parçacıkları güvenle kullanır."""

    def __init__(self, yol):
        self._kilit = threading.RLock()
        self._b = sqlite3.connect(str(yol), check_same_thread=False)
        self._b.row_factory = sqlite3.Row
        with self._kilit, self._b:
            self._b.execute("PRAGMA journal_mode=WAL")
            self._b.execute("PRAGMA synchronous=NORMAL")
            self._b.executescript(SEMA)
            self._b.executemany("INSERT OR IGNORE INTO raf VALUES (?, 0, NULL)",
                                [(g,) for g in A.HAZNE_GOZLERI])

    def kapat(self):
        with self._kilit:
            self._b.close()

    def _yaz(self, sql, deger=()):
        with self._kilit, self._b:
            return self._b.execute(sql, deger)

    def _oku(self, sql, deger=()):
        with self._kilit:
            return [dict(s) for s in self._b.execute(sql, deger)]

    # --- ürün ---
    def urun_ac(self):
        return self._yaz("INSERT INTO urun (giris_zamani) VALUES (?)", (simdi(),)).lastrowid

    def urun_karar(self, urun_id, sonuc, guven):
        self._yaz("UPDATE urun SET sonuc=?, guven=? WHERE id=?", (sonuc, guven, urun_id))

    def urun_depola(self, urun_id, raf_no):
        with self._kilit, self._b:
            self._b.execute("UPDATE urun SET raf_no=?, depolama_zamani=? WHERE id=?",
                            (raf_no, simdi(), urun_id))
            self._b.execute("UPDATE raf SET dolu=1, urun_id=? WHERE raf_no=?", (urun_id, raf_no))

    def yarim_kalanlari_kapat(self):
        """Sunucu kapalıyken karar almamış ürünler: karar yoksa HATALI."""
        return self._yaz("UPDATE urun SET sonuc='HATALI' WHERE sonuc IS NULL").rowcount

    def son_depolanmamis_ok(self):
        s = self._oku("SELECT id, sonuc, depolama_zamani FROM urun ORDER BY id DESC LIMIT 1")
        return s[0]["id"] if s and s[0]["sonuc"] == "OK" and not s[0]["depolama_zamani"] else None

    def urunler(self, limit):
        return self._oku("SELECT id, giris_zamani, sonuc, guven, raf_no, depolama_zamani "
                         "FROM urun ORDER BY id DESC LIMIT ?", (limit,))

    def ozet(self):
        s = self._oku("SELECT COALESCE(SUM(sonuc='OK'),0) ok, COALESCE(SUM(sonuc='HATALI'),0) hatali, "
                      "COUNT(depolama_zamani) depoda FROM urun")[0]
        toplam = s["ok"] + s["hatali"]
        return {"toplam": toplam, "ok": s["ok"], "hatali": s["hatali"],
                "hatali_oran": round(s["hatali"] / toplam, 4) if toplam else None,
                "depoda": s["depoda"]}

    def hazne(self):
        return self._oku("SELECT r.raf_no, COUNT(u.id) adet FROM raf r "
                         "LEFT JOIN urun u ON u.raf_no = r.raf_no GROUP BY r.raf_no ORDER BY r.raf_no")

    def uretim(self, saat):
        son = datetime.now().replace(minute=0, second=0, microsecond=0)
        baslar = [son - timedelta(hours=i) for i in range(saat - 1, -1, -1)]
        satirlar = {s["dilim"]: s for s in self._oku(
            "SELECT substr(giris_zamani, 1, 13) dilim, SUM(sonuc='OK') ok, SUM(sonuc='HATALI') hatali "
            "FROM urun WHERE giris_zamani >= ? AND sonuc IS NOT NULL GROUP BY dilim",
            (baslar[0].isoformat(timespec="seconds"),))}
        sonuc = []
        for b in baslar:
            s = satirlar.get(b.isoformat(timespec="seconds")[:13], {"ok": 0, "hatali": 0})
            sonuc.append({"saat": b.strftime("%H:%M"), "ok": s["ok"], "hatali": s["hatali"]})
        return sonuc

    # --- sensör ---
    def olcum_ekle(self, kaynak, degerler):
        z = simdi()
        with self._kilit, self._b:
            self._b.executemany(
                "INSERT INTO sensor_olcum (zaman, kaynak, tip, deger) VALUES (?, ?, ?, ?)",
                [(z, kaynak, tip, deger) for tip, deger in degerler.items()])

    def gecmis(self, tip, dakika):
        """En çok GECMIS_AZAMI_NOKTA nokta. Titreşimde tepe, ötekilerde ortalama."""
        bas = (datetime.now() - timedelta(minutes=dakika)).isoformat(timespec="seconds")
        dilim = max(1, -(-dakika * 60 // (A.GECMIS_AZAMI_NOKTA - 1)))
        islev = "MAX" if tip == "titresim" else "AVG"
        satirlar = self._oku(
            f"SELECT MIN(zaman) z, {islev}(deger) d FROM sensor_olcum WHERE tip=? AND zaman>=? "
            "GROUP BY (CAST(strftime('%s', zaman) AS INTEGER) - CAST(strftime('%s', ?) AS INTEGER)) / ? "
            "ORDER BY z LIMIT ?", (tip, bas, bas, dilim, A.GECMIS_AZAMI_NOKTA))
        return [[s["z"], round(s["d"], 4)] for s in satirlar]

    # --- olay ---
    def olay_ekle(self, seviye, kaynak, mesaj):
        z = simdi()
        no = self._yaz("INSERT INTO olay (zaman, seviye, kaynak, mesaj) VALUES (?, ?, ?, ?)",
                       (z, seviye, kaynak, mesaj)).lastrowid
        return {"id": no, "zaman": z, "seviye": seviye, "kaynak": kaynak, "mesaj": mesaj}

    def olaylar(self, limit, seviye=None):
        if seviye:
            return self._oku("SELECT * FROM olay WHERE seviye=? ORDER BY id DESC LIMIT ?", (seviye, limit))
        return self._oku("SELECT * FROM olay ORDER BY id DESC LIMIT ?", (limit,))

    # --- kullanıcı ---
    def kullanici(self, ad):
        s = self._oku("SELECT * FROM kullanici WHERE ad=?", (ad,))
        return s[0] if s else None

    def kullanici_no(self, no):
        s = self._oku("SELECT id, ad, rol FROM kullanici WHERE id=?", (no,))
        return s[0] if s else None

    def kullanici_kaydet(self, ad, sifre_hash, rol):
        self._yaz("INSERT INTO kullanici (ad, sifre_hash, rol) VALUES (?, ?, ?) "
                  "ON CONFLICT(ad) DO UPDATE SET sifre_hash=excluded.sifre_hash, rol=excluded.rol",
                  (ad, sifre_hash, rol))

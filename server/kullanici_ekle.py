"""Kullanıcı ekler ya da şifresini/rolünü değiştirir.

    py server/kullanici_ekle.py <ad> [--rol yonetici|izleyici]
"""
import argparse
import getpass
import sys

from werkzeug.security import generate_password_hash

import ayarlar as A
from veritabani import Veritabani


def main():
    p = argparse.ArgumentParser(description="Panel kullanıcısı ekle ya da güncelle")
    p.add_argument("ad")
    p.add_argument("--rol", choices=("yonetici", "izleyici"), default="yonetici")
    a = p.parse_args()
    ad = a.ad.strip()
    if not ad or len(ad) > A.AZAMI_AD:
        sys.exit(f"Ad 1-{A.AZAMI_AD} karakter olmalı.")
    sifre = getpass.getpass("Şifre (ekranda görünmez): ")
    if len(sifre) < A.EN_KISA_SIFRE:
        sys.exit(f"Şifre en az {A.EN_KISA_SIFRE} karakter olmalı.")
    if sifre != getpass.getpass("Şifre (yeniden): "):
        sys.exit("Şifreler aynı değil.")
    A.VERI_KLASORU.mkdir(parents=True, exist_ok=True)
    vt = Veritabani(A.VERITABANI)
    vt.kullanici_kaydet(ad, generate_password_hash(sifre), a.rol)
    vt.kapat()
    print(f"Kaydedildi: {ad} ({a.rol})")


if __name__ == "__main__":
    main()

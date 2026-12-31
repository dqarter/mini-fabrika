"""Kartların ağ ayarını kurar: firmware/libraries/FabrikaAg/gizli.h dosyasını yazar.

    py server/ag_kur.py

Ağ ekler ya da var olan ağın şifresini değiştirir; önceki ağlar korunur. Şifre ekrana yazılmaz.
Sonra iki kartın kodu yeniden yüklenmelidir.
"""
import getpass
import ipaddress
import os
import re
import sys

import ayarlar as A
from araci import kimlik_hazirla

SSID_AZAMI_BAYT = 32
SIFRE_ENAZ, SIFRE_AZAMI = 8, 63
_METIN = r'"((?:[^"\\\n]|\\.)*)"'
_SATIR = re.compile(r"\{\s*" + r"\s*,\s*".join([_METIN] * 3) + r"\s*\}")


def c_metni(metin):
    """C dizgesi. Türkçe harfler ve özel karakterler sekizlik kaçışla yazılır."""
    return '"' + "".join(chr(b) if 32 <= b < 127 and b not in b'"\\?' else f"\\{b:03o}"
                         for b in metin.encode("utf-8")) + '"'


def c_coz(govde):
    bayt = re.sub(rb"\\([0-7]{3}|.)", lambda m: bytes([int(m[1], 8)]) if len(m[1]) == 3 else m[1],
                  govde.encode("utf-8"))
    return bayt.decode("utf-8")


def aglari_oku(yol):
    try:
        metin = yol.read_text(encoding="utf-8")
    except FileNotFoundError:
        return []
    return [tuple(c_coz(p) for p in m.groups()) for m in _SATIR.finditer(metin.partition("WIFI_NETS[]")[2])]


def ag_ekle(aglar, ad, sifre, ip):
    return [a for a in aglar if a[0] != ad] + [(ad, sifre, ip)]


def gizli_h_yaz(yol, kimlik, aglar):
    satirlar = ",\n".join("  {" + ", ".join(map(c_metni, a)) + "}" for a in aglar)
    metin = ("// py server/ag_kur.py üretir. Şifre içerir: depoya eklenmez, paylaşılmaz.\n"
             "#pragma once\n"
             f"#define MQTT_PORT {A.MQTT_PORT}\n"
             f"#define MQTT_USER {c_metni(kimlik['kullanici'])}\n"
             f"#define MQTT_PASS {c_metni(kimlik['sifre'])}\n"
             "// {ağ adı, ağ şifresi, sunucu IP}; IP boşsa ağ geçidi kullanılır "
             "(Windows mobil etkin nokta: sunucu = ağ geçidi)\n"
             f"static const WifiNet WIFI_NETS[] = {{\n{satirlar}\n}};\n")
    yol.parent.mkdir(parents=True, exist_ok=True)
    gecici = yol.with_name(yol.name + ".yeni")
    gecici.write_text(metin, encoding="utf-8", newline="\n")
    os.replace(gecici, yol)


def ag_hatasi(ad, sifre, ip):
    """Sorun varsa kullanıcıya gösterilecek metin, yoksa None."""
    if not 1 <= len(ad.encode("utf-8")) <= SSID_AZAMI_BAYT:
        return f"Ağ adı 1-{SSID_AZAMI_BAYT} bayt olmalı."
    if sifre and not SIFRE_ENAZ <= len(sifre.encode("utf-8")) <= SIFRE_AZAMI:
        return f"Ağ şifresi {SIFRE_ENAZ}-{SIFRE_AZAMI} karakter olmalı (şifresiz ağda boş)."
    if ip:
        try:
            ipaddress.IPv4Address(ip)
        except ValueError:
            return "IP adresi geçersiz (örnek: 192.168.1.20)."
    return None


def main():
    kimlik = kimlik_hazirla()
    aglar = aglari_oku(A.GIZLI_H)
    if aglar:
        print("Kayıtlı ağlar:", ", ".join(a[0] for a in aglar))
    while True:
        ad = input("Ağ adı (2,4 GHz; bitirmek için boş bırakın): ").strip()
        if not ad:
            break
        sifre = getpass.getpass("Ağ şifresi (ekranda görünmez): ")
        ip = input("Bu bilgisayarın o ağdaki IP adresi (Windows mobil etkin noktada boş bırakın): ").strip()
        hata = ag_hatasi(ad, sifre, ip)
        if hata:
            print(hata)
            continue
        aglar = ag_ekle(aglar, ad, sifre, ip)
    if not aglar:
        sys.exit("Ağ girilmedi, dosya yazılmadı.")
    gizli_h_yaz(A.GIZLI_H, kimlik, aglar)
    print(f"Yazıldı: {A.GIZLI_H}\nŞimdi iki kartın kodunu yeniden yükleyin.")


if __name__ == "__main__":
    main()

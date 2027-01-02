# Life Simulator

Játékos tanulás kisiskolásoknak, böngészőben: számolás, betűk, angol, közlekedés, zene és sok más egy bejárható városban.

**Játék: https://kalnasattila-source.github.io/life-simulator/**

Gépen egérrel és billentyűzettel, telefonon fekvő kijelzőn, érintéssel. A haladást a böngésző őrzi. A közös városba csak az lép be, aki szeretne: ilyenkor a figura helye, a listából választott becenév, az integetés és a közös verseny állása megy el, szöveget nem lehet küldeni. A közös városba belépésekről napló készül (becenév, időpont, telefon, tablet vagy számítógép, ország), ezt csak a játék gazdája látja, és 30 nap után törlődik; valódi nevet és IP-címet nem tárol.

A tanár és a szereplők hangját gép készítette: a [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) hangmodell (OpenRAIL-M licenc), nem valódi ember beszél. A hangfájlok a [life-simulator-jatekok](https://github.com/kalnasattila-source/life-simulator-jatekok) tároló `hang` mappájában vannak; amihez nincs felvétel, azt a készülék saját felolvasója mondja.

A motor Godot Engine (MIT, lásd `GODOT_LICENSE.txt`), a képecskék Noto Color Emoji (SIL OFL 1.1, lásd `NotoColorEmoji_LICENSE.txt`), a szereplők a MakeHuman, a mozgások a Quaternius CC0 anyagaiból készültek.

Az `urfutam` mappa a HexGL (Thibaut Despoulain / BKcore) magyar, gyerekbarát átalakítása. Licence CC BY-NC 3.0: csak nem kereskedelmi célra használható, a részletek az `urfutam/LICENC.txt` fájlban. A `kart` mappa a SuperTuxKart, a `tux` mappa a SuperTux változatlan böngészős fordítása saját betöltő oldallal; mindkettő szabad játék (GPL 3 vagy újabb), a forráskód címe a `LICENC.txt` fájlokban van. Az adataik a [life-simulator-jatekok](https://github.com/kalnasattila-source/life-simulator-jatekok) tárolóban vannak.

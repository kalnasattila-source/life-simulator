# Life Simulator – a közös város kiszolgálója

Kicsi közvetítő: megmondja a játékosoknak, hogy a többiek hol járnak. Szöveget nem továbbít (csak helyzetet, két sorszámból álló becenevet, figurát és előre megadott integetéseket).

## Üzembe helyezés (Cloudflare Workers)

Kell hozzá egy Cloudflare-fiók (https://dash.cloudflare.com/sign-up).

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/kalnasattila-source/life-simulator/tree/main/server)

1. Kattints a fenti gombra, és jelentkezz be.
2. Hagyd meg a felkínált neveket, majd nyomd meg az üzembe helyezés gombját.
3. A végén kapsz egy címet (`https://….workers.dev`). Megnyitva ezt írja: „Life Simulator: a közös pálya működik.”
4. Ez a cím kell a játékba `wss://….workers.dev/varos` alakban (`project.godot`, `config/town_server`), utána új böngészős csomag készül.

Csak a `wrangler.jsonc` `ORIGINS` sorában felsorolt oldalakról lehet belépni.

## Belépési napló

A `https://….workers.dev/naplo` oldalon a játék gazdája, kóddal, megnézheti, melyik becenév mikor lépett be a közös városba, meddig maradt, milyen készülékről (telefon, tablet, számítógép) és melyik országból, és ki is dobhat valakit (10 percig nem jöhet vissza ugyanazzal a becenévvel). Valódi nevet, IP-címet, készülékazonosítót nem tárol; a titkos városoknál csak annyit mutat, hogy „titkos város”; minden bejegyzés 30 nap után törlődik. Aki egyedül játszik, arról semmi nem készül.

Új kód: 20 véletlen jel (`0-9A-Z`), és a SHA-256 lenyomata a `wrangler.jsonc` `NAPLO` sorába. Üres `NAPLO` mellett a napló zárva van.

## Fájlok

- `src/town.js` – egy város szabályai (belépés, helyzetek, fogócska, közös feladat, korlátok); keretrendszer nélkül is futtatható.
- `src/index.js` – a Cloudflare-es burok: városonként egy Durable Object, alvó WebSocket-kapcsolatokkal.
- `src/log.js` – a belépési napló: mit jegyez fel és meddig; `src/page.js` a napló oldala, `src/names.js` a becenevek listája.
- `dev/` – helyi próba telepítés nélkül (Python és Chrome kell): `python server/dev/varos.py teszt`. A telepített kiszolgáló próbája: `python server/dev/eles.py <név>.workers.dev`.

# Life Simulator – a közös város kiszolgálója

Kicsi közvetítő: megmondja a játékosoknak, hogy a többiek hol járnak. Semmit nem ment el, naplót nem vezet, szöveget nem továbbít (csak helyzetet, két sorszámból álló becenevet, figurát és előre megadott integetéseket).

## Üzembe helyezés (Cloudflare Workers)

Kell hozzá egy Cloudflare-fiók (https://dash.cloudflare.com/sign-up).

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/kalnasattila-source/life-simulator/tree/main/server)

1. Kattints a fenti gombra, és jelentkezz be.
2. Hagyd meg a felkínált neveket, majd nyomd meg az üzembe helyezés gombját.
3. A végén kapsz egy címet (`https://….workers.dev`). Megnyitva ezt írja: „Life Simulator: a közös pálya működik.”
4. Ez a cím kell a játékba `wss://….workers.dev/varos` alakban (`project.godot`, `config/town_server`), utána új böngészős csomag készül.

Csak a `wrangler.jsonc` `ORIGINS` sorában felsorolt oldalakról lehet belépni.

## Fájlok

- `src/town.js` – egy város szabályai (belépés, helyzetek, fogócska, közös feladat, korlátok); keretrendszer nélkül is futtatható.
- `src/index.js` – a Cloudflare-es burok: városonként egy Durable Object, alvó WebSocket-kapcsolatokkal.
- `dev/` – helyi próba telepítés nélkül (Python és Chrome kell): `python server/dev/varos.py teszt`. A telepített kiszolgáló próbája: `python server/dev/eles.py <név>.workers.dev`.

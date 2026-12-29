// A gamerterem számítógépei: a játék (world/arcade/web_games.gd) a gameHall.ask hívásokkal nyit meg egy szabad játékot.
// Mind a vászon fölött, a városon belül fut, és a gyerek egy gombbal jön ki belőle. Az Űrfutamra (urfutam/) telefonon az
// oldal átlép, hogy elég legyen a memória, és utána ugyanoda tér vissza. A két nagy játék (kart/, tux/) csak számítógépen
// megy: több szálon számolnak, ehhez az oldalnak "elkülönítettnek" kell lennie (elkulonito.js).
"use strict";
(() => {
const GAMES = {
  urfutam: { icon: "🚀", name: "Űrfutam", about: "Lebegő űrhajóval száguldasz két kört egy felhők fölötti pályán.", page: "urfutam/index.html?ablak=1&v=",
    steps: ["A hajó magától megy, te két nagy gombbal kanyarodsz.", "Ha végeztél, a <b>Vissza a városba</b> gomb ugyanide hoz vissza."] },
  kart: { icon: "🏁", name: "SuperTuxKart", big: true, page: "kart/index.html?v=", keys: "<b>W A S D</b> vagy <b>nyilak</b> vezetés · <b>szóköz</b> tárgy · <b>N</b> turbó · <b>V</b> csúszás · <b>Esc</b> szünet" },
  tux: { icon: "🐧", name: "SuperTux", big: true, page: "tux/index.html?v=", keys: "<b>nyilak</b> futás · <b>szóköz</b> ugrás · <b>bal Ctrl</b> képesség · <b>Esc</b> szünet" },
};
let state = "", box = null, frame = null, news = "", timer = 0, leaving = false;
const style = document.createElement("style");
style.textContent = `
#hall { position: fixed; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; box-sizing: border-box; overflow: auto; color: #eaf6ff; touch-action: auto;
  padding: max(12px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); background: radial-gradient(circle at 50% 120%, #4a1d7a, #140a28 60%, #07040f); }
#hall iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: #05070f; }
#hall .wait { position: absolute; font-size: 24px; }
#hall .card { display: flex; flex-direction: column; align-items: center; gap: clamp(8px, 2.4vh, 18px); max-width: 720px; margin: auto; text-align: center; }
#hall .icon { font-size: clamp(40px, 14vh, 96px); line-height: 1; }
#hall h2 { margin: 0; font-size: clamp(28px, 8vh, 60px); text-shadow: 0 0 14px #e04bff; }
#hall p, #hall li { margin: 0; font-size: clamp(15px, 3.4vh, 21px); line-height: 1.4; text-shadow: none; max-width: none; }
#hall ul { margin: 0; padding-left: 1.2em; text-align: left; }
#hall .row { display: flex; flex-wrap: wrap; gap: 14px; justify-content: center; }
#hall a, #hall button { box-sizing: border-box; display: inline-flex; align-items: center; min-height: 48px; padding: 0.45em 1.1em; border-radius: 14px; border: 2px solid #b8ffc8; font: bold clamp(18px, 4.4vh, 28px) system-ui, "Segoe UI", sans-serif; color: #06210c; background: #58e07a; text-decoration: none; cursor: pointer; box-shadow: none; }
#hall button.back { color: #eaf6ff; background: #3b2268; border-color: #a06be8; }
#hall a:focus-visible, #hall button:focus-visible { outline: none; box-shadow: 0 0 0 4px #ffd9ff; }
#hall.big { padding: 0; }
#hall.big iframe { top: 44px; height: calc(100% - 44px); }
#hall .bar { position: absolute; inset: 0 0 auto 0; height: 44px; box-sizing: border-box; display: flex; align-items: center; gap: 18px; padding: 0 8px 0 14px; background: #1b0f33; border-bottom: 2px solid #a06be8; font-size: 16px; white-space: nowrap; }
#hall .bar .game { font-weight: 700; }
#hall .bar .keys { flex: 1; overflow: hidden; text-overflow: ellipsis; opacity: 0.85; }
#hall .bar button { min-height: 34px; padding: 0 14px; border-radius: 10px; font-size: 17px; }`;
document.head.append(style);

// Amíg egy játék fut a város fölött, a város másodpercenként csak tízszer lép: a közös város kapcsolata így is él, és a
// gép ereje a játéké (egy szálon futnak).
const nextFrame = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = (call) => frame ? setTimeout(() => call(performance.now()), 100) : nextFrame(call);

function open(id) {
  close();
  const game = GAMES[id];
  if (!game) return;
  box = document.createElement("div");
  box.id = "hall";
  document.body.append(box);
  state = "ablak";
  if (PHONE || (game.big && !window.crossOriginIsolated)) openCard(game); else openFrame(game);
}
function openFrame(game) {
  box.innerHTML = '<p class="wait"></p>';
  box.firstChild.textContent = "Töltődik: " + game.name + "…";
  if (game.big) openBar(game);
  frame = document.createElement("iframe");
  frame.title = game.name;
  frame.allow = "autoplay; fullscreen; gamepad; cross-origin-isolated";
  frame.src = game.page + VERSION;
  const ready = () => { try { return !!(frame.contentWindow.urfutam || frame.contentWindow.nagyJatek); } catch (error) { return false; } };
  frame.addEventListener("load", () => { if (!frame) return; if (!ready()) { state = "hiba"; return; } clearTimeout(timer); state = "jatek"; focusGame(); });
  timer = setTimeout(() => { if (state === "ablak") state = "hiba"; }, 40000);
  box.append(frame);
}
function focusGame() { if (frame) { frame.focus(); frame.contentWindow.focus(); } }
// Keskeny sáv a nagy játékok fölött: a billentyűk és a kijárat. A játék képe alatta kezdődik, így semmit nem takar.
function openBar(game) {
  box.classList.add("big");
  const line = document.createElement("div");
  line.className = "bar";
  line.innerHTML = '<span class="game"></span><span class="keys"></span><button type="button" class="back">✕ Vissza a városba</button>';
  line.querySelector(".game").textContent = game.icon + " " + game.name;
  line.querySelector(".keys").innerHTML = game.keys;
  line.querySelector("button").addEventListener("click", leave);
  line.addEventListener("click", focusGame);
  box.append(line);
}
// A nagy játék előbb elmenti, hol tart a gyerek, aztán bezárul.
function leave() {
  const game = frame && frame.contentWindow.nagyJatek;
  if (!game || !game.save || state !== "jatek") { close(); return; }
  if (leaving) return;
  leaving = true;
  const mine = box, patience = new Promise((done) => setTimeout(done, 2000));
  Promise.race([Promise.resolve().then(() => game.save()), patience]).catch((error) => console.warn(error)).then(() => { if (box === mine) close(); });
}
function openCard(game) {
  box.innerHTML = '<div class="card"><div class="icon"></div><h2></h2><p class="about"></p><ul></ul><div class="row"></div></div>';
  const part = (name) => box.querySelector(name), row = part(".row");
  part(".icon").textContent = game.icon;
  part("h2").textContent = game.name;
  const button = (text, kind, action) => {
    const made = document.createElement("button");
    made.type = "button";
    made.className = kind;
    made.textContent = text;
    made.addEventListener("click", () => action(made));
    row.append(made);
  };
  // A hely mentése a háttérben fejeződik be: kap még egy pillanatot, mielőtt az oldal továbblép.
  const move = (action) => (made) => { made.disabled = true; store.set("jatek_vissza", "igen"); setTimeout(action, 500); };
  if (!game.big) {
    part(".about").textContent = game.about;
    part("ul").innerHTML = game.steps.map((step) => "<li>" + step + "</li>").join("");
    button("Indítás", "", move(() => location.assign("urfutam/index.html?vissza=1&v=" + VERSION)));
  } else if (PHONE) part(".about").textContent = "Ez a játék olyan nagy, hogy csak számítógépen megy. Telefonon az Űrfutamot próbáld ki!";
  else if (navigator.serviceWorker && !sessionStorage.getItem("elkulonit")) {
    part(".about").textContent = "Ehhez a játékhoz egyszer frissíteni kell az oldalt. Utána ugyanitt folytatod, és már el is indul a gépen.";
    button("Frissítés", "", move(() => window.shelterPage()));
  } else part(".about").textContent = "Ez a böngésző nem tudja elindítani ezt a játékot. Próbáld friss Chrome vagy Edge böngészővel!";
  button("Vissza a városba", "back", close);
  row.firstChild.focus({ preventScroll: true });
}
function close() {
  clearTimeout(timer);
  if (frame) frame.src = "about:blank";
  if (box) box.remove();
  const was = !!box;
  box = frame = null;
  leaving = false;
  state = "";
  if (was) document.getElementById("canvas").focus();
}
window.addEventListener("focus", () => { if (frame && document.activeElement !== frame) focusGame(); });
window.addEventListener("keydown", (event) => { if (box && !frame && event.code === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }, true);
// A telefon "vissza" mozdulata után az oldal változatlanul is előjöhet a böngésző tárából.
window.addEventListener("pageshow", (event) => { if (event.persisted) { store.set("jatek_vissza", "nem"); close(); } });

window.gameHall = {
  ask(what, id) {
    if (what === "open") open(id);
    else if (what === "close") leave();
    else if (what === "state") return state;
    else if (what === "result") {
      const last = news || store.get("jatek_jutalom") || "";
      news = "";
      if (last) store.set("jatek_jutalom", "");
      return last;
    }
    return "";
  },
  // Az Űrfutam hívja, amikor a gyerek végigment a pályán.
  done(result) { news = JSON.stringify(result); },
};
})();

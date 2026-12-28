// A gamerterem számítógépei: a játék (world/arcade/web_games.gd) a gameHall.ask hívásokkal nyit meg egy szabad játékot.
// Az Űrfutam (urfutam/) gépen a vászon fölött, ablakban fut; telefonon az oldal átlép rá, hogy elég legyen a memória,
// és utána ugyanoda tér vissza. A két nagy játék a saját oldalán, külön lapon nyílik meg, és csak számítógépen.
"use strict";
(() => {
const GAMES = {
  urfutam: { icon: "🚀", name: "Űrfutam", about: "Lebegő űrhajóval száguldasz két kört egy felhők fölötti pályán.",
    steps: ["A hajó magától megy, te két nagy gombbal kanyarodsz.", "Ha végeztél, a <b>Vissza a városba</b> gomb ugyanide hoz vissza."] },
  kart: { icon: "🏁", name: "SuperTuxKart", about: "Gokartverseny vicces figurákkal, sok pályával. Egy gépnél ketten is játszhattok.", url: "https://supertuxkart.pages.dev", size: "120 MB",
    steps: ["Nyomd meg: <b>Start Game</b>, és várd meg, amíg letölti.", "Ha az internetről kérdez: <b>Nem</b>. Utána <b>Helyi fiók</b>, egy becenév (ne az igazi neved) és <b>Rendben</b>.", "Irányítás: nyilak, a szóköz lövi ki a tárgyat."] },
  tux: { icon: "🐧", name: "SuperTux", about: "Egy pingvinnel futsz és ugrálsz végig a havas pályákon.", url: "https://play.supertux.org/releases/0.6.3/", size: "250 MB",
    steps: ["Az első indításnál sokáig tölt. Ha közben angol üzenet jön, nyomd meg: <b>OK</b>.", "Válaszd: <b>Játék indítása</b>, aztán <b>Történet mód</b>.", "Irányítás: nyilak, a szóközzel ugrasz."] },
};
let state = "", box = null, frame = null, news = "", timer = 0;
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
#hall .small { font-size: clamp(12px, 2.6vh, 15px); opacity: 0.8; }`;
document.head.append(style);

function open(id) {
  close();
  const game = GAMES[id];
  if (!game) return;
  box = document.createElement("div");
  box.id = "hall";
  document.body.append(box);
  state = "ablak";
  if (id === "urfutam" && !PHONE) openFrame(); else openCard(id, game);
}
function openFrame() {
  box.innerHTML = '<p class="wait">Töltődik az Űrfutam…</p>';
  frame = document.createElement("iframe");
  frame.title = "Űrfutam";
  frame.allow = "autoplay; fullscreen; gamepad";
  frame.src = "urfutam/index.html?ablak=1&v=" + VERSION;
  const ready = () => { try { return !!frame.contentWindow.urfutam; } catch (error) { return false; } };
  frame.addEventListener("load", () => { if (!ready()) { state = "hiba"; return; } clearTimeout(timer); state = "jatek"; frame.focus(); frame.contentWindow.focus(); });
  timer = setTimeout(() => { if (state === "ablak") state = "hiba"; }, 40000);
  box.append(frame);
}
function openCard(id, game) {
  const big = !!game.url, blocked = big && PHONE;
  box.innerHTML = '<div class="card"><div class="icon"></div><h2></h2><p class="about"></p><ul></ul><div class="row"></div><p class="small"></p></div>';
  const part = (name) => box.querySelector(name), row = part(".row");
  part(".icon").textContent = game.icon;
  part("h2").textContent = game.name;
  part(".about").textContent = blocked ? "Ez a játék olyan nagy, hogy csak számítógépen megy. Telefonon az Űrfutamot próbáld ki!" : game.about;
  if (!blocked) part("ul").innerHTML = game.steps.map((step) => "<li>" + step + "</li>").join("");
  if (big && !blocked) {
    const link = document.createElement("a");
    link.href = game.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Indítás új lapon";
    link.addEventListener("click", () => {
      state = "jatek";
      part(".about").textContent = "A játék egy másik lapon fut. Ha befejezted, zárd be azt a lapot, és itt mehetsz tovább a városban!";
      link.textContent = "Megnyitás újra";
    });
    row.append(link);
    part(".small").textContent = "Külső, ingyenes, szabad játék. Az első indítás kb. " + game.size + " letöltés.";
  } else if (!big) {
    const go = document.createElement("button");
    go.type = "button";
    go.textContent = "Indítás";
    go.addEventListener("click", () => {
      go.disabled = true;
      store.set("jatek_vissza", "igen");
      // A hely mentése a háttérben fejeződik be: kap még egy pillanatot.
      setTimeout(() => location.assign("urfutam/index.html?vissza=1&v=" + VERSION), 400);
    });
    row.append(go);
  }
  const back = document.createElement("button");
  back.type = "button";
  back.className = "back";
  back.textContent = "Vissza a városba";
  back.addEventListener("click", close);
  row.append(back);
  row.firstChild.focus({ preventScroll: true });
}
function close() {
  clearTimeout(timer);
  if (frame) frame.src = "about:blank";
  if (box) box.remove();
  const was = !!box;
  box = frame = null;
  state = "";
  if (was) document.getElementById("canvas").focus();
}
window.addEventListener("keydown", (event) => { if (box && !frame && event.code === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }, true);
// A telefon "vissza" mozdulata után az oldal változatlanul is előjöhet a böngésző tárából.
window.addEventListener("pageshow", (event) => { if (event.persisted) { store.set("jatek_vissza", "nem"); close(); } });

window.gameHall = {
  ask(what, id) {
    if (what === "open") open(id);
    else if (what === "close") close();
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

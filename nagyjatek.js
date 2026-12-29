// A gamerterem két nagy játékának (kart/, tux/) közös része: letöltés darabokban, elraktározás a gépen, felirat, mentés.
// A darabok egy külön tárolóban vannak (life-simulator-jatekok), ugyanazon a címen; tools/web/jatekcsomag.py készíti őket.
"use strict";
window.nagyJatek = (() => {
const STORE = new URL("../../life-simulator-jatekok/", location.href).href, SHELF = "gamerterem-jatekok";
const style = document.createElement("style");
style.textContent = `
html, body { margin: 0; height: 100%; overflow: hidden; background: #0b0618; color: #eaf6ff; font-family: system-ui, "Segoe UI", sans-serif; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; outline: none; border: 0; }
#wait { position: fixed; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2.6vh; text-align: center; padding: 16px; box-sizing: border-box; background: radial-gradient(circle at 50% 120%, #4a1d7a, #140a28 60%, #07040f); }
#wait .icon { font-size: clamp(40px, 13vh, 96px); line-height: 1; }
#wait h1 { margin: 0; font-size: clamp(28px, 8vh, 60px); text-shadow: 0 0 14px #e04bff; }
#wait p { margin: 0; font-size: clamp(15px, 3.2vh, 21px); line-height: 1.4; max-width: 34em; }
#wait .line { width: min(70vw, 460px); height: 22px; border-radius: 12px; background: #ffffff2e; overflow: hidden; }
#wait .line div { height: 100%; width: 0; background: #58e07a; }
#wait .small { opacity: 0.75; font-size: clamp(12px, 2.4vh, 15px); }
#wait button { min-height: 48px; padding: 0.4em 1.2em; border-radius: 14px; border: 2px solid #b8ffc8; font: bold 22px system-ui, sans-serif; color: #06210c; background: #58e07a; cursor: pointer; }`;
document.head.append(style);
const page = { running: false, failed: false, save: null };
let box = null, total = 0, have = 0, fresh = false;
const part = (name) => box.querySelector(name);

function show(icon, name, tips) {
  box = document.createElement("div");
  box.id = "wait";
  box.innerHTML = '<div class="icon"></div><h1></h1><p class="now">Előkészítem a játékot…</p><div class="line"><div></div></div><p class="tips"></p><p class="small"></p>';
  part(".icon").textContent = icon;
  part("h1").textContent = name;
  part(".tips").innerHTML = tips;
  document.body.append(box);
}
function say(text, ratio) {
  part(".now").textContent = text;
  part(".line div").style.width = Math.round(100 * Math.min(1, ratio)) + "%";
}
function progress() {
  if (!page.failed) say(fresh ? "Letöltöm a játékot: " + Math.round(have / 1e6) + " / " + Math.round(total / 1e6) + " MB" : "Betöltöm a játékot…", 0.9 * have / total);
}
function fail(error) {
  console.error(error);
  if (page.failed || page.running) return;
  page.failed = true;
  say("Nem sikerült elindítani a játékot. Van internet? Próbáld újra!", 0);
  const again = document.createElement("button");
  again.type = "button";
  again.textContent = "Újra";
  again.addEventListener("click", () => location.reload());
  box.append(again);
  again.focus();
}
function started() {
  page.running = true;
  box.remove();
  window.focus();
  const canvas = document.getElementById("canvas");
  if (canvas) canvas.focus();
}

// Kilépés a játék saját menüjéből: a városon belül vissza a gamerterembe, külön megnyitva az elejéről.
function leave() {
  if (window.parent !== window && window.parent.gameHall) window.parent.gameHall.ask("close");
  else location.reload();
}

// Egy darab: a gépen lévő raktárból, vagy az internetről (háromszor próbálja), és akkor el is teszi.
async function piece(shelf, url) {
  const kept = shelf && await shelf.match(url);
  if (kept) { const bytes = await kept.arrayBuffer(); have += bytes.byteLength; progress(); return new Uint8Array(bytes); }
  fresh = true;
  for (let turn = 1; ; turn++) {
    let mine = 0;
    try {
      const answer = await fetch(url);
      if (!answer.ok) throw new Error(url + ": " + answer.status);
      const reader = answer.body.getReader(), bits = [];
      for (let step = await reader.read(); !step.done; step = await reader.read()) { bits.push(step.value); mine += step.value.length; have += step.value.length; progress(); }
      const bytes = new Uint8Array(mine);
      let at = 0;
      for (const bit of bits) { bytes.set(bit, at); at += bit.length; }
      if (shelf) await shelf.put(url, new Response(bytes, { headers: { "Content-Type": "application/octet-stream" } })).catch(() => { /* nincs hely: legközelebb újra letölti */ });
      return bytes;
    } catch (error) {
      have -= mine;
      if (turn === 3) throw error;
      await new Promise((done) => setTimeout(done, turn * 1500));
    }
  }
}
// files: { név: { path, parts, size (kibontva), packed } } → { név: Uint8Array }
async function load(files) {
  const shelf = window.caches ? await caches.open(SHELF).catch(() => null) : null;
  const wanted = Object.values(files).flatMap((file) => Array.from({ length: file.parts }, (_, i) => STORE + file.path + "." + String(i).padStart(2, "0")));
  total = Object.values(files).reduce((sum, file) => sum + file.packed, 0);
  if (shelf) {  // egy régebbi csomag darabjai ne foglalják a helyet
    const mine = STORE + Object.values(files)[0].path.split("/")[0] + "/";
    for (const old of await shelf.keys()) if (old.url.startsWith(mine) && !wanted.includes(old.url)) await shelf.delete(old);
  }
  const waiting = new Map();
  let next = 0;
  const ask = (index) => { if (index < wanted.length && !waiting.has(index)) { const got = piece(shelf, wanted[index]); got.catch(() => {}); waiting.set(index, got); } };
  const result = {};
  for (const [name, file] of Object.entries(files)) {
    const whole = new Uint8Array(file.size), first = next;
    next += file.parts;
    const packed = new ReadableStream({
      async pull(out) {
        const index = this.at ?? first;
        if (index === first + file.parts) { out.close(); return; }
        for (let ahead = 0; ahead < 4; ahead++) ask(index + ahead);
        out.enqueue(await waiting.get(index));
        waiting.set(index, null);
        this.at = index + 1;
      },
    }, { highWaterMark: 1 });
    const reader = packed.pipeThrough(new DecompressionStream("gzip")).getReader();
    let at = 0;
    for (let step = await reader.read(); !step.done; step = await reader.read()) { whole.set(step.value, at); at += step.value.length; }
    if (at !== file.size) throw new Error(name + ": " + at + " / " + file.size);
    result[name] = whole;
  }
  return result;
}
// Külön megnyitva (asztali játékból) az oldal saját magát különíti el; a városon belül ezt a főoldal már megtette.
async function ready() {
  if (window.crossOriginIsolated) { sessionStorage.removeItem("elkulonit"); return; }
  if (window.parent === window && navigator.serviceWorker && !sessionStorage.getItem("elkulonit")) {
    sessionStorage.setItem("elkulonit", "igen");
    await navigator.serviceWorker.register("../elkulonito.js");
    await navigator.serviceWorker.ready;
    location.reload();
    await new Promise(() => {});
  }
  throw new Error("Az oldal nincs elkülönítve");
}
// A játékok menüjéből ne nyíljon külső oldal, és ne ugorjon fel angol ablak.
window.open = () => null;
window.alert = (text) => console.warn(text);
window.prompt = () => "i";
return Object.assign(page, { show, say, load, fail, started, leave, ready });
})();

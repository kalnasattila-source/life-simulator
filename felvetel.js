// Videófelvétel a játékról: a játék képe, a játék hangja és a mikrofon egy MP4-be, egy kiválasztott mappába.
// Csak ott töltődik be, ahol a Beállításokban bekapcsolták (setRecorder az index.html-ben). Semmit nem küld el sehová.
// Felvétel közben a kép 4 másodpercenként a böngésző saját tárolójába kerül, és a végén egy fájlként a mappába: ha közben
// bezárul az oldal vagy lefagy a gép, a következő indításkor onnan pótolja. A gomb nem a játék vásznán van, így a videón
// nem látszik.
(() => {
"use strict";
const SLICE = 4000, MAX_MINUTES = 60, RATE = 8000000;
const TYPES = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4", "video/webm"];
// A játék hangja: ennyire szól a videón, és ennyire, amíg a gyerek beszél.
const GAME_LOUD = 0.8, GAME_SOFT = 0.35, TALKING = 0.02;
const canvas = document.getElementById("canvas");

const style = document.createElement("style");
style.textContent = `
#rec { position: fixed; right: 0; top: 37%; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 46px; box-sizing: border-box; padding: 8px 7px; border: 0; border-radius: 14px 0 0 14px; background: #141f3dc4; color: #fff; font: 700 15px system-ui, "Segoe UI", sans-serif; cursor: pointer; }
#rec:hover { background: #24356bf0; }
#rec i { width: 20px; height: 20px; border-radius: 50%; background: #ff4b4b; border: 3px solid #fff; }
#rec.on { background: #a31515e6; }
#rec.on i { border-radius: 5px; background: #fff; border-color: #fff; }
#rec.busy { opacity: 0.6; }
.level { width: 32px; height: 7px; border-radius: 4px; background: #0007; overflow: hidden; }
.level b { display: block; height: 100%; width: 0; background: #6be675; }
#recNote { position: fixed; right: 62px; top: 37%; z-index: 1; max-width: 340px; padding: 12px 16px; border-radius: 14px; background: #141f3dee; color: #fff; font: 600 18px system-ui, "Segoe UI", sans-serif; display: none; }
#recSetup { position: fixed; inset: 0; z-index: 3; display: flex; align-items: center; justify-content: center; background: #0b1228b0; color: #21315f; font: 17px system-ui, "Segoe UI", sans-serif; }
#recSetup > div { width: min(560px, 92vw); box-sizing: border-box; padding: 26px 30px; border-radius: 22px; background: #fff; display: flex; flex-direction: column; gap: 14px; }
#recSetup h2 { margin: 0; font-size: 27px; }
#recSetup p { text-shadow: none; font-size: 17px; max-width: none; }
#recSetup section { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; border-radius: 14px; background: #eef3ff; }
#recSetup button { flex: none; font-size: 18px; padding: 10px 20px; border-radius: 14px; border-bottom-width: 4px; }
#recSetup .level { width: 120px; height: 12px; background: #cdd8f5; margin-top: 7px; }
#recSetup .level b { background: #2f9e58; }`;
document.head.append(style);

const button = document.createElement("button"), note = document.createElement("div");
button.id = "rec"; button.type = "button"; button.tabIndex = -1;
button.innerHTML = "<i></i><span></span><div class='level'><b></b></div>";
note.id = "recNote"; note.setAttribute("role", "status");
const label = button.querySelector("span"), meter = button.querySelector(".level"), bar = meter.firstChild;

// Teljes képernyőn a motor csak a vásznat mutatná, és a gomb eltűnne: az egész oldal kerül teljes képernyőre.
const realFull = Object.getOwnPropertyDescriptor(Document.prototype, "fullscreenElement");
canvas.requestFullscreen = (options) => document.documentElement.requestFullscreen(options);
Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => { const now = realFull.get.call(document); return now === document.documentElement ? canvas : now; } });

// --- A kiválasztott mappa megjegyzése (mappát csak az IndexedDB tud tárolni) ---
function base(mode, work) {
  return new Promise((done, failed) => {
    const open = indexedDB.open("felvetel", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("adat");
    open.onerror = () => failed(open.error);
    open.onsuccess = () => {
      const deal = open.result.transaction("adat", mode), ask = work(deal.objectStore("adat"));
      deal.oncomplete = () => { open.result.close(); done(ask.result); };
      deal.onerror = () => { open.result.close(); failed(deal.error); };
    };
  });
}
const readFolder = () => base("readonly", (shelf) => shelf.get("mappa"));
const RIGHTS = { mode: "readwrite" };
async function folderReady(ask) {
  if (!folder) return false;
  if (await folder.queryPermission(RIGHTS) === "granted") return true;
  if (!ask) return false;
  document.exitPointerLock();
  return await folder.requestPermission(RIGHTS) === "granted";
}

let folder = null, now = null, busy = false, noteTimer = 0, setup = null;

function tell(text, seconds = 6) {
  note.textContent = text;
  note.style.display = "block";
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { note.style.display = "none"; }, seconds * 1000);
}
const clock = (ms) => Math.floor(ms / 60000) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0");
function show() {
  button.classList.toggle("on", !!now);
  button.classList.toggle("busy", busy);
  button.title = now ? "Felvétel leállítása" : "Felvétel indítása";
  label.textContent = busy ? "…" : now ? clock(now.length()) : "V";
  meter.style.display = now && now.mic ? "block" : "none";
}

// --- Mikrofon ---
// A visszhangszűrő a böngésző hangját kiveszi a mikrofonéból, így a játék hangja nem kerül kétszer a videóra.
const micAsks = async () => (await navigator.permissions.query({ name: "microphone" }).catch(() => ({}))).state === "prompt";
const openMic = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
function levelOf(probe, room) {
  probe.getFloatTimeDomainData(room);
  let sum = 0;
  for (const value of room) sum += value * value;
  return Math.sqrt(sum / room.length);
}
const paint = (target, level) => { target.style.width = Math.min(100, Math.sqrt(level) * 220) + "%"; };

// --- Mentés: a darabok a böngésző saját tárolójában, felvételenként külön mappában gyűlnek ---
const pantry = async () => (await navigator.storage.getDirectory()).getDirectoryHandle("felvetel", { create: true });
async function put(place, name, data) {
  const out = await (await place.getFileHandle(name, { create: true })).createWritable();
  await out.write(data);
  await out.close();
}
// A darabokat egy fájlba fűzi a mappában, és csak a sikeres mentés után törli őket.
async function deliver(name) {
  const all = await pantry(), place = await all.getDirectoryHandle(name), pieces = [];
  for await (const piece of place.keys()) pieces.push(piece);
  pieces.sort();
  if (pieces.length) {
    const out = await (await folder.getFileHandle(name, { create: true })).createWritable();
    try {
      for (const piece of pieces) await out.write(await (await place.getFileHandle(piece)).getFile());
      await out.close();
    } catch (error) { await out.abort().catch(() => {}); throw error; }
  }
  await all.removeEntry(name, { recursive: true });
  return pieces.length;
}
// Félbeszakadt felvételek pótlása. A zár jelzi, ha egy másik lapon épp most készül az a felvétel.
async function rescue() {
  const names = [];
  for await (const name of (await pantry()).keys()) names.push(name);
  let saved = 0;
  for (const name of names) {
    await navigator.locks.request("felvetel:" + name, { ifAvailable: true }, async (lock) => {
      if (lock && await deliver(name)) saved++;
    });
  }
  if (saved) tell("Megmentettem egy félbeszakadt felvételt. Ott van a mappában.");
}

// --- A játék képe ---
// A játék közben is változtathatja a vászon méretét (gyorsítás, teljes képernyő), a videó mérete viszont nem változhat:
// ezért minden kész képkockáról másolat megy egy állandó méretű vászonra. (Ez olcsóbb is, mint a vászon közvetlen felvétele.)
function film() {
  const copy = document.createElement("canvas"), frame = window.requestAnimationFrame, GAP = 1000 / 30;
  copy.width = canvas.width & ~1;
  copy.height = canvas.height & ~1;
  const pen = copy.getContext("2d", { alpha: false }), track = copy.captureStream(0).getVideoTracks()[0];
  let due = 0;
  // Rögtön a motor rajzolása után, még ugyanabban a képkockában: később a vászon már üres lenne.
  window.requestAnimationFrame = (draw) => frame.call(window, (time) => {
    draw(time);
    if (time < due) return;
    due = Math.max(due + GAP, time);
    const scale = Math.min(copy.width / canvas.width, copy.height / canvas.height), width = canvas.width * scale, height = canvas.height * scale;
    if (width < copy.width - 2 || height < copy.height - 2) pen.fillRect(0, 0, copy.width, copy.height);
    pen.drawImage(canvas, (copy.width - width) / 2, (copy.height - height) / 2, width, height);
    track.requestFrame();
  });
  return { track, end() { window.requestAnimationFrame = frame; track.stop(); } };
}

// --- Felvétel ---
async function start() {
  if (!await folderReady(true)) { openSetup(); return; }
  const type = TYPES.find((kind) => MediaRecorder.isTypeSupported(kind)), day = new Date(), two = (value) => String(value).padStart(2, "0");
  const name = `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())} ${two(day.getHours())}.${two(day.getMinutes())}.${two(day.getSeconds())}.${type.includes("mp4") ? "mp4" : "webm"}`;
  const place = await (await pantry()).getDirectoryHandle(name, { create: true });
  // A böngésző kérdésére egérrel kell válaszolni.
  if (await micAsks()) document.exitPointerLock();
  let mic = null;
  try { mic = await openMic(); } catch (error) { console.warn("mikrofon", error); }
  // A játék indulása után a hangkimenet már biztosan megvan.
  const outlets = [...window.gameSound], context = outlets[0].context;
  const mix = context.createMediaStreamDestination(), game = context.createGain(), probe = context.createAnalyser();
  game.gain.value = GAME_LOUD;
  game.connect(mix);
  for (const outlet of outlets) outlet.connect(game);
  const voice = mic && context.createMediaStreamSource(mic);
  if (voice) { voice.connect(probe); voice.connect(mix); }
  const picture = film(), stream = new MediaStream([picture.track, ...mix.stream.getAudioTracks()]);
  // Két másodpercenként teljes kép: csak ezek határán ad ki kész darabot a böngésző (és a vágáshoz is jó).
  const tape = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: RATE, audioBitsPerSecond: 160000, videoKeyFrameIntervalDuration: 2000 });
  let count = 0, writing = Promise.resolve(), trouble = null, before = 0, since = performance.now(), release;
  navigator.locks.request("felvetel:" + name, () => new Promise((free) => { release = free; }));
  tape.ondataavailable = (event) => {
    if (!event.data.size) return;
    const piece = String(count++).padStart(6, "0");
    writing = writing.then(() => put(place, piece, event.data)).catch((error) => { trouble = trouble || error; stop(); });
  };
  tape.onerror = (event) => { trouble = trouble || event.error; stop(); };
  const room = new Float32Array(probe.fftSize);
  const tick = setInterval(() => {
    if (voice) {
      const level = levelOf(probe, room);
      paint(bar, level);
      game.gain.setTargetAtTime(level > TALKING ? GAME_SOFT : GAME_LOUD, context.currentTime, level > TALKING ? 0.08 : 0.5);
    }
    show();
    if (now && now.length() > MAX_MINUTES * 60000) stop();
  }, 100);
  now = {
    name, tape, mic,
    length: () => before + (since === null ? 0 : performance.now() - since),
    // Ha a játék nem látszik (másik lap, kis méret), a mikrofon se vegyen fel semmit.
    pause(hidden) {
      if (tape.state === "inactive") return;
      if (hidden && since !== null) { before += performance.now() - since; since = null; tape.pause(); }
      else if (!hidden && since === null) { since = performance.now(); tape.resume(); }
    },
    async finish() {
      clearInterval(tick);
      if (tape.state !== "inactive") await new Promise((done) => { tape.onstop = done; tape.stop(); });
      await writing;
      picture.end();
      if (mic) for (const track of mic.getTracks()) track.stop();
      for (const outlet of outlets) outlet.disconnect(game);
      if (voice) voice.disconnect();
      game.disconnect();
      release();
      if (trouble) console.error("felvetel", trouble);
      return trouble;
    },
  };
  tape.start(SLICE);
  now.pause(document.hidden);
  tell(mic ? "Felvétel indul! Beszélj bátran." : "Felvétel indul, de mikrofon nélkül! A böngésző nem engedte a mikrofont.", mic ? 3 : 8);
  rescue().catch((error) => console.warn("felvetel", error));
}

async function stop() {
  if (!now || now.ending) return;
  const done = now, length = clock(done.length());
  done.ending = true;
  busy = true;
  show();
  try {
    const trouble = await done.finish();
    now = null;
    show();
    await deliver(done.name);
    tell((trouble ? "A felvétel megszakadt, de ami elkészült, elmentettem" : "Kész a videó") + ` (${length}). Itt van: ${folder.name}`);
  } catch (error) {
    console.error("felvetel", error);
    now = null;
    tell("A videó megvan, de nem tudtam a mappába tenni. A következő felvételnél újra megpróbálom.", 10);
  }
  busy = false;
  show();
}

async function toggle() {
  if (busy) return;
  if (now) return stop();
  busy = true;
  show();
  try { await start(); } catch (error) { console.error("felvetel", error); now = null; tell("Nem sikerült elindítani a felvételt. Frissítsd az oldalt, és próbáld újra!", 10); }
  busy = false;
  show();
}

// --- Beállítás: mappa és mikrofon (egyszer kell) ---
function openSetup() {
  if (setup) return;
  document.exitPointerLock();
  setup = document.createElement("div");
  setup.id = "recSetup";
  setup.innerHTML = `<div role="dialog" aria-label="Videófelvétel beállítása"><h2>🎥 Videófelvétel</h2>
<p>A játék képét, hangját és a mikrofont veszi fel. A videók csak ezen a gépen maradnak.</p>
<section><div><strong>1. Mappa</strong><br><span id="recFolder"></span></div><button type="button">Kiválasztom</button></section>
<section><div><strong>2. Mikrofon</strong><br><span id="recMic">Beszélj, és nézd, mozog-e a csík!</span><div class="level"><b></b></div></div><button type="button">Kipróbálom</button></section>
<p>Játék közben a <strong>V</strong> betű vagy a jobb szélen lévő piros gomb indítja és állítja le.</p>
<button type="button">Kész</button></div>`;
  const [pick, test, close] = setup.querySelectorAll("button");
  const where = setup.querySelector("#recFolder"), heard = setup.querySelector("#recMic"), line = setup.querySelector(".level b");
  let mic = null, timer = 0;
  const refresh = () => { where.textContent = folder ? folder.name : "Még nincs kiválasztva."; };
  refresh();
  pick.onclick = async () => {
    try {
      const chosen = await window.showDirectoryPicker({ id: "felvetel", mode: "readwrite", startIn: "videos" });
      await base("readwrite", (shelf) => shelf.put(chosen, "mappa"));
      folder = chosen;
      refresh();
      await rescue();
    } catch (error) { if (error.name !== "AbortError") { console.error("felvetel", error); where.textContent = "Ezt a mappát nem engedi a böngésző. Válassz másikat!"; } }
  };
  test.onclick = async () => {
    if (mic) return;
    try {
      mic = await openMic();
      const context = window.gameSound.size ? [...window.gameSound][0].context : new AudioContext(), probe = context.createAnalyser(), room = new Float32Array(probe.fftSize);
      context.createMediaStreamSource(mic).connect(probe);
      timer = setInterval(() => paint(line, levelOf(probe, room)), 80);
      heard.textContent = "Mondj valamit: mozog a csík?";
    } catch (error) { heard.textContent = "A böngésző nem engedi a mikrofont. A címsor elején lévő jelnél engedélyezd!"; }
  };
  close.onclick = () => {
    clearInterval(timer);
    if (mic) for (const track of mic.getTracks()) track.stop();
    setup.remove();
    setup = null;
    canvas.focus();
  };
  document.body.append(setup);
}

// A gomb ne vegye el a billentyűzetet a játéktól.
button.addEventListener("mousedown", (event) => event.preventDefault());
button.addEventListener("click", toggle);
document.addEventListener("visibilitychange", () => { if (now) now.pause(document.hidden); });
canvas.addEventListener("webglcontextlost", stop);
window.addEventListener("beforeunload", (event) => { if (now || busy) event.preventDefault(); });

window.recorder = {
  toggle, openSetup,
  isRecording: () => !!now,
  // A „Játék indítása” kattintásakor: ha a böngésző újra kérdez, akkor tegye, ne játék közben.
  async prepare() {
    folder = await readFolder().catch(() => null) || null;
    if (!await folderReady(true).catch(() => false)) return;
    if (await micAsks()) await openMic().then((mic) => mic.getTracks().forEach((track) => track.stop()), () => {});
  },
  async show(visible) {
    if (!visible) { await stop(); button.remove(); note.remove(); return; }
    document.body.append(button, note);
    show();
    folder = folder || await readFolder().catch(() => null) || null;
    if (await folderReady(false)) await rescue().catch((error) => console.warn("felvetel", error));
  },
};
})();

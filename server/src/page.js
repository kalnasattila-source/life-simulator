// A belépési napló oldala. Semmi adatot nem tartalmaz: a bejegyzéseket a kód megadása után kéri le.
import { FIRST, SECOND } from "./names.js";

const STYLE = `
:root { color-scheme: light dark; --bg: #f4f6fb; --card: #fff; --ink: #1c2440; --soft: #5d6785; --line: #dde2ee; --blue: #2456c9; --green: #1c7c46; --red: #b3261e; }
@media (prefers-color-scheme: dark) { :root { --bg: #12172a; --card: #1c2340; --ink: #eef1fb; --soft: #a5aecb; --line: #313a5e; --blue: #8fb0ff; --green: #6fd79c; --red: #ff9a92; } }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 17px/1.45 system-ui, "Segoe UI", sans-serif; }
main { max-width: 760px; margin: 0 auto; padding: 20px 16px 60px; }
h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 18px; margin: 28px 0 8px; }
.soft { color: var(--soft); font-size: 15px; } .error { color: var(--red); } .good { color: var(--green); }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; }
.row { display: flex; gap: 12px; align-items: center; padding: 10px 14px; border-top: 1px solid var(--line); }
.row:first-child { border-top: 0; }
.face { font-size: 28px; width: 34px; text-align: center; flex: none; } .what { flex: 1; min-width: 0; } .name { font-weight: 650; }
.time { text-align: right; flex: none; font-variant-numeric: tabular-nums; }
.tools { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 4px; align-items: center; }
button, select, input[type=text], input[type=password] { font: inherit; color: inherit; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 9px 13px; min-height: 44px; }
input[type=text], input[type=password] { flex: 1; min-width: 180px; } button { cursor: pointer; }
.main { background: var(--blue); border-color: var(--blue); color: #fff; font-weight: 650; }
.kick { border-color: var(--red); color: var(--red); } .kick.sure { background: var(--red); color: #fff; }
@media (prefers-color-scheme: dark) { .main, .kick.sure { color: #12172a; } }
label.check { display: inline-flex; gap: 6px; align-items: center; min-height: 44px; }
.none { padding: 14px; color: var(--soft); }
@media (max-width: 560px) { #now .row { flex-wrap: wrap; } .kick { flex: 1 0 100%; } }
`;

// A böngészőben fut; csak szövegként tesz ki adatot (textContent), így idegen szöveg nem válhat az oldal részévé.
const SCRIPT = `
const $ = (id) => document.getElementById(id);
const KEY = "life-simulator-naplo", MINUTE = 60000, DAY = 86400000;
const TOOLS = { phone: "telefon", tablet: "tablet", computer: "számítógép" }, LOOKS = { boy7: "kisfiú", girl7: "kislány", adult: "felnőtt" };
const TOWNS = { titkos: "titkos város", proba: "próbaváros", egyeb: "más város" };
let code = "", data = null, busy = false;
const remember = (value) => { code = value; try { value ? localStorage.setItem(KEY, value) : localStorage.removeItem(KEY); } catch {} };
const make = (tag, kind, text) => { const e = document.createElement(tag); if (kind) e.className = kind; if (text !== undefined) e.textContent = text; return e; };
const clock = (time) => new Date(time).toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });
const midnight = (time) => new Date(time).setHours(0, 0, 0, 0);
const nickname = (v) => (FIRST[v.name[0]] ?? "?") + " " + (SECOND[v.name[1]]?.[0] ?? "?");
const long = (ms) => { const m = Math.round(ms / MINUTE); return m < 1 ? "1 percnél kevesebb" : m < 60 ? m + " perc" : Math.floor(m / 60) + " óra" + (m % 60 ? " " + (m % 60) + " perc" : ""); };
const country = (land) => { if (!/^[A-Z]{2}$/.test(land) || land === "XX") return "ismeretlen ország"; try { return new Intl.DisplayNames(["hu"], { type: "region" }).of(land); } catch { return land; } };
const details = (v) => [TOOLS[v.tool], country(v.land), LOOKS[v.look], /^[0-9]$/.test(v.town) ? v.town + ". nagy város" : TOWNS[v.town]].filter(Boolean).join(" · ");
const dayName = (time, now) => { const days = Math.round((midnight(now) - midnight(time)) / DAY); return (days === 0 ? "Ma, " : days === 1 ? "Tegnap, " : "") + new Date(time).toLocaleDateString("hu-HU", { month: "long", day: "numeric", weekday: "long" }); };

async function ask(path, wish) {
  const answer = await fetch("/naplo/" + path, { method: "POST", headers: { Authorization: "Bearer " + code }, body: JSON.stringify(wish) });
  if (answer.status === 401) throw new Error("kod");
  if (!answer.ok) throw new Error("hiba");
  return answer.json();
}

// Rövid szakadás után ugyanaz a játékos új bejegyzést kap: 3 percen belül egy látogatásnak számít.
function visits() {
  const last = new Map(), list = [];
  for (const row of [...data.rows].sort((a, b) => a.at - b.at)) {
    const key = [...row.name, row.land, row.tool, row.town, row.dev].join("|"), before = last.get(key);
    if (before && before.out > 0 && !before.kicked && row.at - before.out < 3 * MINUTE) { before.out = row.out; before.visit = row.visit; before.kicked = row.kicked; continue; }
    const visit = { ...row }; last.set(key, visit); list.push(visit);
  }
  const wanted = $("who").value.trim().toLocaleLowerCase("hu");
  return list.reverse().filter((v) => ($("tests").checked || (!v.dev && v.town !== "proba")) && (!wanted || (nickname(v) + " " + details(v)).toLocaleLowerCase("hu").includes(wanted)));
}

function line(v) {
  const row = make("div", "row"), what = make("div", "what"), time = make("div", "time");
  row.append(make("div", "face", SECOND[v.name[1]]?.[1] ?? "❔"), what, time);
  what.append(make("div", "name", nickname(v)), make("div", "soft", details(v)));
  if (v.kicked) what.append(make("div", "soft error", "kidobva"));
  return [row, time];
}

function show() {
  const all = visits(), now = data.now, inside = all.filter((v) => v.out === 0);
  $("inside").textContent = inside.length ? "Most bent van: " + inside.length + " játékos" : "Most nincs bent senki";
  $("now").replaceChildren(...inside.map((v) => {
    const [row, time] = line(v), kick = make("button", "kick", "Kidobás");
    time.append(make("div", "", clock(v.at) + " óta"), make("div", "soft", long(now - v.at)));
    kick.onclick = async () => {
      if (!kick.classList.contains("sure")) { kick.classList.add("sure"); kick.textContent = "Biztos?"; setTimeout(() => { kick.classList.remove("sure"); kick.textContent = "Kidobás"; }, 5000); return; }
      kick.disabled = true;
      try {
        const { done } = await ask("ki", { visit: v.visit });
        await load(done ? nickname(v) + " kikerült a városból. Ezzel a becenévvel 10 percig nem tud visszajönni." : nickname(v) + " közben már kilépett.");
      } catch { say("Nem sikerült, próbáld újra!", true); kick.disabled = false; }
    };
    row.append(kick); return row;
  }));
  $("now").hidden = !inside.length;
  const days = new Map();
  for (const v of all) { const day = midnight(v.at); days.has(day) ? days.get(day).push(v) : days.set(day, [v]); }
  $("days").replaceChildren(...[...days].flatMap(([day, list]) => {
    const card = make("div", "card");
    card.append(...list.map((v) => {
      const [row, time] = line(v);
      time.append(make("div", "", clock(v.at) + " – " + (v.out > 0 ? clock(v.out) : v.out === 0 ? "most" : "?")), make("div", "soft" + (v.out === 0 ? " good" : ""), v.out > 0 ? long(v.out - v.at) : v.out === 0 ? "még bent van" : "nem tudni, meddig"));
      return row;
    }));
    return [make("h2", "", dayName(day, now)), make("p", "soft", list.length + " belépés, " + new Set(list.map(nickname)).size + " különböző becenév"), card];
  }));
  if (!all.length) $("days").replaceChildren(make("div", "card none", "Erre az időszakra nincs bejegyzés."));
  $("fresh").textContent = "Frissítve: " + clock(now) + ". A bejegyzések " + data.keep + " nap után törlődnek.";
}

const say = (text, bad) => { $("note").textContent = text ?? ""; $("note").className = bad ? "error" : "good"; };

async function load(note) {
  if (busy) return;
  busy = true;
  try {
    data = await ask("adat", { days: Number($("period").value) });
    $("login").hidden = true; $("diary").hidden = false; show(); say(note);
  } catch (error) {
    if (error.message === "kod") { remember(""); $("login").hidden = false; $("diary").hidden = true; $("wrong").textContent = "Ez a kód nem jó. Másold be újra!"; }
    else if (data) say("Most nem érem el a kiszolgálót.", true);
    else { $("login").hidden = false; $("wrong").textContent = "Most nem érem el a kiszolgálót. Próbáld újra!"; }
  }
  busy = false;
}

$("enter").onsubmit = (event) => { event.preventDefault(); $("wrong").textContent = ""; remember($("code").value.trim()); $("code").value = ""; if (code) load(); };
$("period").onchange = () => load();
$("reload").onclick = () => load();
$("who").oninput = show; $("tests").onchange = show;
$("forget").onclick = () => { remember(""); data = null; $("days").replaceChildren(); $("now").replaceChildren(); $("diary").hidden = true; $("login").hidden = false; };
// A mai nap magától frissül, amíg az oldal látszik.
setInterval(() => { if (code && data && !document.hidden && $("period").value === "1" && !document.querySelector(".sure")) load(); }, MINUTE);
// A kapott hivatkozás a # után hozza a kódot: ezt a böngésző nem küldi el, és rögtön el is tűnik a címsorból.
const brought = new URLSearchParams(location.hash.slice(1)).get("kod");
if (location.hash) history.replaceState(null, "", location.pathname);
try { code = brought || localStorage.getItem(KEY) || ""; } catch { code = brought || ""; }
if (code) { remember(code); load(); } else $("login").hidden = false;
`;

const BODY = `
<main>
  <h1>Belépési napló</h1>
  <p class="soft">Life Simulator, közös város</p>
  <form id="enter"><div id="login" class="tools" hidden>
    <input id="code" type="password" aria-label="A napló kódja" placeholder="A napló kódja" autocomplete="current-password" autocapitalize="characters" spellcheck="false">
    <button class="main">Belépek</button><p id="wrong" class="error" role="alert"></p>
  </div></form>
  <div id="diary" hidden>
    <h2 id="inside"></h2><div id="now" class="card"></div>
    <p id="note" role="status"></p>
    <div class="tools">
      <select id="period" aria-label="Időszak"><option value="1">Utóbbi 24 óra</option><option value="7">Utóbbi 7 nap</option><option value="30">Utóbbi 30 nap</option></select>
      <input id="who" type="text" aria-label="Szűrés" placeholder="Szűrés: becenév, telefon, ország…">
      <button id="reload">Frissítés</button>
    </div>
    <div id="days"></div>
    <p class="soft" id="fresh"></p>
    <p class="soft">A becenevet mindenki listából választja, és bármikor átírhatja. Aki egyedül játszik, az itt nem látszik. Valódi nevet és IP-címet a napló nem tárol.</p>
    <label class="check soft"><input type="checkbox" id="tests"> Próbák is</label>
    <div><button id="forget">A kód elfelejtése ezen a készüléken</button></div>
  </div>
</main>`;

export const page = () => {
  const nonce = crypto.randomUUID();
  const names = `const FIRST = ${JSON.stringify(FIRST)}, SECOND = ${JSON.stringify(SECOND)};`;
  return new Response(`<!doctype html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Belépési napló – Life Simulator</title><link rel="icon" href="data:,"><style nonce="${nonce}">${STYLE}</style></head><body>${BODY}<script nonce="${nonce}">${names}${SCRIPT}</script></body></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
    },
  });
};

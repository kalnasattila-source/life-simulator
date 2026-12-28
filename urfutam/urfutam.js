// Űrfutam: a HexGL (hexgl.js) indítása, szünet, eredmény, érintős irányítás, és segítség a gyerekeknek: finom
// kormányzás a pálya közepe felé, lassítás az éles kanyarok előtt, visszatétel a pályára esés, elakadás vagy rossz
// irány után. A gamerterem gépe ablakban nyitja meg (gamerterem.js), telefonon külön oldalként fut.
"use strict";
// A pálya középvonala: x, z párok kb. 60 egységenként, a rajtvonaltól körbe.
const LINE = [-2265,-609,-2265,-548,-2265,-486,-2263,-425,-2260,-363,-2253,-302,-2241,-240,-2219,-182,-2185,-129,-2142,-82,-2095,-42,-2042,-9,-1986,15,-1928,33,-1869,47,-1808,58,-1746,65,-1685,70,-1623,73,-1562,76,-1500,76,-1438,76,-1377,76,-1315,73,-1254,64,-1195,42,-1146,5,-1103,-41,-1070,-94,-1048,-152,-1036,-214,-1032,-275,-1038,-337,-1055,-396,-1084,-448,-1125,-494,-1172,-533,-1228,-562,-1283,-585,-1339,-610,-1395,-639,-1447,-671,-1500,-706,-1550,-743,-1597,-782,-1641,-823,-1684,-867,-1725,-914,-1763,-964,-1797,-1017,-1825,-1072,-1847,-1131,-1861,-1189,-1866,-1251,-1862,-1312,-1846,-1371,-1817,-1427,-1778,-1473,-1731,-1515,-1679,-1547,-1620,-1570,-1562,-1585,-1500,-1597,-1438,-1604,-1377,-1607,-1315,-1608,-1254,-1608,-1192,-1607,-1131,-1604,-1069,-1599,-1008,-1593,-946,-1587,-885,-1580,-823,-1573,-762,-1565,-700,-1557,-639,-1550,-577,-1542,-516,-1535,-454,-1529,-393,-1522,-331,-1516,-270,-1509,-208,-1497,-149,-1476,-97,-1443,-52,-1400,-18,-1348,1,-1289,8,-1228,5,-1166,-6,-1104,-24,-1046,-44,-987,-70,-932,-99,-876,-131,-823,-165,-773,-204,-724,-246,-677,-290,-635,-337,-594,-387,-556,-437,-521,-486,-487,-539,-452,-589,-415,-636,-372,-678,-328,-716,-278,-746,-226,-770,-167,-785,-108,-796,-47,-803,15,-806,76,-804,138,-799,199,-789,261,-774,319,-754,378,-730,434,-700,489,-666,542,-628,589,-586,633,-542,675,-495,714,-445,748,-393,777,-337,803,-278,823,-220,837,-158,847,-97,849,-35,847,26,840,88,828,146,813,205,795,264,772,319,746,372,715,422,681,469,641,512,598,553,551,588,501,618,448,644,393,665,334,680,275,693,214,701,152,707,91,715,29,730,-29,762,-82,806,-125,858,-154,920,-166,981,-164,1043,-151,1102,-130,1157,-103,1210,-69,1257,-29,1299,15,1338,62,1371,111,1401,164,1427,220,1449,275,1468,334,1482,393,1494,454,1502,516,1506,577,1505,639,1501,700,1492,762,1478,820,1458,879,1435,935,1406,990,1372,1043,1333,1093,1289,1139,1242,1181,1192,1220,1140,1254,1087,1283,1031,1310,976,1333,917,1353,858,1370,797,1383,735,1395,674,1404,612,1409,551,1412,489,1412,428,1410,366,1403,305,1394,243,1382,185,1368,126,1351,67,1333,9,1313,-50,1291,-105,1267,-161,1242,-217,1215,-272,1187,-328,1159,-384,1128,-437,1099,-489,1069,-542,1039,-595,1007,-647,976,-700,944,-753,913,-806,882,-858,851,-911,820,-964,790,-1017,762,-1072,733,-1128,706,-1184,681,-1239,657,-1298,634,-1356,613,-1415,595,-1474,579,-1535,566,-1597,555,-1658,549,-1720,549,-1781,555,-1840,571,-1896,597,-1945,635,-1990,680,-2029,729,-2058,782,-2082,838,-2101,896,-2116,955,-2128,1017,-2138,1078,-2146,1140,-2152,1201,-2156,1263,-2159,1324,-2159,1386,-2159,1447,-2159,1509,-2156,1570,-2151,1632,-2144,1693,-2136,1755,-2126,1816,-2112,1878,-2097,1937,-2078,1995,-2056,2054,-2031,2109,-2000,2162,-1963,2212,-1919,2258,-1872,2298,-1819,2330,-1761,2351,-1699,2358,-1638,2355,-1579,2340,-1523,2314,-1474,2281,-1427,2238,-1386,2194,-1348,2145,-1316,2092,-1291,2036,-1267,1978,-1244,1919,-1216,1863,-1181,1814,-1137,1768,-1087,1731,-1031,1708,-973,1694,-911,1691,-850,1692,-788,1700,-727,1713,-668,1730,-609,1750,-551,1772,-495,1795,-439,1822,-384,1850,-328,1879,-275,1909,-223,1940,-170,1974,-117,2008,-64,2041,-12,2073,41,2102,97,2130,152,2156,208,2179,267,2199,325,2216,384,2230,445,2240,507,2247,568,2250,630,2250,691,2250,753,2247,814,2244,876,2240,938,2236,999,2230,1061,2224,1122,2216,1184,2207,1245,2195,1304,2181,1362,2165,1421,2146,1479,2125,1535,2102,1591,2075,1646,2045,1699,2013,1749,1978,1799,1940,1846,1898,1889,1854,1933,1808,1971,1761,2007,1711,2040,1658,2070,1605,2096,1550,2120,1494,2142,1436,2161,1377,2177,1318,2191,1260,2204,1198,2215,1137,2225,1075,2233,1014,2240,952,2247,891,2252,829,2257,768,2262,706,2264,645,2265,583,2265,521,2265,460,2263,398,2260,337,2255,275,2248,214,2238,152,2224,91,2207,32,2185,-26,2155,-82,2119,-132,2074,-177,2024,-217,1972,-246,1913,-267,1854,-281,1793,-291,1731,-300,1670,-308,1608,-319,1550,-332,1491,-348,1433,-366,1374,-386,1315,-408,1260,-432,1204,-459,1148,-489,1096,-520,1046,-554,999,-591,955,-633,913,-677,875,-727,846,-782,830,-841,829,-902,846,-961,876,-1014,915,-1060,961,-1102,1014,-1136,1072,-1158,1134,-1162,1195,-1151,1251,-1128,1307,-1098,1359,-1066,1412,-1034,1468,-1005,1526,-983,1588,-971,1649,-974,1708,-993,1761,-1023,1807,-1064,1847,-1110,1876,-1166,1886,-1228,1883,-1289,1866,-1348,1841,-1403,1811,-1456,1777,-1506,1738,-1556,1696,-1603,1652,-1646,1608,-1690,1564,-1732,1518,-1772,1471,-1811,1421,-1850,1371,-1887,1321,-1922,1269,-1955,1216,-1985,1160,-2012,1104,-2037,1049,-2060,990,-2081,932,-2101,873,-2118,814,-2135,756,-2151,697,-2165,639,-2179,580,-2193,519,-2205,457,-2218,396,-2230,334,-2241,272,-2252,211,-2262,149,-2272,88,-2281,26,-2290,-35,-2298,-97,-2306,-158,-2313,-220,-2320,-281,-2326,-343,-2332,-404,-2337,-466,-2343,-527,-2347,-589,-2350,-650,-2354,-712,-2357,-773,-2359,-835,-2361,-896,-2361,-958,-2361,-1020,-2361,-1081,-2361,-1143,-2361,-1204,-2358,-1266,-2354,-1327,-2350,-1389,-2343,-1450,-2336,-1512,-2327,-1573,-2316,-1635,-2303,-1693,-2287,-1752,-2268,-1808,-2245,-1863,-2216,-1913,-2182,-1960,-2141,-2002,-2098,-2041,-2051,-2076,-1998,-2105,-1945,-2130,-1890,-2153,-1834,-2174,-1775,-2190,-1717,-2205,-1658,-2217,-1597,-2229,-1535,-2238,-1474,-2245,-1412,-2252,-1351,-2257,-1289,-2260,-1228,-2264,-1166,-2265,-1104,-2267,-1043,-2268,-981,-2268,-920,-2268,-858,-2268,-797,-2268,-735,-2266,-673];
const COUNT = LINE.length / 2, STEP = 61.7;
const LAPS = 2;
const $ = (id) => document.getElementById(id);
const options = new URLSearchParams(location.search);
const FRAMED = window.parent !== window && options.has("ablak");  // a gamerterem ablakában
const VISIT = options.has("vissza");                             // telefonon ide lépett át a játék
const PHONE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && !matchMedia("(any-pointer: fine)").matches);
const store = { get: (key) => { try { return localStorage.getItem(key); } catch (error) { return null; } }, set: (key, value) => { try { localStorage.setItem(key, value); } catch (error) { /* privát ablak */ } } };
const hall = () => { try { return FRAMED ? window.parent.gameHall : null; } catch (error) { return null; } };
let help = store.get("urfutam_segit") !== "nem", fine = !PHONE && store.get("urfutam_kep") !== "gyors", loud = store.get("urfutam_hang") !== "nem";
let game = null, ship = null, at = 0, page = "menu", stopped = 0, scale = 1;
let stuck = 0, wrong = 0, slow = [], record = false;

function show(id) {
  page = id;
  for (const box of document.querySelectorAll(".page")) box.classList.toggle("on", box.id === id);
  document.body.classList.toggle("drive", id === "");
  const main = id && $(id).querySelector("button.go, button");
  if (main) main.focus({ preventScroll: true });
}
function clock(ms) { return Math.floor(ms / 60000) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0") + "," + Math.floor(ms / 100) % 10; }
function labels() {
  const best = Number(store.get("urfutam_rekord"));
  $("best").textContent = best > 0 ? "⭐ A rekordod: " + clock(best) : "";
  $("help").textContent = "Segítség: " + (help ? "be" : "ki");
  $("level").textContent = "Kép: " + (fine ? "szép" : "gyors");
  $("level").style.display = PHONE ? "none" : "";
  $("sound").textContent = "Hang: " + (loud ? "be" : "ki");
  if (PHONE) { $("keys").textContent = "A hajó magától megy. A két nagy gombbal kanyarodhatsz!"; }
  for (const button of document.querySelectorAll(".back")) button.style.display = FRAMED || VISIT ? "" : "none";
}

// --- Indítás ---
function launch() {
  const sound = bkcore.Audio._ctx;
  if (sound) { sound.resume(); bkcore.Audio._main.gain.value = loud ? 0.55 : 0; }
  if (PHONE && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  if (game) { show(""); game.active = true; begin(); return; }
  show("load");
  const trouble = () => { $("problem").textContent = "Nem sikerült betölteni a pályát. Nézd meg, van-e internet, és próbáld újra!"; };
  fetchAll().then(build, (error) => { console.error(error); trouble(); });
}
// Előre letölt mindent (akadozó hálózaton újrapróbálva), így a pálya építése közben már minden kéznél van.
async function fetchAll() {
  const shiny = ["ship", "track", "scrapers1", "scrapers2", "start", "bonus"].flatMap((name) => [name + "_specular.jpg", name + "_normal.jpg"]);
  const files = ["hex.jpg", "spark.png", "cloud.png", "ship.jpg", "booster.png", "boostersprite.jpg", "track.jpg", "scrapers1.jpg", "scrapers2.jpg", "start.jpg", "banner.jpg", "bonus.jpg",
    "collision.png", "height.png", "hud_bg.png", "hud_speed.png", "hud_shield.png", "bg.mp3", "crash.mp3", "destroyed.mp3", "boost.mp3", "wind.mp3",
    ...["px", "nx", "py", "ny", "pz", "nz"].map((side) => "sky_" + side + ".jpg"), ...["bonus", "booster", "ship", "track", "scrapers1", "scrapers2", "start", "banner", "speed"].map((name) => name + ".json"),
    ...(fine ? shiny : [])];
  let done = 0;
  const get = async (file) => {
    for (let tries = 0; ; tries++) {
      try {
        const answer = await fetch(file);
        if (!answer.ok) throw new Error(file + " " + answer.status);
        await answer.arrayBuffer();
        break;
      } catch (error) {
        if (tries === 3) throw error;
        await new Promise((next) => setTimeout(next, 500 * (tries + 1)));
      }
    }
    $("fill").style.width = ++done / files.length * 90 + "%";
  };
  // Egyszerre hat fájl.
  const queue = files.slice();
  await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await get(queue.shift()); }));
}
function build() {
  const trouble = (text) => { $("problem").textContent = text || "Nem sikerült betölteni a pályát. Próbáld újra!"; };
  const watch = setTimeout(trouble, 45000);
  try {
    game = new bkcore.hexgl.HexGL({ document, width: innerWidth, height: innerHeight, container: $("main"), overlay: $("overlay"), quality: fine ? 3 : 1,
      difficulty: 0, hud: true, controlType: 0, godmode: true, track: "Cityscape", maxLaps: LAPS, onFinish: finished });
  } catch (error) { console.error(error); clearTimeout(watch); trouble("Ez a gép sajnos nem tudja megjeleníteni ezt a játékot."); return; }
  let ready = false;
  game.load({
    onError: (what) => { console.error("Nem töltődött be:", what); trouble(); },
    onProgress: (now) => { $("fill").style.width = 90 + now.loaded / now.total * 10 + "%"; },
    onLoad: () => {
      if (ready) return;
      ready = true;
      clearTimeout(watch);
      // A képek kicsomagolása után, külön lépésben épül fel a pálya.
      setTimeout(() => {
        [game.hudWidth, game.hudHeight] = hudSize();
        game.init();
        // A telefon lekerekített sarkától beljebb kerül a kör száma.
        if (PHONE) game.hud.lapMarginRatio = 9;
        ship = game.components.shipControls;
        ship.angularSpeed = help ? 0.0185 : 0.0145;
        ship.helper = steer;
        ship.onFallen = () => putBack(at);
        fit();
        show("");
        begin();
        if (document.hidden) pause();
      }, 50);
    },
  });
}
function begin() {
  at = COUNT - 4;
  stuck = wrong = 0;
  slow = [];
  game.paused = false;
  liftKeys();
  game.start();
  game.gameplay.countDownDelay = 1000;
  game.gameplay.startDelay = 800;
  window.focus();
}

// --- Méret; lassú gépen kevesebb képpont ---
function hudSize() { const sharp = Math.min(window.devicePixelRatio || 1, 2); return [Math.round(innerWidth * sharp), Math.round(innerHeight * sharp)]; }
function fit() {
  if (!game || !ship || !innerWidth || !innerHeight) return;
  const sharp = PHONE ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
  game.resize(Math.round(innerWidth * sharp * scale), Math.round(innerHeight * sharp * scale));
  game.hud.resize(...hudSize());
}
window.addEventListener("resize", fit);
function watchSpeed(ms) {
  if (!ship.active || game.paused) return;
  slow.push(ms);
  if (slow.length < 90) return;
  const usual = slow.sort((a, b) => a - b)[45];
  slow = [];
  if (usual > 26 && scale > 0.5) { scale *= 0.75; fit(); if (fine && scale < 0.6) store.set("urfutam_kep", "gyors"); }
}

// --- Segítség a pályán ---
const ahead = new THREE.Vector3();
const point = (i) => [LINE[(i % COUNT + COUNT) % COUNT * 2], LINE[(i % COUNT + COUNT) % COUNT * 2 + 1]];
function nearest() {
  const x = ship.dummy.position.x, z = ship.dummy.position.z;
  let best = 1e18, found = at;
  const look = (i) => { const [px, pz] = point(i), far = (px - x) ** 2 + (pz - z) ** 2; if (far < best) { best = far; found = (i % COUNT + COUNT) % COUNT; } };
  for (let k = -8; k <= 12; k++) look(at + k);
  if (best > 160000) for (let i = 0; i < COUNT; i++) look(i);
  at = found;
}
function wayAt(i) { const [ax, az] = point(i - 1), [bx, bz] = point(i + 1); return Math.atan2(bx - ax, bz - az); }
function between(a, b) { return Math.atan2(Math.sin(b - a), Math.cos(b - a)); }
function heading() { ahead.set(0, 0, 1); ship.dummy.matrix.rotateAxis(ahead); return Math.atan2(ahead.x, ahead.z); }
function steer(amount, dt) {
  nearest();
  const now = heading(), [tx, tz] = point(at + Math.round(2 + ship.speed * 0.5));
  const off = between(now, Math.atan2(tx - ship.dummy.position.x, tz - ship.dummy.position.z));
  if (PHONE) ship.key.forward = true;
  const speed = ship.speed + ship.boost;
  stuck = speed < 0.7 && ship.key.forward ? stuck + dt : 0;
  const back = Math.abs(between(wayAt(at), now)) > 1.9;
  const before = wrong;
  wrong = back ? wrong + dt : 0;
  if (before < 50 && wrong >= 50) game.hud.display("Rossz irány!", 1.2);
  if (stuck > 110 || wrong > 170) { putBack(at); return 0; }
  if (!help) return amount;
  // Éles kanyar előtt magától lassít egy kicsit.
  const bend = Math.abs(between(wayAt(at + 1), wayAt(at + 7)));
  if (bend > 0.75 && ship.speed > 5.2) ship.speed -= 0.055 * dt;
  const most = ship.angularSpeed * dt;
  if (amount === 0) return Math.max(-1, Math.min(1, off * 1.7)) * most * 0.85;
  return amount * (amount * off > 0 ? 1.25 : 0.75);
}
function putBack(i) {
  const [x, z] = point(i), way = wayAt(i), place = ship.dummy;
  ship.falling = false;
  ship.speed = ship.boost = ship.drift = ship.angular = 0;
  ship.repulsionForce.set(0, 0, 0);
  const map = ship.heightMap, ratio = ship.heightPixelRatio;
  const height = map.getPixelFBilinear(map.pixels.width / 2 + x * ratio, map.pixels.height / 2 + z * ratio) / ship.heightScale + ship.heightBias;
  place.position.set(x, height < 16777 ? height : ship.resetPos.y, z);
  place.quaternion.set(0, Math.sin(way / 2), 0, Math.cos(way / 2));
  place.matrix.setPosition(place.position);
  place.matrix.setRotationFromQuaternion(place.quaternion);
  ship.active = game.gameplay.step === 4;
  stuck = wrong = 0;
  game.hud.display("Hajrá!", 0.6);
}

// --- Szünet ---
function pause() {
  if (page !== "" || !game || game.paused) return;
  stopped = Date.now();
  game.paused = true;
  liftKeys();
  if (bkcore.Audio._ctx) bkcore.Audio._ctx.suspend();
  show("pause");
}
function proceed() {
  if (!game || !game.paused) return;
  game.gameplay.timer.time.start += Date.now() - stopped;
  game.manager.time = window.perfNow();
  game.paused = false;
  if (bkcore.Audio._ctx) bkcore.Audio._ctx.resume();
  show("");
  window.focus();
}
function liftKeys() { if (ship) for (const key in ship.key) ship.key[key] = false; fingers.clear(); press(); }

// --- Célba érés ---
function finished(time, laps) {
  const best = Number(store.get("urfutam_rekord")), first = !(best > 0);
  const better = first || time < best;
  if (better) store.set("urfutam_rekord", Math.round(time));
  record = record || (better && !first);
  $("praise").textContent = better && !first ? "🏆 Új rekord!" : "🏁 Célba értél!";
  $("time").textContent = clock(time);
  $("laps").textContent = laps.map((lap, i) => (i + 1) + ". kör: " + clock(lap)).join("   ·   ") + (better ? "" : "   ·   rekord: " + clock(best));
  const news = { id: "urfutam", time: Math.round(time / 100) / 10, record };
  if (hall()) hall().done(news); else if (VISIT) store.set("jatek_jutalom", JSON.stringify(news));
  labels();
  show("result");
}
function leave() {
  if (hall()) { hall().ask("close"); return; }
  store.set("jatek_vissza", "igen");
  location.replace("../");
}

// --- Érintés: a képernyő két fele ---
const fingers = new Map();
function press() {
  const sides = [...fingers.values()], left = sides.includes("left"), right = sides.includes("right");
  if (ship && PHONE) { ship.key.left = left && !right; ship.key.right = right && !left; ship.key.backward = left && right; }
  $("left").classList.toggle("down", left);
  $("right").classList.toggle("down", right);
}
for (const kind of ["pointerdown", "pointermove"]) $("touch").addEventListener(kind, (event) => {
  if (kind === "pointermove" && !fingers.has(event.pointerId)) return;
  fingers.set(event.pointerId, event.clientX < innerWidth / 2 ? "left" : "right");
  press();
});
for (const kind of ["pointerup", "pointercancel"]) window.addEventListener(kind, (event) => { fingers.delete(event.pointerId); press(); });
for (const kind of ["touchstart", "touchmove"]) $("touch").addEventListener(kind, (event) => event.preventDefault(), { passive: false });

// --- Gombok ---
document.body.classList.toggle("phone", PHONE);
$("start").onclick = launch;
$("more").onclick = launch;
$("resume").onclick = proceed;
$("again").onclick = () => { if (bkcore.Audio._ctx) bkcore.Audio._ctx.resume(); game.manager.time = window.perfNow(); show(""); game.paused = false; stuck = wrong = 0; at = COUNT - 4; game.reset(); window.focus(); };
$("hold").onclick = pause;
$("help").onclick = () => { help = !help; store.set("urfutam_segit", help ? "igen" : "nem"); labels(); };
$("level").onclick = () => { fine = !fine; store.set("urfutam_kep", fine ? "szep" : "gyors"); labels(); };
$("sound").onclick = () => { loud = !loud; store.set("urfutam_hang", loud ? "igen" : "nem"); labels(); };
$("makers").onclick = () => show("credits");
$("close").onclick = () => show("menu");
for (const button of document.querySelectorAll(".back")) button.onclick = leave;
window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code) && page === "") event.preventDefault();
  if (event.code === "Escape" || event.code === "KeyP") {
    if (page === "") pause(); else if (page === "pause") proceed(); else if (page === "credits") show("menu"); else if (page === "menu" && FRAMED) leave();
  }
}, true);
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
window.addEventListener("blur", pause);
// Minden képkocka idejét figyeljük, hogy lassú gépen kisebb képre válthassunk.
let previous = 0;
(function tick(now) { requestAnimationFrame(tick); if (ship && previous) watchSpeed(now - previous); previous = now; })(0);
window.urfutam = { get ship() { return ship; }, get game() { return game; }, get at() { return at; }, get page() { return page; }, putBack, get scale() { return scale; } };
labels();
show("menu");

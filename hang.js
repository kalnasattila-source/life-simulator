// A játék saját hangja: előre felvett mondatok lejátszása (core/speech.gd kéri, a hangok készítése: tools/voice).
// A hangfájlok a nagy játékok tárolójában vannak (life-simulator-jatekok/hang), ugyanazon a címen; csak az töltődik le,
// ami elhangzik, és a böngésző megjegyzi. A hang a játék saját hangkimenetén szól, így a videófelvételre is rákerül.
window.gameVoice = (() => {
"use strict";
// Ha egy mondat hangját újra felvesszük, a SHELF száma nő: a böngészők akkor töltik le az újat.
const SHELF = "jatek-hang-1", HOME = new URL("../life-simulator-jatekok/hang/", location.href).href;
// Ennyi ideig várunk egy hangra (ms); utána a készülék saját hangja mondja a mondatot.
const PATIENCE = 4000, KEPT = 300;
const near = new Map();
let sound = null, out = null, turn = 0, playing = [], report = null, shelf = null;

function wake() {
  if (sound) return sound;
  const outlet = [...window.gameSound][0];
  sound = outlet ? outlet.context : new AudioContext();
  out = sound.createGain();
  out.connect(sound.destination);
  // iPhone-on a tanár a néma kapcsolónál is hallatszik, ahogy eddig a készülék hangja is.
  try { if (navigator.audioSession && navigator.audioSession.type === "auto") navigator.audioSession.type = "playback"; } catch (error) { console.warn(error); }
  return sound;
}

async function fetched(name) {
  const address = HOME + name.slice(0, 2) + "/" + name + ".mp3";
  if (shelf === null) shelf = window.caches ? await caches.open(SHELF).catch(() => false) : false;
  const old = shelf && await shelf.match(address).catch(() => null);
  if (old) return old.arrayBuffer();
  const answer = await fetch(address);
  if (!answer.ok) throw new Error("hang: " + answer.status);
  if (shelf) shelf.put(address, answer.clone()).catch(() => {});
  return answer.arrayBuffer();
}
// A még kicsomagolatlan hang (néhány kB); a legutóbbi párszáz a memóriában marad.
function bytes(name) {
  let found = near.get(name);
  near.delete(name);
  if (!found) {
    found = fetched(name);
    found.catch(() => near.delete(name));
  }
  near.set(name, found);
  if (near.size > KEPT) near.delete(near.keys().next().value);
  return found;
}
const inTime = (work) => new Promise((done, failed) => { setTimeout(() => failed(new Error("hang: lassú")), PATIENCE); work.then(done, failed); });

function stop() {
  turn++;
  for (const source of playing) { source.onended = null; try { source.stop(); } catch (error) { /* el sem indult */ } }
  playing = [];
}

// Sorban lejátssza a hangokat; pauses: mindegyik után ennyi szünet (mp). A végén szól a játéknak: hányadik kérés volt, és
// hány hang szólalt meg (ha nem mind, a többit a játék másképp mondja el).
async function play(id, names, pauses, loud) {
  stop();
  const mine = turn, list = names.split(","), rest = pauses.split(",").map(Number);
  wake();
  if (sound.state !== "running") sound.resume().catch(() => {});
  out.gain.value = loud;
  const coming = list.map((name) => inTime(bytes(name)));
  for (const one of coming) one.catch(() => {});
  let at = 0, last = null, said = 0;
  for (let i = 0; i < list.length; i++) {
    let clip = null;
    try { clip = await sound.decodeAudioData((await coming[i]).slice(0)); } catch (error) { console.warn(String(error), list[i]); }
    if (mine !== turn) return;
    if (!clip) break;
    at = Math.max(at, sound.currentTime + 0.01);
    last = sound.createBufferSource();
    last.buffer = clip;
    last.connect(out);
    last.start(at);
    playing.push(last);
    at += clip.duration + rest[i];
    said++;
  }
  const done = () => { if (mine === turn) { playing = []; if (report) report(id, said); } };
  if (last && at - rest[said - 1] > sound.currentTime) last.onended = done; else done();
}

return { play, stop, wake, prepare: (names) => { for (const name of names.split(",")) bytes(name).catch(() => {}); }, listen: (call) => { report = call; wake(); } };
})();

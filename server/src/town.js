// Egy közös város: ki van bent, ki merre jár, és a közös játékok állása. Nem függ a Cloudflare-től, így böngészőben is
// tesztelhető (server/dev). Biztonság: szabad szöveget soha nem továbbít, csak számokat és listából választott azonosítókat.

export const LIMITS = { players: 24, message: 300, perSecond: 14, flushMs: 170, tagReach: 5, tagRest: 2500, area: 60, silentMs: 70000, ghostMs: 3000, race: 40 };
const WORLD = 8000;
// Gamerszékek: 0-1 a nappaliban (csak a 0.77-ig kiadott játékban), 2-7 a gamerteremben.
const SEATS = 8, HALL = 2;
const LOOKS = /^[a-z0-9_]{1,20}$/;

const number = (value, low, high) => typeof value === "number" && Number.isFinite(value) && value >= low && value <= high;
const whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const round = (value) => Math.round(value * 100) / 100;

export class Town {
  // send(socket, text), close(socket, code, reason); clock: ezredmásodperc; later(fn, ms): időzítő
  // barred(socket, name): most nem jöhet be (kidobták); gone(player, at): kilépett, utoljára ekkor volt itt
  constructor({ send, close, clock = () => Date.now(), later = (run, ms) => setTimeout(run, ms), barred = () => false, gone = () => {} }) {
    Object.assign(this, { send, close, clock, later, barred, gone });
    this.players = new Map(); // socket -> játékos
    this.nextId = 1;
    this.timer = null;
    this.tag = null; // {it, since, members: Set}
    this.quiz = { round: 1, since: 0 };
  }

  // Újraéledés alvás után: a kapcsolathoz mentett adatból.
  // Azt is tudnia kell, ki mikor szólt utoljára, különben az itt felejtett kapcsolatok minden ébredéskor frissnek látszanának.
  restore(socket, saved) {
    if (!saved || !whole(saved.id, 1, 1e9)) return;
    this.players.set(socket, { seat: -1, ...saved, dirty: false, count: 0, second: 0, seen: number(saved.seen, 0, 1e15) ? saved.seen : this.clock() });
    this.nextId = Math.max(this.nextId, saved.id + 1);
  }

  saved(socket) {
    const p = this.players.get(socket);
    return p && { id: p.id, name: p.name, character: p.character, outfit: p.outfit, state: p.state, seat: p.seat, seen: p.seen, place: p.place, from: p.from, visit: p.visit };
  }

  get full() {
    return this.players.size >= LIMITS.players;
  }

  message(socket, text) {
    if (typeof text !== "string" || text.length > LIMITS.message) return this.close(socket, 1009, "tul nagy");
    let data;
    try { data = JSON.parse(text); } catch { return this.close(socket, 1007, "hibas"); }
    if (data === null || typeof data !== "object") return this.close(socket, 1007, "hibas");
    const player = this.players.get(socket);
    if (!player) return data.t === "hello" ? this.join(socket, data) : this.close(socket, 1008, "koszonj");
    player.seen = this.clock();
    // A verseny közbeni sok üzenet nem változtat azon, amit alvás előtt el kell menteni.
    player.fresh = data.t !== "r";
    const second = Math.floor(this.clock() / 1000);
    if (player.second !== second) { player.second = second; player.count = 0; }
    if (++player.count > LIMITS.perSecond) return player.count > LIMITS.perSecond * 6 ? this.close(socket, 1008, "tul sok") : undefined;
    if (data.t === "s") this.move(player, data.p);
    else if (data.t === "g" && whole(data.g, 0, 15)) this.others(socket, { t: "g", id: player.id, g: data.g, to: whole(data.to, 1, 1e9) ? data.to : 0 });
    else if (data.t === "c") this.look(socket, player, data);
    else if (data.t === "tag") this.startTag(player);
    else if (data.t === "touch" && whole(data.to, 1, 1e9)) this.touch(socket, player, data.to);
    else if (data.t === "tagstop") this.leaveTag(player);
    else if (data.t === "m") this.monster(socket, player, data.p);
    else if (data.t === "quiz") this.solve(socket, player, data.n);
    else if (data.t === "seat" && whole(data.n, -1, SEATS - 1)) this.sit(socket, player, data.n);
    else if (data.t === "r") this.race(player, data);
  }

  join(socket, data) {
    this.dropSilent();
    if (this.full) { this.send(socket, '{"t":"full"}'); return this.close(socket, 4001, "tele"); }
    if (!Array.isArray(data.name) || data.name.length !== 2 || !data.name.every((part) => whole(part, 0, 99)) || !LOOKS.test(data.character) || !LOOKS.test(data.outfit))
      return this.close(socket, 1008, "hibas");
    if (this.barred(socket, data.name)) return this.close(socket, 4003, "kidobva");
    const player = { id: this.nextId++, name: [data.name[0], data.name[1]], character: data.character, outfit: data.outfit, state: null, seat: -1, fresh: true, dirty: false, count: 0, second: 0, seen: this.clock() };
    this.send(socket, JSON.stringify({ t: "welcome", id: player.id, players: [...this.players.values()].map((p) => this.card(p)), tag: this.tag ? { it: this.tag.it, members: [...this.tag.members] } : null, quiz: this.quiz.round, seats: this.seats() }));
    this.players.set(socket, player);
    this.others(socket, { t: "join", p: this.card(player) });
  }

  // saved: alvás után a bontott kapcsolat már nincs a listában, csak a mentett adata.
  leave(socket, saved = null) {
    const player = this.players.get(socket) ?? (whole(saved?.id, 1, 1e9) ? saved : null);
    if (!player) return;
    this.players.delete(socket);
    this.gone(player, this.clock() - player.seen > LIMITS.silentMs ? player.seen : this.clock());
    this.everyone({ t: "leave", id: player.id });
    this.leaveTag(player);
    if (player.seat >= 0) this.everyone({ t: "seats", s: this.seats() });
  }

  // Akinek elaludt a telefonja, ne álljon ott szoborként.
  dropSilent() {
    for (const [socket, p] of [...this.players]) {
      if (this.clock() - p.seen > LIMITS.silentMs) { this.leave(socket); this.close(socket, 4002, "csend"); }
    }
  }

  card(p) {
    return [p.id, p.name, p.character, p.outfit, p.state];
  }

  isPlace(p) {
    return Array.isArray(p) && p.length === 6 && number(p[0], -WORLD, WORLD) && number(p[1], -500, 1500) && number(p[2], -WORLD, WORLD) && number(p[3], -10, 10) && whole(p[4], 0, 9) && number(p[5], -5, 40);
  }

  // A játékos gépe által mozgatott szörny (net/monster_visit.gd): [x, y, z, irány, bömböl-e, sebesség], vagy null, ha eltűnt.
  monster(socket, player, p) {
    if (p === null || this.isPlace(p)) this.others(socket, { t: "m", id: player.id, p: p && p.map(round) });
  }

  // [x, y, z, irány, mód, sebesség]
  move(player, p) {
    if (!this.isPlace(p)) return;
    player.state = p.map(round);
    player.dirty = true;
    this.timer ??= this.later(() => this.flush(), LIMITS.flushMs);
  }

  // Egy üzenetben megy ki mindenki új helye: így a játékosszámmal nem négyzetesen nő a forgalom.
  flush() {
    this.timer = null;
    this.dropSilent();
    const moved = [...this.players.values()].filter((p) => p.dirty);
    if (!moved.length) return;
    for (const p of moved) p.dirty = false;
    this.everyone({ t: "s", p: moved.map((p) => [p.id, ...p.state]) });
  }

  look(socket, player, data) {
    if (!LOOKS.test(data.character) || !LOOKS.test(data.outfit)) return;
    player.character = data.character;
    player.outfit = data.outfit;
    this.others(socket, { t: "c", id: player.id, character: player.character, outfit: player.outfit });
  }

  byId(id) {
    for (const p of this.players.values()) if (p.id === id) return p;
    return null;
  }

  distance(a, b) {
    return a?.state && b?.state ? Math.hypot(a.state[0] - b.state[0], a.state[1] - b.state[1], a.state[2] - b.state[2]) : Infinity;
  }

  // Közös feladat: a sorszámból minden gép ugyanazt a feladatot rakja ki; aki elsőként ér a jó válaszhoz, szól.
  solve(socket, player, n) {
    if (n !== this.quiz.round) return this.send(socket, JSON.stringify({ t: "quiz", n: this.quiz.round, by: 0 }));
    if (this.clock() - this.quiz.since < 3000) return;
    this.quiz = { round: (this.quiz.round % 100000) + 1, since: this.clock() };
    this.everyone({ t: "quiz", n: this.quiz.round, by: player.id });
  }

  // Ki ül a gamerszékekben (0: senki). Csak annyi szám megy el, amennyi kell (2, 4 vagy 8): a régebbi játékok
  // kettőt, illetve négyet értenek meg.
  seats() {
    const all = Array(SEATS).fill(0);
    for (const p of this.players.values()) if (p.seat >= 0) all[p.seat] = p.id;
    return all.slice(0, all.slice(4).some(Boolean) ? SEATS : all[2] || all[3] ? 4 : 2);
  }

  // Beülés (0-7) vagy felállás (-1). Foglalt székbe nem lehet; ilyenkor csak a kérő kap választ.
  sit(socket, player, n) {
    const there = n < 0 ? null : [...this.players.values()].find((p) => p.seat === n && p !== player);
    if (there) {
      // Szakadás után az újracsatlakozó gyerek a saját, elnémult kapcsolatától visszakapja a székét.
      const same = there.name.join() === player.name.join() && there.character === player.character && this.clock() - there.seen > LIMITS.ghostMs;
      if (!same) return this.send(socket, JSON.stringify({ t: "seats", s: this.seats() }));
      there.seat = -1;
    }
    player.seat = n;
    this.everyone({ t: "seats", s: this.seats() });
  }

  // A verseny üzenetei csak az ugyanott ülőkhöz mennek: egy fajta (0-9) és számok, semmi más.
  race(player, data) {
    if (player.seat < 0 || !whole(data.k, 0, 9) || !Array.isArray(data.p) || data.p.length > LIMITS.race || !data.p.every((value) => number(value, -1e6, 1e6))) return;
    const text = JSON.stringify({ t: "r", id: player.id, k: data.k, p: data.p.map(round) });
    for (const [socket, p] of this.players)
      if (p !== player && p.seat >= 0 && (p.seat >= HALL) === (player.seat >= HALL)) this.send(socket, text);
  }

  // Fogócska: aki elindítja, ő a fogó; a közelben sétálók játszanak vele.
  startTag(player) {
    if (this.tag || !player.state) return;
    const members = [...this.players.values()].filter((p) => p === player || (p.state && p.state[4] <= 1 && this.distance(p, player) < LIMITS.area)).map((p) => p.id);
    if (members.length < 2) return this.everyone({ t: "tagalone", id: player.id });
    this.tag = { it: player.id, since: this.clock(), members: new Set(members) };
    this.tellTag(0);
  }

  touch(socket, player, to) {
    const other = this.byId(to);
    if (!this.tag) return this.send(socket, '{"t":"tag","it":0,"by":0,"members":[]}');
    if (this.tag.it !== player.id || !this.tag.members.has(to) || this.clock() - this.tag.since < LIMITS.tagRest || this.distance(player, other) > LIMITS.tagReach) return;
    this.tag.it = to;
    this.tag.since = this.clock();
    this.tellTag(player.id);
  }

  leaveTag(player) {
    if (!this.tag?.members.delete(player.id)) return;
    if (this.tag.members.size < 2) {
      this.tag = null;
      this.everyone({ t: "tag", it: 0, by: 0, members: [] });
    } else {
      if (this.tag.it === player.id) { this.tag.it = [...this.tag.members][0]; this.tag.since = this.clock(); }
      this.tellTag(0);
    }
  }

  tellTag(by) {
    this.everyone({ t: "tag", it: this.tag.it, by, members: [...this.tag.members] });
  }

  everyone(message) {
    this.others(null, message);
  }

  others(except, message) {
    const text = JSON.stringify(message);
    for (const socket of this.players.keys()) if (socket !== except) this.send(socket, text);
  }
}

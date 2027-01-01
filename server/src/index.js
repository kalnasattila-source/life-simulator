// Life Simulator – a közös pálya közvetítője (Cloudflare Worker + Durable Object).
// wss://…/varos/<név>: egy város, legfeljebb LIMITS.players játékossal.
// https://…/naplo: a belépési napló a játék gazdájának, kóddal (mit ment és mit nem: log.js).
import { DurableObject } from "cloudflare:workers";
import { Town, LIMITS } from "./town.js";
import { Book, KEEP_DAYS, toolOf, visitId } from "./log.js";
import { page } from "./page.js";

// Ennyi ideig nem jöhet vissza, akit kidobtak (ugyanazzal a becenévvel, ugyanolyan készülékről).
const BAN_MS = 600000;
const DAY = 86400000;
const LOCAL = ["localhost", "127.0.0.1"];
const hostOf = (origin) => { try { return new URL(origin).hostname; } catch { return ""; } };

export class TownRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.out = null; // kidobottak: {kulcs: meddig}
    this.town = new Town({
      send: (socket, text) => { try { socket.send(text); } catch { /* már bontja a vonalat */ } },
      close: (socket, code, reason) => { try { socket.close(code, reason); } catch { /* már zárva */ } },
      barred: (socket, name) => this.out?.[this.banKey(name, socket.deserializeAttachment()?.from)] > Date.now(),
      gone: (player, at) => { if (player.visit) this.note((log) => log.exit(player.visit, at)); },
    });
    // Tétlen város alszik (nem fogyaszt); ébredéskor a kapcsolatokból tudja, ki van bent.
    for (const socket of ctx.getWebSockets()) this.town.restore(socket, socket.deserializeAttachment());
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    if (this.ctx.getWebSockets().length >= LIMITS.players * 2) return new Response("tele", { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      place: new URL(request.url).pathname.split("/").at(-1),
      from: { land: request.cf?.country ?? request.headers.get("CF-IPCountry") ?? "", tool: toolOf(request.headers.get("User-Agent") ?? ""), dev: LOCAL.includes(hostOf(request.headers.get("Origin"))) },
    });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket, text) {
    const known = this.town.players.has(socket);
    if (!known) this.out ??= await this.banned();
    this.town.message(socket, text);
    const player = this.town.players.get(socket);
    if (player && !known) this.arrived(player, socket.deserializeAttachment());
    const saved = this.town.saved(socket);
    // A hely csak ritkán kerül a mentett adatba: belépéskor, álló játékosnál, vagy 20 másodpercenként.
    if (saved && (!socket.savedAt || (player.fresh && saved.state?.[5] === 0) || saved.seen - socket.savedAt > 20000)) {
      socket.savedAt = saved.seen;
      socket.serializeAttachment(saved);
    }
  }

  webSocketClose(socket) {
    this.town.leave(socket, socket.deserializeAttachment());
  }

  webSocketError(socket) {
    this.town.leave(socket, socket.deserializeAttachment());
  }

  // --- Belépési napló ---

  arrived(player, arrival) {
    if (!arrival?.place) return;
    player.place = arrival.place;
    player.from = arrival.from;
    player.visit = visitId(Date.now(), crypto.randomUUID().slice(0, 8));
    this.note((log) => log.enter(player.visit, { place: player.place, name: player.name, look: player.character, ...player.from }, this.visits()));
  }

  // A napló soha nem akaszthatja meg a játékot: ha nem sikerül írni, kimarad.
  note(write) {
    try {
      this.log ??= this.env.LOG.get(this.env.LOG.idFromName("naplo"));
      this.ctx.waitUntil(Promise.resolve(write(this.log)).catch(() => { this.log = null; }));
    } catch { /* napló nélkül megy tovább */ }
  }

  visits() {
    return [...this.town.players.values()].map((p) => p.visit).filter(Boolean);
  }

  async banned() {
    try { return (await this.ctx.storage.get("ki")) ?? {}; } catch { return {}; }
  }

  banKey(name, from) {
    return [...name, from?.land, from?.tool].join("|");
  }

  // A napló oldala kéri: kik vannak most bent.
  async here() {
    this.town.dropSilent();
    return this.visits();
  }

  async kick(visit) {
    for (const [socket, player] of this.town.players) {
      if (player.visit !== visit) continue;
      const now = Date.now();
      const before = this.out ?? (await this.banned());
      this.out = Object.fromEntries(Object.entries(before).filter(([, until]) => until > now));
      this.out[this.banKey(player.name, player.from)] = now + BAN_MS;
      await this.ctx.storage.put("ki", this.out);
      this.town.leave(socket);
      this.town.close(socket, 4003, "kidobva");
      return true;
    }
    return false;
  }
}

// A napló egyetlen példány ("naplo"); kívülről csak a Worker éri el, az pedig kódot kér.
export class VisitLog extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.book = new Book(ctx.storage);
  }

  async enter(visit, row, live) {
    await this.book.enter(visit, row, live);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + DAY);
  }

  exit(visit, at, kicked) { return this.book.exit(visit, at, kicked); }
  find(visit) { return this.book.find(visit); }
  read(days) { return this.book.read(days); }

  async alarm() {
    if (await this.book.clean()) await this.ctx.storage.setAlarm(Date.now() + DAY);
  }
}

const allowed = (origin, env) => {
  const host = hostOf(origin);
  return LOCAL.includes(host) || (host !== "" && (env.ORIGINS || "").split(",").some((name) => name.trim() === host));
};

// A kódnak csak a lenyomata van a beállításokban (NAPLO): 100 véletlen bitből nem fejthető vissza.
const permitted = async (request, env) => {
  const code = (request.headers.get("Authorization") ?? "").replace(/^Bearer /, "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (!env.NAPLO || code.length !== 20) return false;
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code)));
  return [...hash].map((byte) => byte.toString(16).padStart(2, "0")).join("") === env.NAPLO;
};

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

async function diary(request, env, path) {
  if (path === "/naplo") return page();
  if (request.method !== "POST") return new Response("nincs ilyen", { status: 404 });
  if (!(await permitted(request, env))) return json({ error: "kod" }, 401);
  const wish = await request.json().catch(() => ({}));
  const log = env.LOG.get(env.LOG.idFromName("naplo"));
  const town = (place) => env.TOWNS.get(env.TOWNS.idFromName(place));
  if (path === "/naplo/adat") {
    const rows = await log.read(Math.min(Math.max(Number(wish?.days) || 1, 1), KEEP_DAYS));
    // Aki a napló szerint bent van, de a városa már nem tud róla, az elment.
    const places = [...new Set(rows.filter((row) => !row.out).map((row) => row.place))];
    const here = new Set((await Promise.all(places.map((place) => town(place).here()))).flat());
    for (const row of rows) if (!row.out && !here.has(row.visit)) { row.out = -1; await log.exit(row.visit, -1); }
    // A titkos városok képeit a napló oldala sem kapja meg.
    return json({ now: Date.now(), keep: KEEP_DAYS, rows: rows.map(({ place, ...row }) => ({ ...row, town: /^nagy-\d$/.test(place) ? place.slice(5) : place.startsWith("titkos-") ? "titkos" : place.startsWith("proba-") ? "proba" : "egyeb" })) });
  }
  if (path === "/naplo/ki") {
    const row = typeof wish?.visit === "string" && wish.visit.length < 40 ? await log.find(wish.visit) : null;
    const done = row ? await town(row.place).kick(wish.visit) : false;
    if (done) await log.exit(wish.visit, Date.now(), true);
    return json({ done });
  }
  return new Response("nincs ilyen", { status: 404 });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (/^\/naplo(\/[a-z]+)?$/.test(path)) return diary(request, env, path);
    const place = path.match(/^\/varos\/([a-z0-9-]{1,24})$/);
    if (!place) return new Response("Life Simulator: a közös pálya működik.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (request.headers.get("Upgrade") !== "websocket") return new Response("websocket kell", { status: 426 });
    // Csak a játék oldaláról lehet belépni.
    if (!allowed(request.headers.get("Origin"), env)) return new Response("tiltott", { status: 403 });
    return env.TOWNS.get(env.TOWNS.idFromName(place[1])).fetch(request);
  },
};

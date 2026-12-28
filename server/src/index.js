// Life Simulator – a közös pálya közvetítője (Cloudflare Worker + Durable Object).
// wss://…/varos/<név>: egy város, legfeljebb LIMITS.players játékossal. Semmit nem ment el, naplót nem vezet.
import { DurableObject } from "cloudflare:workers";
import { Town, LIMITS } from "./town.js";

export class TownRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.town = new Town({
      send: (socket, text) => { try { socket.send(text); } catch { /* már bontja a vonalat */ } },
      close: (socket, code, reason) => { try { socket.close(code, reason); } catch { /* már zárva */ } },
    });
    // Tétlen város alszik (nem fogyaszt); ébredéskor a kapcsolatokból tudja, ki van bent.
    for (const socket of ctx.getWebSockets()) this.town.restore(socket, socket.deserializeAttachment());
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch() {
    if (this.ctx.getWebSockets().length >= LIMITS.players * 2) return new Response("tele", { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket, text) {
    this.town.message(socket, text);
    const saved = this.town.saved(socket);
    // A hely csak ritkán kerül a mentett adatba: belépéskor, álló játékosnál, vagy 20 másodpercenként.
    if (saved && (!socket.savedAt || (this.town.players.get(socket).fresh && saved.state?.[5] === 0) || saved.seen - socket.savedAt > 20000)) {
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
}

const allowed = (origin, env) => {
  try {
    const host = new URL(origin).hostname;
    return host === "localhost" || host === "127.0.0.1" || (env.ORIGINS || "").split(",").some((name) => name.trim() === host);
  } catch {
    return false;
  }
};

export default {
  async fetch(request, env) {
    const place = new URL(request.url).pathname.match(/^\/varos\/([a-z0-9-]{1,24})$/);
    if (!place) return new Response("Life Simulator: a közös pálya működik.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (request.headers.get("Upgrade") !== "websocket") return new Response("websocket kell", { status: 426 });
    // Csak a játék oldaláról lehet belépni.
    if (!allowed(request.headers.get("Origin"), env)) return new Response("tiltott", { status: 403 });
    return env.TOWNS.get(env.TOWNS.idFromName(place[1])).fetch(request);
  },
};

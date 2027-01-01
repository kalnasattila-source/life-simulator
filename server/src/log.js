// A belépési napló: melyik becenév mikor lépett be, meddig maradt, milyen készülékről és melyik országból.
// IP-címet, valódi nevet, készülékazonosítót nem ment; minden bejegyzés KEEP_DAYS nap után törlődik.
// Nem függ a Cloudflare-től: a tároló egyszerű kulcs–érték tár (get, put, delete, list), így böngészőben is tesztelhető.

export const KEEP_DAYS = 30;
const DAY = 86400000;
// Ennél több bejegyzés egy perc alatt már nem játék, hanem visszaélés: nem kerül a naplóba.
const PER_MINUTE = 120;
const stamp = (time) => String(Math.max(0, Math.floor(time))).padStart(14, "0");

// A látogatás kulcsa a belépés idejével kezdődik, ezért a tárolóban időrendben állnak.
export const visitId = (now, mark) => `${stamp(now)}-${mark}`;

export const toolOf = (agent) => (/iPad|Tablet|Android(?!.*Mobile)/i.test(agent) ? "tablet" : /Mobi|iPhone|Android/i.test(agent) ? "phone" : "computer");

export class Book {
  constructor(storage, clock = () => Date.now()) {
    Object.assign(this, { storage, clock, minute: 0, count: 0 });
  }

  // row: {place, name: [a, b], look, land, tool, dev}; live: a városban most bent lévő látogatások.
  async enter(visit, row, live) {
    const now = this.clock(), minute = Math.floor(now / 60000);
    if (this.minute !== minute) { this.minute = minute; this.count = 0; }
    if (++this.count > PER_MINUTE) return;
    // Aki a város szerint már nincs bent (például a kiszolgáló újraindult), annak most ér véget a látogatása.
    // (A nála később érkezett nem ilyen: annak a hírét a hálózat hozhatta előbb.)
    for (const key of (await this.storage.list({ prefix: `o:${row.place}:` })).keys()) {
      const old = key.slice(key.lastIndexOf(":") + 1);
      if (old < visit && !live.includes(old)) await this.exit(old, now);
    }
    await this.storage.put(`v:${visit}`, { ...row, at: now, out: 0 });
    await this.storage.put(`o:${row.place}:${visit}`, 1);
  }

  // out: 0 = még bent van, -1 = elment, de nem tudni, mikor.
  async exit(visit, at, kicked = false) {
    const row = await this.storage.get(`v:${visit}`);
    if (!row) return;
    await this.storage.delete(`o:${row.place}:${visit}`);
    if (row.out > 0 && !kicked) return;
    await this.storage.put(`v:${visit}`, { ...row, out: at < 0 ? -1 : row.out > 0 ? row.out : Math.max(at, row.at), ...(kicked && { kicked: true }) });
  }

  async find(visit) {
    return (await this.storage.get(`v:${visit}`)) ?? null;
  }

  // Az utóbbi napok látogatásai és akik most bent vannak (akkor is, ha régebben jöttek).
  async read(days) {
    const rows = new Map();
    for (const [key, row] of await this.storage.list({ start: `v:${stamp(this.clock() - days * DAY)}`, end: "v;", reverse: true, limit: 3000 })) rows.set(key.slice(2), row);
    for (const key of (await this.storage.list({ prefix: "o:" })).keys()) {
      const visit = key.slice(key.lastIndexOf(":") + 1);
      const row = rows.get(visit) ?? (await this.find(visit));
      if (row) rows.set(visit, row);
    }
    return [...rows].map(([visit, row]) => ({ visit, ...row }));
  }

  // A régi bejegyzések törlése. Igaz, ha maradt még bejegyzés.
  async clean() {
    const edge = stamp(this.clock() - KEEP_DAYS * DAY);
    for (;;) {
      const old = await this.storage.list({ start: "v:", end: `v:${edge}`, limit: 60 });
      if (!old.size) break;
      await this.storage.delete([...old].flatMap(([key, row]) => [key, `o:${row.place}:${key.slice(2)}`]));
    }
    return (await this.storage.list({ prefix: "v:", limit: 1 })).size > 0;
  }
}

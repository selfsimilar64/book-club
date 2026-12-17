// Book Club: serves the site from ./site and a small JSON API backed by D1.
// No logins on purpose: everyone with the link is trusted to edit.

const STATUSES = new Set(['next', 'reading', 'read', 'dnf']);
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}
});
const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const int = (v, lo, hi) => Number.isInteger(+v) && +v >= lo && +v <= hi && v !== null && v !== '' ? +v : null;
const strList = (v, n, max) => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()).slice(0, n).map(x => x.trim().slice(0, max)) : [];

function parseRow(r) {
  return {...r, genres: JSON.parse(r.genres || '[]'), people: JSON.parse(r.people || '[]')};
}

function cleanBook(b) {
  const title = str(b.title, 140);
  if (!title) return null;
  const cover = typeof b.cover === 'string' && (/^covers\/\d+\.jpg$/.test(b.cover) || /^https:\/\/covers\.openlibrary\.org\/[\w\/.-]+$/.test(b.cover)) ? b.cover : null;
  return {
    title, author: str(b.author, 120), year: int(b.year, 1, 2100), picker: str(b.picker, 40),
    genres: strList(b.genres, 6, 40), people: strList(b.people, 30, 40), blurb: str(b.blurb, 800),
    pages: int(b.pages, 1, 5000), edge: /^#[0-9a-f]{6}$/i.test(b.edge || '') ? b.edge : null,
    status: STATUSES.has(b.status) ? b.status : 'read', cover
  };
}

function cleanRotation(r) {
  const order = (Array.isArray(r?.order) ? r.order : []).slice(0, 40).map(m => {
    const o = {name: str(m?.name, 40)};
    if (m?.away) o.away = true;
    const j = int(m?.joined, 0, 9999); if (j !== null) o.joined = j;
    return o;
  }).filter(m => m.name);
  const passes = (Array.isArray(r?.passes) ? r.passes : []).slice(-100).map(p => ({name: str(p?.name, 40), at: int(p?.at, 0, 9999)}))
    .filter(p => p.name && p.at !== null);
  return {order, passes};
}

async function findCover(title, author) {
  try {
    const q = new URLSearchParams({title, limit: '5', fields: 'cover_i'});
    if (author) q.set('author', author.split(/[&,]/)[0].trim());
    const r = await fetch('https://openlibrary.org/search.json?' + q, {
      headers: {'user-agent': 'book-club-site/1.0'}, signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return null;
    const id = (await r.json()).docs?.find(d => d.cover_i)?.cover_i;
    return id ? `https://covers.openlibrary.org/b/id/${id}-L.jpg` : null;
  } catch { return null; }
}

async function readBody(req) {
  if (!(req.headers.get('content-type') || '').includes('application/json')) throw new Error('json only');
  const text = await req.text();
  if (text.length > 20000) throw new Error('too large');
  return JSON.parse(text);
}

async function api(req, env, path) {
  const db = env.DB;
  if (path === '/api/state' && req.method === 'GET') {
    const {results} = await db.prepare('SELECT * FROM books ORDER BY n').all();
    const rot = await db.prepare("SELECT v FROM kv WHERE k = 'rotation'").first('v');
    return json({books: results.map(parseRow), rotation: rot ? JSON.parse(rot) : null});
  }

  const m = path.match(/^\/api\/books\/(\d{1,4})$/);
  if (m) {
    const n = +m[1];
    if (n < 1) return json({error: 'bad number'}, 400);
    if (req.method === 'DELETE') {
      await db.prepare('DELETE FROM books WHERE n = ?').bind(n).run();
      return json({ok: true});
    }
    if (req.method === 'PUT') {
      const b = cleanBook(await readBody(req));
      if (!b) return json({error: 'title required'}, 400);
      if (!b.cover) b.cover = await findCover(b.title, b.author);
      await db.prepare(`INSERT INTO books (n,title,author,year,picker,genres,people,blurb,pages,edge,status,cover,updated)
        VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13)
        ON CONFLICT(n) DO UPDATE SET title=?2,author=?3,year=?4,picker=?5,genres=?6,people=?7,blurb=?8,pages=?9,edge=?10,status=?11,cover=?12,updated=?13`)
        .bind(n, b.title, b.author, b.year, b.picker, JSON.stringify(b.genres), JSON.stringify(b.people), b.blurb, b.pages, b.edge, b.status, b.cover, Date.now())
        .run();
      return json({ok: true, book: {n, ...b}});
    }
  }

  if (path === '/api/rotation' && req.method === 'PUT') {
    const r = cleanRotation(await readBody(req));
    await db.prepare("INSERT INTO kv (k, v) VALUES ('rotation', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(JSON.stringify(r)).run();
    return json({ok: true, rotation: r});
  }
  return json({error: 'not found'}, 404);
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await api(req, env, path); }
    catch (e) { return json({error: 'bad request'}, 400); }
  }
};

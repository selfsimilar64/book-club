# Book Club

The club's site: current book, the shelf of everything we've read, who picked what, and the picking rotation.
Runs on Cloudflare: a Worker serves `site/` and a small JSON API, and a D1 database holds the books and rotation.

## Layout

- `site/` – the page (`index.html`) and seeded cover images (`covers/N.jpg`)
- `worker/index.js` – API: `GET /api/state`, `PUT|DELETE /api/books/:n`, `PUT /api/rotation`
- `db/schema.sql` – tables; `db/seed.sql` – the original 25 books (rebuild with `python db/make_seed.py` from `data/books.json`)
- `wrangler.jsonc` – Cloudflare config

New books added on the site get a cover looked up automatically from Open Library.

## Run locally

```
npx wrangler@4 d1 execute book-club --local --file db/schema.sql
npx wrangler@4 d1 execute book-club --local --file db/seed.sql
npx wrangler@4 dev
```

## Deploy (first time)

```
npx wrangler@4 login
npx wrangler@4 d1 create book-club          # paste the database_id into wrangler.jsonc
npx wrangler@4 d1 execute book-club --remote --file db/schema.sql
npx wrangler@4 d1 execute book-club --remote --file db/seed.sql
npx wrangler@4 deploy
```

After that, `npx wrangler@4 deploy` publishes page changes. Don't re-run `seed.sql` against the live database: it would overwrite edits made on the site.

## Moving to a new owner

`db/live.sql` is an export of the live data (tables included). For a fresh copy on another Cloudflare account:

```
npx wrangler@4 login
npx wrangler@4 d1 create book-club          # put the new database_id in wrangler.jsonc
# change the route in wrangler.jsonc to your own domain, keep "custom_domain": true
npx wrangler@4 d1 execute book-club --remote --file db/live.sql
npx wrangler@4 deploy
```

Load only `live.sql` here (not `schema.sql` or `seed.sql`). To refresh the export from the current site: `npx wrangler@4 d1 export book-club --remote --output db/live.sql`.

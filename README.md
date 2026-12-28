# Family Roadmap

A couple sorts their values, writes missions, plans them together, and follows everything on one timeline that ends at Heaven. In English and Bahasa Indonesia.

It is a quiet workspace: pages in a sidebar, what can be done anywhere in the bar on top, and whatever is selected in a panel on the right. It has a light and a dark theme, or follows the system. On a phone the most used pages lie along the bottom.

A couple goes through seven steps: the family and its values, the vision (optional), missions written in private, both submitting them, comparing them, deciding what comes first, and planning the years. When both confirm the plan it is published as their roadmap, and the dashboard always names the next step. The journey draws every mission as a branch of one line; zoomed in, it shows the months. **View as** only changes whose missions stand out, never what someone may read or edit.

Around that: the gallery and every family's read-only roadmap, logging in with an emailed code, Google or Facebook, inviting a partner with a link that works once, looking at a mission in 3D, and seeing each other's changes at once. Someone without a family yet can write their own missions first and bring them along later. Visitors can keep favorites in their browser and start their own family with a copy of a roadmap they see. The design is in `docs/superpowers/specs/`, the original brief in `docs/reference/`.

## Run it

```sh
docker compose up --build
```

Open <http://localhost:3300>. Any other address of the same server, like the one OrbStack gives each container, leads there. No email is sent on your own computer: login codes appear in the log.

```sh
docker compose logs app | grep "login code"
```

`docker compose down` stops it and keeps the data. Adding `-v` also deletes the data.

## Develop it

Needs Node 23.6 or newer, and Docker for the database.

```sh
npm install
cp .env.example .env.local
npm run db            # Postgres on port 5435
npm run dev:server    # the API on port 3300
npm run dev:client    # the page on port 5300, in a second terminal
```

Open <http://localhost:5300>. `node server/seed.ts` adds a complete family to look at.

| Command | What it does |
|---|---|
| `npm test` | Server and shared tests, each file in a test database of its own |
| `npm run e2e` | Browser tests at desktop, tablet and phone size; first time: `npx playwright install chromium` |
| `npm run typecheck` | TypeScript |

## Put it on Railway

Railway does not read `docker-compose.yml`. It builds the `Dockerfile`, and its own PostgreSQL takes the place of the `db` service.

1. Create a project and add **PostgreSQL**.
2. Add a service from this GitHub repository.
3. Give the service these variables:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `BETTER_AUTH_SECRET` | the output of `openssl rand -base64 32` |
   | `PORT` | `3300` |

4. Under Networking, generate a domain for port 3300. Set `BETTER_AUTH_URL` to it, including `https://` and without a slash at the end, then redeploy. Until then the app stops at start-up and names the variable it is missing, so failed first deploys are expected.
5. Set up at least one way to log in. **Without one, a person who loses their browser data loses their family for good.**

   | Login | Variables | Callback to register with the provider |
   |---|---|---|
   | Emailed code, through [Resend](https://resend.com) | `RESEND_API_KEY`, `MAIL_FROM` | |
   | Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `<address>/api/auth/callback/google` |
   | Facebook | `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | `<address>/api/auth/callback/facebook` |

   `MAIL_FROM` is a sender on a domain verified with Resend, like `Family Roadmap <hello@example.com>`. A login button appears only when its variables are set.

Keep the service at **one replica**, as `railway.json` sets it: changes reach the other partner's open page through the memory of that one server.

`SHOW_EXAMPLES=false` removes the five invented families from the gallery.

### See how the site is used

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters), redeploy and open `/admin`. Without both there is no such page. It shows unique visitors per day, where they came from, which families are opened and copied most, and recent activity, never who did it.

Visitors are counted in the app's own database, without a cookie. Their address and browser are only used to make a hash with a random key, and that key is deleted the next day.

### Load the files from a CDN

Optional. Scripts, styles and fonts come from the app itself until it is told about a CDN:

1. Create a pull zone, for example at Bunny, CloudFront or Cloudflare, with the app's address as its origin. Let it serve `/assets/*` only, keep the `Cache-Control` and `Access-Control-Allow-Origin` headers of the origin, and compress text files.
2. Set `CDN_URL` to its address, like `https://cdn.example.com`, without a path, and redeploy.

The file names change with their contents, so nothing ever has to be purged. The page itself, the small `theme.js` and everything under `/api` always come from the app: they must be fresh, and family data does not belong in a shared cache. Remove `CDN_URL` to go back.

# Family Roadmap

A couple sorts their values, writes missions, plans them together, and follows everything on one timeline that ends at Heaven. In English and Bahasa Indonesia.

It looks and works like a planning desk: the family's journey on a canvas in the middle, the family on the left, whatever is selected on the right, and a dock below. A tablet folds the left side to icons, and a phone keeps the canvas and opens the rest from its edges.

Built so far (phases 1 to 3): the family gallery, every family's read-only map and timeline, registering with a name and a role, logging in with an emailed code, Google or Facebook, inviting a partner with a link that works once, sorting values together, writing the family vision, writing missions in private and submitting them to each other, seeing how well a mission fits the family's values and vision, looking at a mission in 3D, and seeing each other's changes at once. Someone without a family yet can write their own missions first and bring them along later. Visitors can keep favorites in their browser and start their own family with a copy of a roadmap they see. Comparing missions, setting priorities and planning the years come next. The design is in `docs/superpowers/specs/`, the original brief in `docs/reference/`.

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

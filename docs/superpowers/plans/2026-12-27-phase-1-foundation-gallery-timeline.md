# Family Roadmap Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deployable app where a visitor browses the gallery, opens any listed family's read-only roadmap with its timeline, and registers with a name and a role, in English and Bahasa Indonesia.

**Architecture:** One Node process serves the JSON API and the built React client from one port, backed by Postgres. Better Auth runs inside it with name-only (anonymous) accounts that can later attach an emailed code, Google or Facebook. Family data leaves the server only through `publicView`, plus `memberFamily`, which wraps it for the family's own members.

**Tech Stack:** Node 26 in Docker (23.6 or later locally, for built-in TypeScript), Hono 5, Better Auth 1.7, `pg` 8, Postgres 17, React 19, React Router 8, Vite 8, TypeScript 7, `node:test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-27-family-roadmap-design.md`, which builds on `docs/reference/build-prompt.md` and `docs/reference/prototype/`. "Prototype" below means that folder.

## Global Constraints

- Every interface text is written as `t('English', 'Bahasa Indonesia')`. Reuse the prototype's wording where it exists. "Milestone" is not translated. "Let's start yours" is "Ayo mulai milik Anda".
- Show durations ("≈ 3 years", "± 3 tahun"), never a target year, except on the timeline.
- Heaven never has a year, date or countdown.
- `publicView` names every field it returns. Never public: family description, vision image, value notes, importance, email addresses, a partner who has not joined.
- A hidden family and an unknown address give the same 404 body.
- Reduced motion turns all animation off. Every control works by keyboard and has a visible focus style.
- Colours, type and layout come from the prototype's stylesheet. Fonts are served by the app. No request goes to another site.
- No ORM, Tailwind, Framer Motion or state library.
- TypeScript runs directly in Node: imports end in `.ts`, no enums or parameter properties.
- All SQL uses parameters.
- Local ports: app 3300, Postgres 5435 on 127.0.0.1 only.

## Review Focus

1. **Double-clicking "Create my family"**, or retrying after a dropped connection: one family, no error page. Task 3.
2. **A wrong or expired emailed code**: the name-only account and its family stay intact, and the person can ask for another code. Task 3.
3. **A family with nothing published, or one starting in a future year**: the timeline still draws from the start to Heaven, with no broken "now" marker. Task 6.
4. **A damaged address or gallery cursor** (`/f/%00`, `?cursor=junk`): 404 or 400, never a 500. Task 4.
5. **Names with emoji, quotes, `<b>` tags or only spaces**: shown exactly as typed, or refused when blank. Tasks 3 and 8.

## File Structure

```
package.json  tsconfig.json  vite.config.ts  playwright.config.ts
Dockerfile  docker-compose.yml  railway.json  .env.example  .gitignore  .dockerignore  README.md
server/
  index.ts          start: read config, migrate, listen
  config.ts         environment variables, checked once
  db.ts             pool, tx(), migrate()
  migrations/001_core.sql
  app.ts            createApp(): middleware, API, static client
  auth.ts           Better Auth setup
  mail.ts           sending login codes
  link-account.ts   moving a name-only account's things to a real account
  families.ts       create, publicView, gallery queries, listing
  seed.ts           a published family for tests and local use
  test/helpers.ts   test database, app and signed-in client
shared/
  types.ts  vocabulary.ts  years.ts  names.ts  timeline.ts  examples.ts
client/
  index.html  main.tsx  styles.css
  lib/      api.ts  auth.ts  lang.tsx  me.tsx
  components/  Header  TabBar  Avatar  Icon  FamilyCard  StartCta  StartDialog  SignInOptions
               KeepBanner  FamilyMap  Timeline  YearPanel  ConnectMap  ValuesMatrix  MissionDrawer
  pages/    Gallery  FamilyPage  Home  Step01  OtherStart  NotFound
e2e/        gallery.spec.ts  roadmap.spec.ts  register.spec.ts
```

---

### Task 1: Running skeleton with database, Docker and Railway files

**Files:**
- Create: `package.json`, `tsconfig.json`, `.gitignore`, `.dockerignore`, `.env.example`, `Dockerfile`, `docker-compose.yml`, `railway.json`, `server/{index,config,db,app}.ts`, `server/migrations/001_core.sql`, `server/test/helpers.ts`
- Test: `server/test/config.test.ts`, `server/test/db.test.ts`

**Interfaces:**
- Produces:
  - `readConfig(env: NodeJS.ProcessEnv): Config` with `{ databaseUrl, authSecret, baseUrl, port, google?, facebook?, resend?, mailLogCodes, showExamples, onRailway }`, where `google` and `facebook` are `{ clientId, clientSecret }` and `resend` is `{ apiKey, from }`
  - `createPool(url: string): pg.Pool`, `tx<T>(pool, fn: (c: pg.PoolClient) => Promise<T>): Promise<T>`, `migrate(pool, authOptions?): Promise<void>`
  - `createApp(deps: { config: Config; pool: pg.Pool; sendCode: SendCode }): Hono`, with `type SendCode = (to: string, code: string, language: 'en' | 'id') => Promise<void>`
  - `testApp(): Promise<{ app, pool, codes: Map<string, string>, close() }>`: resets the `roadmap_test` database; `codes` holds the last code per address

- [ ] **Step 1: Set up the repository**

`git init -b main`, commit the existing `docs/`, then `git switch -c phase-1`. `package.json` has `"type": "module"` and these scripts:

| Script | Command |
|---|---|
| `db` | `docker compose up -d --wait db` |
| `dev:server` | `node --watch --env-file-if-exists=.env server/index.ts` |
| `dev:client` | `vite client` |
| `build` | `vite build client` |
| `start` | `node server/index.ts` |
| `typecheck` | `tsc --noEmit` |
| `test` | `node --test --test-concurrency=1 "server/test/*.test.ts" "shared/*.test.ts"` |
| `e2e` | `npm run build && playwright test` |

`tsconfig.json`: `strict`, `noEmit`, `allowImportingTsExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `jsx: react-jsx`.

- [ ] **Step 2: Write the failing config test**

```ts
const ok = { DATABASE_URL: 'postgres://x', BETTER_AUTH_SECRET: 's'.repeat(32), BETTER_AUTH_URL: 'https://a.example' }
test('names every missing required variable', () => {
  assert.throws(() => readConfig({}), /DATABASE_URL.*BETTER_AUTH_SECRET.*BETTER_AUTH_URL/s)
})
test('refuses the local secret and logged codes on an https address', () => {
  assert.throws(() => readConfig({ ...ok, BETTER_AUTH_SECRET: LOCAL_SECRET }), /BETTER_AUTH_SECRET/)
  assert.throws(() => readConfig({ ...ok, MAIL_LOG_CODES: 'true' }), /MAIL_LOG_CODES/)
})
test('a provider needs both of its keys', () => {
  assert.equal(readConfig({ ...ok, GOOGLE_CLIENT_ID: 'a' }).google, undefined)
})
test('examples show unless turned off', () => {
  assert.equal(readConfig(ok).showExamples, true)
  assert.equal(readConfig({ ...ok, SHOW_EXAMPLES: 'false' }).showExamples, false)
})
```

`LOCAL_SECRET` is exported from `config.ts` with the value `local-development-secret-not-for-production`.

- [ ] **Step 3: Run it, see it fail, implement `readConfig`, see it pass**

Run: `node --test server/test/config.test.ts`. Default `PORT` is 3300. `onRailway` is true when `RAILWAY_ENVIRONMENT_ID` is set.

- [ ] **Step 4: Write `001_core.sql`**

`"user"` is Better Auth's table and its `id` is `text`.

```sql
create table family (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  name text not null default '',
  name_is_auto boolean not null default true,
  pending_partner_name text not null default '',
  description text not null default '',
  starting_year int not null check (starting_year between 1950 and 2150),
  listed_in_gallery boolean not null default true,
  created_by text references "user"(id) on delete set null,
  other_start_of text references "user"(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index family_gallery on family (created_at desc, id desc) where listed_in_gallery;

create table family_member (
  family_id uuid not null references family(id) on delete cascade,
  user_id text not null unique references "user"(id) on delete cascade,
  role text not null check (role in ('wife','husband')),
  name text not null check (length(btrim(name)) between 1 and 30),
  joined_at timestamptz not null default now(),
  primary key (family_id, role)
);

create table family_value (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references family(id) on delete cascade,
  owner_user_id text references "user"(id) on delete cascade,
  preset_key text,
  name text not null,
  note text not null default '',
  quadrant text check (quadrant in ('do','plan','share','later')),
  position int not null default 0,
  check (family_id is not null or owner_user_id is not null)
);

create table family_vision (
  family_id uuid primary key references family(id) on delete cascade,
  title text not null default '',
  statement text not null default '',
  horizon_year int,
  value_ids uuid[] not null default '{}'
);

create table mission (
  id uuid primary key default gen_random_uuid(),
  owner_user_id text not null references "user"(id) on delete cascade,
  family_id uuid references family(id) on delete cascade,
  shared boolean not null default false,
  title text not null default '',
  description text not null default '',
  category text not null default 'family',
  start_year int not null,
  years int not null default 3 check (years between 0 and 80),
  classification text not null default 'want' check (classification in ('must','want','can')),
  value_must int not null default 5 check (value_must between 0 and 10),
  value_want int not null default 7 check (value_want between 0 and 10),
  value_can int not null default 5 check (value_can between 0 and 10),
  importance int not null default 3 check (importance between 1 and 5),
  expected_outcome text not null default '',
  priority_column text not null default 'want' check (priority_column in ('must','want','could','later')),
  position int not null default 0,
  planned boolean not null default false,
  status text not null default 'planned' check (status in ('planned','active','done','paused')),
  depends_on uuid references mission(id) on delete set null,
  submitted_at timestamptz,
  moved_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now()
);
create table mission_value (
  mission_id uuid references mission(id) on delete cascade,
  family_value_id uuid references family_value(id) on delete cascade,
  primary key (mission_id, family_value_id)
);
create table mission_milestone (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references mission(id) on delete cascade,
  title text not null default '',
  years_after_start int not null default 0 check (years_after_start between 0 and 80),
  done boolean not null default false
);
create table roadmap_version (
  family_id uuid references family(id) on delete cascade,
  number int not null,
  published_by text references "user"(id) on delete set null,
  published_at timestamptz not null default now(),
  confirmed_by_wife boolean not null,
  confirmed_by_husband boolean not null,
  snapshot jsonb not null,
  primary key (family_id, number)
);
```

- [ ] **Step 5: Write the failing database test**

Create a stand-in `"user"(id text primary key)` table, since Better Auth arrives in Task 3.

- `'migrating twice changes nothing'`: call `migrate(pool)` twice; `schema_migration` holds exactly `['001_core.sql']`.
- `'two servers starting together both succeed'`: `await Promise.all([migrate(a), migrate(b)])` with two pools resolves.
- `'one wife per family'`: a second `family_member` with role `wife` in one family is rejected with code `23505`.

- [ ] **Step 6: Implement `db.ts`, see the tests pass**

`migrate` holds `pg_advisory_lock(727001)` on its own client, runs each unapplied file in name order inside a transaction, and records it in `schema_migration(name)`. The test helper creates `roadmap_test` on `TEST_DATABASE_URL` (default `postgres://roadmap:roadmap@127.0.0.1:5435/roadmap_test`) and drops its `public` schema first.

Run: `npm run db && npm test`. Expected: all pass.

- [ ] **Step 7: Serve `/health` and the client**

`GET /health` runs `select 1` and returns `{ "ok": true }`, or 503. Unknown `/api/*` paths return 404 `{ "error": "not_found" }`. Other GETs serve `client/dist`, falling back to `index.html`. `index.ts` migrates, then listens on `0.0.0.0`; a failed migration logs the error and exits with code 1. On `SIGTERM` it closes the server and the pool. Test: `/health` returns 200.

- [ ] **Step 8: Add the Docker and Railway files**

- `Dockerfile`: `node:26-alpine`; the build stage runs `npm ci` and `npm run build`; the final stage installs with `--omit=dev`, copies `server`, `shared` and `client/dist`, runs as `node`, and starts `node server/index.ts` directly so it receives `SIGTERM`.
- `docker-compose.yml`: `db` (`postgres:17-alpine`, volume `db-data`, `pg_isready` health check, port `127.0.0.1:5435:5432`) and `app` (built here, port `3300:3300`, waits for a healthy `db`). Defaults: `BETTER_AUTH_URL=http://localhost:3300`, `BETTER_AUTH_SECRET` set to `LOCAL_SECRET`, `MAIL_LOG_CODES=true`. Optional keys pass through from `.env`.
- `railway.json`: builder `DOCKERFILE`, `healthcheckPath` `/health`, `numReplicas` 1.

- [ ] **Step 9: Check it in Docker**

Run: `docker compose up --build -d --wait && curl -s localhost:3300/health`
Expected: `{"ok":true}`

- [ ] **Step 10: Commit** — `feat: running skeleton with database, Docker and Railway files`

---

### Task 2: Shared language, years, names and example families

**Files:**
- Create: `shared/{types,vocabulary,years,names,examples}.ts`, `client/lib/lang.tsx`
- Test: `shared/rules.test.ts`

**Interfaces:**
- Produces, in `types.ts`:

```ts
export type Lang = 'en' | 'id'
export type T = (en: string, id: string) => string
export type Role = 'wife' | 'husband'
export type Flag = 'must' | 'want' | 'can'
export type Quadrant = 'do' | 'plan' | 'share' | 'later'
export type Column = 'must' | 'want' | 'could' | 'later'
export type Status = 'planned' | 'active' | 'done' | 'paused'
export type FamilyName = { auto: true; names: string[] } | { auto: false; text: string }
export type PublicValue = { id: string; presetKey: string | null; name: string; quadrant: Quadrant | null }
export type PublicMilestone = { id: string; title: string; after: number; done: boolean }
export type PublicMission = {
  id: string; by: Role; shared: boolean; title: string; description: string; category: string
  flag: Flag; must: number; want: number; can: number; startYear: number; years: number
  status: Status; column: Column; valueIds: string[]; outcome: string; milestones: PublicMilestone[]
}
export type PublicFamily = {
  id: string; example: boolean; name: FamilyName; members: Record<Role, { name: string } | null>
  startingYear: number
  vision: { title: string; statement: string; horizonYear: number; valueIds: string[] } | null
  values: PublicValue[]; missions: PublicMission[]
  version: { number: number; publishedAt: string } | null
}
export type GalleryCard = Pick<PublicFamily, 'id' | 'example' | 'name' | 'members' | 'startingYear'> & {
  horizonYear: number; vision: string; values: PublicValue[]; valueCount: number
  missionEnds: number[]; published: boolean
}
```

  - `years.ts`: `endYear(m)`, `milestoneYear(m, s)`, `duration(n, t)`, `durationShort(n, t)`, `progress(m)`
  - `names.ts`: `familyName(n: FamilyName, t: T): string`, `valueName(v: PublicValue, t: T): string`, `toCard(f: PublicFamily): GalleryCard`
  - `vocabulary.ts`: `roleLabel`, `flagInfo`, `columnInfo`, `quadrantInfo`, `statusLabel`, `categoryName`, each `(key, t)`, plus `CATEGORIES`, `PRESET_VALUES: { key, en, id }[]`, `COLUMNS`, `QUADRANTS`. Text comes from prototype `core.js`, with its keys renamed: `HARUS` to `must`, `INGIN` to `want`, `MAMPU` to `can`.
  - `examples.ts`: `exampleFamilies(t: T): PublicFamily[]`, five families with ids `example-santoso`, `example-wijaya`, `example-hartono`, `example-siregar`, `example-tan`
  - `lang.tsx`: `LangProvider`, `useLang(): { lang: Lang; setLang(l: Lang): void; t: T; date(iso: string): string }`

- [ ] **Step 1: Write the failing tests**

```ts
const en: T = (a) => a, id: T = (_, b) => b
test('durations, never target years', () => {
  assert.equal(duration(3, en), '≈ 3 years'); assert.equal(duration(1, en), '≈ 1 year')
  assert.equal(duration(3, id), '± 3 tahun'); assert.equal(duration(0, en), 'under a year')
  assert.equal(duration(0, id), 'kurang dari setahun')
})
test('automatic names follow the reader', () => {
  const n: FamilyName = { auto: true, names: ['Ana', 'Ben'] }
  assert.equal(familyName(n, en), 'The Ana & Ben Family')
  assert.equal(familyName(n, id), 'Keluarga Ana & Ben')
  assert.equal(familyName({ auto: true, names: ['Ana'] }, en), 'The Ana Family')
})
test('preset values translate, typed ones do not', () => {
  const v = { id: '1', quadrant: null }
  assert.equal(valueName({ ...v, presetKey: 'faith', name: 'Faith' }, id), 'Iman')
  assert.equal(valueName({ ...v, presetKey: null, name: 'Humour' }, id), 'Humour')
})
test('cards show three values, count the rest, fall back to 20 years', () => {
  const f = exampleFamilies(en)[0]
  const c = toCard({ ...f, vision: null })
  assert.equal(c.values.length, 3); assert.equal(c.valueCount, f.values.length)
  assert.equal(c.horizonYear, f.startingYear + 20)
})
test('examples keep the same ids in both languages', () => {
  const ids = (t: T) => exampleFamilies(t).flatMap(f => [f.id, ...f.missions.map(m => m.id)])
  assert.deepEqual(ids(en), ids(id)); assert.equal(new Set(ids(en)).size, ids(en).length)
})
```

- [ ] **Step 2: Run, see them fail, implement, see them pass**

Run: `npm test && npm run typecheck`. Card values follow square order do, plan, share, later, none. Port the example text from `sampleState` in `core.js` and `exampleFamilies` in `gallery.js`, leaving out private fields such as descriptions of the family and notes.

`lang.tsx` starts from `localStorage['lang']`, then `navigator.language`, and sets `<html lang>`.

- [ ] **Step 3: Commit** — `feat: shared vocabulary, durations, names and example families`

---

### Task 3: Accounts and starting a family

**Files:**
- Create: `server/{auth,mail,link-account,families}.ts`
- Modify: `server/app.ts`, `server/index.ts`, `server/test/helpers.ts`
- Test: `server/test/accounts.test.ts`

**Interfaces:**
- Consumes: Task 1's `Config`, `tx`, `migrate`, `SendCode`, `testApp`; Task 2's types.
- Produces:
  - `createAuth(config, pool, sendCode)`; `createSender(config): SendCode`
  - `linkAccount(pool, fromUserId: string, toUserId: string): Promise<void>`
  - `createFamily(pool, userId, input: { name: string; role: Role }): Promise<{ publicId: string }>`
  - `GET /api/config` → `{ showExamples, google, facebook, email }`, all booleans
  - `GET /api/me` → `Me | null`: `{ name, email: string | null, anonymous, language: Lang | null, family: { id: string; role: Role } | null, otherStart: { name: FamilyName; description: string } | null }`
  - `PATCH /api/me` `{ language }` → 204; `POST /api/families` `{ name, role }` → 201 `{ id }`; `DELETE /api/other-start` → 204
  - Test helper `client(app)`: keeps cookies, sends `Origin`, and has `get`, `post`, `patch`, `del`, `startFamily(name, role)`, `signInWithCode(email)`

- [ ] **Step 1: Write the failing tests**

- `'a name and a role are enough'`: `startFamily('Ana', 'wife')` gives 201; `/api/me` shows `anonymous: true`, `email: null`, role `wife`; the family has `name_is_auto` true.
- `'starting twice returns the same family'`: two `POST /api/families` sent with `Promise.all` give the same id, and one `family` row exists.
- `'blank or overlong names and unknown roles are refused'`: `'   '`, 31 letters, and role `'child'` each give 400 `{ error: 'invalid', field }`.
- `'names are stored as typed'`: `'Zoë 🌱 <b>O\'Neil</b>'` comes back unchanged.
- `'attaching an email keeps the family'`: after `signInWithCode`, the family id and role are the same, `anonymous` is false, and the name-only `user` row is gone.
- `'a wrong code changes nothing'`: a wrong code gives an error; `/api/me` still shows the same name-only account and family; a new code then works. Repeat with a code whose `verification.expiresAt` was moved into the past.
- `'signing in elsewhere finds the family'`: a second client using the same email sees the same family.
- `'an existing family wins over a new start'`: Ana has a family by email. A new browser starts another family with one mission inserted by SQL, then signs in as Ana. `/api/me` shows the first family and an `otherStart`; the mission belongs to Ana with `family_id` null and `submitted_at` null; the other family has `listed_in_gallery` false.
- `'a new start with a partner stays with the partner'`: as above with a second member. The family keeps that member, stays listed, and `otherStart` is null.
- `'removing the other start'`: `DELETE /api/other-start` removes only that family. The mission survives.
- `'writes from another site are refused'`: `POST /api/families` with `Origin: https://evil.example`, or none, gives 403.
- `'unconfigured providers are off'`: `/api/config` reports `google: false`.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test server/test/accounts.test.ts`

- [ ] **Step 3: Set up Better Auth**

- Plugins: `anonymous({ onLinkAccount })`, and `emailOTP` with `otpLength: 6`, `expiresIn: 600`, `allowedAttempts: 3`, `storeOTP: 'hashed'`.
- Sessions: `expiresIn` 365 days, `updateAge` 1 day. `user.additionalFields.language`: optional string.
- Social providers only when configured. Facebook uses `mapProfileToUser` to fall back to `facebook-<id>@no-email.invalid`; `/api/me` reports `.invalid` addresses as `null`. No provider goes in `trustedProviders`.
- Rate limits: enabled always except in tests; `/sign-in/anonymous` 20 an hour, `/email-otp/send-verification-otp` 5 every 10 minutes; `ipAddressHeaders: ['x-real-ip']`. Off Railway, `app.ts` replaces `x-real-ip` with the socket's address before anything reads it.
- `migrate` runs `getMigrations(auth.options)` from `better-auth/db/migration`, then `runMigrations()`, before the numbered files and under the same lock.

`createSender` posts to `https://api.resend.com/emails` in the user's language. With `mailLogCodes` it prints `login code for <address>: <code>` instead.

- [ ] **Step 4: Implement `linkAccount` in one transaction**

If the target has no family, move `family_member`, `mission.owner_user_id`, `family_value.owner_user_id` and `family.created_by` to it. If it has one:

1. Copy the values used by the new start's missions into rows owned by the person, and point those missions at the copies.
2. Give the missions to the person with `family_id` and `submitted_at` null, `planned` false, `depends_on` null.
3. Remove the name-only member. If nobody remains in that family, set `other_start_of` to the person and `listed_in_gallery` to false.

An error here must reach Better Auth, which then keeps the name-only account.

- [ ] **Step 5: Implement the routes**

`createFamily` uses a random 10-character `public_id` and the prototype's starting year: this year, or next year from October. When the user already has a family it returns that one, relying on the `user_id` unique constraint to settle two requests at once. Every write outside `/api/auth` needs an `Origin` equal to the origin of `baseUrl`.

- [ ] **Step 6: Run all tests**

Run: `npm test && npm run typecheck`. Expected: all pass.

- [ ] **Step 7: Commit** — `feat: name-only accounts, emailed codes, social login and starting a family`

---

### Task 4: Public roadmap and gallery data

**Files:**
- Modify: `server/families.ts`, `server/app.ts`
- Create: `server/seed.ts`
- Test: `server/test/public.test.ts`

**Interfaces:**
- Consumes: `PublicFamily`, `GalleryCard`, `toCard`, `client(app)`.
- Produces:
  - `publicView(pool, familyIds: string[]): Promise<PublicFamily[]>`, in the order asked
  - `seedFamily(pool, options?: { listed?: boolean; published?: boolean; partner?: boolean }): Promise<{ publicId: string; userIds: Record<Role, string> }>`: the Santoso example as real rows, with every private field filled by a text starting `PRIVATE-`. `node server/seed.ts` adds one locally.
  - `GET /api/gallery?cursor=` → `{ own: (GalleryCard & { listed: boolean }) | null, cards: GalleryCard[], next: string | null }`, 24 at a time, newest first
  - `GET /api/families/:id` → `PublicFamily`; `GET /api/family` → `PublicFamily & { listed: boolean; role: Role }`; `PATCH /api/family` `{ listed: boolean }` → 204

- [ ] **Step 1: Write the failing tests**

- `'only the allowed fields leave the server'`: the sorted key paths of a seeded `GET /api/families/:id` equal a list written out in the test, and the body contains neither `PRIVATE-` nor `@`.
- `'unpublished missions are not public'`: with `published: false`, `missions` is `[]` and `version` is null, in both the family and its card.
- `'the last version is what shows, with live ticks'`: after publishing, change a mission's title, tick a milestone and set the status to `done` by SQL. The title is the old one; the tick and the status are new.
- `'a deleted value disappears from published missions'`: delete a `family_value`; its id is in no mission's `valueIds`.
- `'a partner who has not joined is not named'`: `partner: false` with `pending_partner_name` set to `PRIVATE-Ben`; `members.husband` is null and `name.names` has one entry.
- `'hidden and unknown look the same'`: a visitor gets 404 with identical bodies for a hidden family, an unknown id and `/api/families/%00`. A member of the hidden family gets 200.
- `'either partner can hide the family'`: as the husband, `PATCH /api/family { listed: false }`; it leaves `cards`, and his `own` has `listed: false`. A visitor's PATCH gives 401.
- `'paging never skips or repeats'`: 50 families sharing one `created_at` come back over three pages, each once.
- `'a damaged cursor is refused'`: `?cursor=junk` gives 400.
- `'my family is listed once'`: `own` is set and `cards` leaves it out.
- `'a family being kept as another start is not public'`: with `other_start_of` set, its address gives 404.

- [ ] **Step 2: Run, see them fail, implement, see them pass**

Run: `npm test`. `publicView` reads members, values, vision and the latest `roadmap_version` with `= any($1)`, one query per table. The snapshot is a `PublicMission[]`; current `status` and `done` are laid over it by id. Vision is null when its statement is blank. The cursor is base64url of `[created_at, id]`; compare as a row, `(created_at, id) < ($1, $2)`, keeping Postgres's microseconds by passing the time as text.

- [ ] **Step 3: Add the response headers**

A strict policy through Hono's `secureHeaders`: `default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`. `/f/*` and `/api/families/*` send `X-Robots-Tag: noindex`. `/api/*` sends `Cache-Control: no-store`. Test all three.

- [ ] **Step 4: Commit** — `feat: public roadmap and gallery API`

---

### Task 5: App shell and gallery page

**Files:**
- Create: `vite.config.ts`, `client/{index.html,main.tsx,styles.css}`, `client/lib/{api,auth,me}.ts(x)`, `client/components/{Header,TabBar,Avatar,Icon,FamilyCard,StartCta}.tsx`, `client/pages/{Gallery,NotFound}.tsx`, `playwright.config.ts`
- Test: `e2e/gallery.spec.ts`

**Interfaces:**
- Consumes: every route from Tasks 3 and 4; `useLang`, `exampleFamilies`, `toCard`.
- Produces:
  - `api<T>(path, init?): Promise<T>`, throwing `ApiError { status, code, field? }`
  - `authClient` with the anonymous and email code plugins
  - `MeProvider`, `useMe(): { me: Me | null; config: AppConfig; loading: boolean; refresh(): Promise<void> }`
  - `<Avatar role size="sm|md|lg|xl" label pending? />`, `<Icon name size? />`
  - `useStartDialog(): { open(): void }`, filled in by Task 8

- [ ] **Step 1: Configure Vite and Playwright**

Vite proxies `/api` to 3300 and builds to `client/dist`. Playwright starts the built app on port 3310 against its own `roadmap_e2e` database, sending output to `test-results/server.log` so tests can read login codes. Projects: desktop 1280×800, tablet 820×1180, phone 390×844.

- [ ] **Step 2: Write the failing browser test**

- `'a visitor lands on the gallery'`: `/` shows the heading "Family gallery" and five cards labelled "Example family". The header has the brand, Gallery, the language switch and "Let's start yours", and no other navigation. The phone tab bar is absent.
- `'member pages send visitors to the gallery'`: `/family` ends at `/gallery`.
- `'the language switch is remembered'`: ID changes the heading to "Galeri keluarga" and `<html lang>` to `id`; both survive a reload.
- `'the floating button'`: absent at the top, present after scrolling, has class `center` at the end of the page, and does not overlap the last card's box.
- `'nothing comes from other sites'`: every request made by the page goes to the app's own address, and the console has no errors.
- `'no sideways scrolling'`: `document.documentElement.scrollWidth <= innerWidth` at each size.

- [ ] **Step 3: Port the stylesheet and build the shell**

Copy prototype `styles.css` to `client/styles.css`. Replace the ids it styles (`#nav`, `#tl` and the rest) with classes of the same name, and load the fonts from `@fontsource-variable/plus-jakarta-sans` and `@fontsource/cormorant-garamond` (500, 600, 500 italic). Port `ICONS` and `avatar()` from `core.js` as components.

Members see only the pages that exist: Timeline and Gallery for now. Later phases add the rest. A signed-in person without a family sees what a visitor sees.

- [ ] **Step 4: Build the gallery**

Port `gcard`, `miniLine` and the status row from `gallery.js`. A card is a link to `/f/:id`, or `/` for the member's own. Order: own family, real families, then examples after the last page when `showExamples` is on. Include "Show more", a loading state, an error with "Try again", and the member's Hide or Show control with a short confirmation. `StartCta` ports `ctaSync`.

- [ ] **Step 5: Run and commit**

Run: `npm run e2e -- gallery`. Expected: passes at all three sizes. Commit: `feat: app shell, languages and family gallery`

---

### Task 6: The timeline

**Files:**
- Create: `shared/timeline.ts`, `client/components/{Timeline,YearPanel}.tsx`, `client/pages/FamilyPage.tsx`
- Modify: `client/main.tsx`
- Test: `shared/timeline.test.ts`, `e2e/roadmap.spec.ts`

**Interfaces:**
- Produces:

```ts
export type TimelineItem =
  | { type: 'start' } | { type: 'vision' }
  | { type: 'mission'; mission: PublicMission }
  | { type: 'milestone'; mission: PublicMission; milestone: PublicMilestone }
export type TimelineData = {
  start: number; end: number; years: number[]
  items: Record<number, TimelineItem[]>          // missions and vision before milestones
  load: { year: number; count: number }[]
}
export function buildTimeline(f: PublicFamily): TimelineData
export type CaptionLayout = { detail: 0 | 1 | 2; row: Record<number, number>; width: Record<number, number>; height: number }
export function layoutCaptions(d: TimelineData, pxPerYear: number): CaptionLayout   // row -1: caption hidden
```

  - `<Timeline family readOnly />`

- [ ] **Step 1: Write the failing layout tests**

- `'missions sit at their end year, milestones at theirs'`, using a mission from 2027 lasting 3 years with a milestone after 1: items at 2030 and 2028.
- `'captions never overlap'`: for every example family and for 6, 20, 46, 64, 100, 140 and 320 pixels a year, no two visible captions in one row overlap, and no caption covers the stem of another that hangs lower.
- `'far out, only missions have captions'`: at 46, every year holding only milestones has row -1. At 140, at least one has a row of 0 or more.
- `'an empty family still has a journey'`: nothing published gives `years` equal to `[startingYear]` and `end` equal to `startingYear + 6`.
- `'twelve missions ending in one year'` share one entry and one caption.

- [ ] **Step 2: Implement by porting `tlData` and `tlRows` from `timeline.js`, see them pass**

Keep its constants: `TL_PAD` 56, `TL_MAX` 320, the three `TL_LOD` rows, and thresholds 64 and 140.

- [ ] **Step 3: Write the failing browser test, on `/f/example-santoso`**

- `'Heaven is always there'`: visible at the start, after scrolling to the end and after zooming; shows "∞", contains no digits, and is not a link when read-only.
- `'a year opens in place'`: choosing 2028 keeps the address, shows a panel under the timeline listing "Be debt-free and secure" with disabled checkboxes and "≈ 3 years"; Escape closes it and returns focus to the dot.
- `'zoom and jump'`: "+" widens the track, "Whole journey" makes it fit, "This year" brings the now marker into view.
- `'reading by keyboard'`: arrow keys scroll the focused timeline; Tab reaches the dots; Enter opens a year.
- `'dragging does not open a year'`: a 200-pixel mouse drag that starts on a dot scrolls and opens nothing.
- `'starts in the future'`: with the clock fixed at 2026, `example-tan` (2027) has no now marker, and "This year" goes to the start with a message.
- `'reduced motion'`: no running animations under `prefers-reduced-motion`.

- [ ] **Step 4: Build `Timeline` and `YearPanel`**

`FamilyPage` loads the family, or finds the example by id, and shows the strip with the name and "Back to the gallery". Unknown and hidden families show `NotFound`.

Position everything with one CSS variable, `--ppy`: `left: calc(56px + var(--d) * var(--ppy) * 1px)`, where `--d` is years from the start. Zooming animates that variable and the scroll position together, so React re-renders only when the caption layout changes. Draw the load curve in an SVG with `preserveAspectRatio="none"` and `vector-effect: non-scaling-stroke`, so it stretches by itself. Port wheel, pinch, drag, minimap, intro and arrival behaviour from `App.views.timeline.mount`, the panel from `tlDetail`, and the pointer from `tlSync`.

- [ ] **Step 5: Run and commit**

Run: `npm test && npm run e2e -- roadmap`. Commit: `feat: the family timeline`

---

### Task 7: The whole family map, read-only

**Files:**
- Create: `client/components/{FamilyMap,ConnectMap,ValuesMatrix,MissionDrawer}.tsx`, `client/pages/Home.tsx`
- Modify: `client/pages/FamilyPage.tsx`, `client/main.tsx`
- Test: `e2e/roadmap.spec.ts`

**Interfaces:**
- Consumes: `<Timeline>`.
- Produces: `<FamilyMap family={PublicFamily} readOnly banner? />`, used by `FamilyPage` and `Home`; `<MissionDrawer mission family onClose />`; `<ValuesMatrix values readOnly />`

- [ ] **Step 1: Write the failing browser tests**

- `'the whole map is there'`: heading "The Santoso Family", its vision statement, version 1, four stat tiles, sections "01 — Journey", "02 — Connect", "03 — Values", and both closing lines.
- `'connect groups missions by priority'`: Must have and Could have on the left, Want to have and Later on the right, each with a count that matches its missions; the filter question is shown.
- `'a mission opens read-only'`: the drawer shows its duration, flag, values, milestones and outcome, and no enabled field. It holds focus, closes with Escape, and returns focus.
- `'nothing leads into editing'`: no link on the page points to a member page.
- `'a family with nothing published'`: a seeded unpublished family shows "Roadmap in progress" and empty branches, with no errors.
- `'the matrix keeps two columns on a phone'`, and the branches become tiles.
- `'a member at home'`: signed in, `/` shows their own map.

- [ ] **Step 2: Build it and see the tests pass**

Port `App.views.timeline.render`, `connectMap` and `valuesMatrix(false)`. The drawer is a native `<dialog>` holding only public fields. For a member, `Home` shows the same map from `/api/family`. Stat tiles link only to pages that exist.

- [ ] **Step 3: Commit** — `feat: read-only family map`

---

### Task 8: Registering, coming back and keeping the roadmap

**Files:**
- Create: `client/components/{StartDialog,SignInOptions,KeepBanner}.tsx`, `client/pages/{Step01,OtherStart}.tsx`
- Modify: `client/main.tsx`, `client/components/Header.tsx`
- Test: `e2e/register.spec.ts`

**Interfaces:**
- Consumes: `authClient`, `useMe`, `useStartDialog`, `POST /api/families`, `PATCH /api/family`, `DELETE /api/other-start`.
- Produces: `<SignInOptions onDone={() => void} />`, reused by the join page in phase 2.

- [ ] **Step 1: Write the failing browser tests**

- `'register with a name and a role'`: "Let's start yours", type "Ana", choose Wife, "Create my family" → `/family` showing "The Ana Family". The header now has the member menu and no "Let's start yours". The family is in the gallery for a second, separate browser.
- `'a blank name is explained'`: the dialog stays open, says "Type your name to begin.", and focuses the field.
- `'double-clicking creates one family'`, and no error shows.
- `'keep your roadmap'`: the reminder is under the header on every page; entering an email and the code from `test-results/server.log` removes it; the family is unchanged.
- `'come back in a new browser'`: "I already have one", same email and code → Ana's timeline.
- `'a wrong code can be tried again'`: shows "That code is not right. Check it, or send a new one."
- `'hide from the gallery'`: switching it off in Step 01 removes the card for the second browser, and `/f/:id` there shows the not-found page.
- `'names are text'`: a name of `<b>Ana</b>` appears with its brackets.
- `'only configured logins show'`: no Google or Facebook button in this run.
- `'the whole flow in Indonesian'` ends with "Keluarga Ana".

- [ ] **Step 2: Build it and see the tests pass**

`StartDialog` ports `App.modals.fresh`, minus its prototype notes, and adds: "Your family appears in the gallery. You can hide it at any time." / "Keluarga Anda tampil di galeri. Anda bisa menyembunyikannya kapan saja." It signs in anonymously only when nobody is signed in, then posts the family. The button is disabled while working.

`Step01` for now shows the name, role, family name, starting year, gallery switch and "Keep your roadmap". Phase 2 makes the rest editable. `KeepBanner` says that this browser is the only way in, and shows only for name-only accounts when at least one login is configured. After sign-in, a person with an `otherStart` lands on `OtherStart`, which explains what happened, shows the other family's name and description, and offers "Remove it" and "Keep it for now".

- [ ] **Step 3: Commit** — `feat: registering, signing in and keeping the roadmap`

---

### Task 9: Ready to deploy

**Files:**
- Create: `README.md`
- Modify: whatever the checks below show

- [ ] **Step 1: Write the README**

Three parts: run it (`docker compose up --build`), develop it (`npm run db`, `dev:server` and `dev:client`, with `BETTER_AUTH_URL=http://localhost:5173`), and put it on Railway:

1. Create a project and add Railway's PostgreSQL.
2. Add a service from the GitHub repository.
3. Set `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `BETTER_AUTH_SECRET` from `openssl rand -base64 32`, and `PORT=3300`.
4. Generate a domain for port 3300, set `BETTER_AUTH_URL` to it with `https://`, and redeploy.
5. Optional: `RESEND_API_KEY` and `MAIL_FROM`; the Google and Facebook keys, with callbacks `<address>/api/auth/callback/google` and `/facebook`.

State that Railway does not read `docker-compose.yml`, that the app must stay at one replica, and that without step 5 nobody can recover a lost browser.

- [ ] **Step 2: Run everything from a clean start**

Run: `docker compose down && npm ci && npm run db && npm run typecheck && npm test && npm run e2e`
Expected: no type errors, all tests pass. Do not add `-v`: it would delete the local database volume.

- [ ] **Step 3: Check the real container**

Run: `docker compose up --build -d --wait`, then register a family at `http://localhost:3300`, run `docker compose restart app`, and reload. Expected: still signed in, family still there, and `docker compose exec app id -u` is not 0.

- [ ] **Step 4: Compare with the prototype**

Take screenshots of the gallery and `/f/example-santoso` at 1280 and 390 pixels wide, beside the prototype at the same sizes. Fix differences in spacing, type and colour unless the design asks for them.

- [ ] **Step 5: Commit** — `docs: running and deploying the app`

---

## Left for later phases

- **2:** the rest of Step 01, vision, share link, joining, notifications, live sync.
- **3:** mission editor, holding list for missions from another start, 3D view, "Only my own missions for now".
- **4 and 5:** readiness, comparison, board, planner, publishing.
- **6:** editable home, legacy page, privacy page, leaving and deleting.

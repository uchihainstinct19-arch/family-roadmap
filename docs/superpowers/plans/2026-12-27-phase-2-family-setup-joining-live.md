# Family Roadmap Phase 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A couple sets up their family together: names, values on the matrix, an optional vision, a share link the partner joins from, notifications, and every change reaching the other partner at once.

**Architecture:** `/api/me` carries one snapshot of the person's own family, built by a new `memberView`. Each write is a small endpoint under `/api/family`. One middleware there announces every successful write over server-sent events, and each open page reloads its snapshot. The event carries no data.

**Tech Stack:** As in phase 1, plus `hono/streaming` (already installed) and `qrcode-generator` 2.0.4 (named in the design), loaded only when the QR code is shown.

**Spec:** `docs/superpowers/specs/2026-12-27-family-roadmap-design.md`, `docs/reference/build-prompt.md` sections 6, 7 and 12, and `docs/reference/prototype/js/{setup,gallery,core}.js`. "Prototype" below means that folder.

## Global Constraints

- Every interface text is written as `t('English', 'Bahasa Indonesia')`. Reuse the prototype's wording where it exists.
- `publicView` stays the only source of public data and does not change shape. Never public: family description, vision image, value notes, agreement marks, discussion, invitations, notifications, email addresses, a partner who has not joined.
- Share link: 128 random bits, works once, expires after 7 days, can be revoked. One live link per family.
- Limits, in characters: person's name 30, family name 60, description 240, value name 40, value note 240, vision title 80, statement 600, discussion note 600. Starting year 1950 to 2100. Horizon year from the starting year to 2150. At most 30 values. Image 500 KB, longest side 900 px.
- Text saves 600 ms after typing stops, and when the field is left. A short "Saved" follows. An incoming change never overwrites the field someone is typing in.
- Every drag has a button alternative. Reduced motion turns animation off. No request goes to another site.
- All SQL uses parameters. TypeScript runs directly in Node, imports end in `.ts`. No new dependency except `qrcode-generator`.
- The repository is public: no real names, email addresses or keys in code, tests or commits.

## Review Focus

1. **Both partners open the link at once, or one person double-clicks "Join":** exactly one join, the family never gets a third person, and the second click is not an error page. Task 3.
2. **One partner rewrites the vision while the other presses "I agree":** the agreement is refused, never attached to wording they did not see. Task 5.
3. **The connection drops, or the server restarts, while someone is typing:** the text stays on screen, they are told it is not saved, and it saves when the connection returns. Task 6.
4. **Many tabs, or a phone that slept:** hidden tabs give up their live connection (browsers allow six per site without HTTP/2) and catch up when shown. Task 6.
5. **The partner removes a value while it is being dragged or edited here:** nothing crashes, and the page says it is gone. Task 8.

## Not in this phase

Missions and Step 03 onwards, the activity list, "Only my own missions for now", Settings, leaving a family, the rejoin link, and deleting an account. Steps 03 to 07 show in the step strip as locked.

## File Structure

```
server/migrations/002_setup.sql   invitation, notification, note, extra vision columns
server/member-view.ts    memberView(): what one partner may see. Used by readMe
server/setup.ts          names, description, year, swapping roles
server/invitations.ts    create, revoke, look up, accept, decline
server/values.ts         add, change, move, remove
server/vision.ts         fields, agreement, image, discussion
server/notices.ts        notify(), readNotices(), markRead()
server/live.ts           createHub(): who is connected, and telling them
server/limit.ts          createLimiter(): requests per address
server/family-routes.ts  /api/family/*: membership check, validation, announcing
server/input.ts          readBody, readName, readText, readYear (moved out of app.ts)
shared/steps.ts          stepStates(): done, open or locked
client/lib/drag.ts       useDrag(): the prototype's pointer drag
client/lib/save.ts       useSaved(): typing, saving, not overwriting
client/components/       SavedField  StepStrip  PeopleFields  InviteBlock  QrCode  ValueEditor  Thread  Bell
client/pages/            Vision  Join
e2e/                     family.spec.ts  values.spec.ts  vision.spec.ts  join.spec.ts  couple.spec.ts
```

---

### Task 1: One snapshot for the family's own members

**Files:**
- Create: `server/migrations/002_setup.sql`, `server/member-view.ts`, `server/input.ts`, `shared/steps.ts`
- Modify: `shared/types.ts`, `server/{account,app,families}.ts`, `client/lib/me.tsx`, `client/pages/{Home,Step01}.tsx`, `client/components/Header.tsx`
- Test: `server/test/member.test.ts`, `shared/steps.test.ts`; adapt tests that read `GET /api/family`

**Interfaces:**
- Produces, in `shared/types.ts`:

```ts
export type Notice = { id: string; type: 'joined' | 'declined'; params: Record<string, string | number>; at: string; read: boolean }
export type Note = { id: string; by: Role; name: string; text: string; at: string }
export type Invitation = { status: 'pending' | 'expired' | 'accepted' | 'declined' | 'revoked'; url: string | null; expiresAt: string }
export type MemberFamily = PublicFamily & {
  role: Role; listed: boolean; description: string; partnerName: string   // '' once they have joined
  notes: Record<string, string>                                            // value id to why it matters
  invitation: Invitation | null                                            // the latest one; url only while pending
  visionDraft: { title: string; statement: string; horizonYear: number | null; valueIds: string[]; skipped: boolean
                 agreed: Record<Role, boolean>; image: string | null; discussion: Note[] }   // image is an address
}
```

- `memberView(pool, userId): Promise<MemberFamily | null>` starts from `publicView` and adds the private fields. An automatic name includes the invited partner's name here, and only here.
- `Me.family` becomes `MemberFamily | null`; `Me` gains `notices: Notice[]` (newest 20). `GET /api/family` and `readOwnFamily` go: the gallery's own card uses `memberView`.
- `stepStates(f: MemberFamily): { id: StepId; state: 'done' | 'open' | 'locked' }[]`, with `StepId = 'family' | 'vision' | 'missions' | 'ready' | 'compare' | 'review' | 'plan'`. `family` is done with one value or more. `vision` is done with a statement or when skipped. From `missions` on, locked in this phase.
- `useMe()` gains `sync(): Promise<void>`: a quiet reload that keeps what is on screen when it fails, and ignores an answer older than one already shown.

**Migration `002_setup.sql`:**

```sql
create table invitation (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references family(id) on delete cascade,
  token text not null unique,
  status text not null default 'pending' check (status in ('pending','accepted','declined','revoked')),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create unique index one_live_invitation on invitation (family_id) where status = 'pending';

create table notification (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user"(id) on delete cascade,
  family_id uuid not null references family(id) on delete cascade,
  type text not null,
  params jsonb not null default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notification_newest on notification (user_id, created_at desc);

create table note (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references family(id) on delete cascade,
  mission_id uuid references mission(id) on delete cascade,
  author_id text references "user"(id) on delete set null,
  author_name text not null,
  author_role text not null check (author_role in ('wife','husband')),
  text text not null,
  created_at timestamptz not null default now()
);

alter table family_vision
  add skipped boolean not null default false,
  add agreed_by_wife boolean not null default false,
  add agreed_by_husband boolean not null default false,
  add image bytea, add image_type text, add image_version int not null default 0;
```

The invited role is not stored: it is always the role nobody holds. A note without a `mission_id` belongs to the vision.

- [ ] **Step 1: Write the failing tests**

```ts
test('members see their private fields, visitors do not', async () => {
  // a listed family with description, a value note, a vision with an image, a discussion note and an invitation
  const mine = (await ana.me()).family
  assert.equal(mine.description, 'SECRET-description'); assert.equal(mine.notes[valueId], 'SECRET-note')
  const seen = await (await visitor.get(`/api/families/${mine.id}`)).text() + await (await visitor.get('/api/gallery')).text()
  assert.doesNotMatch(seen, /SECRET|token|agreed|discussion|invitation/)
})
test('an invited partner is named to the family only', async () => {
  assert.deepEqual((await ana.me()).family.name, { auto: true, names: ['Ana', 'Ben'] })
  assert.deepEqual((await (await visitor.get(`/api/families/${id}`)).json()).name, { auto: true, names: ['Ana'] })
})
test('a horizon before the starting year counts as the starting year', …)   // publicView gives max(horizon, start)
// shared/steps.test.ts
test('the vision opens with the first value', …)          // no values: vision 'locked'; one value: 'open'
test('a skipped vision is done', …)
test('steps from missions on are locked', …)
```

- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail because `family.description` and `stepStates` do not exist.
- [ ] **Step 3:** Write the migration, types, `memberView` and `stepStates`; move the input readers to `server/input.ts` and add `readText(v, max)` (trimmed, no control characters except line breaks, or null) and `readYear(v, min, max)`.
- [ ] **Step 4:** Switch `Me`, the header, Home and Step 01 to `me.family`, and add `sync()`.
- [ ] **Step 5:** Run `npm run typecheck && npm test && npx playwright test`. Expected: all pass.
- [ ] **Step 6:** Commit `feat: one snapshot of the family for its members`.

---

### Task 2: Editing names, description and year

**Files:**
- Create: `server/setup.ts`, `server/family-routes.ts`
- Modify: `server/app.ts` (mount at `/family`, move the `listed` switch here)
- Test: `server/test/setup.test.ts`

**Interfaces:**
- Consumes: `readName`, `readText`, `readYear`, `memberView`.
- Produces:
  - `familyRoutes(deps): Hono`. Its first middleware finds the person's family, answers 404 `not_found` without one, and sets `member: { userId, familyId, role }`.
  - `updateFamily(pool, member, patch): Promise<'ok' | 'joined'>` for `PATCH /api/family` with any of `{ listed, name, description, startingYear, myName, partnerName }`. An unusable field gives 400 `{ error: 'invalid', field }` and changes nothing.
  - `swapRole(pool, member): Promise<'ok' | 'joined'>` for `POST /api/family/swap-role`.
  - `'joined'` becomes 409 `{ error: 'joined' }`.
- **[call]** After the partner joins, each person edits only their own name.

- [ ] **Step 1: Write the failing tests**

```ts
test('the family name follows the names until someone edits it', async () => {
  await ana.patch('/api/family', { partnerName: 'Ben' })
  assert.deepEqual((await ana.me()).family.name, { auto: true, names: ['Ana', 'Ben'] })
  await ana.patch('/api/family', { name: 'Team Ana' })
  assert.deepEqual((await ana.me()).family.name, { auto: false, text: 'Team Ana' })
  await ana.patch('/api/family', { name: '  ' })
  assert.deepEqual((await ana.me()).family.name, { auto: true, names: ['Ana', 'Ben'] })
})
test('one bad field changes nothing', …)               // { description: 'x', startingYear: 1200 }: 400, field 'startingYear', description still ''
test('roles swap until the partner joins', …)          // 204 and role 'husband'; with a partner 409 and role unchanged
test('a joined partner cannot be renamed by the other', …)   // partnerName: 409; myName changes only mine
test('people without a family cannot reach family routes', …) // 404 on PATCH /api/family; 401 when signed out
```

- [ ] **Step 2:** Run `node --test server/test/setup.test.ts`. Expected: 404s and 400s where 204 is asserted.
- [ ] **Step 3:** Implement `updateFamily` and `swapRole`, each in one transaction that locks the family row (`select … for update`), so they cannot cross with a join.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: edit family names, description and starting year`.

---

### Task 3: The share link and joining

**Files:**
- Create: `server/invitations.ts`, `server/notices.ts`, `server/limit.ts`
- Modify: `server/{app,family-routes,families,link-account}.ts`, `shared/names.ts`
- Test: `server/test/invitations.test.ts`; extend `server/test/accounts.test.ts`

**Interfaces:**
- Produces:
  - `newInvitation(c, familyId): Promise<void>`: 16 random bytes as base64url; any pending one becomes revoked first. `createFamily` calls it, so a link exists from the start.
  - `POST /api/family/invitation` (204; a live link is kept as it is; 409 `joined` with two partners) and `DELETE /api/family/invitation`.
  - `GET /api/invitations/:token` gives `{ status, inviter: string, inviterRole: Role, familyName: FamilyName, role: Role, expiresAt, suggestedName: string, you: 'visitor' | 'free' | 'solo' | 'own' | 'partnered', brings: { title, category, flag, years }[] }`. For any status but `pending`, only `{ status, you }`. Unknown token: 404.
  - `POST /api/invitations/:token/accept` with `{ name, role }`: 200 `{ missions: number, values: number }`. Errors, all 409: `not_open` (used, revoked or expired), `partnered`, `own`, `changed` (the role shown is no longer the free one).
  - `POST /api/invitations/:token/decline`: 204, no account needed. The inviter's own family gets 409 `own`.
  - `notify(c, familyId, type, params, except?: userId)` writes one notice for each member but `except`. `readNotices(pool, userId)`. `POST /api/me/notices/read` marks all as read.
  - `valueKey(v: { presetKey: string | null; name: string }): string` in `shared/names.ts`: the preset's key when the name matches a preset in either language, otherwise the lower-case trimmed name.
  - `createLimiter(max, windowMs): (address: string) => boolean`, in memory. Invitation routes: 60 a minute per address. It follows `RATE_LIMIT` and takes the address the way the login limit does.

**Accepting, in one transaction:** lock the family row; set the invitation to `accepted` only where the token matches, it is pending and has not expired; stop when no row changed. Then:

1. Which missions come: those in the person's solo family, or, without a family, the ones they own outside any family. Missions set aside earlier "from your other start" stay set aside when the person has a solo family.
2. Each value those missions use is matched by `valueKey` to a family value. Unmatched ones are added with no square.
3. The missions get the new `family_id` and `submitted_at = now()`.
4. The solo family is deleted, and the person becomes a member under the name they gave.
5. The family's `pending_partner_name` is cleared, and the inviter gets `joined` with `{ name, missions, values }`.

A second accept by the same person after success gives 200 with zeros.

**In `link-account.ts`:** notices and note authorship move to the kept account. A family set aside has its link revoked. When a partner stays behind, the agreement of the person who left is cleared.

- [ ] **Step 1: Write the failing tests**

```ts
test('a partner joins from the link and the inviter is told', async () => {
  // Ben, signed in without a family, accepts Ana's link
  assert.equal((await ben.me()).family.id, (await ana.me()).family.id)
  assert.deepEqual((await ana.me()).notices.map(n => [n.type, n.params, n.read]), [['joined', { name: 'Ben', missions: 0, values: 0 }, false]])
})
test('two people accepting at once: one gets in', async () => {
  const codes = (await Promise.all([ben, tom].map(p => p.post(accept, { name: 'X', role: 'husband' })))).map(r => r.status)
  assert.deepEqual(codes.sort(), [200, 409])
})
test('accepting twice is not an error', …)                       // 200, 200, one member row, one notice
test('used, revoked, expired and unknown links do not open', …)  // expired by moving expires_at into the past; 409 on accept, 404 unknown; preview gives { status, you } only
test('missions from a solo family come along as submitted', async () => {
  // Ben's solo family: values Faith (preset) and 'Musik'; 3 missions. Ana's family has 'faith' and nothing else
  assert.deepEqual(await r.json(), { missions: 3, values: 1 })
  // every mission: family_id is Ana's, submitted_at set; Ben's solo family is gone; 'Musik' has quadrant null; Faith is not doubled
})
test('someone with a partner cannot join another family', …)     // 409 'partnered', nothing changed
test('the link shows only what an invited person needs', …)      // keys exactly as listed; no email, description, values or missions of the family
test('declining needs no account, closes the link and tells the inviter', …)
test('a swapped role is noticed before joining', …)              // Ana swaps, Ben accepts as 'husband': 409 'changed'
test('a new link replaces an old one that expired', …)           // POST /api/family/invitation gives a different url; the old token is refused
test('a family that was set aside cannot be joined', …)          // in accounts.test.ts
test('guessing links is slowed down', …)                         // RATE_LIMIT on: request 61 gives 429
```

- [ ] **Step 2:** Run `node --test server/test/invitations.test.ts`. Expected: 404 on every new route.
- [ ] **Step 3:** Implement the files above. `X-Robots-Tag: noindex` also covers `/join/*`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit `feat: share link, joining and notifications`.

---

### Task 4: Values

**Files:**
- Create: `server/values.ts`
- Modify: `server/family-routes.ts`
- Test: `server/test/values.test.ts`

**Interfaces:**
- Consumes: `valueKey`, `member`.
- Produces: `POST /api/family/values` `{ name }` gives 201 `{ id }`; a name that matches a preset in either language is stored as that preset. `PATCH /api/family/values/:id` takes `{ note }` or `{ quadrant: Quadrant | null, before?: string | null }`, where `before` is the value it goes in front of and nothing means last. `DELETE /api/family/values/:id` also takes it out of the vision. Errors: 409 `duplicate`, 409 `full` at 30, 404 for a value that is gone or belongs to another family.

- [ ] **Step 1: Write the failing tests**

```ts
test('a preset typed in Indonesian is the preset', …)      // 'iman' is stored with preset_key 'faith'; then 'Faith' gives 409 'duplicate'
test('a value moves to a square and an order', async () => {
  // a, b, c placed in 'do'; move c with { quadrant: 'do', before: a }
  assert.deepEqual(names(await ana.me(), 'do'), ['c', 'a', 'b'])
})
test('two values added at once keep both and their order', …)  // Promise.all of two POSTs: 2 rows, different positions
test('another family’s value cannot be touched', …)            // PATCH, DELETE and before: 404, unchanged
test('removing a value takes it out of the vision', …)
test('names are 1 to 40 characters and 30 values fit', …)
```

- [ ] **Step 2:** Run `node --test server/test/values.test.ts`. Expected: 404 on every route.
- [ ] **Step 3:** Implement. Each change locks the family row, then numbers the positions again from 0.
- [ ] **Step 4:** Run `npm test`. Expected: all pass. Commit `feat: family values`.

---

### Task 5: Vision

**Files:**
- Create: `server/vision.ts`
- Modify: `server/{family-routes,app}.ts` (the image route gets its own 500 KB limit)
- Test: `server/test/vision.test.ts`

**Interfaces:**
- Produces, all under `/api/family/vision`, all 409 `locked` while the family has no value:
  - `PATCH` any of `{ title, statement, horizonYear, valueIds, skipped }`. A changed statement clears the other partner's agreement; an empty one clears both.
  - `POST /agreement` `{ agreed: boolean, statement: string }`: 409 `changed` when the statement is not the one saved.
  - `POST /notes` `{ text }`: 201.
  - `PUT /image` with the picture as the body; `GET /image`; `DELETE /image`. JPEG, PNG or WebP, told by the first bytes and never by the declared type, else 400 `invalid`. Over 500 KB: 413. At most 20 uploads per 10 minutes and address.
- Writing a statement sets `skipped` to false.

- [ ] **Step 1: Write the failing tests**

```ts
test('the vision waits for the first value', …)                       // 409 'locked', then 204 after adding one
test('editing the statement clears only the other partner’s agreement', …)
test('editing the title keeps both agreements', …)
test('nobody agrees to wording they have not seen', async () => {
  await ben.patch('/api/family/vision', { statement: 'New words' })
  const r = await ana.post('/api/family/vision/agreement', { agreed: true, statement: 'Old words' })
  assert.equal(r.status, 409); assert.equal((await ana.me()).family.visionDraft.agreed.wife, false)
})
test('the horizon is between the starting year and 2150', …)
test('only values of this family can carry the vision', …)            // a foreign id: 400, field 'valueIds'
test('a picture is stored, shown to both partners and to nobody else', …)  // GET as visitor 401, as another family 404
test('a page dressed up as a picture is refused', …)                  // '<script>' sent as image/png: 400
test('a picture over 500 KB is refused', …)
test('notes carry the author’s current name', …)
```

- [ ] **Step 2:** Run `node --test server/test/vision.test.ts`. Expected: 404 on every route.
- [ ] **Step 3:** Implement. The picture is sent with its stored type, and `memberView` gives its address as `/api/family/vision/image?v=<image_version>`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass. Commit `feat: family vision`.

---

### Task 6: Changes reach the other partner

**Files:**
- Create: `server/live.ts`, `client/lib/save.ts`, `client/components/SavedField.tsx`
- Modify: `server/{app,family-routes,index}.ts`, `client/lib/{me.tsx,api.ts}`
- Test: `server/test/live.test.ts`, `e2e/family.spec.ts`

**Interfaces:**
- Produces:
  - `createHub(): { add(familyId, send: () => void, close: () => void): () => void; changed(familyId: string): void; closeAll(): void }`. It becomes part of `Deps`. Comment there: one server only; Postgres `LISTEN/NOTIFY` when there are more.
  - `GET /api/events`: `text/event-stream`, an event named `changed` with empty data, and a heartbeat every 25 seconds. 404 without a family.
  - The middleware in `family-routes.ts` calls `hub.changed(familyId)` after every successful write. Accepting and declining call it themselves. Accepting also calls it for the solo family that closed.
  - On SIGTERM, `index.ts` calls `hub.closeAll()` before `server.close()`. Without this, open connections would hold up every redeploy.
  - `MeProvider` keeps one `EventSource` while the person has a family and the page is visible. It calls `sync()` on `changed` and each time the connection opens.
  - `useSaved(value: string, save: (v: string) => Promise<void>)` gives `{ text, onChange, onBlur, onFocus, state: 'idle' | 'saving' | 'saved' | 'failed' }`. It saves after 600 ms, on leaving the field, and on leaving the page. It takes over an incoming value only when the field is not focused and nothing is waiting to be saved. After a failure it keeps the text and tries again when `sync()` next succeeds.
  - `<SavedField label value save multiline? maxLength placeholder? type? hint? />`, showing "Saved" / "Tersimpan" or "Not saved yet. Trying again." / "Belum tersimpan. Sedang dicoba lagi." with `role="status"`.

- [ ] **Step 1: Write the failing server tests**

```ts
test('a change is announced to the family and to nobody else', …)   // Ben's stream receives 'changed'; another family's receives nothing in 200 ms
test('the event carries no family data', …)                         // raw stream text is exactly 'event: changed\ndata: \n\n'
test('a refused change is not announced', …)                        // PATCH with a bad year: no event
test('closing the hub ends every stream', …)                        // the reader reports done
```

- [ ] **Step 2:** Run `node --test server/test/live.test.ts`. Expected: 404 on `/api/events`.
- [ ] **Step 3:** Implement the hub, the route with `streamSSE`, the middleware and the shutdown. Run `npm test`. Expected: all pass.
- [ ] **Step 4: Write the failing browser tests** on the Step 01 description field, the first `SavedField` in use:

```ts
test('what one partner types appears for the other', …)             // two browser contexts, no reload
test('a change from the partner does not disturb what I am typing', …)  // Ana types and keeps focus; Ben saves; Ana's text stays
test('typing survives a lost connection', …)                        // context.setOffline(true), type, see "Not saved yet", setOffline(false), the server has it
test('a hidden page catches up when shown', …)                      // dispatch visibilitychange with document.hidden mocked; no open stream while hidden
```

- [ ] **Step 5:** Run `npx playwright test family.spec`. Expected: fail, since the field does not exist.
- [ ] **Step 6:** Implement `useSaved`, `SavedField`, the `EventSource`, and the description field in Step 01.
- [ ] **Step 7:** Run `npm run typecheck && npm test && npx playwright test`. Expected: all pass. Then `docker compose up --build -d --wait app`, open the app in a browser, and time `docker compose stop app`. Expected: under 3 seconds.
- [ ] **Step 8:** Commit `feat: live changes and saved fields`.

---

### Task 7: Step 01, people and invitation

**Files:**
- Create: `client/components/{StepStrip,PeopleFields,InviteBlock,QrCode}.tsx`
- Modify: `client/pages/Step01.tsx`, `client/components/{Header,TabBar,Icon}.tsx`, `package.json`
- Test: `e2e/family.spec.ts`

**Interfaces:**
- Consumes: `SavedField`, `stepStates`, `MemberFamily`.
- Produces: `<StepStrip current={StepId} />` under the header on step pages: number, name, state, "optional" at the vision, ending in "Our family timeline". Locked steps are not links and say so to screen readers. `memberPages` gains Vision for the desktop menu; the phone tab bar stays Timeline, Family, Gallery and reaches the vision through the strip.

Field order: your name, partner's name, swap roles, invite your partner, family name, description, starting year, gallery switch, then the values block (Task 8), then "Continue" with the reason beside it while it is disabled. The prototype's `memberRows`, `nameHint`, `inviteBlock`, `drawQR` and `familyFoot` give the layout and wording. Leave out its two "Prototype:" texts and "Open the link as your partner". "Skip the vision and write missions" waits for phase 3.

- [ ] **Step 1: Write the failing tests**

```ts
test('a new family arrives with its name filled in and a link ready', …)  // '#shareLink' value matches /\/join\/[\w-]{22}$/, expiry date shown
test('the family name follows the names until it is edited', …)           // also in Indonesian: 'Keluarga Ana & Ben'
test('swapping roles moves my name to the other role', …)
test('the link can be copied, shown as a QR code, revoked and made again', …)  // clipboard text equals the field; the QR is an svg with a label; the new link differs
test('copying works by hand when the browser refuses', …)                 // clipboard rejects: the link is selected and the toast says so
test('steps show what is done, open and locked', …)
test('Step 01 fits a phone and a tablet in both languages', …)            // noSidewaysScroll
```

- [ ] **Step 2:** Run `npx playwright test family.spec`. Expected: the new tests fail.
- [ ] **Step 3:** Run `npm install qrcode-generator@2.0.4` and implement. `QrCode` imports the library when it first shows.
- [ ] **Step 4:** Compare Step 01 with the prototype at 1280 and 390 px. Expected: same order, spacing and type; differences only where this plan names them.
- [ ] **Step 5:** Run the typecheck, server tests and browser tests. Expected: all pass. Commit `feat: step 01, people and invitation`.

---

### Task 8: The values matrix

**Files:**
- Create: `client/lib/drag.ts`, `client/components/ValueEditor.tsx`
- Modify: `client/components/ValuesMatrix.tsx` (gains an optional `edit` prop; read-only use stays as it is), `client/pages/Step01.tsx`
- Test: `e2e/values.spec.ts`

**Interfaces:**
- Produces:
  - `useDrag(onDrop: (id: string, zone: string, before: string | null) => void): RefObject<HTMLElement>`, the prototype's helper kept to one container: starts after 6 px, a tilted copy follows the pointer, `drop-on` and `drop-before` mark the target, Escape and `pointercancel` drop nothing, and the click after a drag is swallowed. Cards need it again in phase 5.
  - `ValuesMatrix` prop `edit?: { selected: string | null; onSelect(id: string | null): void }`.
  - `ValueEditor` for the selected value: why it matters, buttons for the four squares and "Not placed yet", "Earlier" and "Later" within the square, and Remove.

- [ ] **Step 1: Write the failing tests**

```ts
test('a suggested value lands in the tray and is dragged into a square', …)
test('a value is dragged between squares and into a new order', …)       // order survives a reload
test('the same works with a finger', …)                                  // touch project, dispatched pointer events
test('everything works with the keyboard alone', …)                      // Tab, Enter, move, reorder, remove
test('my own value can be added once', …)                                // the second time, the toast names it
test('a value the partner removes while I hold it is gone, without an error', …)  // delete through the API mid-drag, then drop
test('the note keeps its text when the partner moves the value', …)
test('Continue opens with the first value', …)
```

- [ ] **Step 2:** Run `npx playwright test values.spec`. Expected: fail, since the tray does not exist.
- [ ] **Step 3:** Implement. A move shows at once and goes back with a toast if the server refuses. A 404 says "That value is no longer here" / "Nilai itu sudah tidak ada" and syncs.
- [ ] **Step 4:** Run all checks. Expected: all pass. Commit `feat: values matrix with drag and buttons`.

---

### Task 9: Step 02, the vision

**Files:**
- Create: `client/pages/Vision.tsx`, `client/components/Thread.tsx`
- Modify: `client/main.tsx` (`/vision`)
- Test: `e2e/vision.spec.ts`

**Interfaces:**
- Consumes: `SavedField`, `StepStrip`, the Task 5 routes.
- Produces: `<Thread notes add={(text) => Promise<void>} />`, used by missions later.

Layout and wording from the prototype's `App.views.vision`. The button at the end reads "Skip for now" / "Lewati dulu" without a statement and "Open the timeline" / "Buka linimasa" with one, both leading home until missions exist. While the family has no value, the page says why it is locked and links to Step 01. The browser shrinks a picture to 900 px and lowers JPEG quality (0.8, 0.6, 0.4) until it is under 500 KB. Redrawing it also drops the location a phone stores in photos.

- [ ] **Step 1: Write the failing tests**

```ts
test('the vision is written, saved and seen on the timeline', …)
test('both partners agree, and an edit clears the other’s mark', …)
test('agreeing to wording that just changed asks to read it again', …)
test('a large photo is shrunk and shown to both', …)          // a 3000 px canvas PNG made in the test; stored size under 500 KB
test('a file that is not a picture is explained', …)
test('the vision can be skipped and written later', …)
test('without a value the page points back to Step 01', …)
test('the discussion shows both partners’ notes', …)          // text '<b>x</b>' appears as typed
```

- [ ] **Step 2:** Run `npx playwright test vision.spec`. Expected: fail.
- [ ] **Step 3:** Implement. **Step 4:** Run all checks. Expected: all pass. Commit `feat: step 02, the vision`.

---

### Task 10: Joining and the bell

**Files:**
- Create: `client/pages/Join.tsx`, `client/components/Bell.tsx`
- Modify: `client/main.tsx` (`/join/:token`), `client/components/{Header,SignInOptions,StartDialog}.tsx`
- Test: `e2e/join.spec.ts`

**Interfaces:**
- `SignInOptions` gains `returnTo?: string` (default `/gallery`), so a Google or Facebook login comes back to the join page. `StartDialog` leaves `?login=` alone on `/join/`, except for the failure toast.
- `noticeText(n: Notice, t: T): string` and `noticeLink(n: Notice): string` live in `shared/names.ts`. Both types lead to `/family` until the comparison exists.

What the join page shows, by `you`:

| `you` | Page |
|---|---|
| `visitor` | The two choices. "I am new here": a name, then Join. "I already have a profile": the login options, then the row that fits |
| `free` | A name, any missions they own, Join |
| `solo` | The missions that will come along, a plain warning that their own family closes with its vision, notes and values, and a box to tick before Join |
| `partnered` | "You already share a family with …", with a link home |
| `own` | "This is your own link. Send it to your partner", with a link to Step 01 |

Links that are used, revoked, expired or unknown use the prototype's `joinMessage` texts, without its remarks about the prototype. If nothing changes on screen after Join, the page must have said why. After joining, a toast says the inviter has been told, and Step 01 opens.

The bell shows the unread count. Opening it marks everything read, and new entries stay marked until it closes. Escape and a click elsewhere close it.

- [ ] **Step 1: Write the failing tests**

```ts
test('a new person joins from the link and both see each other at once', …)   // the inviter's page changes without a reload; bell shows 1
test('someone with a solo family brings their missions and must confirm', …)  // seeded missions; Join disabled until ticked
test('someone who has a login signs in on the join page', …)                  // emailed code, stays on /join/
test('declining tells the inviter and offers a new link', …)
test('a used, revoked, expired or damaged link explains itself', …)           // four links, no console errors but the 404
test('my own link is explained', …)
test('someone with a partner cannot join', …)
test('a slow double click joins once', …)
test('the bell reads in the language of the reader', …)                       // same notice in English and Indonesian
test('the join page fits a phone in both languages', …)
```

- [ ] **Step 2:** Run `npx playwright test join.spec`. Expected: fail.
- [ ] **Step 3:** Implement. **Step 4:** Run all checks. Expected: all pass. Commit `feat: join page and notifications`.

---

### Task 11: The couple's walk, container and README

**Files:**
- Create: `e2e/couple.spec.ts`
- Modify: `README.md`, `server/seed.ts` if the walk needs it

- [ ] **Step 1:** Write `couple.spec.ts`: Ana registers, names Ben, adds three values and places them. Ben opens the link in a second browser, joins, moves a value and writes the vision. Ana sees each change without reloading and agrees. Ana hides the family, and a visitor gets "not found". Run it on desktop, tablet and phone, once in Indonesian. Each page is checked with `watch` and `noSidewaysScroll`.
- [ ] **Step 2:** Run `npm run typecheck && npm test && npx playwright test`. Expected: all pass.
- [ ] **Step 3:** Rebuild the container over the existing database: `docker compose up --build -d --wait app`. Expected: healthy, `schema_migration` lists `002_setup.sql`, and a family made before the update still opens and offers "Create a share link".
- [ ] **Step 4:** README: what phase 2 adds, that share links use `BETTER_AUTH_URL`, and that the app runs as one copy only, because live changes are tracked in memory.
- [ ] **Step 5:** Commit `test: two partners from registration to a shared vision`.

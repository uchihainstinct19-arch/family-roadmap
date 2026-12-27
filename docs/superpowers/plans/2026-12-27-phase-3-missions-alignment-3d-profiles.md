# Family Roadmap Phase 3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each partner writes missions in private, sees how well each one fits the vision and values, looks at it in 3D, and submits them all; someone without a family can do the same and bring the missions along later.

**Architecture:** One set of endpoints, `/api/missions`, serves people with and without a family: a mission belongs to its author, and to the author's family if there is one. `/api/me` gains the author's own missions, the partner's only once all are submitted, and whatever belongs to the person outside a family. A write to a draft is announced to its author's own tabs only. The alignment rules are pure functions in `shared/`.

**Tech Stack:** As in phase 2, plus `three` 0.188.0 (MIT, named in the design), loaded only when the 3D view opens, and `@types/three` 0.188.0 for the type check.

**Spec:** `docs/superpowers/specs/2026-12-27-family-roadmap-design.md`, `docs/reference/build-prompt.md` sections 6, 7 and 12, and `docs/reference/prototype/js/{missions,core}.js`. "Prototype" below means that folder.

## Global Constraints

- Every interface text is written as `t('English', 'Bahasa Indonesia')`. Reuse the prototype's wording where it exists.
- A draft is visible only to its author. Until every mission of a partner is submitted, the other partner gets nothing about them: no title, no count, no notice, no live event.
- `publicView` does not change. Importance, alignment and unpublished missions are never public.
- Show how long a mission may take, never a target year.
- Limits, in characters: mission title 80, description 500, expected outcome 300, milestone title 80. Years 0 to 80, start year 1950 to 2150, the three values 0 to 10, importance 1 to 5. At most 100 missions per person and 30 milestones per mission.
- Text saves 600 ms after typing stops and on leaving the field. An incoming change never overwrites the field someone is typing in.
- Every drag has a button alternative. Reduced motion turns animation off. No request goes to another site.
- All SQL uses parameters. TypeScript runs directly in Node, imports end in `.ts`. No new dependency except `three` and `@types/three`.
- The repository is public: no real names, email addresses or keys in code, tests or commits.

## Review Focus

1. **Pressing "Submit" right after typing, or while the connection is down:** the submission holds the last words, or it does not happen and says why. Never a submission with older text. Task 6.
2. **The partner reopens their missions while one of them is open on this screen:** it closes with a sentence saying so. Nothing of it stays on screen, and nothing crashes. Task 6.
3. **Submitted in one tab, still typing in another:** the typed text stays visible with the reason it was not saved, and the submitted mission is unchanged. Task 6.
4. **Someone with missions of their own starts a family from a copy that has the same values:** no value appears twice, and every mission keeps its values. Task 4.
5. **The 3D view on a device without WebGL, on a dropped connection, or opened twenty times:** a sentence and everything else still works; no leftover drawing contexts. Task 8.

## Not in this phase

- Readiness, comparison and everything after (steps 04 to 07 stay locked). So submitting stays on the missions page, and the notices lead to the missions list, not to a comparison.
- **The importance score and its weights.** No screen shows the score before the comparison and the board, so the score comes with phase 4 and the weights with the Settings page in phase 6. Alignment, which Step 03 does show, does not use the weights.
- Settings. The design gives people without a family a Settings page. Until it exists, their missions page holds the login and "Sign out".
- Status, dependencies, combining, sharing and discussing missions: phase 5.
- Sorting values into squares without a family. They are not placed yet when they arrive in one anyway.

## File Structure

```
shared/alignment.ts              alignment(): five factors, one level
server/migrations/003_missions.sql   order of milestones, indexes
server/missions.ts               read, add, change, remove, submit, reopen, adopt
server/mission-routes.ts         /api/missions/*, for people with and without a family
server/own.ts                    what a person has outside a family: values, and moving it into one
client/pages/Missions.tsx        Step 03, and the home page of someone without a family
client/components/MissionEditor.tsx  one mission in a drawer, to write or to read
client/components/AlignmentBox.tsx   the level and its factors
client/components/OwnValues.tsx  values of someone without a family
client/components/KeepPanel.tsx  attaching a login and signing out (moved out of Step01)
client/components/Mission3D.tsx  the 3D dialog; loads the scene when it opens
client/lib/scene.ts              the Three.js scene, the only file that imports three
e2e/                             missions.spec.ts  submit.spec.ts  profile.spec.ts  3d.spec.ts
```

---

### Task 1: Alignment

**Files:**
- Create: `shared/alignment.ts`, `shared/alignment.test.ts`
- Modify: `shared/types.ts`, `shared/vocabulary.ts`

**Interfaces:**
- Produces, in `shared/types.ts`:

```ts
/** A mission as its author writes it. */
export type WrittenMission = Pick<PublicMission, 'id' | 'title' | 'description' | 'category' | 'flag' | 'must' | 'want' | 'can'
  | 'startYear' | 'years' | 'valueIds' | 'outcome' | 'milestones'> & { importance: number; submitted: boolean }
```

- Produces, in `shared/alignment.ts`:

```ts
export type Factor = 'vision' | 'values' | 'importance' | 'feasibility' | 'time'
export type AlignmentFacts = { values: Pick<PublicValue, 'id' | 'quadrant'>[]; vision: { valueIds: string[] } | null; horizonYear: number | null }
export type Alignment = { parts: { factor: Factor; part: number }[]; total: number; level: 1 | 2 | 3 }   // part is 0 to 1
export function alignment(m: Pick<WrittenMission, 'valueIds' | 'importance' | 'can' | 'startYear' | 'years'>, f: AlignmentFacts): Alignment
```

- `flagInfo` gains `hint`, `meaning`, `example` and `layer` from the prototype's `cls()`.

Rules, from the prototype's `alignment()`: weights 30 vision, 20 values, 20 importance, 15 feasibility, 15 time. Only values that still exist count. Vision is 0.2 without values, 0.45 with values the vision does not name, else 0.6 plus 0.2 for each named one, at most 1. Values is half the sum of 1 for each in `do` or `plan` and 0.6 for each other, at most 1. Time is 1 when the mission ends by the horizon or there is none, else 0.55. Strong from 75, Good from 55. Without a vision, its factor is left out and the total is divided by the other weights.

- [ ] **Step 1: Write the failing tests**

```ts
const values = [{ id: 'a', quadrant: 'do' }, { id: 'b', quadrant: 'plan' }, { id: 'c', quadrant: 'share' }, { id: 'd', quadrant: null }] as const
const facts = { values: [...values], vision: { valueIds: ['a', 'b'] }, horizonYear: 2047 }
const m = { valueIds: ['a', 'b'], importance: 5, can: 10, startYear: 2027, years: 3 }
const part = (a: Alignment, f: Factor) => a.parts.find(p => p.factor === f)?.part

test('a mission that meets everything is strong', () => assert.deepEqual([alignment(m, facts).total, alignment(m, facts).level], [100, 3]))
test('a mission that meets little is loose', …)          // { valueIds: [], importance: 1, can: 0, startYear: 2045, years: 10 }: total 18, level 1
test('in between it is good', …)                         // { valueIds: ['a'], importance: 4, can: 5 } with vision.valueIds []: total 62, level 2
test('values in the important squares count in full, the others less', …)  // ['a'] gives 0.5, ['c'] and ['d'] give 0.3, ['a','b','c'] gives 1
test('a skipped vision is left out and the rest is weighted again', …)     // the 62 mission with vision null: total 69, no 'vision' part; `m` stays 100
test('a value the family removed no longer counts', …)   // valueIds ['gone'] equals valueIds []
test('ending in the horizon year is in time, one year later is not', …)    // years 20: 1, years 21: 0.55; horizonYear null: 1
```

- [ ] **Step 2:** Run `node --test shared/alignment.test.ts`. Expected: FAIL, cannot find `alignment.ts`.
- [ ] **Step 3:** Implement `alignment` and extend `flagInfo`.
- [ ] **Step 4:** Run `npm run typecheck && npm test`. Expected: all pass. Commit `feat: alignment of a mission`.

---

### Task 2: Writing missions on the server

**Files:**
- Create: `server/migrations/003_missions.sql`, `server/missions.ts`, `server/mission-routes.ts`, `server/own.ts`, `server/test/missions.test.ts`
- Modify: `server/{app,account,auth,live,family-routes,input}.ts`, `shared/types.ts`
- Test: `server/test/{missions,live}.test.ts`

**Interfaces:**
- Consumes: `WrittenMission`.
- Produces:
  - `Me` gains `own: { values: PublicValue[]; missions: WrittenMission[] }`: what the person has outside any family. For someone without a family this is their workspace; for a member it is the "From your other start" list.
  - `MemberFamily` gains `written: { mine: WrittenMission[]; partner: WrittenMission[] | null }`. In this task `partner` is always null.
  - `readMissions(db, { familyId: string | null, ownerId: string }): Promise<WrittenMission[]>`, by `position, created_at, id`, milestones by `seq`.
  - Routes, all needing an account and working for the author only. A mission of anyone else is 404, an id that is not one is 404, and a submitted one is 409 `submitted`:
    - `POST /api/missions` gives 201 `{ id }`. It starts in the later of this year and the family's starting year. 409 `locked` in a family without values, 409 `submitted` when the person's missions are submitted, 409 `full` at 100.
    - `PATCH /api/missions/:id` takes any of `{ title, description, category, startYear, years, flag, must, want, can, importance, valueIds, outcome }`. A flag also sets `priority_column` (`must`, `want`, `can` to `could`). `valueIds` replaces the list; ids that are not values of the same family or person are left out without an error, since a partner may have just removed one.
    - `DELETE /api/missions/:id`.
    - `POST /api/missions/:id/milestones` gives 201 `{ id }`, with `after` set to the mission's years; 409 `full` at 30. `PATCH` and `DELETE /api/missions/:id/milestones/:step` take `{ title, after }`.
  - The hub is keyed by "space": the family's id, or the person's own id when they have none. `changed(space, to?: { except?: string; only?: string })` replaces `changed(familyId, leaving?)`. `GET /api/events` works without a family. Every route above calls `hub.changed(space, { only: userId })`. `POST /families` and accepting a link also call `hub.changed(userId)`, so the person's other tabs follow.
  - `readPatch` and `Readers` move from `family-routes.ts` to `input.ts`.
  - Writes that depend on "are they submitted" first lock the person: `select 1 from "user" where id = $1 for no key update`. This mode does not block the foreign-key checks of other inserts.

**Migration:**

```sql
-- Milestones keep the order they were added in.
alter table mission_milestone add seq bigint generated always as identity;
create index mission_of_family on mission (family_id);
create index mission_of_owner on mission (owner_user_id);
create index milestone_of_mission on mission_milestone (mission_id, seq);
```

- [ ] **Step 1: Write the failing tests**

```ts
test('a mission is written field by field', …)           // POST, PATCH each field, me().family.written.mine[0] deepEqual the whole WrittenMission, submitted false
test('a new mission starts in the family’s first year or this one', …)   // startingYear 2040: 2040; startingYear 1990: this year
test('fields out of range are refused by name', …)       // table: title 81 chars, years 81, years 1.5, startYear 1949, flag 'later', must 11, importance 0, category 'x': 400 and field
test('milestones keep the order they were added in', …)  // add three, change `after` of the first to 40, order unchanged
test('missions wait for the first value', …)             // 409 'locked', then 201
test('a mission of someone else does not exist', …)      // Ben as partner and Cid as stranger: PATCH, DELETE, milestones all 404; nothing changed
test('values of another family are left out', …)         // 204, valueIds holds only the own one
test('someone without a family writes missions too', …)  // anonymous account: 201, me().own.missions has it, me().family null
test('copied missions are there to edit', …)             // POST /families with from an example: written.mine has its missions in order, with values
test('the hundredth mission is the last', …)             // 99 inserted by SQL, one added, then 409 'full'
```

In `live.test.ts`:

```ts
test('a change to a draft reaches only its author', …)   // Ana has two streams and Ben one; Ana PATCHes: both hers get 'changed', his nothing in 200 ms
test('listening needs an account', …)                    // replaces 'listening needs a family': 401 without, 200 with
test('starting a family is told to the person’s other pages', …)
```

- [ ] **Step 2:** Run `node --test server/test/missions.test.ts server/test/live.test.ts`. Expected: 404 on `/api/missions`.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run typecheck && npm test`. Expected: all pass. Commit `feat: write missions`.

---

### Task 3: Submitting, and what the partner may see

**Files:**
- Modify: `server/{missions,mission-routes,member-view}.ts`, `shared/{steps,names,types}.ts`
- Test: `server/test/submit.test.ts` (create), `shared/{steps,rules}.test.ts`

**Interfaces:**
- Produces:
  - `POST /api/missions/submit`: 204; 409 `empty` without missions; 409 `untitled` with `{ id }` of the first one without a title. Submitting twice is 204 and sends no second notice. Someone without a family gets 409 `no_family`.
  - `POST /api/missions/reopen`: 204, makes all of the person's missions in the family drafts again. The review, which ends this, comes in a later phase.
  - Both call `hub.changed(familyId)`. Submitting leaves the partner a notice `submitted` with `{ name, missions }`. Reopening deletes that notice, because it tells a count of missions that are private again.
  - `isSubmitted(missions: Pick<WrittenMission, 'submitted'>[]): boolean` in `shared/steps.ts`: at least one, and every one.
  - `written.partner` is null unless the partner has joined and `isSubmitted` holds for them. The query itself leaves unsubmitted ones out, so they never reach the code that builds the answer.
  - `stepStates`: `missions` is locked without values, done when `isSubmitted(written.mine)`, else open.
  - `Notice.type` gains `submitted`: "Ben submitted 3 missions." / "Ben mengirim 3 misi." `noticeLink(n)` gives `/missions` for `submitted` and for `joined` with missions, else `/family`.

- [ ] **Step 1: Write the failing tests**

```ts
test('a draft never leaves its author', async () => {
  // Ana's draft has 'SECRET' in title, description, outcome and a milestone. Everything Ben, a stranger and a visitor can read is searched.
  for (const path of ['/api/me', '/api/gallery', `/api/families/${publicId}`]) for (const who of [ben, cid, visitor])
    assert.doesNotMatch(await (await who.get(path)).text(), /SECRET/)
  assert.equal((await ben.me()).family.written.partner, null)
  assert.equal((await ben.me()).notices.length, 0)
})
test('submitting shows them all to the partner, and tells them once', …)   // partner has 2; one notice { name: 'Ana', missions: 2 } after submitting twice
test('submitted missions are never public before publishing', …)           // visitor: missions [] and no 'importance' anywhere in the text
test('reopening makes them private again, count included', …)              // partner null, the notice gone
test('one unsubmitted mission hides all of them', …)                       // by SQL: one of two submitted_at null
test('a submitted mission cannot be changed', …)                           // PATCH, DELETE, milestones, POST: 409 'submitted'; after reopening 204
test('every mission needs a title', …)                                     // 409 { error: 'untitled', id }
test('submitting and adding at the same moment leaves no draft behind', …) // Promise.all twenty times: never a submitted and an unsubmitted one together
test('a partner who joined with missions counts as submitted', …)
```

In `steps.test.ts`, replace the "locked for now" test: missions locked without values, open with one, done when submitted; `ready` to `plan` locked.

- [ ] **Step 2:** Run `node --test server/test/submit.test.ts shared/steps.test.ts`. Expected: 404 on submit, wrong state for `missions`.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run typecheck && npm test`. Expected: all pass. Commit `feat: submit missions for alignment`.

---

### Task 4: Without a family, and taking missions along

**Files:**
- Modify: `server/{own,missions,mission-routes,values,families,invitations,app}.ts`
- Test: `server/test/profile.test.ts` (create)

**Interfaces:**
- Produces:
  - `POST /api/own/values` `{ name }` and `DELETE /api/own/values/:id`, with the same names, limits and answers as `/api/family/values`. 409 `in_family` for a member.
  - `bringValues(c, { values: string[]; missions: string[]; familyId: string; add: boolean }): Promise<{ added: number; left: string[] }>`, moved from `invitations.ts` to `own.ts`. It matches by `valueKey`, points these missions at the family's own values, and deletes a source value once no mission uses it. With `add`, a value the family lacks is added, not placed yet; without, it is left off and its name returned.
  - `createFamily` takes the person's own missions and all their own values into the new family, after copying a source. The missions stay private drafts.
  - `POST /api/missions/:id/adopt` moves one mission from the person's own list into their family as a draft: 200 `{ left: string[] }`. It uses `add: false`, because a new value in the shared matrix would tell the partner about a private draft. 409 `submitted` when their missions are submitted, 409 `locked` without family values, 409 `no_family`.
- Joining already submits the missions that come along (phase 2). Its tests must pass unchanged.

- [ ] **Step 1: Write the failing tests**

```ts
test('values can be kept without a family', …)              // preset matched across languages, duplicate 409, 31st 409 'full', delete unlinks the mission
test('starting a family takes missions and values along as drafts', …)   // written.mine has 2, submitted false; family.values has them, not placed; own is empty
test('starting from a copy with the same values doubles none', async () => {
  // own: 'Iman' (the preset Faith) and 'Music', a mission with both; the source family has Faith
  assert.equal(names.filter(n => n === 'Faith').length, 1)
  assert.deepEqual(mine.valueIds.map(nameOf).sort(), ['Faith', 'Music'])
})
test('a login that has a family keeps the missions aside', …)   // anonymous with 2 missions signs in as Ana: me().own.missions 2, written.mine unchanged, Ben sees nothing
test('one set aside is added as a private draft', …)            // adopt: in mine, not in own; Ben gets no event and partner stays null
test('adding leaves off values the family does not have', …)    // left ['Music'], family.values unchanged
test('nothing is added to submitted missions', …)               // 409 'submitted'
test('one set aside is deleted for good', …)
test('nobody adds or deletes what someone else set aside', …)   // 404 for the partner
```

- [ ] **Step 2:** Run `node --test server/test/profile.test.ts`. Expected: 404 on `/api/own/values`.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run typecheck && npm test`. Expected: all pass, with `invitations.test.ts` and `accounts.test.ts` unchanged. Commit `feat: missions without a family`.

---

### Task 5: Step 03, writing missions

**Files:**
- Create: `client/pages/Missions.tsx`, `client/components/{MissionEditor,AlignmentBox}.tsx`, `e2e/missions.spec.ts`
- Modify: `client/main.tsx` (`/missions`), `client/lib/save.ts`, `client/components/{SavedField,Header,StartDialog,marks}.tsx`, `client/pages/{Vision,Step01}.tsx`, `client/styles.css`
- Test: `e2e/missions.spec.ts`; adapt `vision.spec.ts` and `couple.spec.ts` where the vision's button changed

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces:
  - `<MissionEditor mission values facts editable note? onClose />`, a native dialog like `MissionDrawer`. Everything sits in `<fieldset disabled={!editable}>`, so reading and writing are one component.
  - `<Pips alignment />` in `marks.tsx`: Loose/Lemah, Good/Baik, Strong/Kuat, always with the word. `<AlignmentBox alignment />` adds the sentence, the total out of 100, and one bar per factor. Without a vision, the sentence speaks of "your values" / "nilai Anda" instead of the vision.
  - `<SavedField>` gains `range?: { min; max }` (a slider with its number) and `autoFocus?`.
  - `useSaved` names its fields after the family, or `own` without one, so it works in both places.
  - `memberPages` gains Missions after Timeline, also in the phone's tab bar, which then holds Timeline, Missions, Family and Gallery.

Layout, order and wording from the prototype's `App.views.missions` and `App.drawers.mission`, without "Planning together", status and the milestone checkbox. The page shows the vision, if there is one, the list, the partner's section and the table of the three flags. A mission without a title reads "Untitled mission". Deleting asks once more on the same button. Without family values the page says why the step is closed and links to Step 01, and missions already written stay readable and editable below it.

Changes elsewhere: Vision's button reads "Continue to your missions" / "Lanjut ke misi Anda", and "Skip for now" leads to missions too. Step 01 gains "Skip the vision and write missions" / "Lewati visi dan tulis misi". The start dialog's sentence about waiting for the missions step becomes "The missions become your private drafts." / "Misinya menjadi draf pribadi Anda."

- [ ] **Step 1: Write the failing tests**

```ts
test('write a mission and find it again', …)               // New mission: title has focus; fill every field; reload; every field holds it
test('the alignment follows what is written', …)           // Loose at first; value, importance 5, CAN 10: Strong; the word is in the list too
test('without a vision there is no vision factor', …)      // four bars, the sentence says values
test('milestones are added, dated and removed', …)
test('everything works with the keyboard alone', …)        // open, flag, slider with arrows, importance, value, delete, Escape gives focus back to the row
test('deleting asks once more', …)
test('a value the partner removes leaves an open mission without an error', …)
test('a slow double click writes one mission', …)
test('the step is closed without a value, and says why', …)   // with a mission already written: still listed and editable
test('missions from a copy are waiting as drafts', …)
test('text saved in one tab shows in the other', …)        // two pages of one context
test('missions fit in Indonesian, with an 80-letter word as a title', …)   // noSidewaysScroll, list and drawer
```

- [ ] **Step 2:** Run `npm run build && npx playwright test missions.spec`. Expected: fail, `/missions` shows "not found".
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Compare the page and the drawer with the prototype at 1280 and 390 px. Expected: same order, spacing and type; differences only where this plan names them.
- [ ] **Step 5:** Run `.superpowers/check.sh`. Expected: all pass. Commit `feat: step 03, writing missions`.

---

### Task 6: Submitting and reading the partner's missions

**Files:**
- Modify: `client/pages/Missions.tsx`, `client/components/MissionEditor.tsx`, `client/lib/save.ts`
- Test: `e2e/submit.spec.ts` (create); adapt `join.spec.ts` where the joined notice now leads to missions

**Interfaces:**
- Consumes: Task 3, `MissionEditor`.
- Produces: `flushAll(): Promise<boolean>`, false when something could not be saved.

Foot of the page from the prototype's `missionsFoot`: submit with "only you can see them until you submit" beside it; once submitted, "Submitted. Your partner can read them." and "Reopen and revise my missions". There is no "See who is ready" yet. While submitted, "New mission" is gone and an opened mission is read-only with a "Reopen" link. The partner's section says one of three things: not joined, with a link to invite; writing privately; or their missions, which open read-only.

Submit first waits for `flushAll()`. If that gives false, it does not submit and says "Your last words are not saved yet. Try again in a moment." / "Tulisan terakhir Anda belum tersimpan. Coba lagi sebentar." For `untitled` it opens that mission at its title.

- [ ] **Step 1: Write the failing tests**

```ts
test('the partner sees missions only once they are submitted', …)   // Ben: 'is writing privately', no number in that section; Ana submits; Ben sees 2 without reloading, and a notice leading to /missions
test('submitting right after typing sends the last words', …)       // fill the title and press Submit at once; Ben reads the full title
test('nothing is submitted while the last words are not saved', …)  // offline: the sentence; back online, submit works
test('a mission without a title is opened to be named', …)
test('reopening takes them back from the partner', async () => {
  // Ben has Ana's mission open when she reopens
  await expect(ben.page.getByRole('dialog')).toHaveCount(0)
  await expect(ben.page.locator('main')).not.toContainText('Our own home')
})                                                                  // and the toast 'Ana is revising these missions'
test('submitted in one tab while typing in the other', …)           // the text stays, 'These missions are submitted. Reopen them to change this.', the server keeps the old title
test('a partner’s mission can be read and not changed', …)          // every field disabled, no delete button
```

- [ ] **Step 2:** Run `npm run build && npx playwright test submit.spec`. Expected: fail, there is no submit button.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `.superpowers/check.sh`. Expected: all pass. Commit `feat: submit missions and read the partner’s`.

---

### Task 7: Only my own missions for now

**Files:**
- Create: `client/components/{OwnValues,KeepPanel}.tsx`, `e2e/profile.spec.ts`
- Modify: `client/main.tsx`, `client/lib/me.tsx`, `client/pages/{Missions,Step01,OtherStart}.tsx`, `client/components/{StartDialog,Header,TabBar,KeepBanner}.tsx`
- Test: `e2e/profile.spec.ts`; adapt `register.spec.ts` where a login without a family now lands on missions

**Interfaces:**
- Consumes: Tasks 4 to 6.
- Produces:
  - The start dialog's small second choice "Only my own missions for now" / "Hanya misi saya sendiri dahulu", shown to someone who is not signed in and is not copying. It makes the account and opens `/`.
  - `/` and `/missions` show the missions page to anyone signed in without a family. Their menu and tab bar hold My missions and Gallery. "Let's start yours" stays in the header; the floating button does not show.
  - Their page has the values they add (`OwnValues`: the ten suggestions and their own, no squares), the missions, and `KeepPanel`. Instead of Submit it has "Start our family" / "Mulai keluarga kami" and "Did your partner already start one? Ask them for their share link." / "Pasangan Anda sudah memulai? Minta tautan undangannya."
  - The start dialog tells them "Your missions and values come along. The missions stay private until you submit them." / "Misi dan nilai Anda ikut serta. Misinya tetap pribadi sampai Anda mengirimnya." It waits for `flushAll()` before creating the family.
  - `KeepBanner` also shows for them, about missions instead of a family, once they have written something.
  - Members with `me.own.missions` see "From your other start" / "Dari awal Anda yang lain" under their list, each with Add and Delete. When values were left off, a toast names them. `OtherStart` links there.
  - `MeProvider` listens for changes for anyone signed in, not only members.

- [ ] **Step 1: Write the failing tests**

```ts
test('keep only my own missions, without a family', …)         // dialog, '/', two menu entries, write a mission with a value, reload: still there; nothing in the gallery
test('start a family later and the missions come along', …)    // type a title and press Start at once: the title arrives; the start dialog says they come along
test('join a partner with my own missions', …)                 // the join page lists them; the partner sees them at once
test('attach a login and open them in another browser', …)
test('a login that has a family sets the missions aside, to add or delete', …)
test('adding one names the values that were left off', …)
test('the warning about this browser appears with the first mission', …)
test('without a family other member pages lead to the missions', …)   // /family, /vision redirect to '/'; a visitor still goes to the gallery
test('the page fits in Indonesian', …)
```

- [ ] **Step 2:** Run `npm run build && npx playwright test profile.spec`. Expected: fail, the second choice is not there.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `.superpowers/check.sh`. Expected: all pass. Commit `feat: missions without a family`.

---

### Task 8: The 3D view

**Files:**
- Create: `client/components/Mission3D.tsx`, `client/lib/scene.ts`, `e2e/3d.spec.ts`
- Modify: `client/components/{MissionEditor,MissionDrawer}.tsx`, `client/styles.css`, `package.json`

**Interfaces:**
- Produces:
  - `<Mission3D mission values onClose />`, opened by "View in 3D" / "Lihat 3D" in both drawers, so also on `/f/:id`. `mission` is `Omit<WrittenMission, 'importance' | 'submitted'>`, which a `PublicMission` also is.
  - `scene.ts`: `buildScene(stage: HTMLElement, labels: HTMLElement[], model, { still: boolean }): { zoom(by: number): void; turn(x: number, y: number): void; stop(): void }`. It is reached only through `import('../lib/scene.ts')`. `stop()` ends the animation, removes the listeners, disposes geometries, materials and renderer, and calls `forceContextLoss()`.

Scene from the prototype's `build3d`: radii 1.35, 2.2 and 3.05, ring width 0.005 + 0.02 × value/10, values on the ring of the flag, outcome and milestones on an outer orbit. The points' names are real buttons in the page, so selecting works with the keyboard and a screen reader. Buttons turn left and right and zoom in and out. With reduced motion it does not turn by itself and zooms at once.

- [ ] **Step 1: Write the failing tests**

```ts
test('three is loaded only when the view opens', …)            // no request for the scene file until the click; none to another site
test('a mission in three layers', …)                           // labels: the mission, MUST 8/10 …, each value, 'Outcome', each milestone; selecting one shows its text
test('it turns, zooms and stops turning when touched', …)      // label positions change by themselves, by drag, and by the buttons; still after a touch
test('reduced motion keeps it still', …)
test('opened twenty times, it still draws', …)                 // no 'Too many active WebGL contexts' in the console
test('without WebGL it says so', …)                            // getContext returns null: the sentence; Close works
test('when it cannot be loaded, it can be tried again', …)     // abort the scene file: sentence and button; then it opens
test('visitors can open it on a listed family', …)
```

- [ ] **Step 2:** Run `npm run build && npx playwright test 3d.spec`. Expected: fail, no "View in 3D" button.
- [ ] **Step 3:** Run `npm install three@0.188.0 && npm install -D @types/three@0.188.0` and implement, with named imports.
- [ ] **Step 4:** Look at it at 1280 and 390 px beside the prototype. Expected: same composition, no label outside the stage.
- [ ] **Step 5:** Run `.superpowers/check.sh`. Expected: all pass, and the main script file is less than 5 KB larger than before this task. Commit `feat: 3D view of a mission`.

---

### Task 9: The whole walk, and the container

**Files:**
- Modify: `e2e/couple.spec.ts`, `README.md`

- [ ] **Step 1:** Extend the walk of two partners, in both languages and on all three screens: after the vision, both write a mission, Ana submits, Ben sees hers and gets the notice, Ben submits, Ana opens his in 3D. Assert that no draft title is ever in the other's page before submitting.
- [ ] **Step 2:** Run `.superpowers/check.sh`. Expected: all pass. A failure here is a defect of an earlier task: fix it there, with its own test.
- [ ] **Step 3:** README: what is built so far, and that comparing and planning come next.
- [ ] **Step 4:** Run `docker compose up --build -d --wait app`, then open `http://localhost:3300`, write a mission without a family, and open it in 3D. Expected: healthy, migration 003 applied over the existing data, counts of families and users unchanged before the try-out, no console errors. Remove only the account made for the try-out.
- [ ] **Step 5:** Commit `docs: phase 3 is built`.

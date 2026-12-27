# Workspace Revamp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the app into a warm, tactile planning desk: family on the left, the timeline with branching missions on a large canvas, context on the right, a dock below.

**Architecture:** A `Desk` frame wraps every member page and owns one selection, which a single right panel shows (part of the page on desktop, a dialog on tablet and phone). What the canvas draws comes from pure functions in `shared/`. The timeline keeps its zoom, scroll and minimap code; missions become branches made of page elements positioned with the same `--ppy` CSS variable, so zooming still moves CSS and not React. The server does not change.

**Tech Stack:** As today, plus `motion` 15.0.3 (Framer Motion) and `@react-three/fiber` 9.8.2 (React >=19 <19.4, three >=0.156).

**Spec:** `docs/superpowers/specs/2026-12-27-workspace-revamp-design.md`, with `docs/reference/revamp/` for look and proportion

## Global Constraints

- No file under `server/` changes, except tests if a check needs one. No new field reaches the browser. `publicView` stays as it is.
- Before the first published version a member's own canvas draws `written.mine` and `written.partner`. The public page never does.
- Every text in English and Indonesian through `t(en, id)`. Prototype wording stays where a text already exists.
- Colors: `#F5F0E7 #E9DFCE #F8F4EB #D9C9AF #C9B2D8 #B9C7A8 #E7B69A #DCC47C #C98E75`, text `#292722`, secondary text `#5F5950`, never on sand. HARUS terracotta, INGIN lavender, MAMPU sage, nowhere used for anything else. Mustard and gold only for the vision, Heaven and the values a selection serves. Main actions are charcoal keys with ivory text; what is chosen is pressed in on sand with a charcoal rim.
- Text contrast at least 4.5 to 1, lines and markers that carry meaning at least 3 to 1.
- Breakpoints: desktop from 1200 px, tablet 760 to 1199, phone below 760. Left panel 206 px, right panel 288 px, 400 px while editing. Touch targets at least 40 px on touch screens.
- Motion 150 to 350 ms, except the timeline's opening. With reduced motion nothing animates.
- The first script grows by at most 40 KB compressed; today it is 139,272 bytes. The 3D code is loaded only when opened.
- Heaven: no year, no date, no countdown, always visible on the journey.
- No button, tile or dock item without a working action. No drag without a button or menu beside it.
- The repository is public: no real names, addresses, company names or keys. Local commits only; push or merge only when the owner asks.
- `.superpowers/check.sh` runs the build, types, server and shared tests, and all browser tests. It takes over two minutes, so run it in the background.

## Review Focus

1. **A partner reopens, joins or leaves while the canvas or the panel shows one of their missions:** the branch and the panel go together, with the sentence that says why; nothing of it stays. Task 5.
2. **Twenty missions that overlap, one lasting 0 years, one starting before the family's starting year, and 80-character names:** every one can be reached and read; no two branches lie on each other. Tasks 2 and 4.
3. **The window crosses 1200 px (a tablet is turned) while someone types in the panel:** the text and the selection stay. Task 5.
4. **A member opens another family's page from the gallery:** nothing of their own drafts or selection shows there, and it is clear whose family it is. Task 7.
5. **Pressing "+ New mission" on any page without values, after submitting, or twice quickly:** a reason and a way on, and never two blank missions. Task 5.

## Changed on purpose

These browser checks change what they check, as the spec allows: the numbered sections 01 to 03 on one page, four stat tiles on a member's home, and an open mission being a dialog on desktop. `layoutCaptions` and its tests go, replaced by lanes. Every other existing check stays, and only the way to a control may change.

## File structure

| File | Holds |
|---|---|
| `client/styles/{tokens,desk,journey,pages}.css` | Replace `styles.css`: colors and materials; the frame; the timeline; everything else |
| `shared/lanes.ts` | Lanes and name places |
| `shared/desk.ts` | What a member's canvas draws, "Waiting for you", "Coming up" |
| `client/lib/desk.tsx` | `DeskProvider`: the selection and writing a new mission; `useDesk()` |
| `client/lib/screen.ts` | `useScreen(): 'phone' \| 'tablet' \| 'desktop'` |
| `client/components/desk/{Desk,Rail,Dock,PhoneBar,Panel,IdlePanel,Toolbar}.tsx` | The frame |
| `client/components/{Journey,Branch,YearDetails,MissionDetails,VisionBoard,MissionCard}.tsx` | What lies on the canvas and in the panel |
| `client/pages/Values.tsx` | The new page |

Gone at the end: `styles.css`, `Header` for members, `TabBar`, `FamilyMap`, `ConnectMap`, `YearPanel`, `MissionDrawer`, `SectionHead`.

---

### Task 1: Colors and materials

**Files:**
- Create: `client/styles/{tokens,desk,journey,pages}.css`, `e2e/look.spec.ts`
- Modify: `client/main.tsx`, every component that names a removed class
- Delete: `client/styles.css`

**Interfaces:**
- Produces CSS variables: `--ivory --beige --cream --sand --lavender --sage --peach --mustard --terracotta --ink --ink-2 --edge-must --edge-want --edge-can --edge-line --grain --raise --slab --press`, and classes `.slab` (panel), `.key`, `.key.main`, `.key.on`, `.clay`, `.clay.must|want|can`, `.note-paper`. `.btn` becomes the main key and `.btn.ghost` the plain key, so pages keep their markup.

- [ ] **Step 1: Write the failing test** in `e2e/look.spec.ts`:

```ts
test('text and lines can be told from what they lie on', async ({ page }) => {
  await page.goto('/gallery')
  const c = await page.evaluate(names => {
    const s = getComputedStyle(document.documentElement)
    return Object.fromEntries(names.map(n => [n, s.getPropertyValue(`--${n}`).trim()]))
  }, NAMES)
  for (const under of ['ivory', 'beige', 'cream']) for (const text of ['ink', 'ink-2']) expect(contrast(c[text], c[under]), `${text} on ${under}`).toBeGreaterThanOrEqual(4.5)
  for (const under of ['terracotta', 'lavender', 'sage', 'peach', 'mustard', 'sand']) expect(contrast(c.ink, c[under]), under).toBeGreaterThanOrEqual(4.5)
  for (const line of ['edge-must', 'edge-want', 'edge-can', 'edge-line']) expect(contrast(c[line], c.cream), line).toBeGreaterThanOrEqual(3)
})
test('no page has a text too faint to read', …)  // gallery, /f/example-santoso, /family, /vision, /missions: every visible text element against its nearest opaque background color, 4.5, or 3 from 24 px on
test('a key goes down when it is pressed', …)    // box-shadow and transform differ while the mouse is down; not with reduced motion for the transform
```
- [ ] **Step 2:** `npm run build && npx playwright test look.spec`. Expected: fail, `--ivory` is empty.
- [ ] **Step 3:** Write the four files. The grain is one inline SVG pattern (`feTurbulence`), used by `--grain`. Remove the capitals from titles.
- [ ] **Step 4:** `.superpowers/check.sh`. Expected: all pass; only `look.spec` is new.
- [ ] **Step 5:** Commit `feat: warm colors and materials`.

### Task 2: Lanes and what the canvas draws

**Files:**
- Create: `shared/lanes.ts`, `shared/lanes.test.ts`, `shared/desk.ts`, `shared/desk.test.ts`

**Interfaces:**
- Consumes: `endYear`, `milestoneYear`, `stepStates`, `PublicFamily`, `MemberFamily`.
- Produces:
  - `layoutLanes(missions: PublicMission[], start: number): Record<string, { lane: number; from: number; to: number }>`. `lane` is positive above the line (wife), negative below (husband), 1 is nearest. `from = max(start, startYear)`, `to = max(from, endYear)`. Shared missions are placed first, above. Within a side, shorter missions come first, each in the lane after the highest lane of those already placed that it overlaps, so a mission inside another's time never crosses it. Two missions that only touch at a year do not overlap.
  - `laneGap(lanes: number, height: number): number`: 58 px, less when the lanes of one side do not fit in half the height, never below 34.
  - `placeNames(lanes, missions, pxPerYear): Record<string, { x: number; width: number } | null>`: the widest stretch of the flat part that no other branch crosses, in pixels from the first year; null below 72 px.
  - `deskFamily(f: MemberFamily): { family: PublicFamily; draft: boolean; own: Set<string> }`. With a version: the family as it is, `draft` false, `own` empty. Without one: `missions` made from `written.mine` (`by` = own role) and `written.partner` (`by` = the other), with `shared: false`, `status: 'planned'` and `column` from the flag (must, want, can to must, want, could); `own` holds the ids of unsubmitted own ones.
  - `waitingFor(f: MemberFamily): ('invite' | StepId)[]`: `invite` first when the partner's place is empty and no link is pending, then the first step in state `open`.
  - `comingUp(f: PublicFamily, year: number): { mission: PublicMission; milestone: PublicMilestone; year: number }[]`: the next three not done, from this year on, by year.

- [ ] **Step 1: Write the failing tests**

```ts
test('missions that overlap never share a lane', …)          // every example family, plus 20 missions 2026 to 2046 on one side
test('a mission inside another’s time lies nearer the line', …)  // 2027-2030 → 1, 2026-2040 → 2
test('one that starts when another ends shares its lane', …)
test('the wife’s are above, the husband’s below, shared ones nearest', …)
test('zero years and years before the start stay on the canvas', …) // {start 2020, years 0} with a family from 2026 → from 2026, to 2026
test('names never lie under another branch', …)              // every example family at 6, 20, 46, 100, 320 px: no crossing x of an outer lane inside [x, x+width]
test('lanes move closer before they need more room', …)      // laneGap(2, 500) 58; laneGap(6, 500) between 34 and 58; laneGap(12, 500) 34
test('before publishing, a member’s canvas has what they can read', …) // own drafts and submitted partner's; partner null → none of theirs
test('after publishing, it has the published roadmap only', …)
test('what is waiting', …)                                   // no partner, no link → ['invite', 'family']; link pending → no 'invite'; all done → []
test('what comes next', …)
```
- [ ] **Step 2:** `node --test shared/lanes.test.ts shared/desk.test.ts`. Expected: fail, modules missing.
- [ ] **Step 3:** Implement both files.
- [ ] **Step 4:** Same command. Expected: pass. `npm run typecheck` clean.
- [ ] **Step 5:** Commit `feat: lanes for missions, and what a member's canvas draws`.

### Task 3: The frame

**Files:**
- Create: `client/lib/{desk.tsx,screen.ts}`, `client/components/desk/{Desk,Rail,Dock,PhoneBar,Panel,IdlePanel,Toolbar}.tsx`, `client/pages/Values.tsx`, `e2e/desk.spec.ts`
- Modify: `client/main.tsx`, `client/components/{Header,Bell,KeepBanner,StepStrip}.tsx`, `client/pages/{Step01,Vision,Missions,MyMissions}.tsx`, `e2e/fixtures.ts` and specs that reach the menu
- Delete: `client/components/TabBar.tsx`

**Interfaces:**
- Produces:
  - `type Selection = { kind: 'mission'; id: string } | { kind: 'milestone'; mission: string; id: string } | { kind: 'year'; year: number } | { kind: 'value'; id: string } | { kind: 'news' } | null`
  - `useDesk(): { selection; select(s: Selection): void; clear(): void; editing: boolean }`. The selection empties when the page changes and when what it points at is gone. `clear` returns the focus to what was selected.
  - `<Panel label wide? onClose>{children}</Panel>`: `<aside data-panel>` on desktop, `<dialog data-panel>` opened with `showModal()` otherwise. `<Toolbar>` takes the page's keys. `pageOf(role)` gives `/missions?of=wife|husband`.
  - `e2e/fixtures.ts`: `panel(page)` = `[data-panel]`, `goTo(page, name)` = the dock's item, `openMenu(page)` = the left panel, opening its sheet on a phone.
- The values editor moves from Step 01 to `/values` unchanged in this task. Step 01 shows the values as tags with a link "Arrange your values" / "Atur nilai Anda". Its "Continue" and the step rules stay.

- [ ] **Step 1: Write the failing tests** in `e2e/desk.spec.ts`:

```ts
test('everything on the desk leads somewhere', …)     // each link in the left panel and the dock: right address, a level 1 heading, aria-current on it
test('the frame keeps its shape', …)                  // desktop: 206 and 288 px panels, the canvas between, no page scroll at 1440×900; tablet: pictures only, no right panel; phone: five dock items, no left panel
test('one’s own and the partner’s missions are two places', …) // ?of= brings that side first and marks the dock item; before joining the partner's is grey and shows the invitation
test('news is read when it is looked at', …)          // open on desktop: still counted; pressing the bell: read; same through the overlay on tablet and the sheet on phone
test('what is waiting and what comes next', …)
test('the family sheet on a phone', …)                // live lines, language, Gallery, sign-in reminder; Escape closes it and focus returns
test('a low window can still reach everything', …)    // 1280×560: the dock and the last control can be scrolled to
test('people without a family have a desk of their own', …)
```
- [ ] **Step 2:** Build, run. Expected: fail, no dock.
- [ ] **Step 3:** Implement. `Desk` is used for anyone signed in; visitors keep `Header` until Task 7. The numbers of the four former stat tiles are the live lines of Journey, Values, Missions and Vision ("18 years ahead", "8 values", "2 yours", "Both agree").
- [ ] **Step 4:** Look at `/`, `/family`, `/values`, `/missions` at 1440, 1024 and 390 px beside the pictures. Expected: same proportions and materials, nothing cut off.
- [ ] **Step 5:** `.superpowers/check.sh`. Expected: all pass. Commit `feat: the desk`.

### Task 4: The journey

**Files:**
- Create: `client/components/{Journey,Branch,YearDetails}.tsx`, `e2e/journey.spec.ts`
- Modify: `client/pages/{Home,FamilyPage}.tsx`, `client/components/{Timeline,FamilyMap}.tsx`, `client/styles/journey.css`, `shared/timeline.ts`, `shared/timeline.test.ts`, `e2e/roadmap.spec.ts`

**Interfaces:**
- Consumes: Task 2's functions, `useDesk`, `Panel`.
- Produces:
  - `<Journey family draft own />`, `family: PublicFamily`, `draft: boolean`, `own: Set<string>`. It replaces what `Timeline` draws and keeps its zoom, scroll, pinch, keyboard, jump, minimap, load curve, "now" and intro code.
  - `<Branch mission lane gap name selected dim draft locked onSelect />`: a flat bar and two S-shaped ends, all placed with `calc(var(--d) * var(--ppy))`; ends are 44 px wide, or half the branch when it is shorter. One button named by the mission, with its years, person and flag; one button per milestone.
  - `YearDetails` is `YearPanel` in the right panel, without its pointer and folding.
- A milestone's name shows only where it fits between its neighbours on the branch and beside the mission's name; so zooming out hides milestone names first, then mission names. The buttons keep their full names.
- A year's marker on the main line opens the year; a branch opens its mission; a bead its milestone. Until Task 5 a mission opens the existing read-only drawer.

- [ ] **Step 1: Write the failing tests** in `e2e/journey.spec.ts`, and adapt `roadmap.spec.ts` (`.tl-detail` becomes `panel(page)`):

```ts
test('missions branch off and return', …)            // Santoso: each branch's ends meet the main line at its years, within 2 px, before and after zooming
test('no branch lies on another, no name under one', …) // boxes of all bars and names, at the first zoom, whole journey and closest
test('milestone names go before mission names', …)     // zooming out; every button still has its full name
test('a member sees their drafts before publishing', …) // Ana's draft has a lock, "A draft of your journey. Nobody outside the family sees this."; Ben sees none of it and no number; after submitting he sees the branch
test('nobody else sees a draft', …)                  // /f/:id as a visitor and as Ana herself, in all views, and its API answer
test('selecting raises one and dims the rest', …)    // aria-pressed, the panel, ties to its values; Escape and a click on empty canvas let go, focus returns
test('twenty missions can all be reached', …)        // drag up and down as well as sideways; by keyboard each comes into view
test('a very long name and a mission of no length', …)
test('the journey on a phone', …)                    // touch scroll, pinch, a bead at least 40 px to touch, the sheet leaves the branch visible
```
- [ ] **Step 2:** Build, run. Expected: fail, no branches.
- [ ] **Step 3:** Implement. Focus on a branch scrolls it into view both ways. Dotted ties are drawn in one SVG over the canvas, measured from the elements and redrawn on scroll, zoom and resize.
- [ ] **Step 4:** Compare with `desk.jpg` and `phone.jpg` at 1440, 1024 and 390 px, with one, four and twenty missions, in both languages.
- [ ] **Step 5:** `.superpowers/check.sh`. Expected: all pass. Commit `feat: the journey with branching missions`.

### Task 5: Missions on the desk

**Files:**
- Create: `client/components/{MissionDetails,MissionCard}.tsx`
- Modify: `client/lib/desk.tsx`, `client/components/{MissionEditor,MissionList,OtherStartList}.tsx`, `client/components/desk/{Desk,Rail}.tsx`, `client/pages/{Missions,MyMissions}.tsx`, `e2e/{missions,submit,profile,review,couple,3d,desk}.spec.ts`
- Delete: `client/components/{MissionDrawer,YearPanel}.tsx`

**Interfaces:**
- Consumes: `useSaved`, `flushAll`, `missionHolding`, `sendHeld` unchanged.
- Produces:
  - `<MissionDetails family mission />`: read-only, for published and submitted missions, with "View in 3D".
  - `MissionEditor` without its own dialog; it lives in `Panel`, `wide`. Same fields, same field names for the save queue.
  - `useDesk().write(): Promise<void>` and `writing: 'open' | 'no-values' | 'submitted' | 'busy'`. "+ New mission" and the canvas key use both.
  - `<MissionCard mission facts onOpen draft />`: clay in the flag's color, with face, title, category, duration, up to three values, status and alignment mark.

- [ ] **Step 1: Write the failing tests**: adapt the listed specs through `panel(page)`, and add to `desk.spec.ts`:

```ts
test('a mission is edited beside the journey', …)      // typing a start year moves its branch without closing the panel
test('a new mission from any page', …)                 // journey, vision, values, family: stays there, title focused; two quick presses make one
test('why no mission can be written now', …)           // no values → sentence and link to /values; submitted → sentence and Reopen
test('the partner reopens while their mission is open', …) // branch, card and panel go, "Ana is revising these missions"
test('turning the tablet keeps text and selection', …) // 1024 → 1366 → 1024 while typing with the connection down
test('"+ Milestone" only for one’s own draft', …)
```
- [ ] **Step 2:** Build, run. Expected: the new ones fail.
- [ ] **Step 3:** Implement. `/missions` has the two sides next to each other on desktop and tablet, one under the other on a phone with the side from `?of=` first; the flag table is the idle panel there.
- [ ] **Step 4:** `.superpowers/check.sh`. Expected: all pass. Commit `feat: missions as cards, edited beside the canvas`.

### Task 6: Vision board and values

**Files:**
- Create: `client/components/VisionBoard.tsx`
- Modify: `client/pages/{Vision,Values}.tsx`, `client/components/{ValuesEditor,ValuesMatrix,Thread}.tsx`, `e2e/{vision,values,step01}.spec.ts`
- Delete: `client/components/ConnectMap.tsx`

**Interfaces:**
- Produces: `<VisionBoard family draft own edit? />`. `edit` holds the editable note (title, statement, year, picture, resting values); without it the board is read-only, for the public page. Groups by `column` with a version and by `flag` without one. `/values` keeps `ValuesEditor`'s dragging, menus and limits; the selected value and its reason move to the panel.

- [ ] **Step 1: Write the failing tests**

```ts
test('the vision is written on the board', …)          // same checks as the form: autosave, live from the partner, agreement, year range, picture
test('missions lie around it in groups', …)            // published: Must have, Want to have, Could have, Later with numbers; before: MUST, WANT, CAN; "Does this mission connect to our vision?"
test('tapping a value ties one’s own draft to it', …)  // aria-pressed, the curve, saved; a submitted or partner's mission cannot be changed
test('values lie on four trays', …)                    // dragging, the menu, adding, thirty at most, 40-character names, the reason in the panel
test('the board on a phone reads from top to bottom', …) // note, values, groups; no sideways scrolling
```
- [ ] **Step 2:** Build, run. Expected: fail. **Step 3:** Implement. **Step 4:** Look at both pages at three sizes, empty and full, both languages.
- [ ] **Step 5:** `.superpowers/check.sh`. Expected: all pass. Commit `feat: vision board and value trays`.

### Task 7: Visitors and the other pages

**Files:**
- Modify: `client/pages/{FamilyPage,Gallery,Join,OtherStart,NotFound}.tsx`, `client/components/{Header,FamilyCard,StartDialog,StartCta,LoadState}.tsx`, `e2e/{roadmap,gallery,join,register,copy}.spec.ts`
- Delete: `client/components/{FamilyMap,SectionHead}.tsx`

**Interfaces:**
- Produces: `/f/:id` with `?view=journey|vision|values` (journey when missing), keys in the toolbar, the row of four small tiles and version line under the name, the closing lines at the foot of the vision view. `Header` is the visitors' bar only.

- [ ] **Step 1: Write the failing tests**

```ts
test('a public family in three views', …)              // keys, Back button, a shared address opens that view; tiles, version, closing lines; nothing editable
test('a member visiting another family', …)            // "You are visiting The Santoso Family", the way back, the dock; no own draft, selection or left panel; opening a mission there shows theirs
test('the gallery on the desk', …)                     // for a visitor, a member and someone without a family
```
- [ ] **Step 2:** Build, run. Expected: fail. **Step 3:** Implement. **Step 4:** Look at every page and dialog at three sizes; read-only pages lead nowhere into editing.
- [ ] **Step 5:** `.superpowers/check.sh`. Expected: all pass; no unused file or class is left (`rg` each class in the four style files). Commit `feat: the public pages in the new look`.

### Task 8: The 3D view in clay

**Files:**
- Create: `client/components/Scene3D.tsx`
- Modify: `client/components/Mission3D.tsx`, `package.json`, `e2e/3d.spec.ts`
- Delete: `client/lib/scene.ts`

**Interfaces:**
- Produces: `<Scene3D weights flag places labels still controls />`, default export, reached only through `lazy(() => import('./Scene3D.tsx'))`. `controls` is a ref with `zoom(by)` and `turn(x, y)` as today.

- [ ] **Step 1:** Change `3d.spec.ts` so the loaded file is `Scene3D`, and add `test('the rings have the colors of their flags', …)` (one pixel of each ring, close to its token). Run. Expected: the new one fails.
- [ ] **Step 2:** `npm install @react-three/fiber@9.8.2`. Implement: rough clay material, one warm key light, a soft sky light, a soft shadow on cream; draw on demand once it is still. Keep the labels as buttons, the sentences for no WebGL and a failed load, and giving the context back.
- [ ] **Step 3:** Run `3d.spec`. Expected: all pass, also "opened twenty times". Look at it at 1440 and 390 px.
- [ ] **Step 4:** `.superpowers/check.sh`. Commit `feat: the 3D view in clay`.

### Task 9: Motion and the last look

**Files:**
- Modify: `package.json`, `client/components/desk/{Desk,Panel}.tsx`, `client/components/{Journey,MissionCard,VisionBoard}.tsx`, `README.md`, `docs/superpowers/specs/2026-12-27-family-roadmap-design.md` (one line pointing to the revamp's design), `e2e/{look,couple}.spec.ts`

- [ ] **Step 1: Write the failing tests** in `look.spec.ts`:

```ts
test('the panel slides in and is quiet with reduced motion', …) // an animation of at most 350 ms runs; none with reduced motion, on every page
test('the first script stays small', …)                          // gzip of dist/assets/index-*.js at most 139272 + 40960 bytes
test('nothing scrolls sideways or is cut off', …)                // every page × three sizes × both languages, with the longest names
```
- [ ] **Step 2:** `npm install motion@15.0.3`. Use `LazyMotion` with `domAnimation` and `m`, the small build. Panel, cards that change places, the raised marker. Hover and press stay CSS.
- [ ] **Step 3:** Extend the couple's walk to go through the dock and the canvas in both languages and at all sizes.
- [ ] **Step 4:** Screenshots of every page at three sizes; compare with the pictures and the prompt's section 14; fix what differs.
- [ ] **Step 5:** `.superpowers/check.sh`. Expected: all pass. README: the new look in one sentence. `docker compose up --build -d --wait app`; expected: healthy, numbers of families, users, missions and values unchanged, no console errors at `http://localhost:3300`.
- [ ] **Step 6:** Commit `feat: motion, and the desk is finished`.

# Family Roadmap: design

Date: 2026-12-27. Status: approved by the owner on 2026-12-27, with the published roadmap coming down when a partner leaves.

## How to read this

For look and layout `2026-12-27-workspace-revamp-design.md` comes before everything below. For the rest, three sources, in order of authority:

1. **This document**, for how it is built and for every gap or change listed here.
2. **`docs/reference/build-prompt.md`**, the owner's full requirements. Everything in it applies unless this document says otherwise. It is not repeated here.
3. **`docs/reference/prototype/`**, the clickable prototype. It settles layout, wording in both languages, scoring formulas and timeline behaviour wherever 1 and 2 are silent.

Items marked **[call]** are the designer's decisions, not the owner's.

## Intent

A couple sorts their values, writes their own missions privately, compares them, agrees on priorities and years, and follows the result on one timeline that ends at Heaven. It should feel like drawing a map together, not managing a project. The timeline is the soul of the product.

**Goals:** the acceptance list in prompt section 13, working for real: accounts, sharing across devices, server-enforced privacy, two partners live at once, English and Bahasa Indonesia, and an easy deploy to Railway.

**Non-goals for this build:** Apple login, email notifications, gallery search or moderation tools, more than one family per person, native apps, more than one server copy running at once.

**What would make it a failure even if it runs:** a private draft reaching the partner or the public; a family lost because someone skipped the login step without a warning; a dashboard look; a timeline that feels like a chart.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| **1. One Node server, Postgres, Better Auth** | Privacy rules live in our code, so they need tests | **Owner picked this** |
| 2. Supabase plus Better Auth | Database-level privacy and built-in live sync, but an unconfirmed bridge between the two logins | Rejected |
| 3. Next.js for everything | One framework, but live sync needs long-lived connections that many of its hosts limit | Rejected |

**The owner also decided:** start with only a name and role and attach a login afterwards; Better Auth with social login; Docker Compose; hosting on Railway.

## Stack

| Part | Choice |
|---|---|
| Server | Node (current LTS), TypeScript, Hono |
| Login | Better Auth 1.7: anonymous, emailed code, Google, Facebook |
| Database | Postgres 17, the `pg` driver, plain SQL with parameters, numbered `.sql` migrations. No ORM. |
| Client | React, TypeScript, Vite, React Router |
| Styling | The prototype's stylesheet, tidied, with its CSS variables. **[call]** Replaces Tailwind: the look is already written. |
| Motion | CSS transitions and the prototype's zoom code. **[call]** No Framer Motion. |
| Drag | The prototype's pointer-based drag helper, ported. It already handles mouse, pen and touch. |
| Radar | The prototype's hand-drawn SVG |
| 3D | Three.js from npm, loaded only when the 3D view opens |
| QR | `qrcode-generator` from npm |
| Tests | Node's built-in test runner against a real Postgres; Playwright for the two-partner walkthrough |

One package, three folders: `server/`, `client/`, `shared/`. `shared/` holds the types and pure rules both sides need: year arithmetic, importance score, alignment, step gates, warnings, comparison pairing and insights.

## How data moves

**Reading.** Data leaves the server through two functions only:

- `memberView(family, role)`: what one partner may see. Removes the other partner's unsubmitted missions completely, including titles, counts and activity entries about them.
- `publicView(family)`: what anyone may see of a listed family. Built by naming each allowed field, never by deleting private ones.

The client loads one family snapshot, plus a paged list for the gallery (24 at a time, "Show more").

**Writing.** Small endpoints, one per action, each checking membership, ownership and the step gate on the server. Input is validated for type, length and range, using the prototype's limits. Text fields save after a short pause in typing and show a brief confirmation.

**Live sync.** Server-sent events. After each write the server sends "family changed" to that family's open connections, and each client reloads its snapshot. No family data travels in the event, so it cannot leak a draft; an edit to a private draft notifies only its author's own tabs. A heartbeat goes out every 25 seconds. Railway closes any such request after 15 minutes, so the browser reconnects and reloads its snapshot each time.

**Two people editing the same thing.** Saves are per field and the last one wins. **[call]** An incoming change never overwrites the field someone is typing in.

**One server copy only.** **[call]** Open connections are tracked in memory. Running several copies would need Postgres `LISTEN/NOTIFY`; the code marks the spot.

## Accounts

**Starting.** The dialog takes a name and a role. The server creates an anonymous account, the family, and a share link, then opens Step 01. The dialog also states that the family appears in the gallery and can be hidden at any time.

**Keeping it.** Step 01 shows "Keep your roadmap" with Google, Facebook and an emailed code. Until one is attached, a slim reminder stays under the header for that person, saying that this browser is the only way in. Sessions last a year and renew with use.

**Why a code and not a link.** **[call]** A link is often opened on another device or inside a mail app, where the family isn't. The person would think it was saved when it wasn't. A six-digit code is typed into the browser that already holds the family. A mistyped address also can't hand the family to a stranger. Codes expire after 10 minutes, allow three attempts and are stored hashed.

**Coming back.** The start dialog and the join page carry a quiet "I already have one" link with the same three choices. The visitor header stays as the prompt describes.

**Attaching a login** moves everything the anonymous account owns to the real account in one transaction. If that real account already belongs to a family:

- The existing family is kept, and the person lands there.
- Missions from the new start go to a private holding list, "From your other start", on the Missions page. They have no `family_id`, so they affect nothing: not readiness, not the comparison, not what the partner sees. The person adds or deletes each one. Adding follows the normal rules: a private draft before the review begins, visible to both after.
- If nobody else is in the new family, it is hidden from the gallery at once and any share link is revoked. A page shows its vision and legacy text to copy, and it is deleted only when the person says so.
- If a partner has joined it, it stays with them, under the rules in "Leaving, deleting and lost access".

**Buttons appear only when configured.** With no Google or Facebook keys, those buttons are hidden. With no email key, the email choice is hidden too, unless `MAIL_LOG_CODES=true`, which prints login codes to the server log. That setting is for local use and must never be on in production, since anyone who can read the log could sign in.

**Facebook without an email address** gets a placeholder address, as the Better Auth docs recommend. Accounts are joined by matching email only when the provider confirms the address is verified, which Facebook does not.

## People without a family yet

The prompt asks for profiles that exist before a family, but gives no way to create one. **[call]**

- The start dialog has a small second choice: "Only my own missions for now". It creates an account with no family.
- That person sees Gallery, My missions and Settings, not the full member menu. My missions is the Step 03 editor with their own values.
- From there they can start a family, taking their missions along, or join one from a share link.

**Someone who already started a family alone** can also accept a share link. Their solo family counts as their profile: their missions come with them and the solo family closes, after a clear confirmation. If they already share a family with a partner, they cannot join another, and the page says so.

Missions written in a solo family or profile arrive as submitted, as rule 6 says. The join page lists every mission that will be shared before the person accepts. **[call]** If the review has already begun, they still arrive submitted and join the board.

Values are matched by name, ignoring case, and preset values match across languages. Unmatched ones arrive as "Not placed yet".

## Data model

The prompt's section 11 stands, with these changes:

| Change | Why |
|---|---|
| Better Auth adds `session`, `account`, `verification`, and an anonymous flag on `user` | Login |
| `Invitation` gains `kind` (join or rejoin) | Lost access, below |
| `FamilyMember.user_id` is unique; `FamilyMember.name`, with a pending partner name on `Family` | One family per person; Step 01 asks for the partner's name before they join |
| `Family` gains `public_id`, `compared_at`, `review` (none, open, done, skipped), `confirmed_by_wife`, `confirmed_by_husband`, `dirty` | Family address, step gates, and confirmations before a version exists |
| `FamilyValue` gains `preset_key` and `owner_user_id`; `family_id` may be empty | Preset names follow the reader's language; profiles need values too |
| `RoadmapVersion` gains `snapshot` (JSON) | Earlier versions can be seen |
| `Notification` and `Activity` store a type and its parameters, not finished text | Each partner reads them in their own language |
| `FamilyVision.image` is stored in Postgres | Railway's disk does not survive a redeploy. Images are shrunk in the browser to 900 px and capped at 500 KB on the server, which also checks that the file is a real image. |
| `Mission` gains `merged_titles` | "Includes" line after combining |

An automatic family name is not stored as text. It is composed from the two names in the reader's language, and becomes text once someone edits it.

A database rule guarantees one wife and one husband at most per family. Accepting an invitation is one atomic step, so a link cannot be used twice.

**Share link token:** 128 random bits. **[call]** Not signed: the server looks every token up anyway, so a signature adds nothing. It is stored readable because Step 01 must show it again, and only the family's members can read it.

## Rules the prompt leaves open

- **Partner is ready** when they have at least one mission and every mission of theirs is submitted. Reopening makes them all private again.
- **The review begins** when either partner presses "Proceed to family priority review" at the end of Step 05, as in the prototype. After that nobody can reopen, both may edit every mission, and new missions are visible to both at once.
- **While one partner is still writing**, the other sees only WAITING, with no counts.
- **What the timeline shows.** It draws the last published version. Later changes wait until both confirm and publish again, for members and visitors alike. Two things are always current: ticked milestones and mission status. Family name, vision and values are also current. **[call]**
- **What clears both confirmations.** Any change to what would be published: schedule, wording, flag, values, priority column, placing, removing, combining or deleting a placed mission. **[call]** The prompt names only schedule changes; without the rest, one partner could publish wording the other never saw. Ticking milestones and changing status do not count.
- **Publishing uses up both confirmations**, so every version needs two fresh ones. `dirty` means the working roadmap differs from the last version.
- **Withdrawing.** A partner can withdraw their confirmation until publishing.
- **Swapping roles** is possible only until the partner joins.
- **Vision skipped.** The alignment indicator drops the vision factor and re-weights the other four, so skipping never lowers a score. **[call]** Otherwise formulas and thresholds come from the prototype.
- **Horizon** falls back to the starting year plus 20 when there is no vision.
- **Editing the vision statement** clears only the other partner's agreement.
- **The legacy statement:** editing it clears the other partner's signature. **[call]**

## What the public sees

| Shown | Never shown |
|---|---|
| Family name, first names, roles, starting year | Email addresses, account details |
| Vision title, statement, horizon | Family description, vision image, vision discussion, agreement marks |
| Value names and their squares | The note on why a value matters |
| Published missions: title, description, category, who, flag, the three values, duration, status, milestones, outcome, values, priority column | Drafts, unpublished missions, importance and scores, discussions, who moved what |
| Version number and date | Legacy answers and statement, invitations, notifications, activity |

The family description is private because the prompt's list of public fields leaves it out, although the prototype shows it.

**A partner who has not joined is never named in public.** **[call]** Until they join, an automatic family name shows publicly with only the joined partner, as "The Ana Family", and their character is grey and unnamed. A family name someone typed is shown as typed.

**[call]** The vision image stays private because it is likely to be a family photo.

**[call]** Family pages ask search engines not to index them. A gallery visitor can open them, but a name search on Google should not.

A hidden family's address returns the same "not found" as an address that never existed.

**Example families.** The prototype's example families stay in the code, shown in both languages and labelled "Example family", so the gallery is not empty at launch. `SHOW_EXAMPLES=false` removes them. **[call]**

## Pages

| Address | Page | Who |
|---|---|---|
| `/` | Timeline for members, My missions for people without a family, gallery for visitors | All |
| `/gallery` | Family gallery | All |
| `/f/:id` | Read-only family map | All, if listed |
| `/join/:token` | Accept or decline a share link | All |
| `/family`, `/vision`, `/missions`, `/ready`, `/compare`, `/review`, `/plan` | Steps 01 to 07 | Members |
| `/legacy`, `/settings` | Legacy, Settings | Members |
| `/privacy` | Privacy page | All |

A visitor on any member page goes to the gallery. A member on a step that is not open yet sees why, and a link to the step they are on. The family's own page and `/f/:id` are the same component with a read-only switch.

The phone tab bar holds Timeline, Missions, Values, Gallery and Settings. Vision is reached from the stat tile and the connect map.

## Leaving, deleting and lost access

The prompt has no way out of a family. Google and Facebook also expect a privacy page and a way to delete data before they approve a public app. **[call]** for everything in this section, except that the published roadmap comes down, which the owner chose.

**Leave the family** (Settings, with confirmation):

- The person's own missions go with them into a personal profile, along with copies of the values those missions use.
- Shared missions stay with the family. The person's notes stay, under their first name.
- They can then start or join another family. This keeps the couples-to-be use open.

**Delete my account and data** (Settings, typed confirmation): the same, except their own missions and notes are deleted and their name is removed from activity.

**What the remaining partner sees:**

- The published roadmap comes down: the family leaves the gallery, its address stops working for outsiders, and stored versions are deleted, since they hold the other person's missions.
- Their own missions, shared missions, values, vision and legacy text stay. Confirmations, agreement and signature from the person who left are cleared.
- The family returns to Step 04, waiting for a partner. A new share link can be made, for the same role.

If the person leaving is alone, the family is deleted.

**A partner lost their only browser.** This can happen only to someone who never attached a login. For that case Step 01 offers the other partner a "rejoin link", with the same expiry and single use as a share link. It restores the same place, with their submitted missions. Unsubmitted drafts are not shown and are deleted on rejoining, because whoever opens the link might not be their author. The link is not offered once a partner has a login. One partner can never remove the other.

`/privacy` explains in both languages what is stored and what is public. The owner should read it before launch.

## Docker and Railway

**On any computer:** `docker compose up --build` starts the app and Postgres. The app is at `http://localhost:3300` (3000 to 3002, 3010 and 3100 are already taken on the owner's Mac). Data lives in a named volume. Postgres is reachable only from the same computer.

**On Railway.** Railway does not run Compose files; each Compose service becomes a Railway service. So the project is shaped to need only two:

1. **Postgres:** add Railway's own database. It replaces the Compose `db` service.
2. **App:** connect the repository. Railway finds the `Dockerfile` and builds it. `railway.json` sets the health check at `/health` and one replica.

Then set the variables below. The README gives the steps in order, plus the Google and Facebook callback addresses.

**One image for both places.** It builds the client, then serves the client and the API from one port, `PORT`. It runs as a non-root user.

**Database updates run when the app starts**, behind a lock, in both places. If one fails, the app exits, the health check fails, and Railway keeps the previous version running.

**Email goes through Resend's web API.** Railway blocks ordinary SMTP email below its Pro plan.

| Variable | Needed | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | On Railway: `${{Postgres.DATABASE_URL}}` |
| `BETTER_AUTH_SECRET` | Yes | The app refuses to start without it |
| `BETTER_AUTH_URL` | Yes | The public address; also used for share links |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | For Google | |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | For Facebook | |
| `RESEND_API_KEY`, `MAIL_FROM` | For emailed codes | |
| `MAIL_LOG_CODES`, `SHOW_EXAMPLES` | No | See above |

Compose supplies working local defaults for the first three, so a first run needs no setup.

## Security

- Session cookies are HTTP-only and same-site; writes are accepted only from the app's own address.
- Limits apply to login, account creation, invitation lookups and image uploads, by the address in Railway's `X-Real-IP`.
- All user text is shown as text, never as HTML.
- A strict content policy allows scripts only from the app itself. Fonts are served by the app, so visitors' browsers do not contact Google.
- Secrets live only in environment variables. `.env` is ignored by git.

## Tests

**Server, against real Postgres.** One test per privacy rule in prompt section 12, each trying to break it: reading a partner's draft, reaching a hidden family, using a link twice or after 7 days, publishing with one confirmation, writing to another family, and reading a leaver's missions afterwards. A further test checks that `publicView` returns exactly the allowed fields, so a new column cannot leak unnoticed.

**Shared rules.** Year arithmetic, scores, warnings, pairing, and joining values by name.

**Languages.** Each text is written as an English and Indonesian pair, so a missing translation fails the type check.

**Whole app.** Playwright walks two browsers from registration to a published timeline, then repeats the main screens in Indonesian and at phone and tablet sizes. It covers every line of the acceptance list.

## Delivery

The prompt's six phases, in order, each with its own plan, each ending in something that runs in Docker and can go to Railway:

1. Project, Docker, Railway files, accounts, gallery, read-only roadmap, registration, both languages. The timeline is built here, since the read-only roadmap needs it.
2. Family setup, values matrix, share link, joining, notifications, live sync. Live sync comes forward from phase 6, because notifications need it.
3. Missions, flags, alignment, 3D view, profiles without a family.
4. Readiness and comparison.
5. Board, planner, confirming, publishing.
6. Member home, legacy, leaving and deletion, polish, full walkthrough.

## Left to the builder

File layout inside the three folders, endpoint names, component boundaries, exact SQL, and any prototype detail not mentioned here.

## Needed from the owner

- Before launch: Google and Facebook app keys, a Resend account with a sending domain, and a read of the privacy page.
- Optional: the two reference images. Without them, the prototype sets the look.

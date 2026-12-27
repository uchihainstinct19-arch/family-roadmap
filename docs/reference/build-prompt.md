# Family roadmap build prompt

·

Build Family Roadmap: a web application where a couple sorts their family values, writes their own missions, compares them side by side, and follows the result on one timeline that runs from the year they begin to Heaven. Build a working application with real accounts, real sharing and saved data. A clickable prototype shows the intended layout and behaviour; where this prompt and the prototype differ, this prompt wins.

## 1. Product vision

The app helps a family answer five questions:

- What kind of family do we want to become?
- Which values guide our decisions, and which come first?
- What does each partner want, and where do those wishes meet?
- What do we do first, and what can wait?
- What do we want our life to stand for?

It should feel like drawing a map together, not managing a project. The horizontal family timeline is the soul of the product. A member who opens the app sees where the family started, what it is building, what comes next, and where it all points.

Families are the main use. A second use is allowed: two people who are not yet a couple can each bring a profile with missions and compare them. Design for families first, and do not block the second use.

## 2. People and access

There are two kinds of user, and the menu depends on which one is looking.

| Who | How they got there | What they see | What they can do |
|---|---|---|---|
| Visitor | Opened the app without registering | The family gallery and the read-only roadmap of any listed family | Browse, switch language, register |
| Member | Registered a family, or joined one from a share link | The full menu: Timeline, Vision, Missions, Values, Gallery, Settings, plus notifications and both partner profiles | Everything in their own family; read-only viewing of other listed families |

Rules:

- The landing page for a visitor is the gallery. A visitor who opens any member page is sent to the gallery.
- A member’s home is their own family timeline. The gallery stays in their menu.
- A family has exactly two partner roles: Wife and Husband.
- The header for a visitor holds only the brand, Gallery, the language switch and the button “Let’s start yours”.

The button “Let’s start yours” is the one call to action for visitors:

1. It sits in the header and in the gallery’s status row.
2. Once the visitor scrolls down, a floating copy appears at the bottom right.
3. When the page has no more content, the floating button glides to the horizontal centre, grows slightly and pulses.
4. Leave an empty band at the end of every page so the centred button never covers content.
5. Members never see it.

## 3. Design direction

On desktop the app reads like a printed infographic map; on a phone it reads like an app. Use the two attached reference images: the “Personal Productivity Map” infographic for desktop, and the profile screen with tiles and a tab bar for phone.

Colour:

- Pale warm-grey paper, with slightly lighter panels.
- Navy ink for text and lines.
- One blue for whatever is selected, primary or highlighted, with a light blue fill for the highlighted panel.
- Gold only for Heaven and the vision horizon.
- A muted clay for the wife and a slate blue for the husband, used in charts and markers.
- One light theme. No gradients, heavy shadows or gamification.

Type:

- Serif capitals for page titles and numbered section heads, in the form “01 — JOURNEY”.
- Small, widely spaced sans capitals for captions under each head, in the form “YEARS × MILESTONES”.
- Serif italic for short notes and quotations.
- A geometric sans for interface text and large numerals.
- The prototype uses Cormorant Garamond and Plus Jakarta Sans.

Layout:

- Numbered sections separated by thin rules and joined by a short vertical arrow.
- Panels with thin borders and a small radius. Pill shapes for tags, nodes and value chips.
- Buttons are blue with small spaced capitals.
- Do not use dashboard templates or a project-management look.

Phone:

- A fixed bottom tab bar with five icons for members.
- Stat tiles in a 2 × 2 grid with large numerals.
- Panels stack. The values matrix and the side-by-side comparison keep two columns.

Characters:

- Show a woman character for the wife and a man character for the husband, everywhere a profile appears.
- Draw them as simple flat busts in a circle, with hair and clothing but no face.
- Grey out a partner who has not joined yet.

## 4. Language and vocabulary

Support English and Bahasa Indonesia throughout, with an EN / ID switch in the header. Default to the browser’s language and remember the choice per user. Translate the interface, dates, example content and notifications.

| Concept | English | Bahasa Indonesia |
|---|---|---|
| What must happen | MUST | HARUS |
| What we want | WANT | INGIN |
| What we are able to do | CAN | MAMPU |
| A step inside a mission | Milestone | Milestone (do not translate it) |
| Partner roles | Wife, Husband | Istri, Suami |
| Call to action | Let’s start yours | Ayo mulai milik Anda |
| Board columns | Must have, Want to have, Could have, Later | Harus ada, Ingin ada, Bisa ada, Nanti |

Show how long a mission may take, never its target year:

- Cards, lists and editors show a duration, such as “≈ 3 years” or “± 3 tahun”.
- The mission editor asks “Years it may take” and a start year. Compute the end year from the two.
- A milestone is entered as a number of years after the mission starts.
- Calendar years appear only on the timeline and in the year planner.

## 5. Family gallery and roadmap detail

The gallery is the landing page. It lists every family that has started a roadmap and has not hidden it.

Each family is one thumbnail card:

- A small poster: the caption “Family roadmap”, the family name in serif capitals, and a mini timeline with one dot per published mission, the start year, the horizon year and a gold ∞.
- The couple’s two characters and first names.
- The vision, cut to three lines.
- The top three values, with a count of the rest.
- The number of published missions, and “View roadmap”.

A member sees their own family first, highlighted, with a Hide or Show control. A visitor sees a row inviting them to start their own.

Visibility:

- A family is listed by default from the moment it has a name.
- Either partner can hide it from Step 01, from Settings or from the gallery itself. Hiding changes nothing else.
- The gallery exposes only the family name, first names, vision, values and published missions with their milestones and outcomes.
- It never exposes drafts, notes, discussions, legacy answers, invitations or email addresses.

Roadmap detail:

- Opening a card shows that family’s whole map, in the same layout as a member’s own home (section 9): the timeline, the connect map and the values matrix.
- Everything is read-only. The viewer can scroll, zoom, open a year, open a mission and open its 3D view.
- Mission fields and milestone checkboxes are disabled. Links that lead into editing are removed. The Heaven endpoint is shown but does not open the legacy page.
- A strip under the header names the family and links back to the gallery.
- Each family’s detail has its own address, so it can be shared. A hidden family’s address shows nothing to anyone outside the family.

## 6. Registering, joining and notifications

Registering takes a name and a role, and joining takes a link. Both unlock the full menu.

Registering:

1. “Let’s start yours” opens a small dialog.
2. The person types their name and picks Wife or Husband from two character cards.
3. Creating the family opens Step 01 with their name filled in, the family name filled in from it, and a share link already made.

Share link:

- One link per family, valid for 7 days, shown with its expiry date.
- Controls: Copy link, Show QR code (the same link), Revoke, and Create a new link once the old one is used, revoked or expired.
- The share link replaces email invitations.

Joining from the link:

1. The page shows who invited them, the family name and the role they would take.
2. They choose “I already have a profile” or “I am new here”.
3. With an existing profile, their missions come with them. The missions are added to the family as that partner’s submitted missions.
4. Any value their missions use that the family lacks is added to the matrix as not yet placed.
5. As a new person, they join with an empty profile and write missions privately inside the family.
6. They can decline, which tells the inviter.

The inviter is notified first. The notification reads like “Ben joined with 3 missions and 3 new values. View and compare them with yours.” It opens the side-by-side comparison if the inviter has submitted, and the missions list if not.

Personal profiles: let a person keep a profile with missions before they belong to any family. This is what makes joining with a profile possible.

Notifications:

- A bell in the header shows an unread count. Its panel lists the newest first, and each entry opens the screen it is about.
- Notify a partner when the other one joins, declines, submits missions, confirms the roadmap or publishes a version.

## 7. Guided steps 01 to 03

Seven guided steps take a new family from setup to a published roadmap. A strip across the top shows them as a small timeline: number, name, and whether each is done, current or locked. It ends in “Our family timeline”.

### Step 01 — Family setup

Ask for the people first, then the family. Fields appear in this order:

1. Family members: your name, your partner’s name (optional until they join), and a control to swap which role you are.
2. Invite your partner: the share link from section 6.
3. Family name: filled in from the members’ names, as “The Ana & Ben Family” or “Keluarga Ana & Ben”. It follows the names until someone edits it. Clearing the field returns it to automatic.
4. Description (optional), starting year, and “Show our roadmap in the family gallery”.

Family values are placed on an Eisenhower matrix by drag and drop. The vertical axis is importance and the horizontal axis is urgency.

| Square | Position | Note shown in the square |
|---|---|---|
| Live it now | Important, urgent (highlighted) | Guides every decision today. |
| Build over time | Important, not urgent | Protect time for it, or it never happens. |
| Share the load | Less important, urgent | Ask for help. Do not let it crowd out the rest. |
| Let it wait | Less important, not urgent | Good, but not for this season. |

- Suggested values: Faith, Love, Togetherness, Education, Financial Responsibility, Health, Adventure, Generosity, Personal Growth, Integrity. Users can add their own.
- A new value lands in a “Not placed yet” tray. The user drags it into a square, between squares, or into a new order inside a square.
- Selecting a value opens a row to write why it matters, move it with buttons, or remove it. The buttons are the keyboard and touch alternative to dragging.
- A bubble at the centre reads: Don’t ask “What is urgent?” Ask “What matters most to us?”
- Continuing needs a name and at least one value.

### Step 02 — Family vision (optional)

The vision is optional and can be skipped from Step 01 or Step 02. When it exists, it is the parent objective every mission points to.

- Fields: title, statement, horizon year, the values it rests on, and an optional image.
- Each partner can mark that they agree with the wording. Editing the statement clears the other partner’s agreement.
- A discussion thread sits beside it.

### Step 03 — Individual missions

Each partner writes their own missions in a private workspace. Drafts are invisible to the other partner until submitted.

Mission fields:

- Title, description and category.
- Years it may take, and a start year.
- One flag, MUST, WANT or CAN, plus a value from 0 to 10 for each of the three. The values stay adjustable.
- Personal importance from 1 to 5.
- The family values it serves, and the expected outcome.
- Optional milestones, each a title and a number of years after the start.

Scoring:

- Importance score: 60% personal importance, 40% the three flag values weighted by per-family weights set in Settings.
- Alignment indicator, shown as Loose, Good or Strong, from five factors: vision, values, importance, feasibility and time. Values in the two “important” squares count in full; the others count less.

Optional 3D view, built with Three.js and loaded only when opened:

- The mission at the centre, with three rings: MUST inner, WANT middle, CAN outer. Ring weight follows each value.
- The mission’s values sit as points on the ring of its flag. The outcome and milestones sit on an outer orbit.
- The user can rotate, zoom and select a point to read it. It rotates gently until touched.

Submitting sends the missions for alignment and notifies the partner. A partner can reopen and revise until the review begins.

## 8. Guided steps 04 to 07

These four steps turn two sets of private missions into one confirmed roadmap.

### Step 04 — Partner readiness

Show the two partners facing each other, wife on the left and husband on the right. The layout borrows from a fighting-game character select, kept minimal.

- Each side shows the large character, the name, a submission summary, a count per flag, and READY or WAITING.
- An ampersand sits on the dividing line.
- When both have submitted, show “‹ BOTH PARTNERS READY ›” and enable “Review together”. Keep it disabled until then.
- A partner can reopen and revise before the review begins.

### Step 05 — Mission comparison, side by side

Show the two partners side by side at every level of the page.

- Two header panels, one per partner, with character, name, mission count and flag counts.
- Six dimensions as mirrored bars, hers growing left and his growing right: Family alignment, Personal aspirations, MUST priorities, WANT priorities, CAN feasibility, Long-term impact. Selecting one explains what it measures.
- Missions in paired rows. One of hers faces one of his when they share an area or a value, with the link named above the pair. Each mission faces at most one other. The rest are labelled “Stands on its own”.
- A radar chart below as an overlap view, in the two partner colours.
- Insights in five kinds: Strong alignment, Shared ambition, Different perspectives, Potential conflict, Opportunity. Each is one sentence and a short explanation. Never label a difference as negative.
- The family values used by both, by her only, and by him only.

### Step 06 — Family priority review

A board with four columns: Must have, Want to have, Could have, Later. Missions start in the column that matches their flag.

- Drag and drop between and within columns, with mouse and touch.
- Each card shows the title, who created it (Wife, Husband or Both), the flag, the duration, the values and the importance score, and who moved it last.
- Opening a card lets either partner edit it, combine it with a similar mission, make it a shared mission, discuss it, or defer it to Later.
- Both partners see changes live. An activity list records who changed what.
- “Skip for now” continues without prioritising and deletes nothing. “Continue to planning” continues with the reviewed board.

### Step 07 — Yearly roadmap

A planner with one column per year. Each mission is a line from its start year to its end, with a dot per milestone.

- Drag a mission onto the year it should begin. Its length follows from the years it may take, and its milestones travel with it.
- Unplaced missions wait in a tray above. Dragging a mission back to the tray takes it off the roadmap.
- A row under the planner counts the missions under way in each year.
- A mission can depend on another, and has a status: Planned, Under way, Done or Paused.

Show gentle warnings and never block:

- More than four missions under way in one year.
- Three or more missions finishing in the same year.
- A milestone later than the mission’s duration.
- A low CAN value with a duration of a year or less.
- A mission that starts before the one it depends on is finished.
- Missions with no year yet.

Both partners confirm the roadmap. Any schedule change clears both confirmations. Publishing creates a numbered version and puts the missions on the family timeline.

## 9. Home: the family map

A member’s home is one page, the family map, with the timeline first. The same page, read-only, is what a visitor sees when they open a family from the gallery.

Header of the page:

- The caption “— FAMILY ROADMAP —”, the family name in large serif capitals, and the vision statement beneath.
- The couple’s characters and names, with the published version and its date.
- Four stat tiles: Missions, Family values, Steps done, Years to our horizon.
- A “Next · step NN” prompt until the family has finished all seven steps.

### 01 — Journey (the timeline)

The timeline is one thin horizontal line from the starting year to Heaven, and it takes most of the screen.

What is drawn:

- For each year with content: the year above the line, a vertical drop, a dot hanging below, a stem, and a caption with the title, a one-line outcome and the status.
- A large filled dot where a mission completes. A small ring for a milestone. Gold for the vision horizon.
- A soft curve above the line showing how many missions are under way in each year.
- A small label between captioned years giving the gap, such as “5 yrs”.
- A “now” marker on the current year.

How it moves:

- Drag sideways, scroll with the wheel or trackpad, and scroll by touch on phones.
- Zoom with buttons and with pinch or ctrl-scroll. “Whole journey” fits everything on screen.
- Jump to Start, This year and Heaven.
- A minimap under the timeline shows every dot and a draggable window.
- Captions never overlap. Narrow a caption to fit first, then drop it a row. At low zoom only mission captions show, and milestone captions appear as the user zooms in.

Opening a year:

- Selecting a dot expands a panel directly under the timeline, tied to the dot by a small pointer. It does not open a separate page.
- The panel lists the missions that complete that year. Each shows the responsible partner, the flag, the duration, the status, a progress bar, key activities, values and the expected outcome.
- Key activities are the milestones, each with a checkbox. Ticking one updates progress and status.
- It also lists milestones of other missions in that year, and the missions still under way.
- The user can close the panel and return to the whole journey.

The Heaven endpoint:

- It is pinned at the right edge of the timeline and is always visible, whatever the scroll position.
- It is larger than other markers: a gold ring, an ∞ where a year would be, the label “HEAVEN / BEYOND”, the line “Our eternal destination”, and a soft slow halo.
- Never give it a year, a date or a countdown. It is a direction, not an event.
- For members it opens the legacy page, which should feel peaceful and timeless.

The legacy page asks five questions and holds one shared statement:

1. What values do we want to pass down?
2. What do we hope our children remember?
3. What impact do we want to leave?
4. What principles should continue through future generations?
5. What does a meaningful life mean to our family?

Both partners sign the family legacy statement.

### 02 — Connect

A map with the vision in a blue circle at the centre and four branches around it, one per priority: Must have and Could have on the left, Want to have and Later on the right.

- Each branch is a pill-shaped node with a count, joined to the centre by a thin line.
- Beside each node, list its missions with the duration and the next unfinished milestone.
- Below the map, a filter box reads: “Does this mission connect to our vision?” No connection = no priority.
- On a phone the branches become tiles.

### 03 — Values

The values matrix from Step 01, shown read-only, with a link to arrange it.

Close the page with two lines in spaced serif capitals: “A plan tells you what to do. A family map tells you why.”

## 10. Motion and accessibility

Use motion to show cause and effect, and keep it quiet.

- The timeline line draws from left to right on first load, and dots rise in one after another.
- Dots arrive with a small pop when they scroll into view.
- The year panel expands and collapses smoothly. Zooming animates.
- Dragged cards and chips follow the pointer with a slight tilt, and settle when dropped.
- On the readiness screen the two sides slide in, and READY stamps into place.
- The radar shapes grow from the centre when the comparison opens.
- The Heaven marker has a slow halo. The 3D diagram rotates gently until touched.
- The floating “Let’s start yours” button glides to the centre at the end of a page.

Accessibility:

- Respect the reduced-motion setting by turning animation off.
- Every drag action has a button or menu alternative that works with a keyboard and on touch.
- Visible focus states, labelled controls, and readable contrast on the pale paper.
- Every stage has a title, a one-line explanation, a visible step indicator, a primary action and, where useful, a secondary one.
- Provide empty states, loading states, error messages that say what to do, and a short confirmation after each save.
- The app works on desktop, tablet and phone.

## 11. Data model

A mission belongs to a person first and a family second, so a profile can exist before a family does.

| Entity | Key fields |
|---|---|
| User | id, name, email, language |
| Family | id, name, name_is_auto, description, starting_year, listed_in_gallery, created_by, created_at |
| FamilyMember | family_id, user_id, role (wife or husband), joined_at |
| Invitation | id, family_id, token, role, expires_at, status (pending, accepted, declined, revoked) |
| FamilyValue | id, family_id, name, note, quadrant (do, plan, share, later, or none), position |
| FamilyVision | family_id, title, statement, horizon_year, skipped, image, agreed_by_wife, agreed_by_husband |
| FamilySettings | family_id, weight_must, weight_want, weight_can |
| Mission | id, owner_user_id, family_id (may be empty), shared, title, description, category, start_year, years, classification, value_must, value_want, value_can, importance, expected_outcome, priority_column, position, planned, status, depends_on, submitted_at, moved_by |
| MissionValue | mission_id, family_value_id |
| MissionMilestone | id, mission_id, title, years_after_start, done |
| Note | id, family_id, target (vision or a mission), author_id, text, created_at |
| RoadmapVersion | family_id, number, published_by, published_at, confirmed_by_wife, confirmed_by_husband |
| FamilyLegacy | family_id, answers, statement, signed_by_wife, signed_by_husband |
| Notification | id, user_id, family_id, type, text, link, created_at, read_at |
| Activity | id, family_id, actor_id, text, created_at |

Notes on the model:

- The end year of a mission is start_year plus years. Do not store a target year.
- The three classification values are independent numbers. The flag is the one the partner chose to lead with.
- A mission with no family_id is part of a personal profile. Joining a family sets its family_id.
- Keep roadmap versions so earlier published states can be seen.

## 12. Business rules and privacy

Enforce these rules on the server as well as in the interface.

1. A visitor sees only the gallery and the read-only roadmaps of listed families.
2. Registering a family or joining one unlocks the full menu.
3. A family needs a name and at least one value before the vision or missions open.
4. The family vision is optional. Missions do not require it.
5. Each partner creates their own missions. A draft is visible only to its author until it is submitted.
6. A partner who joins with an existing profile brings their missions as submitted missions. The inviter is notified before anything else happens.
7. Both partners must submit before the comparison opens.
8. The comparison comes before the priority review.
9. The priority review can be skipped. Skipping deletes nothing.
10. The yearly roadmap opens once the review is finished or skipped.
11. Publishing needs confirmation from both partners. Any schedule change clears both confirmations.
12. Only published missions appear on the family timeline and in the gallery.
13. The Heaven endpoint is permanent, visually distinct, and has no date.
14. A family is listed in the gallery by default and can be hidden at any time by either partner.
15. Another family’s roadmap is always read-only.
16. Show durations, not target years, everywhere except the timeline and the planner.
17. Every change is saved and reaches the other partner in real time.

Privacy:

- The gallery and roadmap detail expose only the family name, first names, vision, values and published missions.
- Drafts, notes, discussions, legacy answers, invitations, email addresses and notifications are never visible outside the family.
- A hidden family cannot be reached from the gallery or by its address.
- An invitation token works once, expires after 7 days, and can be revoked.

## 13. Technical architecture, delivery and acceptance

Build a full application with a real backend. The stack below is a suggestion; equivalent choices are fine.

Frontend:

- React with TypeScript, on Vite or Next.js.
- Tailwind CSS, with a small set of accessible primitives.
- Framer Motion or CSS transitions for motion.
- Three.js, loaded only when the 3D view opens.
- A hand-drawn SVG or Recharts for the radar chart. Build the timeline as a custom component.
- A translation layer with complete English and Bahasa Indonesia catalogues.

Backend:

- Supabase: PostgreSQL, Authentication, Realtime and Row Level Security.
- Row-level policies for the privacy rules in section 12: draft missions readable only by their author, family data readable only by its two members, and a public view limited to listed families and published fields.
- Realtime updates for the board, the planner, confirmations and notifications.
- Share links as signed, single-use, expiring tokens. QR codes generated from the same link.
- Roadmap versions stored on publish.

The prototype simulates four things that the real build must make real: accounts, the share link working across devices, the invited partner’s existing profile, and the gallery of other families.

Deliver in six phases:

1. Gallery, read-only roadmap detail, registration, and both languages.
2. Family setup, the values matrix, the share link, joining, and notifications.
3. Individual missions, the three flags, alignment, and the 3D view.
4. Partner readiness and the side-by-side comparison.
5. The priority board, the yearly planner, confirmation and publishing.
6. The family map home page, the legacy page, real-time sync, permissions, responsive polish and tests.

The build is accepted when all of these hold:

- A visitor lands on the gallery, can open any listed family’s full roadmap read-only, and sees no member menu.
- A visitor can register with a name and a role and arrives at Step 01 with the family name filled in.
- A partner can join from a share link with an existing profile, and the inviter is notified and can compare.
- Values are placed on the importance and urgency matrix by drag and drop, with a non-drag alternative.
- The vision can be skipped without blocking anything.
- Drafts stay private until submitted, and this is enforced by the server.
- The comparison shows the partners side by side.
- Missions show how many years they may take, not a target year.
- The board, the planner and publishing work for two partners at once, in real time.
- Published missions appear on a horizontal timeline that scrolls, zooms, expands a year in place, and always shows the Heaven endpoint.
- A family can hide itself from the gallery.
- The whole app works in English and Bahasa Indonesia, on desktop, tablet and phone.
- The wife and husband appear as faceless woman and man characters.

Above all, keep the timeline the soul of the application. It should feel less like managing a project and more like designing a meaningful life together.

# Workspace revamp: design

The app becomes a warm, tactile planning desk. Look, layout and interaction change; features, privacy, data and business rules do not, with one exception for the owner to approve: what a member's own canvas shows before the first version is published (under The journey).

## How to read this

Order of authority for look and layout: this document, then `docs/reference/revamp/prompt.md` (the owner's words), then the pictures beside it (`desk.jpg`, `idle.jpg`, `phone.jpg`: a throwaway mockup, for look and proportion, not for content; where a picture and the text differ, the text wins). It replaces the older design's "No Framer Motion" and its phone tab bar. For everything else `2026-12-27-family-roadmap-design.md` stands, and its privacy rules are untouched.

Items marked **[call]** are the designer's decisions, not the owner's.

## Intent

A couple should feel they are arranging their life on a beautiful table at home, not filling in planning software. The timeline is the heart: everything else is an object lying around it.

**Goals**
- One desk for members: family on the left, the canvas in the middle, context on the right, a dock below.
- Reading about something never hides the timeline.
- Everything that works today still works, by mouse, touch and keyboard, in both languages.

**Not in this revamp**
- Readiness, comparison, priority board, yearly planner and legacy. They are built in phases 4 to 6, directly in this look, following sections 7 to 10 of the prompt.
- Moving things on the canvas, and undo and redo. They come with the yearly planner in phase 5.
- An activity log. The right panel shows the notices that exist today; the log comes in phase 6. The mockup's "Maya agreed with the vision" is not a notice yet.

**What would make it a failure**
- A button, tile or dock item that leads nowhere.
- A draft visible to the partner, or anything new visible to the public.
- An AI or project-management dashboard look; glossy, neon or glass effects.
- A desk that is pretty at 1440 pixels and cramped on a phone.

## Approaches considered

| Approach | Trade-off | |
|---|---|---|
| 1. A real workspace frame, depth drawn with light and shadow, true 3D only in the mission view | Every page is laid out again, but text stays sharp and accessible, and the timeline, saving and privacy code carry over | **Chosen by the owner** |
| 2. New colors and materials on today's pages | Quick, but details still cover the timeline | Rejected |
| 3. The whole canvas in 3D | Most depth, heavy on phones, needs a second accessible version | Rejected |

The owner also chose to revamp first and to build phases 4 to 6 afterwards in the new look.

## The desk

**Desktop, 1200 pixels and wider.** The frame fills the window and does not scroll; its parts do.

- **Left panel, about 206 px.** The couple and the family's short name. Tiles for Journey, Vision, Values and Missions, each with a small drawn picture and one live line ("8 values", "2 yours"). "+ New mission". A bell with the number of new notices. At the bottom: language and Family, where names, invitation and login are. Yearly roadmap and Legacy tiles arrive with their phases.
- **Canvas.** Takes all remaining width: about 60 percent at 1440 px, more on wider screens. The prompt asks for 65 to 75, which at 1440 px would leave side panels too narrow to read. **[call]** A toolbar of raised keys floats at its top and holds only what the page can do.
- **Right panel, about 288 px.** What is selected. With nothing selected: the notices, "Waiting for you" (the next open step, or the invitation still to send), and "Coming up" (the next milestones). It widens to about 400 px while a mission is being edited. On the missions page, nothing selected shows the table that explains the flags instead.
- **Dock.** Journey, Vision, Values, the wife's missions, the husband's missions, Family, Gallery. The two missions items open the missions page with that partner's side brought forward. Until the partner joins, theirs is grey and that side holds the invitation. The dock grows with later phases. It repeats some of the left panel on purpose: the owner asked for both, the left tells how things stand, the dock is the quick way.

**Tablet, 760 to 1199 px.** The left panel shrinks to pictures only. The right panel slides over the canvas when something is selected, or when the bell is pressed: then it shows the notices, "Waiting for you" and "Coming up".

**Phone.** The canvas is touch-first. The right panel is a bottom sheet over it. The dock is the tab bar with five items: Journey, Vision, Values, Missions, Family. A slim bar at the top holds the bell and the family's name, which opens the left panel's contents as a sheet, with Gallery and language in it. "+ Mission" is a key on the canvas. The wife's and husband's missions are one item there, **[call]** because five fit comfortably.

**[call]** On a window lower than 700 px the desktop page may scroll, so nothing gets squeezed.

**Notices** count as read once the bell has been pressed or the notice itself. Merely lying open in the right panel does not count, so nothing is missed. On desktop the bell lets go of the selection and shows them.

**Editing happens in the right panel, on every page.** Selecting one's own draft on the journey, the board or the missions page opens it there, ready to edit. "+ New mission" stays on the current page and opens the new mission in the panel. When writing is not possible the key says why: without values it leads to them, after submitting it offers to reopen. "+ Milestone" shows only while an own draft is selected.

**A member in the gallery** keeps the whole frame. On another family's page the left panel makes way for a note, "You are visiting the … family", with the way back; the dock stays.

**People without a family** get the same desk with My missions on the canvas, their values below, and a dock of My missions and Gallery. "Start our family" stays.

**Visitors** get the same materials without the member panels: a slim bar on top, and the gallery on one wide canvas. A family's public page has the canvas and, on selecting something, the right panel. Its toolbar switches between Journey, Vision and Values, because there is no left panel. The join page, the start dialog, "not found" and the page about another start get the new materials only.

The reminder "only this browser can open your family" stays visible on every page, as a strip above the canvas. The guided steps stay as a row of raised beads at the top of the step pages.

## Pages, before and after

| Address | Now | On the desk |
|---|---|---|
| `/` | Header, timeline, connect map, values matrix, one below the other | Canvas: the journey |
| `/vision` | A form, a preview, a discussion | Canvas: the vision note in the middle, edited in place, the family's values around it, missions tied to them by thin curves (see below). Right: agreement and discussion |
| `/values` (new address) | Part of Step 01 | Canvas: the four squares as raised trays, values as clay chips. Right: the selected value and why it matters |
| `/family` | Step 01: people, invitation, values, login | Canvas: people, invitation, login. The values are one link away |
| `/missions` | Two lists and a drawer | Canvas: both partners' missions as clay cards on the two sides, each with its alignment mark; the vision as a small note; "From your other start" below one's own; submitting at the bottom. Right: the selected mission, edited there |
| `/gallery`, `/f/:id`, `/join/:token`, `/other-start` | As today | As described above |

**The vision board** replaces the connect map and keeps what it does: missions in the four groups Must have, Want to have, Could have and Later around the vision, with their numbers, and the question "Does this mission connect to our vision?". Before the first version is published nobody has set priorities, so the board groups the missions the member can read by flag instead. With an own draft selected, tapping a value ties the mission to it or unties it; other missions only show their ties.

**What the family page showed beside the timeline** finds these places. The four numbers: the left panel's live lines for members, a row of small tiles under the family's name on the public page. Version and date, or "waiting for the partner to join": under the family's name on the canvas. The two closing lines: at the foot of the vision board. The section numbers 01 to 03 go, because the sections are now separate canvases.

Today's step rules stay as they are: step 01 still counts as done by the same conditions, and its page points to the values.

## The journey

- **One main line** from the starting year to Heaven, as a raised thin line with pearl-like markers. The year floats above.
- **Missions are branches.** A mission leaves the main line in its starting year, runs in a lane, and returns in the year it completes. The wife's lanes are above the line, the husband's below; a shared mission runs closest to the line and carries both faces. Missions that overlap get further lanes. Milestones are small beads on the branch, filled when done. The marker where a branch returns is a completed or planned mission.
- **Names sit on their branch**, where no other branch crosses them. Zoomed far out, milestone names go first, then mission names; the markers stay, and their names are always there for screen readers.
- **Too many lanes** move closer together first; after that the canvas is taller than its frame, and dragging it moves both ways. The wheel keeps moving through the years.
- **Selecting** a branch, bead or year raises it, dims the rest, and opens it in the right panel. Thin dotted curves tie it to its values along the bottom edge and to the vision note. Escape or a click on empty canvas lets go, and focus returns.
- **Kept from today:** dragging sideways, wheel, pinch and keyboard; zoom keys and "Whole journey"; jumping to the start, this year and Heaven; the small overview below; the mark for this year; the curve that tells how full each year is; the opening animation, which plays once and may last as long as today.
- **Heaven** stays fixed at the right edge: a larger golden sphere in a soft light, never a year, a date or a countdown.

**[call] The canvas is not empty before publishing.** Today the timeline draws only the published roadmap, so until phase 5 a couple would look at an empty desk. Until the first version is published, a member's own canvas draws the missions they can already read: their own, and the partner's once submitted. These branches are dashed, one's own unsubmitted ones carry a lock, and a line says "A draft of your journey. Nobody outside the family sees this." The public page draws published missions only, as before. No new data leaves the server: this uses what the member already receives. Once a version is published the canvas draws that version, as today.

**Durations stay.** Missions say "≈ 6 years"; the years are read off the canvas. The right panel may say "until 2033".

## Look

**Color.** The prompt's palette. Ivory, beige, cream and sand for surfaces; charcoal `#292722` for text.

- **[call]** Secondary text is `#5F5950` instead of `#777168`, which is too faint for small text (4.3 to 1 on ivory and 3.7 on beige, where 4.5 is needed).
- **Color tells the flag, everywhere:** HARUS terracotta, INGIN lavender, MAMPU sage, on cards, branches and the 3D view. **[call]** The prompt also gives lavender and sage to the partners. Both on one canvas would be unreadable, so partners are told apart by face, name and side of the line. In the radar, where no flags appear, they get lavender and sage as asked.
- **Mustard and gold only for the vision and Heaven,** and for the values a selection serves.
- **[call]** Main actions are charcoal keys with ivory text, and what is chosen is pressed in on sand with a charcoal rim. The mockup still shows the chosen tile in lavender, but lavender means INGIN and terracotta means HARUS. Colors never carry meaning alone.

**Material.** Light falls from above left. Panels are matte slabs with a soft bright edge; keys and tiles are raised and sink a little when pressed; cards look like clay; the vision is a paper note, tilted slightly; the background is grained paper. The grain is a small drawn pattern, not a photo. The reference picture's desert is left out, since the prompt asks for paper.

**Type.** Cormorant Garamond for names, titles and years, Plus Jakarta Sans for the rest, as today. Titles in normal case instead of capitals.

**Characters** stay faceless busts in a circle, recolored to the palette.

## 3D mission view

The same content and behaviour as today, in the new look: a clay sphere in the middle, three rings of soft material in the flag colors, values as beads tied to them, the outcome and milestones as smaller floating pieces, warm soft light, on cream. Built with React Three Fiber as the prompt asks, and still loaded only when opened. Labels stay real buttons.

## Motion

Framer Motion (its package is now called `motion`) for panels sliding in, cards moving and settling, and the selected marker rising; CSS for hover and press. Short, 150 to 350 ms apart from the timeline's opening, and nothing moves on its own except Heaven's slow glow and the 3D view until touched. With reduced motion, nothing animates.

## Accessibility and speed

- The right panel is part of the page on desktop, so the canvas stays usable beside it. As an overlay or sheet it holds focus and closes with Escape.
- Every drag has a button or menu beside it, as today.
- Targets are at least 40 px on touch screens. Visible focus on every raised surface. Text contrast 4.5 to 1 or better, checked by a test; secondary text never sits on sand. The palette's flag colors are too pale for thin lines on cream (terracotta 2.5 to 1, lavender and sage below 2), so branches and markers carry a darker edge of the same hue, at 3 to 1 or better.
- The first script may grow by at most 40 KB compressed. The 3D code stays separate.

## Tests

Existing server and shared tests stay unchanged and pass. Browser tests keep what they check; the way to a control may change where it moved. Three things change on purpose: the numbered sections on one page, the home page's stat tiles, and an open mission being a dialog on desktop. New ones: laying out the lanes (no two overlapping missions in one lane, names not crossed), drafts on the canvas (own ones appear, the partner's only when submitted, none on the public page, not even after switching views), the panel on all three sizes including focus, every dock and left-panel item leading to a page, contrast of the colors, no sideways scrolling.

## Delivery

One plan, on top of phase 3, each step leaving a working app: colors and materials; the frame with its panels and dock; the journey with branches; missions and the panel; vision and values; public pages; 3D and motion; a last look at all three sizes in both languages. Then phases 4, 5 and 6.

## Left to the builder

Files and components, exact sizes and shadows within the mockup's proportions, the lane algorithm, how the panel remembers its selection, wording of small labels in both languages, and what to call things in code.

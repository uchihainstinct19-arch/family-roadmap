# UI/UX REVAMP — FAMILY ROADMAP
## Design Direction: Warm Tactile 3D Workspace

Revamp the existing Family Roadmap web application with a completely refreshed visual identity and interaction experience.

Use the newly attached Bee-Bot OS screenshot as the primary visual inspiration for the UI/UX direction.

The goal is to transform the application from a conventional minimalist timeline dashboard into a warm, tactile, interactive workspace that feels like a beautifully crafted digital family planning desk.

**Important:** Do not replicate Bee-Bot OS or turn this application into an AI agent dashboard. Borrow its visual language, spatial composition, tactile elements, and interaction patterns while preserving the existing Family Roadmap product concept, features, workflows, and business logic.

---

# 1. Core Design Philosophy

Create an interface that feels like interacting with a physical creative workspace.

The experience should combine:

- Warm, earthy aesthetics.
- Soft 3D and clay-like UI elements.
- Floating modular panels.
- Subtle paper and material textures.
- Tactile buttons and controls.
- Spatial organization.
- Gentle depth and shadows.
- Playful but sophisticated interactions.

The interface should feel personal, inviting, and meaningful.

It should communicate that building a family roadmap is an ongoing creative journey, not a corporate planning exercise.

### Design keywords

Warm, tactile, dimensional, editorial, playful, sophisticated, organic, immersive, handcrafted, spatial.

---

# 2. Visual Design System

### Color palette

Use a warm, earthy palette.

Primary surfaces:
- Warm ivory: #F5F0E7
- Soft beige: #E9DFCE
- Cream: #F8F4EB
- Warm sand: #D9C9AF

Secondary accents:
- Muted lavender: #C9B2D8
- Soft sage: #B9C7A8
- Dusty peach: #E7B69A
- Muted mustard: #DCC47C
- Terracotta: #C98E75

Typography:
- Dark charcoal: #292722
- Secondary gray: #777168

Use accent colors sparingly to distinguish categories, missions, people, and statuses.

Avoid overly saturated colors.

### Material language

Create different visual materials for different interface elements:

1. Background: subtle warm paper texture.
2. Main panels: slightly raised matte surfaces.
3. Mission cards: soft clay-like colored surfaces.
4. Buttons: tactile, dimensional controls.
5. Timeline: thin, elegant physical-looking line.
6. Milestone markers: small raised circular objects.
7. Navigation elements: floating modular tiles.

Use subtle shadows, ambient occlusion-inspired effects, and soft highlights.

Avoid excessive glassmorphism, neon, glossy plastic, or exaggerated 3D effects.

---

# 3. Spatial Workspace Layout

Adopt a spatial desktop workspace similar to the reference image.

The main application should have five visual zones.

### A. Left Sidebar — Family Workspace

A narrow vertical panel containing:

- Family profile.
- Family vision.
- Family values.
- Missions.
- Yearly roadmaps.
- Family legacy.

Each section should have a small visual thumbnail or illustrative icon.

Use compact, slightly raised tiles.

The selected section should have a distinct background and subtle elevation.

Include a small button to create a new family roadmap or milestone.

### B. Top Toolbar — Contextual Controls

Create a floating toolbar with tactile icon buttons.

Depending on the current screen, display relevant actions:

- Navigate.
- Edit.
- Add milestone.
- Add mission.
- Connect.
- Zoom.
- Undo / redo.
- View settings.

Use small, raised, rounded-square controls.

Keep the toolbar minimal and contextual.

### C. Main Canvas — Family Journey

This is the most important area.

The main canvas should occupy approximately 65–75% of the available workspace.

It should be a large, slightly elevated, warm ivory canvas.

The family timeline should live inside this canvas.

Allow users to interact with the timeline as if they were arranging objects on a physical planning board.

Support:
- Horizontal scrolling.
- Dragging.
- Zooming.
- Selecting milestones.
- Expanding details.
- Adding new milestones.
- Repositioning roadmap elements.

The canvas should have enough whitespace to avoid visual clutter.

### D. Right Sidebar — Context & Activity

A contextual panel that changes depending on the selected object.

When no object is selected:
- Family activity.
- Partner updates.
- Recent changes.
- Pending approvals.
- Upcoming milestones.

When a milestone is selected:
- Milestone details.
- Associated missions.
- Responsible partner.
- Timeline.
- Progress.
- Notes.

When a mission is selected:
- Mission description.
- HARUS / INGIN / MAMPU classification.
- Family value connections.
- Owner.
- Target year.
- Related milestones.

### E. Bottom Dock — Quick Access

Create a floating horizontal dock inspired by the reference image.

Use dimensional icon tiles for quick navigation:

- Family Vision.
- Family Values.
- Wife's Missions.
- Husband's Missions.
- Comparison.
- Priority Board.
- Roadmap.
- Family Legacy.

Each item should have a small icon, short label, and subtle hover animation.

The dock should remain visually secondary to the main canvas.

On mobile, convert it into a compact bottom navigation.

---

# 4. Main Timeline — Spatial Family Journey

The timeline must remain the heart of the application.

Redesign it to feel like a physical journey arranged across a large creative canvas.

Instead of a completely flat line, introduce subtle depth.

### Timeline appearance

- Thin warm-gray connecting line.
- Raised circular milestone markers.
- Small floating year labels.
- Compact milestone labels.
- Small colored mission indicators.
- Soft connecting lines between related milestones.

Example:

2027          2028          2030          2035          2040        ∞

  ●-------------●-------------●-------------●-------------●----------◉

Foundation    Growth       Family Home    Education      Legacy     Heaven

Use different marker styles for:
- Major milestones.
- Minor milestones.
- Completed milestones.
- Upcoming milestones.
- Shared milestones.
- Individual partner milestones.

### Timeline interactions

When a milestone is clicked:

1. Highlight the selected marker.
2. Slightly elevate the marker.
3. Expand its contextual information.
4. Display related missions in floating tactile cards.
5. Show connections to family values.
6. Keep the rest of the timeline visible.

Avoid opening conventional full-screen modal dialogs for simple details.

Prefer contextual panels, floating cards, and expandable canvas elements.

### Spatial connections

Allow users to see how missions connect to:
- Family vision.
- Family values.
- Other missions.
- Yearly milestones.

Use thin curved connecting lines.

Make the connections visually understandable without overwhelming the canvas.

---

# 5. Mission Cards — Tactile Object Design

Redesign mission cards as small, physical-looking objects.

Each card should have:
- Mission title.
- Owner avatar.
- Target year.
- Classification.
- Family value indicator.
- Status.

Use different muted colors for classification:

HARUS — muted terracotta.
INGIN — soft lavender.
MAMPU — sage green.

Cards should have:
- Slightly rounded corners.
- Soft shadows.
- Subtle material texture.
- Small hover elevation.
- Natural drag-and-drop behavior.

When selected, a card should expand into a contextual detail panel.

### 3D Mission Visualization

Retain the existing Three.js mission visualization capability.

Adapt its visual language to the new design.

Create a soft 3D spatial diagram with:
- Mission at the center.
- HARUS, INGIN, and MAMPU as dimensional elements.
- Family values represented as connected nodes.
- Expected outcomes as smaller floating elements.

Use warm colors, soft lighting, and restrained dimensionality.

The visualization should feel like a physical conceptual model on a desk.

---

# 6. Family Vision & Values Workspace

Redesign the family vision experience as a visual planning board.

Place the family vision at the center of the canvas.

Arrange family values around it as floating colored tags or dimensional tiles.

Allow users to:
- Add values.
- Reorder values.
- Edit descriptions.
- Connect missions to values.
- Visualize relationships.

Make the vision feel like the foundation of the entire family roadmap.

Avoid conventional form-heavy layouts.

Use inline editing and contextual controls wherever practical.

---

# 7. Partner Alignment Experience

Redesign the wife/husband readiness and comparison screens using the same tactile design language.

### Partner readiness

Display two large floating profile panels side by side.

Each panel includes:
- Profile avatar.
- Name.
- Mission count.
- Submission status.
- Readiness indicator.

Use a subtle character-selection-inspired interaction.

When a partner becomes ready:
- Their profile panel gently rises.
- A small confirmation indicator appears.
- Their mission summary becomes visible.

When both partners are ready, reveal the Review Together action.

### Mission comparison

Display the radar comparison in a raised central panel.

Use muted lavender and sage to represent the two partners.

Below the radar, display floating insight cards:

- Strong Alignment.
- Shared Ambitions.
- Different Perspectives.
- Potential Conflicts.
- Opportunities.

Each insight should have a concise explanation and visual connection to the relevant missions.

Keep the comparison understandable and avoid unnecessary chart decoration.

---

# 8. Priority Board — Interactive Planning Canvas

Transform the Kanban board into a tactile planning surface.

Use four visually distinct columns:

- MUST HAVE.
- WANT TO HAVE.
- COULD HAVE.
- LATER.

Each column should look like a slightly raised physical workspace section.

Mission cards should be draggable between columns.

Use natural drag animations and clear drop indicators.

Support:
- Combining missions.
- Reprioritizing.
- Assigning owners.
- Adding notes.
- Discussing priorities.
- Deferring missions.

Keep Skip for Now and Continue to Planning as contextual bottom actions.

---

# 9. Yearly Roadmap Planner

Make yearly planning feel like arranging objects on a large physical timeline board.

Display years as horizontal sections.

Allow mission cards to be dragged into specific years.

Long-running missions should appear as connected objects spanning multiple years.

Display:
- Start year.
- Target year.
- Milestones.
- Dependencies.
- Owner.
- Status.

Provide subtle warnings for overloaded years or conflicting priorities.

Both partners should be able to interact with the board in real time.

---

# 10. Heaven & Legacy — Special Visual Treatment

The final timeline endpoint should have a distinctly different visual identity.

Represent HEAVEN as a peaceful, elevated destination.

Visual direction:
- Warm golden accents.
- Soft cream surfaces.
- Gentle ambient lighting.
- Larger dimensional milestone marker.
- Subtle atmospheric background.

When selected, reveal a reflective legacy workspace.

Include:
- Family legacy statement.
- Values to pass down.
- Lessons for future generations.
- What children should remember.
- The family's intended impact.

Make this feel like the final chapter of a meaningful journey.

It should be emotionally warm, peaceful, and timeless.

Do not portray death graphically or introduce a countdown.

---

# 11. Motion & Interaction

The application should feel tactile but remain fast and practical.

Use:
- Framer Motion for transitions.
- CSS transforms for elevation.
- React Three Fiber for actual 3D visualizations.
- Smooth drag-and-drop interactions.
- Subtle spring animations.
- Contextual panel transitions.

Suggested motion:

- Floating cards gently rise on hover.
- Buttons depress slightly when clicked.
- Selected milestones elevate.
- Timeline connections draw smoothly.
- Cards move naturally when dragged.
- Context panels slide in softly.
- Radar chart animates when loaded.
- Dock icons slightly elevate on hover.

Keep animations short and restrained.

Avoid constant movement or distracting background animations.

Respect prefers-reduced-motion.

---

# 12. Responsive Behavior

Desktop:
- Full spatial workspace.
- Left navigation.
- Central timeline canvas.
- Right contextual panel.
- Floating bottom dock.

Tablet:
- Collapsible left navigation.
- Main canvas remains dominant.
- Right panel becomes an overlay.

Mobile:
- Timeline becomes touch-first.
- Sidebars become bottom sheets.
- Dock becomes compact bottom navigation.
- Mission details open as full-width panels.
- All drag-and-drop interactions must have accessible alternatives.

---

# 13. Implementation Constraints

This is a UI/UX redesign, not a product rewrite.

Before implementing:

1. Inspect the existing application.
2. Identify all existing routes and features.
3. Understand current data models and workflows.
4. Preserve authentication and authorization.
5. Preserve all existing business rules.
6. Reuse existing components and services where appropriate.
7. Avoid introducing duplicate functionality.
8. Identify which existing screens should be consolidated into the new workspace.

Do not remove working features simply to match the reference.

Do not replace persistent backend functionality with mock data.

Do not create decorative buttons without actual actions.

Maintain responsive behavior, accessibility, loading states, empty states, and error handling.

---

# 14. Final Design Acceptance Criteria

The finished application should feel like:

- A beautifully designed creative workspace.
- A physical family planning board brought into the digital world.
- A shared space where two partners can build their future.
- A warm and approachable environment rather than corporate software.

The reference screenshot should influence the entire design system, not just individual components.

**The main canvas remains the family's journey through time.**

The left sidebar organizes the family workspace.

The right sidebar provides contextual information.

The bottom dock provides quick access.

Floating objects represent visions, values, missions, and milestones.

The overall experience should feel dimensional, tactile, warm, and cohesive.

Prioritize a high-quality desktop experience first, then adapt the spatial workspace intelligently for mobile.

Build the actual working interface, not just a static mockup.

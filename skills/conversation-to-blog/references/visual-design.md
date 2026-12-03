# Visual design rules

Every visualization explains one concept from the article. Choose its content and structure from that concept. These rules fix only the visual language: how lines, grids, surfaces, colors, text, and motion look, so that every figure on the blog reads as one family.

## Form

- Use 2D when the concept is flat: matrices and tensor shapes, data flow, a sequence of operations, a plot of one variable.
- Use 3D only when the object itself has three dimensions: a function of two variables drawn as a surface (two inputs, one height), a vector field in space, stacked layers, a geometric construction in space.
- Count the dimensions of what is being explained before choosing. Data in a plane and a one-dimensional projection stay 2D even if a 3D staging looks richer; lifting them into space adds a fake axis and hides the points.
- A post may mix both. Place each figure next to the paragraph it supports.

## Color

Use the site palette through CSS variables, so the figure follows the light and dark themes. Never hard-code other colors.

- `--accent`: the subject the reader should watch (purple `#4b2cd6` light, `#a88bff` dark).
- `--viz-secondary`: a second quantity that must be told apart (teal `#19747b` light, `#73c6c1` dark).
- `--text`: reference objects and constraints.
- `--muted` and `--line`: axes, grids, inactive parts.
- `--code` or `--bg`: the figure ground.

A color keeps one meaning across the whole post, in figures and equations alike.

## Lines

- Hairline strokes. Primary curves and highlighted edges about 1.5 to 2 px, structure about 1 px, grids and meshes 0.5 to 0.75 px.
- Rounded caps and joins. No heavy outlines, drop shadows, gradients, or glow.
- Arrows are thin with small heads and are labelled at the tip.
- Points are small solid dots with a pale halo of the same color.
- Dashed lines are reserved for references (a target value, a previous state).

## Grids and axes

- Axes are thin `--muted` lines with small italic serif labels (`x`, `y`, `z`).
- Grids use `--line` at low opacity and fade toward the edges instead of ending in a hard border.
- In 3D, a faint floor grid on the `xy` plane anchors the scene.
- A grid can be the subject: warp it to show a transformation of the plane or space.

## 3D functions

- Draw surfaces as fine wireframe meshes in the subject color with a light translucent fill, so the shape and what lies behind it both read.
- Use a slightly elevated orthographic or gentle perspective view. Limit rotation to angles that stay legible.
- Planes, cut curves, contour lines, and projections onto the floor are drawn in the same thin style.
- Changing the view (for example tilting from a 3D view to top-down contours) is a valid way to explain, and it is animated, never cut.

## Text

- Minimal words inside the figure: a short serif caption that states what the current view shows, axis labels, and labels at the tips of vectors.
- Equations sit below or beside the figure in KaTeX, colour-matched to the drawing.
- Live values appear in a small monospace readout in a corner, taken from the same computation that draws the figure.

## Motion

- Calm and continuous. Ease in and out; time-based easing, not frame counts. Nothing pops: elements fade, draw on, or morph into place.
- Animate the change that matters (a value growing, a shape deforming, an order of operations being rearranged), one change at a time.
- Readers can pause, step, and replay. Controls that change parameters update the figure smoothly.
- Stop animating when the figure is offscreen. Under `prefers-reduced-motion: reduce`, show the end state of each step; controls still work.
- Controls are keyboard accessible.

## Verify

- Check the mathematics separately from the drawing code.
- Check light and dark themes, desktop and a 390 px phone width, and several moments of each animation.
- The article must remain readable without JavaScript.

## Step design

- Each step makes one visible change and has a one-line caption that states what changed or what to notice.
- Build structures in sequence (cells fill in order, vectors add tip to tail, layers wrap one by one) instead of showing the finished result.
- Show alternatives by morphing one into the other (matrices slide to the new order, values crossfade), so the difference is the motion itself.
- Keep the numbers in the readout and equation tied to the same model that draws the figure.
- When a select chooses a category (a method, an order, a metric), the step bar and play button stay inside the selected category. Give each category its own short sequence instead of touring across categories; switching categories is the reader's choice and is animated by the select itself. The engine groups steps by the first select the steps change (override with `groupBy`).

## Implementation

- Place a figure with `<div data-figure="NAME" data-module="fig-FILE"></div>`. The build adds `assets/figures.css` and `assets/figures.js` to pages that contain figures; do not add script tags to posts.
- `assets/figures.js` is the shared engine. A module `assets/fig-FILE.js` takes helpers from `globalThis.FX` (`register`, `figure`, `camera`, `tex`, `seg`, `pline`, `poly`, `lab`, `dot`, `op`, `lerp`, `slider`, `choice`, `reduce`, `again`) and calls `register('NAME', fn)`. Do not import `figures.js` from a module; read `globalThis.FX` so every module shares one engine instance.
- Keep calculations in a pure module (for example `assets/rl-math.js`) and import it from the figure module.
- The engine fetches a module only when its figure comes near the viewport, draws only when state changes, waits for the next tour step with a timer, and stops when the figure is offscreen or the tab is hidden. A render that runs its own timed effect calls `again()` while the effect is unfinished; never start private animation loops or timers.
- Asset URLs are versioned by content hash at build time, so unchanged files stay cached across deployments.
- Restyle static diagrams with the same palette and line rules. Animate them only when the order of events is the point (a handshake, a request passing through layers).

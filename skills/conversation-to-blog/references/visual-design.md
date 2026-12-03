# Visual design rules

Every visualization explains one concept from the article. Choose its content and structure from that concept. These rules fix only the visual language: how lines, grids, surfaces, colors, text, and motion look, so that every figure on the blog reads as one family.

## Form

- Use 2D when the concept is flat: matrices and tensor shapes, data flow, a sequence of operations, a plot of one variable.
- Use 3D when a dimension of depth carries information: a function of two variables drawn as a surface, a vector field in space, stacked layers, a geometric construction.
- A post may mix both. Place each figure next to the paragraph it supports.

## Color

Use the site palette through CSS variables, so the figure follows the light and dark themes. Never hard-code other colors.

- `--accent`: the subject the reader should watch (purple `#8f378a` light, `#c586c0` dark).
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

# Visual design rules

Every visualization explains one concept. It is never decoration. Choose the form from the concept, not from what looks impressive.

## Choose the form

| The concept is | Use | Examples |
|---|---|---|
| A function, an equation, a geometric property, an optimization | **Math scene** (below) | Lagrange multipliers, Jacobians, gradients, loss surfaces, projections, change of variables |
| A flow, a pipeline, tensor shapes, a sequence of operations | **2D diagram** | Attention data flow, LoRA factorization, a training loop, request lifecycle |
| A system whose layout in space, layers, or inner parts are the point | **3D diagram** | GPU memory hierarchy, a chip and its SMs, a distributed service topology, KV-cache paging |

Use 3D when depth carries information: layers that stack, parts nested inside parts, traffic between places. If a flat drawing loses nothing, draw it flat. A post may combine forms, each placed next to the paragraph it supports.

## Math scenes

The reference style is the convexita explainers ("What is a Lagrange multiplier?", "What is a Jacobian matrix?"). Reproduce their method, not their pixels.

**Look**

- Use the site palette, not the reference video's blue. Read colors from CSS variables so both themes work: `--accent` for the subject (purple `#8f378a` in light, `#c586c0` in dark), `--viz-secondary` for a second quantity (teal `#19747b` in light, `#73c6c1` in dark), `--text` for constraints and reference objects, `--muted` and `--line` for axes and grids, and `--code` or `--bg` for the ground.
- Quiet ground with very thin lines. Surfaces are fine wireframe meshes in the accent (hairline strokes, light translucent fill), axes are thin gray lines with small italic serif labels (`x`, `y`, `z`), and a faint floor grid fades toward the edges.
- One accent hue for the subject, the text color for the constraint or reference object, and the secondary hue only when two quantities must be told apart (for example `∇f` vs `∇g`). Color means the same symbol throughout the post, in the scene and in the equations.
- Points are small solid dots with a pale halo. Vectors are thin arrows with small heads, labelled at the tip in serif math.
- Grid-warp scenes, like the Jacobian example, use the same variables: in the light theme a light ground with a muted grid, in the dark theme the site's charcoal ground (`#1e1e1e` family) with a light grid. Do not hard-code a navy ground or any color outside the palette.
- Text in the scene is minimal: a one-line serif caption at the top that narrates the current step ("Now add a constraint.", "Grow a circle until it first touches the line."), a KaTeX equation under the scene, and a small monospace readout in a corner with live values (`(x, y) = (1.52, -1.69)`, `f = 13.89`, `λ = 4.00`).

**Sequence**

Build the idea in steps, each step one visual change and one caption:

1. Show the object alone (the surface `f`).
2. Add the complication (a constraint plane or curve).
3. Show what is allowed (the intersection curve, the feasible set) and fade the rest.
4. Change viewpoint when a different view makes the point obvious (tilt from 3D to a top-down contour map).
5. Move something continuously until the key event happens (a level set grows until it touches the constraint).
6. Zoom into the key event (tangency, the parallelogram `J h`, the area scale `|det J|`).
7. State the result as an equation, with numbers taken from the same model (`∇f = λ∇g`, `(4,4) = λ(1,1)`, `λ = 4`).
8. Give a consequence or interpretation (λ as `dV/dc`), then return to the opening view.

Steps play automatically as a calm loop, and the reader can scrub, step, pause, and drag the point or parameter. Camera moves are slow and eased; nothing snaps. Never show the finished picture first when the point is how it comes about.

## 2D diagrams

- Draw the structure, not a list of formulas: blocks sized by their real dimensions, connections that show what flows where, and the operation that the reader keeps confusing highlighted in the accent.
- Prefer a diagram over a chain of intermediate equations when the equations only describe structure. Keep the equations next to it, colour-matched.
- One highlighted path at a time. Animated flow (tokens, tiles, gradients moving) follows the order of the real computation.

## 3D diagrams

Adapted from the Anatomy skill (github.com/Zpankz/anatomy-skill, MIT).

- **The object is the explanation.** Build the real structure or a recognisable physical metaphor whose working is the concept, not floating labelled boxes. Each part sits on another part; connections end on ports, not in the air.
- **Truth first.** Collect the real numbers (counts, sizes, bandwidths, latencies) before drawing. Write the model as a small pure module and drive the geometry, motion, and readout from it, as `assets/*-math.js` already does.
- **Write the parts list before geometry.** Group it into base, structure, mechanism, and subject, so detail belongs to the mechanism rather than being noise.
- **Tone hierarchy.** Base low, structure mid, subject high, and exactly one lit accent: the part the reader should watch now. Other parts step down one tone when something is selected.
- **Open it up.** Navigation goes overview, then cutaway or explode, then flow, then manipulation. Hover, click, or keyboard select one assembly; the readout says what it does.
- **Depth must be correct.** Nearer parts hide farther ones and lines never pass through solids.
- **Frame it.** Figure number and descriptive title above, an interaction hint and a live readout below, a true caption under the figure.
- **Restraint.** Orbit is limited to the angles that stay legible. Keep part counts small enough for 60 fps on a laptop and a usable rate on a phone. Use WebGL only when depth or volume cannot be drawn in SVG, and keep a static SVG or image fallback.

## Motion and interaction (all forms)

- Motion is time based and eased (exponential follow or critically damped springs, τ about 0.1 to 0.3 s for pointer-driven changes, slower for camera moves).
- An idle tour plays the point of the figure after about 1.4 s, pauses on hover, focus, or input, and resumes about 3.6 s after the last interaction. The tour drives the same state the reader controls.
- Stop the animation loop when the figure is offscreen (IntersectionObserver) and when it has settled.
- `prefers-reduced-motion: reduce` shows the final state of each step without tours, but controls still work.
- The root is keyboard focusable. Arrows step, Shift steps more, Home and End jump, Space plays or pauses. Accessible value text describes the current step in words and changes only when the step changes, not every frame.
- The readout comes from where the parts are now, not from the target, and the phase word and the number come from the same instant.

## Verify

- Check the mathematics separately from the drawing: tangency points, multipliers, determinants, and readout values must match a hand calculation.
- Capture desktop and a 390 px phone width, light and dark themes, and several moments of each step. Read every screenshot at 1x and zoomed: lines end on something, labels do not collide, no step pops.
- Confirm the article still reads without JavaScript.

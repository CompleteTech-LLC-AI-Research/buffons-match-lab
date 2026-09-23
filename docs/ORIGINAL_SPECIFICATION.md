# Build: Ultra-Scale, Physically Realistic Buffon's Needle Simulation

Design and implement a production-quality interactive simulation of **Buffon's Needle experiment using realistic wooden matches**, capable of scaling from a single match or one box of matches through thousands, millions, billions, truckloads, and arbitrarily enormous hypothetical quantities such as "all matches ever manufactured."

The simulation must simultaneously satisfy four goals:

1. **Mathematical accuracy** — correctly reproduce Buffon's Needle probability and convergence toward π.
2. **Physical realism** — matches should fall, bounce, rotate, collide, settle, and interact with the surface in a believable real-world manner when explicit physics simulation is enabled.
3. **Extreme scalability** — simulations involving billions or more matches must remain practical through mathematically valid aggregation rather than attempting to render or rigid-body simulate every object.
4. **Photorealistic visualization** — at human-viewable scales, the experiment should look like real wooden matches being thrown onto a marked physical surface.

The application should be useful both as:

- an educational visualization,
- a Monte Carlo experiment,
- a statistics/convergence demonstration,
- a physics sandbox,
- and a research-grade simulation capable of exporting reproducible results.

---

# 1. Core Mathematical Experiment

Implement the classical Buffon's Needle experiment.

For the default configuration:

- match length = `L`
- parallel line spacing = `D = 2L`
- random match position
- random match orientation
- matches satisfy `L <= D`

Under the ideal mathematical model:

```text
P(crossing) = 2L / (πD)

```

Therefore when:

```text
D = 2L

```

the probability becomes:

```text
P(crossing) = 1 / π

```

and:

```text
π ≈ total_matches / crossing_matches

```

The application must not blindly assume this simplified estimator in configurations where the line spacing differs from twice the match length.

Use the general estimator:

```text
π ≈ (2 * L * N) / (D * C)

```

where:

```text
N = total trials
C = matches crossing a line
L = effective needle/match length
D = parallel-line spacing

```

for the classical `L <= D` case.

If users configure `L > D`, either:

1. implement the correct extended Buffon probability formula, or
2. clearly switch the experiment into an unsupported/advanced configuration until that formula is implemented.

Prefer implementing the complete mathematical model.

---

# 2. Separate Three Different Simulation Concepts

Do not conflate these.

Create three simulation modes.

## Mode A — Ideal Buffon Monte Carlo

This mode reproduces the mathematical experiment exactly.

Each virtual match has:

```text
x = random perpendicular distance of center from nearest line
θ = random orientation

```

with the correct uniform distributions.

No gravity.

No bouncing.

No collisions.

No interaction between matches.

No thickness unless explicitly enabled.

This is the reference model against which the rest of the application is validated.

This mode should be capable of billions or trillions of trials extremely quickly through vectorization, GPU computation, parallel CPU execution, or analytic/binomial sampling.

---

## Mode B — Physical Match Drop

Simulate actual matchsticks falling onto a physical board.

Each match should have realistic:

- mass
- dimensions
- center of mass
- moment of inertia
- restitution
- friction
- rolling resistance
- air drag where appropriate
- angular momentum
- collision response
- board collision
- match-to-match collisions
- bounce
- tumbling
- sliding
- settling

The user should be able to define:

- drop height
- lateral velocity
- vertical velocity
- angular velocity
- starting orientation
- release area
- release distribution
- wind
- surface friction
- match friction
- coefficient of restitution
- match dimensions
- match density
- match head mass
- board dimensions
- board material
- board tilt
- gravity

Provide sensible real-world defaults.

The match should behave as a rigid body rather than a point or flat line.

The final crossing determination should occur **after the match has settled**.

---

## Mode C — Hybrid Massive-Scale Simulation

For huge populations, explicit physics is computationally inappropriate.

Implement an adaptive hybrid system.

The application determines the correct computational strategy based on population size.

Example:

```text
1–1,000 matches
    Full rigid-body simulation available.

1,000–100,000
    GPU-instanced rendering.
    Optional simplified rigid-body physics.
    Collision fidelity can be adaptive.

100,000–10,000,000
    Batched Monte Carlo simulation.
    Render only a statistically representative subset.

10 million–1 billion
    GPU/parallel Monte Carlo or distribution-level simulation.

1 billion+
    Statistical aggregation / binomial sampling / analytical convergence mode.

Astronomical quantities
    Analytic or statistically sampled aggregate results only.

```

These thresholds should be configurable and benchmark-driven rather than permanently hard-coded.

The user should always be told which computational strategy is currently active.

---

# 3. Scale Presets

Support both exact numerical counts and intuitive physical quantities.

Examples:

```text
1 match
10 matches
100 matches
1 box
10 boxes
1 case
100 cases
1 pallet
10 pallets
1 truckload
10 truckloads
100 truckloads
1 million matches
10 million matches
100 million matches
1 billion matches
10 billion matches
100 billion matches
1 trillion matches
Custom number
Scientific notation
"All matches ever created"

```

For container-based quantities such as:

```text
box
case
pallet
truckload

```

do not pretend there is one universal number of matches.

Instead allow users to configure:

```text
matches per box
boxes per case
cases per pallet
pallets per truck

```

Include clearly labeled defaults.

Example scenario:

```text
Box:
40 matches

Case:
100 boxes

Pallet:
100 cases

Truck:
20 pallets

```

These are scenario assumptions, not universal claims.

Display:

```text
Selected quantity:
3 truckloads

Current assumptions:
40 matches/box
100 boxes/case
100 cases/pallet
20 pallets/truck

Effective trials:
24,000,000 matches

```

For:

```text
"All matches ever created"

```

make this a playful custom scenario rather than pretending there is a known authoritative number.

Show:

```text
ALL MATCHES EVER CREATED — HYPOTHETICAL SCENARIO

Estimated match count:
[user-editable value]

This value is an assumption used for simulation.

```

Allow scientific notation such as:

```text
1e3
1e6
1e9
1e12
1e15
1e18

```

Use arbitrary-precision integers where required.

---

# 4. Real Match Geometry

Model matches realistically.

A match should not merely be a zero-width mathematical segment.

Represent:

- wooden shaft
- rounded or faceted shaft
- match head
- slightly different head mass
- finite radius
- actual length
- realistic center of mass

Provide at least two geometry models:

### Mathematical Needle

```text
zero width
zero thickness
exact length L

```

### Physical Match

Example configurable values:

```text
total length
shaft length
shaft radius
head radius
head length
shaft density
head density
mass

```

Do not rely on arbitrary visual dimensions internally.

All geometry should use consistent physical units.

Support:

```text
millimeters
centimeters
meters

```

internally standardized to SI units.

---

# 5. Crossing Definition

This is critically important.

The simulation must distinguish several crossing rules.

## Mathematical crossing

A zero-width centerline segment intersects a board line.

## Physical-touch crossing

Any portion of the physical 3D match touches or overlaps the vertical plane corresponding to the painted line after settling.

## Visual-overlap crossing

The projected match geometry visually overlaps the painted stripe.

These can give slightly different results.

Allow the user to switch between them.

Default Buffon calculations should use:

```text
Mathematical centerline crossing

```

so comparison to theory remains valid.

For thick painted lines, expose:

```text
line center
line width

```

and make it clear whether intersection means crossing the ideal line center or touching the painted region.

---

# 6. Randomness

Randomness must be scientifically reproducible.

Provide:

```text
seed
RNG algorithm
simulation run ID

```

A run using the same:

- seed
- settings
- simulation version
- RNG implementation

must produce identical mathematical results.

Recommended RNG options can include a modern high-quality generator such as:

```text
PCG
Xoshiro
Philox

```

Choose one deterministic default and document it.

For massive parallel computation, ensure the random number strategy does not accidentally generate overlapping random sequences across worker threads.

Support:

```text
random seed
fixed seed
replay previous run
generate new seed

```

Display the seed in the results.

---

# 7. Correct Random Orientation

A common implementation error is generating visually random-looking matches without using the correct orientation distribution.

For ideal Buffon mode, orientation must be uniformly distributed over the correct rotational equivalence interval.

For a line orientation representation:

```text
θ ∈ [0, π)

```

is sufficient.

Using symmetry, calculations may reduce to:

```text
θ ∈ [0, π/2]

```

provided the probability derivation is implemented consistently.

Do not introduce angle bias through Euler-angle generation.

---

# 8. Correct Random Position

For the analytical experiment, the perpendicular distance of the match center to the nearest line must be uniformly distributed over the appropriate interval.

For line spacing `D`, one convenient representation is:

```text
x ∈ [0, D/2]

```

where `x` is distance from the nearest line.

The crossing condition for `L <= D` is:

```text
x <= (L/2) * |sin θ|

```

depending on angle convention.

Validate the coordinate system carefully.

Add automated tests proving the implementation produces the expected theoretical probability.

---

# 9. Board

Create a realistic physical experiment surface.

Default presentation:

- brown kraft paper or cardboard
- subtle paper fibers
- slight imperfections
- pencil/marker parallel lines
- realistic shadows
- physical matchsticks

Allow alternate surfaces:

```text
paper
cardboard
wood table
laboratory board
plain mathematical plane
custom material

```

Board controls:

```text
width
height
line spacing
line thickness
number of lines
line orientation
surface material
friction
roughness
reflectivity
tilt

```

Line spacing should automatically display relative to the match length.

Example:

```text
Match length: 45 mm
Line spacing: 90 mm
Ratio D/L: 2.000
Expected crossing probability: 1/π

```

---

# 10. Boundary Effects

A real finite board introduces edge effects.

Handle this explicitly.

Support:

### Infinite-plane mode

The simulated plane is mathematically periodic/infinite.

This should be the default for statistically pure Buffon experiments.

### Finite-board mode

Matches landing partly outside the board may:

- be discarded,
- count as failed throws,
- remain physically present,
- or trigger automatic retry.

The behavior must be user-selectable.

Do not silently introduce boundary bias.

Report:

```text
attempted drops
valid drops
out-of-bounds drops
rejected trials

```

---

# 11. Physical Throw Generator

Physical mode should generate believable throws.

Support several release patterns.

### Gentle Drop

Matches released randomly from above the board.

### Handful Toss

A cluster is launched with:

- correlated positions
- varying velocities
- angular velocities
- slight clustering

### Scatter

Matches are distributed across the board with independent trajectories.

### Pour

Matches flow from a container-like emitter.

### Rain

Matches continuously fall from a region above the board.

### Mathematical Placement

Matches appear directly in final random positions without rigid-body simulation.

Every mode should be clearly labeled because physical throwing may introduce orientation biases that do not exist in the ideal Buffon experiment.

---

# 12. Match-to-Match Interaction

Physical matches must be capable of:

- stacking
- leaning
- touching
- colliding
- sliding against one another
- forming piles

However, users should be warned that dense pile conditions can violate the assumptions of independent Buffon trials.

Track a metric such as:

```text
collision rate
overlap density
pile fraction
average contacts per match

```

Provide an option:

```text
Independent-drop experiment

```

where each match is dropped, measured, and removed before the next trial.

This is the cleanest physically simulated approximation to independent Buffon trials.

Also provide:

```text
Batch throw

```

which is visually interesting but statistically less ideal.

---

# 13. Camera and Presentation

Aim for photorealistic visualization.

Provide camera modes:

```text
Top-down experiment
45° tabletop
Macro close-up
Free camera
Slow-motion drop
Board overview
Statistical visualization

```

Features:

- depth of field
- physically plausible shadows
- ambient occlusion
- realistic wood texture
- slight shaft variation
- realistic match-head material
- anti-aliasing
- high-resolution rendering
- adjustable quality

At very high counts, do not attempt to render every match.

Use:

```text
GPU instancing
level of detail
density fields
representative sampling
heatmaps
aggregate visualizations

```

---

# 14. Massive-Scale Rendering

Separate:

```text
number of simulated matches

```

from:

```text
number of rendered matches

```

Example:

```text
Trials simulated:
1,000,000,000

Matches rendered:
50,000

Rendering representation:
Representative stratified sample

Crossings:
318,309,942

Estimated π:
3.14159...

```

The visualization must never imply that every rendered match corresponds one-to-one with every simulated match when sampling is being used.

Display this distinction clearly.

---

# 15. Progressive Simulation

Large runs should update incrementally.

Display:

```text
Trials completed
Crossings
Current π estimate
Absolute error
Relative error
95% confidence interval
Trials/sec
Elapsed computation time
Active workers
CPU utilization
GPU utilization
Simulation mode

```

Do not wait for a huge run to finish before showing results.

Update the graph continuously.

---

# 16. Confidence Intervals

Treat crossing as a Bernoulli outcome.

Track:

```text
p̂ = C / N

```

and transform it into the corresponding π estimate.

Provide statistically appropriate uncertainty estimates.

Show at minimum:

```text
π estimate
absolute error against reference π
relative error
95% confidence interval
standard error

```

For small sample sizes, prefer a robust binomial interval rather than relying blindly on the normal approximation.

Support:

```text
Wilson interval
Clopper-Pearson interval
normal approximation

```

Use an appropriate default.

---

# 17. Convergence Graph

Display a live graph:

```text
x-axis:
number of trials

y-axis:
estimated π

```

Draw a reference line at:

```text
π

```

Optional logarithmic x-axis.

Support overlays for multiple runs.

Example:

```text
Run A — 100 matches
Run B — 1,000
Run C — 10,000
Run D — 100,000
Run E — 1,000,000

```

Display increasing convergence visually.

---

# 18. Error Scaling

Demonstrate Monte Carlo behavior.

Plot:

```text
error vs N

```

and compare against expected:

```text
O(1 / √N)

```

Allow repeated experiments to empirically measure convergence.

For example:

```text
100 independent runs of 10,000 matches

```

Then display:

- distribution of π estimates
- histogram
- mean
- median
- variance
- RMSE
- confidence interval coverage

---

# 19. Experiment Presets

Include presets.

## Numberphile-Style Recreation

```text
N = 163
D = 2L
approximately 52 expected crossings

```

Do not force the result to be 52.

Actually simulate it.

Show:

```text
Historical/video-style target:
163 throws

Expected mean crossing count:
163/π ≈ 51.88

```

The randomly simulated result may differ.

---

## One Match

Show why a single trial contains almost no useful estimate.

---

## One Box

Example:

```text
40 matches

```

but make box size configurable.

---

## Classroom

```text
500 matches

```

---

## Serious Monte Carlo

```text
1,000,000 matches

```

---

## Billion-Match Experiment

```text
1,000,000,000

```

Run using high-performance statistical computation.

---

## Truckload

Convert through configurable packaging assumptions.

---

## Warehouse

Multiple truckloads.

---

## Global Absurdity Mode

Examples:

```text
1 trillion matches
100 trillion matches
1 quadrillion matches
"All matches ever created"

```

Use aggregate simulation.

The UI can be humorous in labels, but the underlying math must remain rigorous.

---

# 20. Performance Architecture

Design the system around execution backends.

Example abstraction:

```text
SimulationBackend
├── ScalarCPUBackend
├── VectorizedCPUBackend
├── MultiThreadCPUBackend
├── GPUComputeBackend
├── RigidBodyPhysicsBackend
├── BatchedMonteCarloBackend
└── AggregateStatisticalBackend

```

The experiment interface should not care which backend performs the computation.

Backend selection can be:

```text
Automatic
CPU
GPU
Physics
Aggregate

```

Automatic mode chooses the most efficient scientifically valid backend.

---

# 21. Aggregate Statistical Backend

For enormous `N`, avoid generating each individual sample.

Since each ideal Buffon trial is Bernoulli with probability:

```text
p = 2L / (πD)

```

the total number of crossings can be generated as:

```text
C ~ Binomial(N, p)

```

For extremely large N, use numerically safe methods or justified approximations.

Possible strategies:

```text
exact binomial sampler
BTPE
normal approximation
Poisson approximation where appropriate
asymptotic sampling

```

Select methods based on regime.

Document when an approximation is being used.

A user selecting 10^15 matches should receive a statistically valid simulated realization without allocating an array containing 10^15 objects.

---

# 22. Chunked Monte Carlo

For large but explicitly sampled trials, process batches.

Example:

```text
batch size = 1,000,000

```

For each batch:

1. generate positions,
2. generate orientations,
3. evaluate intersections,
4. count crossings,
5. update statistics,
6. discard raw trials unless recording is requested.

Memory usage should remain approximately bounded as N increases.

---

# 23. Precision

Use sufficient numerical precision.

Do not lose integer accuracy once trial counts exceed JavaScript's safe integer range if using JavaScript.

Use:

```text
BigInt
arbitrary precision integers
64-bit integer backends

```

where appropriate.

Statistical calculations involving enormous values should avoid catastrophic floating-point loss.

Show very large quantities cleanly:

```text
1,000,000,000
1.0 billion
1e9

```

Allow the user to choose formatting.

---

# 24. Reference π

Use a high-precision reference value of π internally for error analysis.

The experiment estimate itself must come from the simulated crossing result.

Never accidentally calculate the displayed estimate using the known value of π except for:

- expected probabilities,
- validation,
- confidence analysis,
- reference/error comparisons.

Keep:

```text
simulated estimate

```

and:

```text
true/reference π

```

logically separate.

---

# 25. Physics Calibration

Add a calibration system for realistic physical matches.

Physical constants should be externally configurable.

Provide profiles such as:

```text
Generic wooden safety match
Long fireplace match
Custom match
Ideal needle

```

For physical parameters that do not have universally fixed values, label them as assumed defaults rather than presenting them as scientific constants.

Provide an advanced panel showing every physical value.

---

# 26. Statistical Bias Analysis

Physical mode should automatically analyze whether the observed landing distribution resembles ideal Buffon assumptions.

Measure:

```text
orientation histogram
position histogram
line-relative center distribution
spatial clustering
orientation clustering
edge effects
collision-induced bias

```

Compare orientation distributions against the expected uniform distribution.

Warn when the physical experiment becomes biased.

Example:

```text
Physical throw bias detected.

Observed orientations are not uniformly distributed.
The resulting π estimator may be biased.

Ideal Buffon mode remains unbiased under its configured assumptions.

```

---

# 27. Heatmaps

Provide optional overlays:

```text
match-center density
crossing density
orientation density
impact density
settling density
collision density

```

These should help diagnose poor randomness.

---

# 28. Individual Match Inspection

At manageable scales, clicking a match should show:

```text
Match ID
Initial position
Initial orientation
Initial velocity
Initial angular velocity
Final position
Final orientation
Crossed line?
Closest line
Distance from center to line
Geometric crossing threshold
Number of collisions
Settling time

```

In ideal mode additionally show:

```text
x
θ
(L/2)sinθ
cross condition

```

For example:

```text
x = 8.24 mm

threshold =
(L/2)|sin θ|
= 10.73 mm

8.24 <= 10.73

Result:
CROSS

```

This makes the mathematics inspectable.

---

# 29. Educational Math Overlay

Include a guided explanation of the probability derivation.

Explain:

```text
x = center distance to nearest line
θ = needle orientation

```

Crossing condition:

```text
x ≤ (L/2)|sin θ|

```

Integrate across the random position/orientation domain.

For `D = 2L`:

```text
P(cross) = 1/π

```

Therefore:

```text
C/N ≈ 1/π

```

and:

```text
π ≈ N/C

```

Make the integration visualization interactive.

Show the valid crossing region in `(x, θ)` parameter space.

---

# 30. Visual Parameter-Space Mode

Create a second visualization showing every generated trial as a point:

```text
horizontal axis:
θ

vertical axis:
x

```

Shade the region satisfying:

```text
x <= (L/2)|sinθ|

```

Points inside are crossings.

Points outside are non-crossings.

This gives a direct geometric explanation of why π appears.

---

# 31. Multiple Experiments

Allow multiple independent simulations to run side by side.

Example:

```text
Experiment A:
163 matches

Experiment B:
10,000 matches

Experiment C:
1 million matches

Experiment D:
1 billion matches

```

Compare:

```text
π estimate
error
runtime
trials/sec
confidence interval
backend

```

---

# 32. Speed Controls

Physical visualization:

```text
Pause
Play
0.1×
0.25×
0.5×
1×
2×
5×
10×
Instant settle

```

Massive simulation:

```text
Run
Pause
Resume
Cancel
Restart

```

---

# 33. Experiment Replay

Store enough metadata to replay a run:

```text
simulation version
seed
RNG version
physics engine version
configuration
hardware/backend
trial count
crossing count
timestamp

```

For physical runs, deterministic replay should be attempted where the underlying physics engine supports it.

Do not promise cross-hardware deterministic physics if the engine cannot guarantee it.

---

# 34. Export

Support:

```text
JSON
CSV
Parquet if practical
PNG
SVG charts
experiment report

```

Results file example:

```json
{
  "experiment": "buffons-match",
  "mode": "ideal",
  "seed": 42873581,
  "match_length_m": 0.045,
  "line_spacing_m": 0.09,
  "trials": 1000000,
  "crossings": 318421,
  "pi_estimate": 3.14049,
  "reference_pi": 3.141592653589793,
  "backend": "gpu-monte-carlo",
  "rng": "...",
  "simulation_version": "..."
}

```

Include confidence interval and error metrics.

---

# 35. Research-Grade Run Manifest

Every run should produce a manifest containing:

```text
run UUID
software commit/version
simulation mode
backend
random seed
RNG implementation
hardware information
OS/browser/native environment
physics engine/version
all experiment parameters
trial count
crossing definition
line geometry
match geometry
started timestamp
completed timestamp
runtime
results

```

A result should be independently reproducible from the manifest whenever technically possible.

---

# 36. Verification Suite

Create automated statistical verification.

Run large reference simulations and verify that:

```text
P(cross)

```

converges toward:

```text
2L / (πD)

```

for several values of:

```text
L/D

```

such as:

```text
0.1
0.25
0.5
0.75
1.0

```

Add deterministic geometric tests.

Examples:

```text
parallel match away from line:
no crossing

perpendicular centered on line:
crossing

endpoint exactly on line:
crossing according to documented convention

match entirely between lines:
no crossing

```

Add statistical tests ensuring no obvious:

- orientation bias
- positional bias
- RNG worker overlap
- boundary bias

---

# 37. Analytical Sanity Checks

For `D = 2L`:

```text
Expected crossing probability:
1/π ≈ 0.318309886...

```

For:

```text
N = 163

```

expected crossing count:

```text
163/π ≈ 51.88

```

This does **not** mean every simulation should produce exactly 52.

Repeated simulations must naturally vary.

The application should emphasize the distinction between:

```text
expected value

```

and:

```text
one realized experiment

```

---

# 38. Convergence Challenge

Add a mode where users choose an accuracy target.

Examples:

```text
Estimate π within:
±0.1
±0.01
±0.001
±0.0001
±0.00001

```

The application runs trials until the statistical criterion is achieved.

Show:

```text
Trials required
Crossings
Runtime
Current estimate
Confidence

```

Do not stop simply because the instantaneous estimate briefly passes through the desired range.

Use a statistically meaningful stopping criterion.

---

# 39. Simulation Race

Optional educational mode:

```text
163 matches
1 box
10 boxes
1 truckload
1 million
1 billion

```

Run all scenarios concurrently or sequentially and visualize which produces the most stable estimate.

This should clearly demonstrate the slow `1/√N` convergence of Monte Carlo methods.

---

# 40. Historical Experiments

Optionally include notable historical Buffon needle experiments as educational presets, but historical claims must be sourced and separated from simulation.

Do not fabricate historical trial counts or accuracy claims.

Historical presets are secondary to the core simulator.

---

# 41. UI Layout

Suggested desktop layout:

```text
┌─────────────────────────────────────────────────────────────┐
│ BUFFON'S MATCH LAB                                         │
├──────────────────┬──────────────────────────────────────────┤
│ Experiment       │                                          │
│                  │              3D BOARD                    │
│ Quantity         │                                          │
│ Match geometry   │                                          │
│ Line spacing     │                                          │
│ Drop mode        │                                          │
│ Physics          │                                          │
│ Randomness       │                                          │
│ Backend          │                                          │
│                  │                                          │
├──────────────────┴──────────────────────────────────────────┤
│ N          Crossings       π Estimate       Error           │
│ 163        52              3.134615...      ...             │
├─────────────────────────────────────────────────────────────┤
│                    CONVERGENCE GRAPH                        │
└─────────────────────────────────────────────────────────────┘

```

Make the design polished and modern while retaining a physical laboratory feel.

---

# 42. Visual Quality Modes

Provide:

```text
Performance
Balanced
High
Ultra
Cinematic

```

Cinematic may enable:

- high-resolution shadows
- depth of field
- realistic contact shadows
- high-sample anti-aliasing
- detailed match textures
- motion blur
- slow-motion

Simulation results must be independent of visual quality unless physics settings themselves change.

---

# 43. Accessibility

Include:

- keyboard controls
- high-contrast charts
- non-color-only crossing indicators
- reduced-motion option
- readable numerical output
- screen-reader labels where appropriate

---

# 44. Responsive Design

Desktop is the primary target.

Also support:

```text
tablet
mobile
large displays

```

On limited devices, automatically reduce rendering complexity without changing statistical correctness.

---

# 45. Performance Benchmark

Include an internal benchmark.

Measure:

```text
ideal Monte Carlo trials/sec
GPU trials/sec
physics bodies/sec
maximum practical rendered matches
aggregate sampling latency

```

Use benchmark results to help Auto mode choose a backend.

---

# 46. No Fake Scale

This requirement is mandatory.

Never claim:

```text
"simulating one trillion matches"

```

if the program actually simulates only 10,000 trials and multiplies the result by a factor.

Instead explicitly identify the method.

Examples:

```text
1,000,000,000 explicit Monte Carlo trials

```

or:

```text
10^15-trial experiment represented through an exact/approximated
binomial aggregate draw

```

or:

```text
Visual display contains a 50,000-match representative sample.

```

Scientific honesty is more important than spectacle.

---

# 47. Extreme Number Handling

Support giant scenarios such as:

```text
10^6
10^9
10^12
10^15
10^18
10^21
10^24

```

if the aggregate backend can safely represent them.

For numbers beyond reliable direct sampling APIs, implement suitable numerical methods.

Do not silently overflow.

Warn if precision limits are approached.

---

# 48. Physical Reality vs Mathematical Reality

The interface should teach that the real-world physical version and ideal Buffon model are related but not identical.

Physical matches can introduce biases through:

- aerodynamic orientation
- surface friction
- bounce
- collisions
- uneven throwing
- finite line width
- match thickness
- edge effects
- clustering
- piles

Therefore show:

```text
IDEAL BUFFON RESULT

```

and:

```text
PHYSICAL EXPERIMENT RESULT

```

separately when appropriate.

Allow users to study the size of these biases.

---

# 49. Bias Experiment Mode

Let users intentionally modify one variable.

Examples:

```text
increase friction
increase drop height
add wind
tilt board
make matches head-heavy
throw matches predominantly horizontally
increase line width
make surface rough
throw a dense pile

```

Compare the resulting estimated π against the ideal experiment.

This turns the application into an experimental-statistics tool rather than merely a visual demo.

---

# 50. Example Head-Heavy Match Experiment

Provide a preset comparing:

```text
Ideal zero-mass-distribution needle

```

against:

```text
Realistic match with heavier chemical head

```

Analyze whether landing orientation becomes measurably biased under the chosen physical throw process.

Do not assume it will; measure it.

---

# 51. Scientific Dashboard

Display:

```text
TRIALS
1,000,000,000

CROSSINGS
318,312,xxx

CROSSING RATE
0.318312...

π ESTIMATE
3.141...

ABSOLUTE ERROR
...

RELATIVE ERROR
...

95% CI
...

SIMULATION RATE
...

BACKEND
GPU Monte Carlo

RNG
...

SEED
...

```

For physical runs additionally display:

```text
average settling time
average collisions
orientation uniformity metric
edge rejection rate
pile/contact fraction

```

---

# 52. Event Timeline

For physical experiments, show an optional event timeline:

```text
0.000 s — matches released
0.182 s — first impact
0.245 s — 51 active collisions
0.936 s — 92% settled
1.482 s — all matches settled
1.483 s — crossing evaluation

```

---

# 53. Slow-Motion Inspection

Allow selecting a throw and replaying it.

Show vectors for:

```text
velocity
angular velocity
collision normals
friction force
gravity

```

This can be disabled in normal presentation mode.

---

# 54. Units

Support:

```text
metric
imperial

```

Internally use SI units.

The mathematical calculation should use ratios and therefore remain independent of unit selection.

---

# 55. Precision Comparison

Allow comparing the estimated digits of π.

Example:

```text
Reference:
3.141592653589793...

Estimate:
3.141581...

Matching prefix:
3.1415

```

Do not exaggerate accuracy based on accidental matching digits.

Provide confidence-based precision as the meaningful measure.

---

# 56. Rare Lucky Runs

The application should explicitly allow surprisingly accurate small runs.

A small experiment can occasionally land near the true value by chance.

Do not interpret this as evidence of high precision.

Provide:

```text
Observed error

```

separately from:

```text
Expected statistical uncertainty

```

---

# 57. Batch Study Mode

Allow:

```text
1,000 experiments
each containing 163 matches

```

or any configurable combination.

Aggregate:

```text
mean estimate
median estimate
variance
RMSE
minimum
maximum
quantiles
confidence interval coverage

```

This is useful for showing why a single lucky experiment is misleading.

---

# 58. Experiment Builder

Allow users to save named configurations.

Examples:

```text
Numberphile recreation
Single-box test
Warehouse experiment
Perfect ideal simulation
Rough-table physical experiment
Head-heavy match test
Wind bias test

```

---

# 59. URL / Shareable State

If implemented as a web application, encode non-sensitive experiment configuration into a shareable URL or exported configuration file.

Someone opening it should reproduce the same experiment parameters.

---

# 60. Suggested Technical Architecture

Choose a stack appropriate to the repository/environment, but architect around separation of concerns.

Example:

```text
UI
├── experiment controls
├── visualization
├── charts
└── reports

Simulation Core
├── geometry
├── RNG
├── ideal Monte Carlo
├── aggregate sampler
├── statistics
└── validation

Physics
├── rigid bodies
├── collision detection
├── solver
└── settling detection

Rendering
├── board
├── match instancing
├── camera
├── lighting
└── LOD

Data
├── run manifest
├── export
└── replay

```

If building for the web, evaluate modern options such as:

```text
TypeScript
WebGL/WebGPU
GPU instancing
Web Workers
WASM
a mature rigid-body physics library

```

Use the project's existing stack when one already exists.

Do not introduce major dependencies without justification.

---

# 61. Physics Engine Requirement

Do not write a fragile custom rigid-body solver merely to avoid a dependency.

Use a mature deterministic or well-tested physics library appropriate to the platform unless the repository already has a suitable physics layer.

Evaluate:

- stability
- performance
- collision shapes
- sleeping/settling
- reproducibility
- browser/native support
- licensing

Keep physics implementation behind an abstraction so it can be replaced later.

---

# 62. Statistical Engine Tests

Implement tests such as:

```text
N = 10^7
D = 2L

```

and verify that the crossing rate is statistically consistent with:

```text
1/π

```

Do not hard-code a narrow exact value that makes random tests flaky.

Use deterministic seeds where appropriate and statistically justified tolerances.

---

# 63. Property-Based Testing

Test invariants.

Examples:

```text
Changing units does not change crossing probability.

Doubling both L and D leaves the ideal probability unchanged.

Rotating the entire board does not change the ideal probability.

Translating the board does not change the ideal probability.

Changing rendering quality does not change results.

Changing camera position does not change results.

```

---

# 64. Numerical Verification

Compare several independent ways of computing the result:

```text
direct geometric Monte Carlo
analytical probability
aggregate binomial simulation

```

Their distributions should agree within expected uncertainty.

This cross-validation is mandatory before claiming correctness.

---

# 65. Benchmark Against Analytic Result

For each simulation show:

```text
Observed:
C/N

Expected:
2L/(πD)

Difference:
...

```

This helps diagnose implementation bias.

---

# 66. Reproducibility

A user should be able to copy:

```text
seed
configuration JSON

```

to another compatible installation and reproduce the ideal simulation.

Add:

```text
Copy experiment
Copy seed
Download manifest
Replay run

```

---

# 67. Cinematic Intro

Optional:

Start with one match slowly falling toward the board.

Then:

```text
1
10
100
1,000
1,000,000
1,000,000,000

```

The camera progressively zooms out while the visualization transitions from individual matches into statistical density representations.

End on:

```text
π ≈ ...

```

This animation must use the actual current experiment data rather than fake scripted results.

---

# 68. Quantity Visualization

For huge quantities, offer scale comparisons.

Example:

```text
40 matches = 1 box under current assumptions
4,000 = 1 case
400,000 = 1 pallet
8,000,000 = 1 truck under current assumptions

```

All such comparisons must derive from configurable packaging assumptions.

---

# 69. "Throw Them All" Button

Add a visually prominent:

```text
THROW THEM ALL

```

button.

For low counts:

actual physical drops.

For medium counts:

accelerated/simplified simulation.

For huge counts:

statistically valid massive-scale computation.

The experience should remain entertaining without compromising scientific accuracy.

---

# 70. Absurd Scale Presets

Include optional humorous presets:

```text
A Pocketful
One Box
A Classroom
A Garage
A Pallet
A Truck
A Fleet of Trucks
A Warehouse
One Billion Matches
One Trillion Matches
Every Match in This Extremely Questionable Hypothetical
All Matches Ever Created*

```

Footnote:

```text
* Uses a user-configurable hypothetical estimate.

```

Keep the humor in presentation, not in the math.

---

# 71. Real-Time Results Overlay

During physical drops, display:

```text
Matches settled: 124 / 163
Crossings so far: 39
Current provisional π: ...

```

Mark the estimate as:

```text
PROVISIONAL

```

until all relevant matches settle.

---

# 72. Settling Detection

A match is settled when:

```text
linear velocity < threshold
angular velocity < threshold

```

continuously for a minimum duration.

Avoid evaluating crossings while the object is still sliding across lines.

Make thresholds configurable in advanced settings.

---

# 73. Collision Scalability

For high physical counts, use spatial partitioning:

```text
BVH
broad-phase grids
sweep-and-prune
engine-native broad phase

```

Avoid O(N²) naive collision checks.

Instrument collision cost.

---

# 74. Rendering Scalability

Use instancing.

Do not create thousands or millions of separate expensive scene graph objects if avoidable.

Track:

```text
draw calls
visible instances
LOD level
frame time
FPS

```

---

# 75. CPU/GPU Separation

Simulation correctness must not depend on frame rate.

Physics timestep should be:

```text
fixed

```

or otherwise numerically controlled.

Rendering may interpolate between simulation frames.

Never tie physical behavior directly to display refresh rate.

---

# 76. Deterministic Mathematical Mode

Ideal Buffon mode must produce the same outputs for the same seed regardless of:

```text
monitor refresh rate
camera
render FPS
visual settings

```

Prefer also making it consistent across worker counts if practical.

---

# 77. Data Integrity

For research mode, optionally hash:

```text
configuration
run manifest
results

```

to provide an integrity identifier.

Example:

```text
Run SHA-256:
...

```

---

# 78. Comparison Panel

Allow comparing:

```text
Ideal theory
Ideal Monte Carlo
Physical simulation
Actual user-entered real experiment

```

A user could physically throw matches, enter:

```text
N
C
L
D

```

and compare their table experiment with the simulated ones.

---

# 79. Manual Experiment Calculator

Provide a simple form:

```text
Total matches:
Crossing matches:
Match length:
Line spacing:

```

Then calculate the Buffon estimate.

For the transcript example:

```text
N = 163
C = 52
D = 2L

```

display:

```text
π estimate:
163 / 52
≈ 3.1346153846

```

Do not round this to 3.13 internally.

---

# 80. Advanced Mathematical Extensions

Design the architecture so later versions can support:

```text
Buffon's noodle
different needle lengths
random-length needles
curved objects
grids instead of parallel lines
Buffon-Laplace needle problem
anisotropic orientation distributions
nonuniform landing distributions
Bayesian estimation
variance reduction
quasi-Monte Carlo comparison

```

Do not let these delay the correct implementation of classical Buffon's Needle.

---

# 81. Variance-Reduction Research Mode

Optionally compare ordinary Monte Carlo against:

```text
antithetic sampling
stratified sampling
quasi-random sequences

```

However:

the default Buffon experiment must remain true random/pseudorandom Monte Carlo.

Alternative estimators must be labeled as separate numerical experiments.

---

# 82. Accuracy Target Projection

Estimate how many trials may be required for a given statistical uncertainty.

Display this as an estimate, not a guarantee.

Example UI:

```text
Target statistical precision:
±0.001

Approximate trials required:
...

```

Base the calculation on the estimator's variance.

---

# 83. Simulation Summary

After every run generate a clear result card:

```text
BUFFON'S MATCH EXPERIMENT

Mode:
Ideal Monte Carlo

Trials:
1,000,000

Crossings:
...

Line spacing:
2.000 × match length

Estimated π:
...

Reference π:
3.141592653589793...

Absolute error:
...

95% confidence interval:
...

Seed:
...

Backend:
...

Runtime:
...

```

---

# 84. Scientific Caveats

The interface should include a concise explanation that:

- Monte Carlo estimates fluctuate.
- More trials usually reduce uncertainty.
- Small experiments can be lucky.
- Physical throwing can introduce bias.
- Independent uniformly random placement/orientation is part of the classical mathematical model.
- enormous aggregate simulations may use statistically equivalent sampling rather than explicitly materializing every match.

---

# 85. Acceptance Criteria

The project is not complete until all of the following are true.

### Mathematical correctness

- Buffon's probability is implemented correctly.
- The `D = 2L` case converges toward `1/π`.
- π estimates use the appropriate formula.
- statistical tests pass.
- crossing geometry is independently verified.

### Physics

- Individual matches behave as rigid bodies.
- matches fall, rotate, collide, bounce, slide, and settle.
- crossing is measured after settling.
- physical parameters are configurable.
- physics runs are visibly plausible.

### Visualization

- match geometry appears realistic.
- board and lines are visually convincing.
- lighting and shadows are high quality.
- many matches can be displayed efficiently.
- high-count visualization clearly identifies sampling/LOD.

### Scalability

The app handles:

```text
1
10
100
1,000
10,000
1,000,000
1,000,000,000
and extreme aggregate counts

```

without assuming every match needs an individual object.

### Statistics

Display:

```text
N
C
C/N
π estimate
error
confidence interval
runtime
throughput

```

### Reproducibility

Runs can be reproduced from:

```text
seed + configuration + software version

```

for deterministic mathematical simulation.

### Transparency

The application always reveals whether results came from:

```text
rigid-body physics
explicit Monte Carlo
GPU/vectorized Monte Carlo
aggregate statistical sampling
analytical expectation

```

Never obscure the distinction.

---

# 86. Development Order

Implement in this sequence.

## Phase 1 — Mathematical Core

Build:

- ideal geometry
- seeded RNG
- crossing test
- estimator
- statistics
- validation tests

Do not begin elaborate visuals until this is verified.

## Phase 2 — Basic Interactive Visualization

Build:

- board
- lines
- simple matches
- top-down view
- highlighting crossings
- control panel

## Phase 3 — Convergence and Analytics

Build:

- charts
- confidence intervals
- batch experiments
- export
- run manifest

## Phase 4 — Real Physics

Build:

- rigid-body match model
- falling
- collisions
- friction
- settling
- post-settle crossing evaluation

## Phase 5 — Photorealism

Build:

- high-quality materials
- lighting
- realistic match models
- surface imperfections
- camera controls
- slow motion

## Phase 6 — Massive Scale

Build:

- vectorized CPU
- GPU computation where supported
- batched Monte Carlo
- aggregate/binomial backend
- large integer support
- adaptive backend selection

## Phase 7 — Research Validation

Build:

- statistical verification suite
- reproducibility manifests
- bias analysis
- cross-backend comparison
- performance benchmark

## Phase 8 — Extreme/Entertainment Modes

Build:

- boxes
- pallets
- truckloads
- billions
- trillions
- configurable "all matches ever created"
- cinematic visualization
- simulation race

---

# 87. Final Standard

The finished application should make it possible to start with:

```text
163 hand-thrown-looking matches on a sheet of brown paper

```

and visually reproduce the spirit of the physical demonstration.

Then the user should be able to change one control to:

```text
1,000,000,000 matches

```

and watch the system transition intelligently from literal object simulation to high-performance Monte Carlo.

Then they should be able to choose:

```text
ALL MATCHES EVER CREATED

```

enter a hypothetical match count, and obtain a statistically legitimate experiment using aggregate methods without pretending trillions of rigid bodies were individually rendered or simulated.

At every scale, preserve:

```text
mathematical correctness
statistical transparency
reproducibility
physical plausibility
visual realism
performance

```

The result should feel like a combination of:

```text
a physics laboratory
a Monte Carlo research tool
a scientific visualization
and an interactive educational exhibit

```

rather than a simple π calculator.

Before declaring completion:

1. run the full test suite,
2. statistically validate the ideal implementation against the analytical solution,
3. compare multiple simulation backends,
4. test several deterministic seeds,
5. benchmark low-, medium-, and extreme-scale scenarios,
6. inspect physical simulation for obvious nonphysical behavior,
7. verify that sampled visualizations are never presented as literal full-population renders,
8. verify all numerical exports,
9. document assumptions,
10. provide screenshots/results from representative runs:

```text
1 match
40 matches
163 matches
1,000 matches
1,000,000 matches
1,000,000,000 matches
1,000,000,000,000 matches
one configurable truckload
the configurable "all matches ever created" scenario

```

Do not use mocked data in the final validation screenshots. Every reported statistic must come from the actual implemented simulation.
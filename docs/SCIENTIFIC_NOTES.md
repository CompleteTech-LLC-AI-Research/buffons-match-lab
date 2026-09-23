# Scientific methods, assumptions, and numerical limits

## 1. Three different kinds of evidence

An explicit geometric trial computes an actual random intersection. A physical-drop result is a model of interacting rigid bodies on a finite board. An aggregate result samples a distribution whose probability was supplied from the ideal theory. These are not interchangeable sources of evidence.

The aggregate probability contains reference π. Its returned count is a genuine stochastic realization of the chosen exact-distribution algorithm or declared approximation, but a good resulting π estimate does not independently establish digits of π. The geometric simulator also uses the ordinary library representation of angles and trigonometric functions. It is a numerical reproduction of Buffon’s experiment, not a promise of a π-free method for discovering an unknown mathematical constant.

The default estimator is derived from the **computed crossing count**, never replaced by reference π or by a value chosen to look accurate. The manually entered 163/52 example is kept separate from random simulations.

## 2. Coordinates and crossing definitions

Lines run parallel to the board’s Z axis. X is perpendicular to the lines. Let `D` be the spacing and `L` the mathematical centerline length. Draw `u ~ Uniform(0,1)` and `theta ~ Uniform(0,pi)` independently. On the infinite mathematical board, use `x_center = u D`; nearest-line distance is `min(x_center mod D, D - (x_center mod D))`.

The centerline crosses when

```text
nearest_distance <= (L / 2) * abs(sin(theta)).
```

This condition determines **at least one line crossing**, also when `L>D`. It does not count the number of crossed lines. Endpoint touching is included. The rigid-body projected segment test uses a small, documented numerical tolerance of `1e-12 * max(1,D,coordinate magnitude)` meters; such exact-boundary conventions have probability zero under an ideal continuous sampling model but matter to deterministic tests.

Three rules are exposed. Centerline ignores finite radius and painted width. Physical-touch tests whether the compound shaft or spherical head overlaps an ideal vertical line plane. Visual overlap additionally includes the painted stripe width. Only the default centerline / independent uniform model has the stated classical interval interpretation. Physical and visual rules still show a descriptive transformed value, accompanied by a warning.

The geometric physical-shape routine projects a rotated cuboid and sphere, not a single ad hoc enlarged line. Its AABB also checks finite-board containment for finite-shape trials. Actual physical bodies use full compound-shape bounds even when their crossing rule is centerline.

## 3. Probability and estimator

For `r=L/D <= 1`, integrating the crossing region gives `p=2r/pi`. With `K=2r`, estimate `pi_hat=K N/C` when `C>0`. At `D=2L`, `K=1` and this reduces to `N/C`.

For `r>1`, integrate the crossing probability conditional on angle, `min(1,r sin(theta))`, over a uniform orientation. The resulting coefficient is

```text
K = 2 [r - sqrt(r^2 - 1) + acos(1/r)]
p = K / pi.
```

The implementation avoids cancellation in the first difference by using

```text
r - sqrt(r^2 - 1) = 1 / [r + sqrt((r-1)(r+1))].
```

The long-needle coefficient still uses IEEE-754 square root / inverse cosine. Aggregate configurations with `L>D` and more than `10^9` requested trials are therefore rejected, rather than presenting astronomical precision dominated by coefficient rounding. Short-needle decimal length/spacing ratios use the fixed-point path.

`C/N` is unbiased under independent Bernoulli assumptions; the reciprocal transformation is not generally unbiased at finite N. If `C=0`, the point estimate is undefined, not π, zero, or a finite fallback. Undefined estimates are not silently removed from study denominators. Their exclusion from point-estimate moments is explicitly reported.

## 4. Randomness and replay

The generator is xoshiro128** with the upstream `s[1]` output scrambler, corresponding to the upstream 1.1 algorithm. The application’s wrapper ID is versioned separately. Its deterministic xmur3-style UTF-16 seed expansion consumes a JSON encoding of `[seed, domain]`. It is not cryptographic.

An open-interval uniform is formed from two 26-bit pieces and a half-unit offset. This gives **52 random bits** while excluding both zero and one, including the all-zero and all-one underlying-word edge cases. It is used by log transforms and gamma rejection. Box–Muller supplies normal variates; Shoemake’s construction supplies uniformly distributed three-dimensional rotations for the physics adapter, rather than uniform Euler angles.

Experimental, aggregate-illustration, and material-texture streams use separate domains. Render limits, camera movement, texture generation, and frame rate do not advance the experiment’s stream. There is one computational worker in the hosted numerical edition and zero dedicated workers in the cooperative standalone edition. Domain seeding is not a proof of disjoint generator subsequences, and no arbitrary parallel-worker guarantee is claimed. A multi-worker implementation would require an explicit stream-partitioning contract before release.

Same configuration, seed, algorithm, source version, and compatible runtime reproduce the ideal count. Checkpoint schedules can differ with batch settings; run UUIDs, timestamps, and performance measurements intentionally differ. Replay is re-execution from metadata, not a stored physics movie. Standard transcendental implementations and rigid-body engines are not promised bitwise-identical across every runtime and machine.

Primary algorithm reference: David Blackman and Sebastiano Vigna, `xoshiro128starstar.c`, https://prng.di.unimi.it/xoshiro128starstar.c .

## 5. Explicit sampling and memory

Explicit trials are processed in bounded batches. The experiment retains a bounded **prefix of actual trials**, histogram counts, and at most approximately 600 progressively decimated checkpoints. It does not allocate one array element for every requested trial. With a fixed recording limit, memory is approximately bounded as N increases.

An IID prefix is a representative sample under the ideal model, but it is not a reservoir sample and is not claimed to be stratified. On a finite board the prefix can include rejected attempted drops; each record identifies inclusion. On the display board, ideal specimen X positions can be shifted by an integer multiple of D to distribute them spatially without changing crossing status. Display Z positions are decoration in infinite-plane mode and do not feed the experiment.

At extreme camera/spacing settings the finite display window is not the infinite mathematical board; not every recorded specimen or ideal line must fit the viewport. Renderers cap explicit stripe primitives at 1,000. Such extreme presentation settings require further visual LOD work; numerical line spacing is never changed to match a rendering cap.

The default automatic cutoff is ten million explicit trials. The browser’s CPU benchmark can replace it with an approximately two-second geometric-work budget. An explicit run may be requested through one billion trials, but the delivered billion-trial benchmark is **aggregate**, not a billion explicit intersections. No GPU, vectorized CPU kernel, or worker pool is supplied.

## 6. Aggregate count algorithms

For a single increment no larger than `10^9`, the code uses binomial beta splitting. If B is the a-th order statistic among n uniforms, `B ~ Beta(a,n+1-a)`. Conditional on B, the uniforms on either side are uniform within their respective subintervals. When `B >= p`, recurse into `a-1` uniforms with probability `p/B`. Otherwise, account for a successes and recurse into `n-a` uniforms with probability `(p-B)/(1-B)`. Choose a near the midpoint and directly sample Bernoulli outcomes for the final 64 or fewer trials.

This is an **exact-distribution algorithm** in ideal arithmetic: it does not invoke a normal approximation. It is not an assertion of infinite-precision exactness. Gamma samples use the Marsaglia–Tsang rejection method, arithmetic is floating-point, and the generator is finite. Gamma iteration limits fail explicitly rather than returning an invented value.

For increments above `10^9`, use

```text
mu = N p
sigma = sqrt(N p (1-p))
C = round(mu + sigma Z), clamped to [0,N].
```

Here N, mu, sigma, and the addition are computed with BigInt-backed fixed-point arithmetic. Z is a finite-precision normal variate; the astronomically large mean is **never first rounded to a JavaScript Number**. The variance must exceed 10,000. This is prominently described as a **rounded-normal approximation to a binomial draw**.

The exported per-increment diagnostic bound is

```text
0.56 [p^2 + (1-p)^2] / sqrt(Np(1-p))
  + 1 / [sqrt(2*pi) sqrt(Np(1-p))].
```

It combines a conservative Berry–Esseen bound for Bernoulli sums with an allowance for an integer rounding interval. It concerns the ideal distributional approximation, not finite-PRNG error, implementation faults, physical validity, or empirical coverage. It is not silently advertised as a certified numerical error for the entire multi-increment run. Per-increment errors can conservatively be added under convolution, but that bound can be very loose.

Runs use a fixed sequence of power-of-ten checkpoints plus the final requested count. Independent increments sum to the requested population. No small observed crossing fraction is multiplied into a larger “experiment.” Small tail increments can still use beta splitting even when the total N is large. Method selection is therefore **per increment**, not simply “every total above one billion is normal.”

The board in this mode contains separately generated, independent illustrative matches. They are neither exact members of the aggregate draw nor a reconstructed realization conditional on its C. Their crossing count is not required to equal a scaled aggregate crossing count.

Reference for the conservative normal-approximation constant: I. Shevtsova, *On the absolute constants in the Berry–Esseen type inequalities for identically distributed summands*, https://arxiv.org/abs/1111.6554 . The coefficient 0.56 used here is conservative relative to the bounds discussed there. The order-statistic recursion above is explained directly rather than asserted to be BTPE.

## 7. Precision limits

Trial counts are BigInts. Statistics use **90 decimal fixed-point places**, an integer square root, and an approximately 85-digit reference π. JSON serializes integer counts and high-precision scalar statistics as decimal strings. Short display formats are not the underlying values.

The supported quantity range is **1 through 10^48**. At that upper end, uncertainty remains numerically resolved. The application rejects larger counts. It does not promise that every decimal digit printed is statistically meaningful, that arbitrary-precision arithmetic eliminates every error source, or that the long-needle trigonometric coefficient is accurate to 90 places.

Intervals and estimates use fixed point, while plot coordinates, human-readable compact quantities, and throughput formatting use ordinary floating point. This is a display conversion, not a conversion of simulated counts before estimation. A very narrow interval is shown by its width and exposes exact endpoints in the tooltip/export, rather than printing two indistinguishable short endpoints.

## 8. Confidence intervals and stopping

Wilson is the default fixed-sample binomial interval. The app computes a probability interval `[p_low,p_high]` and maps it, reversing endpoints, to `[K/p_high, K/p_low]`. A zero lower probability endpoint gives an unbounded upper π endpoint. Clopper–Pearson uses numerical incomplete-beta inversion through N=1,000,000; above that range the result explicitly names its Wilson fallback. The normal interval is optional and labeled unreliable near extreme counts and at small N.

The displayed standard error is a delta-method estimate, `K sqrt(p_hat(1-p_hat)/N) / p_hat^2`, not an exact uncertainty guarantee. Fixed-sample intervals are not simultaneous 95% statements when continuously watched, and physical/nonuniform/finite-shape outputs do not inherit nominal classical coverage.

For the confidence challenge, allocate `alpha_n = .05/[n(n+1)]` to every positive integer n. Hoeffding gives an interval with radius

```text
sqrt(log(2 / alpha_n) / (2n)).
```

The sum of the alpha allocations is .05, so a union bound yields conservative simultaneous coverage over all n for independent Bernoulli trials. Intersect with [0,1], transform through K/p, and stop only when both sides lie within the requested tolerance of the current estimate. This criterion never compares an instantaneous point error to a tolerance as its stopping rule. The challenge is restricted to explicit, infinite-plane, independent centerline sampling.

The planning projection uses the fixed-sample normal delta-method variance. It can be far smaller than the number needed by the conservative anytime rule. Neither predicts an exact stopping time.

## 9. Physical model: source included, not engine-validated

The adapter uses Rapier rather than a handwritten contact solver. A match is a square-section shaft plus a spherical head with independent material densities. All physics uses meters, kilograms, seconds, and radians. The engine derives compound mass, center of mass, and inertia. Friction, restitution, gravity, release height, velocity/spin, wind, damping, tilt, and rest thresholds are configurable assumptions.

The fixed default timestep is 1/240 second. CCD is enabled, the solver uses explicit iteration settings, and scale is communicated to the engine. Render frame time does not become the integration timestep. Under load the visualization may advance more slowly than wall time rather than enlarging the physical step.

A settled match must remain below both configured speed thresholds continuously for the rest duration. Reawakening clears the criterion. Measured settling time refers to the stable-rest threshold time, not merely the time when the last body finished. Escaped bodies are marked **resolved, not settled**: they count as failures only under that policy and are otherwise excluded. Timeout leaves unresolved bodies uncounted and records unreleased attempts separately. There is no teleporting “instant settle.”

Batch releases start from a nonoverlapping enclosing-sphere lattice. This deliberately sacrifices uniform starting centers to avoid impossible initial overlaps and is labeled nonuniform. Independent mode removes each resolved body before spawning another; its retained display ghosts are labeled. Pour and rain use timed emission. These source paths have not been examined in a real engine run in the packaging environment.

Drag is linear damping plus a wind-relative force term, not CFD. Angular damping is not a measured rolling-friction contact law. The pile metric is height-based, not a reconstructed contact graph. Surface appearance and friction are separate settings; choosing a wood texture does not claim a calibrated wood-friction profile. No measured brand-specific calibration, photorealistic optical validation, or real-world accuracy claim is made.

Engine references: https://rapier.rs/docs/user_guides/javascript/getting_started_js/ , https://rapier.rs/docs/user_guides/javascript/rigid_bodies/ , and https://rapier.rs/docs/user_guides/javascript/determinism/ . Consult the installed pinned version and run the gated tests before interpreting physical outcomes.

## 10. Finite-board and diagnostic interpretation

In ideal finite-board mode, discard excludes an out-of-bounds attempt from N; failed-throw includes it with a failure outcome; keep measures against the extended line pattern; retry draws again until an included trial is obtained, with a safety cap. Attempted, rejected and included counts are distinct. Retrying or discarding can condition on angle and introduce selection bias. Physics supports discard, failed, and keep; physical auto-retry is explicitly rejected.

Orientation and line-relative position use 18-bin histograms. The chi-square threshold is an approximate 99% Wilson–Hilferty threshold, shown only after adequate expected occupancy. It is a descriptive diagnostic, not an anytime-calibrated alarm. Uniform marginals do not prove independence, absence of clustering, or validity of the throwing mechanism. Aggregate draws have no observed individual landing histogram; the app does not substitute its illustrative dots for that missing evidence.

Repeated studies summarize signed errors, sample variance, conditional finite-estimate moments, empirical quantiles, and reference inclusion in intervals. “Coverage” in a finite validation study is an observed fraction with sampling variability, not proof of exact nominal coverage for all configurations.

## 11. Integrity and validation scope

A run manifest hashes canonical JSON with recursively sorted object keys and excludes its own integrity field. Native WebCrypto is used where available; an independently vector-checked portable SHA-256 implementation supports offline files. A checksum is not an authenticated signature. The completed source package and a trusted manifest copy are needed to establish provenance.

Validation combines deterministic geometry, extreme-number tests, replicated sampler moments, ratio/seed checks, independent NumPy geometry, SciPy beta quantiles, mpmath Wilson calculations, real-browser recomputation, and export verification. The delivered record is evidence for the tested cases. It is not a certification of every seed, every setting, physics, GPU paths, performance on other machines, or all acceptance criteria.

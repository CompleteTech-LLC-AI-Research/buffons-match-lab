# Validation report — supplied development build

**Status: numerical and standalone-browser paths validated for the recorded cases; WebGL and real Rapier integration not executed.**

Recorded at `2026-09-23T03:55:21.446Z`. All numerical rows below come from actual calls to the implemented simulator. They are not target values, authored demonstration counts, or images with substituted statistics.

## Automated and independent checks

| Check family | Actual result |
|---|---|
| Node test suite | **28 passed, 2 skipped, 0 failed** |
| Ratio / seed cases | **24 passed**, 500,000 explicit trials per case, including long needles |
| Large explicit scenario | **10,000,000 actual geometric trials**; retained output below |
| Independent intervals / estimators | **19 passed**, SciPy / mpmath comparison, including N=10^48 |
| Independent geometric reference | **7 passed**, one million NumPy trials per ratio |
| Browser application checks | **47 passed**, no uncaught JavaScript errors |
| Browser-generated exports | Verified against manifest fields; browser hash independently verified by Node |
| Physics integration | **Not executed: pinned Rapier dependency unavailable** |
| WebGL renderer / photorealism | **Not executed or certified** |

Tests include integer parsing, coefficient and intersection geometry, rotated compound-shape bounds, seeded reproducibility, uniform quaternion moments, sampler finite support and replicated moments, small-sample intervals, zero-crossing handling, high-count nonzero intervals, optional-stopping protection, finite-edge denominators, visual/chunk invariance, channel lifecycle, and portable SHA-256 known-vector checks.

The two skipped tests are **not counted as passes**. They concern a real body falling/resting/being measured and repeated physical-run reproducibility. No fake or replacement physics implementation was used to make them pass.

## Actual representative runs

Each row has a complete SHA-256-protected JSON manifest and an exact checkpoint CSV in `runs/`. Estimates here are abbreviated for readability; the files preserve decimal strings. Small experiments are not forced to land near π.

| Scenario | Included N | Crossing C | Backend | Estimated π (abbreviated) | Measured compute ms |
|---|---:|---:|---|---|---:|
| one | 1 | 0 | explicit | undefined | 0.197 |
| box | 40 | 13 | explicit | 3.07692307692307692… | 0.448 |
| demonstration | 163 | 40 | explicit | 4.075… | 0.483 |
| thousand | 1,000 | 306 | explicit | 3.26797385620915032… | 2.604 |
| million | 1,000,000 | 318140 | explicit | 3.14327025837681523… | 253.188 |
| ten-million-explicit | 10,000,000 | 3181014 | explicit | 3.14365167836419456… | 2234.939 |
| truck | 8,000,000 | 2545504 | explicit | 3.14279608281896237… | 1789.937 |
| billion | 1,000,000,000 | 318297790 | aggregate | 3.14171204267550836… | 1.710 |
| trillion | 10^12 | 318309882144 | aggregate | 3.14159269346092953… | 1.475 |
| all-hypothetical | 10^24 | 318309886183063290469595 | aggregate | 3.14159265359697220… | 1.145 |
| extreme | 10^48 | 318309886183790671537767244441432260423055865964 | aggregate | 3.14159265358979323… | 1.958 |

The configurable truckload uses 40 matches per box, 100 boxes per case, 100 cases per pallet and 20 pallets per truck. The all-matches scenario is **hypothetical 10^24**, not an estimate of actual manufacturing history. The 10^48 row is a supported-numerical-limit demonstration.

The billion, trillion and larger rows are **aggregate draws**, not explicit simulations of that many matches. Some larger increments use a declared rounded-normal approximation. These runs use a probability calculated from reference π and do not independently measure π. Their speed must not be interpreted as explicit trials per second.

## Distribution cross-check

Two sets of 1,000 runs, each with N=1,000, compare the explicit geometric implementation with the model-based binomial aggregate implementation. The observed cross-backend mean difference is **z = 1.318180** using the observed variance of the two replicate means. The empirical Wilson reference-inclusion fractions are **94.8%** for explicit geometry and **95.8%** for aggregate draws.

The independent SciPy two-sample KS diagnostic gives statistic **0.034000**, asymptotic p-value **0.597672**. Because the observations are discrete, this is used as a conservative diagnostic, not proof of equality. Six-standard-error mean checks and broad variance tolerances are also applied. Replicate rows are retained in `cross-backend-study.json`.

The seven independent NumPy experiments implement the nearest-distance/angle geometry separately using PCG64. SciPy supplies independent beta quantiles; mpmath supplies high-precision Wilson formulas and reference constants. The large-number check does not use double-precision subtraction of nearly equal astronomical quantities.

## Browser methodology and screenshots

The packaging browser blocks navigation to local URLs. The harness therefore runs the **actual self-contained app** by supplying its HTML to an empty Chromium document. The application itself generates every result through its real cooperative execution channel. Expected counts from headless manifests are assertions only; they are never injected into the displayed result.

Screenshots in `screenshots/` cover 1, 40, 163, 1,000, one million, the configurable truckload, one billion, one trillion, hypothetical 10^24, and 10^48, plus a replicated study and a 390px mobile view. They are **Canvas previews**. There are no genuine physical-drop or Three.js screenshots in this delivery, and the Canvas captures are not offered as substitutes for them.

The browser checks exercise real seeded startup, exact replay agreement, camera/quality invariance, all five SVG chart tabs, the manual 163/52 and zero-crossing cases, a 30-run study, all six export types, valid and tampered manifest import, fail-closed missing physics, pause/resume, cancellation, and mobile overflow. Download-policy restrictions were handled by reading the actual Blob produced by the application export button, not by changing browser policy. Those bytes are included in `browser-exports/`.

The deliberately invalid `tampered-test-input.json` is a **negative test fixture**, not a reported experiment. Its unchanged hash is expected to fail verification.

## Performance interpretation

Benchmark environment: Node `v22.16.0`, `linux` / `x64`, CPU `AMD EPYC 9V74 80-Core Processor`. These are container measurements, not promises for another computer. `benchmark.json` contains raw timing and memory observations.

The benchmark separates measured computational work from total elapsed overhead and labels represented-population rates. RSS before/after is process memory, not a peak-memory profile. GPU statistical throughput, physical bodies per second, practical maximum WebGL instances, GPU utilization and calibrated collision costs were **not measured**.

## Re-run and audit

```sh
npm test
npm run check
npm run validate
npm run benchmark
python scripts/verify_independent.py
npm run build:standalone
python scripts/browser_validate.py --chromium /path/to/chromium
node scripts/verify-exports.mjs
```

Use the optional `--url` browser argument to test the hosted module-worker application on a machine that permits localhost navigation. Install the exact 3D packages before attempting engine tests. Regeneration changes UUIDs/timestamps/timings while preserving compatible deterministic numerical outcomes. The package inventory supplies hashes of delivered files; it is not an authenticated signature.

See `../docs/IMPLEMENTATION_STATUS.md` for the remaining acceptance gaps. Passing the checks above does **not** establish full production readiness, real-world physical accuracy, all-device accessibility, arbitrary-scale support, or completeness of the 87-section specification.

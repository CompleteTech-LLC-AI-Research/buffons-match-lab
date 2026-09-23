# Architecture

## Execution paths

The source application is native JavaScript ES modules served by a small read-only Node server. No UI framework, chart library, cloud API, account, database, or build service is required. The application runs in a browser; Node serves files and provides headless verification commands.

`Experiment` owns validated configuration, experimental and illustration RNG streams, counters, retained samples, histograms, checkpoint history, backend selection, and stopping. It exposes `step()` and `snapshot()`. `runToCompletion()` repeatedly steps the same implementation for headless studies. Rendering receives result snapshots and never supplies crossing outcomes.

`computationChannel()` is the common message controller. The hosted application connects it to a browser module Worker; the standalone edition connects it to `LocalCompute`, an asynchronous cooperative main-thread adapter. Pause, resume, cancellation, and restart use generation tokens to invalidate old scheduled work. Hosted and standalone channel adapters do not implement separate Monte Carlo algorithms.

The independently seeded study channel runs each replicate through the same numerical core and keeps only summaries. The main experiment can continue separately. Limits bound total explicit interactive study work and retained data.

## Module responsibilities

| Module | Responsibility |
|---|---|
| `core/config.js` | Defaults, range/type checks, exact quantity parsing, packaging presets, supported backend selection. |
| `core/fixed.js` | BigInt-backed 90-decimal arithmetic, integer square root, reference constants. |
| `core/rng.js` | Versioned deterministic PRNG, open uniforms, normal variates and uniform rotations. |
| `core/geometry.js` | Probability coefficient, position/angle draws, centerline and compound-shape projection, finite bounds. |
| `core/sampling.js` | Gamma rejection, binomial order-statistic splitting, declared large-increment normal approximation. |
| `core/statistics.js` | Wilson / numerical Clopper–Pearson / normal intervals, estimator, error, anytime stopping, histograms. |
| `core/experiment.js` | Bounded explicit trials and progressive aggregate checkpoints; provenance-bearing result snapshots. |
| `core/channel.js`, `worker.js`, `local-worker.js` | Message protocol and scheduling, independent of the renderer. |
| `core/manifest.js`, `portable-crypto.js` | Canonical JSON, SHA-256, exact CSV checkpoint output, offline-compatible integrity. |
| `physics/rapier.js` | Optional mature-engine adapter, fixed stepping, contact counts, stable-rest evaluation and edge outcomes. |
| `render/common.js` | Display-only geometry placement, procedural material textures, Blob downloads. |
| `render/canvas.js` | Dependency-free perspective preview, camera interaction, inspection and Canvas overlays. |
| `render/three.js` | Optional instanced PBR meshes, WebGL lighting/shadows, orbit camera and instance picking. |
| `ui/charts.js` | SVG analytics and repeated-study summary calculations. |
| `main.js` | Form binding, run state, display updates, configuration storage/import, dialogs and exports. |

## Result contract

A result has exact string counts (`n`, `crossings`, `attempted`, `rejected`, `outOfBounds`), a complete validated configuration, backend and RNG identifiers, run UUID, timestamps, high-precision statistic strings, bounded raw sample records, checkpoint history, approximation metadata, and warnings. `done` distinguishes a finished computational run from an in-progress or cancelled one. Physics additionally reports timeout, unresolved/unreleased bodies, engine metadata, actual mass/COM measurements, and event information when available.

Aggregate records distinguish represented population from directly generated specimens and contain per-increment methods. A renderer may show fewer samples than recorded, and the UI must not reinterpret its displayed count as the experiment’s trial count.

## Standalone build

`scripts/build-standalone.mjs` is a small project-specific named-import bundler. It wraps modules in isolated closures, orders static dependencies, embeds the CSS and application code, and includes the current numerical validation summary. Its target is the numerical / Canvas edition. Dynamic Three.js and Rapier dependencies are not embedded or fetched by that edition.

Rebuild it after source changes:

```sh
npm run build:standalone
```

The bundled numerical code is not a separately handwritten implementation. The browser harness recomputes the same seeded cases and compares its outputs to headless manifests.

## Physics and rendering boundaries

The Rapier adapter owns physical state, not Three.js. Rendering interpolates no invented physical outcomes into the statistics. The render loop advances bounded numbers of fixed physics steps and can run slower than wall time under load. Engine-native collision handling avoids a handwritten pairwise solver.

The Three.js adapter loads only when the local capabilities endpoint reports its package file available; initialization failures produce a clearly labeled Canvas fallback. Physical mode fails closed if Rapier is missing. There is intentionally no bounce animation that impersonates a missing solver.

## Local data and trust

The server binds to loopback, has no write API, checks resolved paths against the project root, rejects unsupported file types, and applies a restrictive local-resource content policy. Configuration storage is browser-local and optional. Imports are limited to 20 MB and verified when an integrity record is supplied. Untrusted strings are escaped before HTML output. A manifest hash is tamper evidence relative to a trusted hash, not proof of author identity.

There is no telemetry or inference API call. npm installation is the separate dependency-acquisition step. The ZIP excludes dependencies, caches, browser binaries, font files, and authentication material.

## Extension contract

A future GPU or multi-worker backend must specify stream assignment, count arithmetic, endpoint behavior, counter overflow, precision, checkpoint semantics, reproducibility limits, and evidence of distributional agreement. It must not reuse a small geometric sample and multiply it into an enormous run.

A physics-derived aggregate backend is a different statistical model from the ideal-theory backend. It would need measured calibration data, uncertainty in its calibrated probability, bias treatment, and correlated-trial handling. This release does not fit or extrapolate such a model.

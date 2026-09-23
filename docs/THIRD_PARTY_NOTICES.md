# Attribution and external components

The ZIP does not redistribute Three.js, Rapier, NumPy, SciPy, mpmath, Playwright, Chromium, or fonts. Runtime npm dependencies and optional Python validation dependencies are named and versioned in their respective package files. Installations retain the upstream package licenses and notices; consult those files before redistribution of a dependency-inclusive build.

The xoshiro128** transition/output algorithm is attributed to David Blackman and Sebastiano Vigna. The upstream C implementation is available at https://prng.di.unimi.it/xoshiro128starstar.c and carries a public-domain dedication and permission notice. The application uses the upstream 1.1 output scrambler with its own versioned seed/float wrapper. The compact xmur3-style seed-expansion pattern is attributed to bryc's JavaScript hashing/PRNG work. These are algorithm attributions, not assertions that a full external library is bundled.

The binomial implementation is an order-statistic beta-splitting implementation, not a redistributed NumPy or BTPE routine. Gamma generation uses the Marsaglia–Tsang method. Wilson, Clopper–Pearson, Hoeffding, the beta order-statistic identity, and the geometric Buffon formulas are identified in the scientific notes; the independently written application and tests do not redistribute scientific papers.

The renderer's materials are generated procedurally by the supplied code. Typography uses system font stacks; no font binaries or third-party photographic assets are included. The displayed match emblem is CSS/vector geometry, not a downloaded logo.

`docs/ORIGINAL_SPECIFICATION.md` is the user's supplied input, retained as the requirement basis. Inclusion does not assert or change copyright ownership or grant a new license for that input. Generated validation images are actual rendered application runs, not stock or image-generated illustrations.

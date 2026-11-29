# R0040 Phase 3 bounded research triage

**Disposition: one useful law-level calculation is ready; no new computation or test has been run.**

The proposed question is: **Does the documented stratiform liquid-volume excess
vary with the admitted rain rate, so that one constant population multiplier
cannot conserve liquid flux throughout the already-used 1.2–12 mm/h interval?**
This is narrower than a new physical model or renderer calibration. It uses
the existing published laws and can distinguish a distribution/speed-law
consistency issue from finite-particle, raster, gain, cadence or caller effects.

## Read-only source binding

Observed repository HEAD: `c8a13b05b73bd46c4c6912012e838770e4e0bf6f`.
Tree: `df16aeb9fef3ec40daf12edbc12effc98abdd0d1`.

| Source | SHA-256 | Relevant content |
|---|---|---|
| `docs/state-contracts/R0040.md` | `842ffa243b2e11f90dbf8b277c133aff43a22a43c758bc9afdb740080a69cbac` | Phase1 retains one characteristic drop size for angle, not a complete drop population; phase3 selection remains separate |
| `docs/state-contracts/R0040-physics-findings.md` | `4f7c8ab4a775a94da3ca295b2fbae9341b04b6cf96920aa94eabed4bb9ce6646` | Four independently reproduced continuous liquid moments; explicitly no universal bound over other rates; no normalization adopted |
| `src/native/index.html` | `6a70743c77105b016d68df6141fea6e0f5582b0f001b39d49f3878114ca7c4ce` | `rainDisplacement` uses characteristic diameter and a small-drop speed table, not the private full phase3 distribution implementation |
| Received issue145 snapshot, `receiving/issue145.md` | `2bbc299e7154cf3dea755a266510fbae7e6ee1b37e91507edcd8b1880cdc167e` | Sections C.2 and D.3 specify the stratiform distribution and speed laws, their units and authority boundaries |

Public issue source: <https://github.com/theislampill/salah_widget/issues/145>.
The issue snapshot was already received by root; this triage did not refresh
the live issue or independently reread the linked primary literature.

The retained private physical model is identified only by
`6165f2caa462df0e31decc4a60d79a3577b3269bc8f8211af2d98f46d127befc`.
Its source body is not in the inspected public R0040 source or receiving files.
Consequently this triage cannot attribute the result to that implementation's
sampling, minimum diameter, respawn or volume-throughput code.

## Why this is not a repetition of the existing four points

The published finding establishes continuous-law fluxes at R=1.2,2,5,12, with
12.328730%,14.449184%,15.847500%,14.758674% excess. It already distinguishes this
from number-flux accounting and finite-particle throughput. Repeating those
four numbers or the old quadrature would add little.

The actionable unresolved question is the **rate-dependent conservation
consequence**: whether a single fixed rescale could ever make that chosen law
equal its rate parameter at all the registered stratiform regimes. It can be
answered analytically from the unequal existing ratios and extended with a
fully declared sensitivity calculation inside their existing rate interval.
This does not propose applying such a rescale.

## Exact proposed calculation

Use only the filed stratiform laws, with D in millimetres:

```
N(D;R) = 8000 exp(-lambda D)       [m^-3 mm^-1]
lambda = 4.1 R^-0.21              [mm^-1]
v(D) = 9.65 - 10.3 exp(-0.6 D)    [m/s], only D >= 0.5 mm
```

At the already-reported lower limit d=0.5 mm, explicitly choose upper limit
infinity for this proposed continuous-law audit. The published report says
"from D=.5 mm upward" and gives the four moment values, but does not separately
spell out its upper limit. Reproduce those four values before claiming the new
expression matches the previously reported law; do not infer a private
implementation's finite diameter cutoff from this phrase. Define

```
I3(a,d) = exp(-a d) * (d^3/a + 3 d^2/a^2 + 6 d/a^3 + 6/a^4)
F(R) = (0.0036*pi*8000/6) *
       (9.65 I3(lambda,d) - 10.3 I3(lambda+0.6,d))     [mm/h]
```

The `0.0036` conversion is `10^-9` cubic metres per cubic millimetre,
times `1000` millimetres per metre, times `3600` seconds per hour. Keep that
dimensional derivation in the result; neither projected width nor image alpha
belongs in this volume moment.

Report `F(R)`, `F(R)/R - 1`, and the **diagnostic-only** normalization required
at each rate, `c(R)=R/F(R)`. Preserve the original four points and, if a curve is
needed, predeclare an equally spaced or explicit complete population over
`[1.2,12]` before evaluating it. Do not choose favorable rates after inspection.

For a stationary-point diagnostic, the derivative can be obtained without
finite differencing. With

```
I4(a,d) = exp(-a d) *
          (d^4/a + 4 d^3/a^2 + 12 d^2/a^3 + 24 d/a^4 + 24/a^5)
R F'(R) = (0.0036*pi*8000/6) * 0.21 lambda *
           (9.65 I4(lambda,d) - 10.3 I4(lambda+0.6,d))
```

the relative-flux derivative has the sign of `R F'(R)-F(R)`. A bounded root
search may retain all detected brackets and endpoints. A finite grid plus a
root search is a numerical sensitivity result, **not a rigorous global bound**
unless uniqueness/sign coverage is separately proved. A global maximum is not
needed for the main constant-normalization conclusion.

A reasonable numerical stopping rule is a retained bisection bracket no wider
than `1e-8 mm/h`, reporting relative excess to six decimal percentage places.
This is arithmetic resolution, not empirical physical precision. For an
independent quadrature, integrate the nonnegative volume integrand over
`[0.5,32]` and bound the omitted tail by
`(0.0036*pi*8000/6)*9.65*I3(lambda,32)`. An absolute integration target of
`1e-10 mm/h` is enough to check the published decimal values. Retain achieved
differences, not just a pass label. No such quadrature has been performed in
this triage.

No new package is necessary: standard-library arithmetic/exponentials suffice.
An execution artifact should bind the exact expression, domain, requested
output population, precision/runtime, and every output value. No renderer,
source parameter, test threshold or expected-failure ledger should change.

## Conclusions already supported by reasoning, before new execution

1. **A fixed scalar cannot enforce exact conservation at all four original
   rates.** If `c F(R)=R` for every point, all `F(R)/R` ratios must be identical;
   the retained ratios differ materially. A future correction would therefore
   have to be rate-dependent or change another model relationship. That is a
   constraint on a future proposal, not authorization for either change.
2. **Missing nonnegative small-drop flux cannot explain an existing positive
   excess.** Adding a physical D<0.5 contribution to the same retained D>=0.5
   population can only raise F. Do not extend the Atlas expression below its
   filed validity range merely to obtain a number. The phase1 speed table is a
   separate source and would make an added small-drop law a separately declared
   model assumption.
3. **Raster/gain interventions cannot repair the liquid-volume moment.** They
   can change image energy or visibility, but do not enter the physical integral
   above. That separates the volume finding from the already-known Canvas
   alpha/coverage issue.

## Limits and recommendation

This calculation would add a public, reproducible conservation constraint and
rate sensitivity. It would establish no realistic local rainfall distribution,
empirical calibration, finite-particle water throughput, drop visibility,
native output, perceptual threshold, physical-display result or adoption.
The drizzle ~0.156 mm/h result is **not ready for a fresh causal calculation**:
the exact selected private small-drop implementation and its truncation/sampling
choices have not been received. Do not reconstruct them and claim original
identity, or silently substitute the public phase1 characteristic-size code.

The smallest useful next action is the algebraic fixed-scalar rejection plus
the four diagnostic `c(R)` values from the retained moments; a predeclared
interval sensitivity sweep is optional if it informs the next physical-model
proposal. Repeating browser primitives or the unchanged recurrence population
would not answer this question.

No repository source or controller was modified, no browser or test was run,
and no external comment was posted. Only this scratch triage report was written.

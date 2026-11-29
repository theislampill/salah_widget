# Independent arithmetic check of the R0040 liquid-volume sensitivity calculation

## Scope and result

This is a bounded mathematical verification of the submitted continuous law on
`D ∈ [0.5 mm, infinity)`, using the decimal coefficients as written. It is not an
audit-assess invocation, implementation diagnosis, acceptance/readiness review,
or work-order disposition.

The bound input files and source identities match their recorded hashes. An
independent 80-decimal-digit calculation reproduces the four displayed anchor
values, the retained grid to ordinary binary floating-point accuracy, a
stationary root inside the submitted bracket, and the stated two-point minimax
inequality. No arithmetic discrepancy affecting those displayed results was
found. Numerical precision is separate from empirical uncertainty in the laws.

## Input identity

The submitted packet is `volume-law-review-packet.json`, SHA-256
`bb2b3d5abdd076d413c8f592394cbe9c579b762f6ff4f7f491487488f40e37d2`.
Its bound files were read from the same `receiving` directory:

| File | Bytes, measured and recorded | SHA-256, measured and recorded |
| --- | ---: | --- |
| `volume-law-protocol.md` | 2281 | `a91c89e83315d4288a71507ee56914cdac20c09ef5c8f1f8396f6d1eebe52849` |
| `volume-law-sensitivity.py` | 4020 | `dd5d5668e5d05342d5e3209ef4203b0b28b28fa67843cb7ab89f45bad12ff28a` |
| `volume-law-result.json` | 2997191 | `e4f3e47ab5c4029b5a5c8f5861dc79df11553d99c3ec28f20865f31c812b2777` |

`git rev-parse c8a13b05b73bd46c4c6912012e838770e4e0bf6f^{tree}` returned
`df16aeb9fef3ec40daf12edbc12effc98abdd0d1`, matching the protocol and result.
The result's protocol and script digest fields also match the packet.

The following result-recorded source hashes match the current files. For each
repository file, I also hashed its blob at the declared source commit and
obtained the same digest. The native file was hashed solely for provenance;
its implementation was not semantically inspected.

| Source | SHA-256 |
| --- | --- |
| `docs/state-contracts/R0040.md` | `842ffa243b2e11f90dbf8b277c133aff43a22a43c758bc9afdb740080a69cbac` |
| `docs/state-contracts/R0040-physics-findings.md` | `4f7c8ab4a775a94da3ca295b2fbae9341b04b6cf96920aa94eabed4bb9ce6646` |
| `src/native/index.html` | `6a70743c77105b016d68df6141fea6e0f5582b0f001b39d49f3878114ca7c4ce` |
| `issue145.md` snapshot | `2bbc299e7154cf3dea755a266510fbae7e6ee1b37e91507edcd8b1880cdc167e` |

The governing mathematical statements read were issue 145 §§C.2/D.3 and the
named R0040 records. They state the Marshall–Palmer numerical coefficient and
exponent, the units of the distribution, and the Atlas lower validity boundary
of 0.5 mm. Their cited external empirical literature was not revalidated here.

## Independent dimensional derivation

For diameter expressed numerically in millimetres,

\[
N(D)=8000e^{-\lambda D}\quad[\mathrm{m}^{-3}\,\mathrm{mm}^{-1}],
\qquad \lambda=4.1R^{-0.21},
\]

and

\[
v(D)=9.65-10.3e^{-0.6D}\quad[\mathrm{m}\,\mathrm{s}^{-1}].
\]

Here `R` is numerically in mm/h, as required by the fitted slope convention.
The volume of a spherical drop is `(π/6)D³ × 10⁻⁹ m³`. Multiplying it by
`N(D)dD` and by `v(D)` produces a water-depth flux in m/s. Conversion to mm/h
multiplies that flux by `1000 × 3600`, giving the net dimensional factor

\[
10^{-9}\times1000\times3600=0.0036.
\]

Consequently the filed liquid flux is

\[
F(R)=C\int_{0.5}^{\infty}D^3 e^{-\lambda D}
       (9.65-10.3e^{-0.6D})\,dD,
\qquad
C=0.0036\frac{\pi\,8000}{6}=4.8\pi.
\]

The independent value is
`C = 15.0796447372310075446206882397416…`. The conversion is dimensionally
consistent with the stated units; no extra millimetre factor is needed for
`dD`, because the distribution is already per millimetre of diameter.

## Moment and derivative

Define

\[
I_n(a,L)=\int_L^{\infty}D^n e^{-aD}\,dD
        =\frac{\Gamma(n+1,aL)}{a^{n+1}}.
\]

Integration by parts gives
`I_n = e^(−aL)Lⁿ/a + (n/a)I_(n−1)`, and therefore

\[
I_3(a,L)=e^{-aL}\left(\frac{L^3}{a}+
\frac{3L^2}{a^2}+\frac{6L}{a^3}+\frac{6}{a^4}\right).
\]

Thus the submitted moment formula is correct:

\[
F(R)=C\{9.65 I_3(\lambda,0.5)-10.3 I_3(\lambda+0.6,0.5)\}.
\]

For `q(R)=F(R)/R`, use `dλ/dR = −0.21λ/R` and
`∂I₃/∂a = −I₄`. It follows that

\[
q'(R)=\frac{H(R)}{R^2},
\]

\[
H(R)=0.21C\lambda
\{9.65I_4(\lambda,0.5)-10.3I_4(\lambda+0.6,0.5)\}-F(R).
\]

This agrees with the filed `relativeDerivativeNumerator`. Equivalently,
`H(R)` is the direct flux integrand integrated after multiplication by
`(0.21λD−1)`. I used that latter expression as a numerical root-equation
cross-check, independently of the submitted factorial-polynomial routine.

## Independent numerical reproduction

The attached calculation uses mpmath 1.3.0 with 80 decimal digits, incomplete
gamma moments, direct quadrature of the original integrand, and a root of the
numerical derivative of the gamma-form ratio. It does not import or execute
`volume-law-sensitivity.py`. All coefficients were entered as decimal strings.
The numerical work ran only in the inherited ChatGPT execution environment.

### Original anchors

| R, mm/h | Independent F(R), mm/h | Independent q(R) | Excess, % |
| ---: | ---: | ---: | ---: |
| 1.2 | 1.347944760859860380 | 1.123287300716550316 | 12.32873007165503164 |
| 2 | 2.288983687432164457 | 1.144491843716082228 | 14.44918437160822285 |
| 5 | 5.792375016159151757 | 1.158475003231830351 | 15.84750032318303513 |
| 12 | 13.771040869142178305 | 1.147586739095181525 | 14.75867390951815254 |

These round to every flux and percentage displayed in the original
`R0040-physics-findings.md` table. The four ratios are unequal, so the excess is
rate-dependent at these points without requiring any grid or extremum claim.

### Finite grid and stationary root

I recomputed all 10,001 retained rows from their recorded rates. The endpoints
are 1.2 and 12 mm/h. The largest discrepancy from the ideal logarithmic rate
sequence is approximately `3.43 × 10⁻¹⁵ mm/h`, consistent with its recorded
binary floating-point representation.

The largest absolute filed-versus-independent discrepancies over those rows
are approximately `2.14 × 10⁻¹⁴ mm/h` in flux, `2.03 × 10⁻¹⁵` in ratio,
`1.99 × 10⁻¹³` percentage points in excess, and `1.25 × 10⁻¹⁴ mm/h` in `H`.
These are arithmetic differences, not physical error bars or acceptance limits.

Recomputing the signs gives the same single detected strict sign-change
bracket, `[5.0243657452447446, 5.02552278141502] mm/h`. The independently found
stationary point is

\[
R_*\simeq 5.024744328056221637112024784\ \mathrm{mm/h},
\]

with

\[
q(R_*)\simeq1.158475377101023001071153344,
\qquad
100(q(R_*)-1)\simeq15.8475377101023001071\%.
\]

It lies inside the submitted final bracket
`[5.024744328026189, 5.024744328095155] mm/h`, whose recorded width is
`6.8966 × 10⁻¹¹ mm/h`, below the protocol's `10⁻⁸ mm/h` requirement.
High-precision `H` values at those endpoints are approximately
`+9.2111256412 × 10⁻¹³` and `−1.1941012568 × 10⁻¹² mm/h`.
The independently computed second derivative of the ratio at the root is
approximately `−0.00121476228672592122` in inverse squared rate units.

Among the finite grid rows, the minimum ratio occurs at 1.2 mm/h; the maximum
occurs at `5.0243657452447446 mm/h`, where the independent ratio is
`1.158475377013963071…`. These are sampled extrema. Neither my computations
nor the submitted method prove a unique root or a global extremum. Strict
sign-change detection alone can miss even-multiplicity roots, roots falling
exactly on a grid point, or multiple roots within one grid interval.

### Quadrature and omitted tail

Atlas speed on the specified domain is positive and increasing:
`v(0.5) = 2.0195723269783059795… m/s`, while `v(D) < 9.65 m/s`.
Therefore the exact omitted tail after 32 mm satisfies

\[
0<T(R)=C\int_{32}^{\infty}D^3e^{-\lambda D}v(D)\,dD
<C\,9.65\,I_3(\lambda,32).
\]

Direct high-precision quadrature of `[0.5, infinity)` agrees with the
incomplete-gamma expression to about `1.2 × 10⁻⁷⁹ mm/h` or better in this
run, at all four anchors and the submitted root midpoint. This is observed
numerical agreement, not a certified error enclosure.

| R, mm/h | Independent positive tail upper bound, mm/h |
| ---: | ---: |
| 1.2 | 1.7926702881714741 × 10⁻⁴⁹ |
| 2 | 7.5769283644685463 × 10⁻⁴⁴ |
| 5 | 3.8740605470128340 × 10⁻³⁵ |
| 12 | 3.1300732218526377 × 10⁻²⁸ |
| 5.024744328060672, submitted midpoint | 4.2730597249364249 × 10⁻³⁵ |

The independent finite integrals differ from the filed finite-integral numbers
by at most approximately `3.58 × 10⁻¹⁵ mm/h`, below each corresponding filed
quadrature error estimate. The filed `closedMinusFinite` numbers, of order
`10⁻¹⁵ mm/h`, reflect rounding and numerical integration error; they cannot
resolve tails as small as those above. The protocol reports them separately
and does not treat those residuals as empirical uncertainties.

## Two-point minimax derivation

Use exactly the original rates 1.2 and 5 mm/h. Let their positive ratios be
`q₁ < q₂`, let `c` be any real constant population multiplier, and set
`rᵢ(c)=cqᵢ−1`. The relative-error magnitude at point `i` is `|rᵢ|` because
the target is its positive admitted rate. If `E=max(|r₁|,|r₂|)`, then

\[
q_2-q_1
=|q_2r_1-q_1r_2|
\le q_2|r_1|+q_1|r_2|
\le(q_1+q_2)E.
\]

Hence, for every constant `c`,

\[
E\ge\frac{q_2-q_1}{q_2+q_1}.
\]

At `c*=2/(q₁+q₂)`, the two residuals equal the negative and positive of this
bound, respectively, so the bound is attained for this two-point problem.
The calculation is valid even if arbitrary real `c` is allowed; the attaining
`c*` is positive, so restriction to nonnegative population multipliers does
not change the result.

The independently computed values are

\[
c_*\simeq0.876515488286918927120053765,
\]

\[
E_*\simeq0.015421283125937762545833258
       =1.54212831259377625458\%.
\]

Thus any one rate-independent multiplier applied to this specified
continuous flux has maximum relative error at least approximately 1.542128%
on any rate domain containing both 1.2 and 5 mm/h. This is an exact algebraic
lower-bound argument conditional on the filed laws and diameter domain; its
displayed numerical value is evaluated at finite precision. It requires no
claim that 5 mm/h is a maximizer. `c*` is optimal for the two-point problem;
neither this argument nor the submitted result asserts that it is globally
optimal for the entire interval. No multiplier is applied or adopted here.

## Scope observations and limitations

- The protocol and result explicitly declare the upper integration endpoint
  as infinity. The script and independent computation use the same endpoint
  in the analytic moment and 32 mm only for a separately bounded finite
  quadrature check.
- The lower endpoint is explicitly 0.5 mm in the protocol, script, result and
  independent calculation. Atlas is not evaluated below its stated boundary.
- The protocol expressly prohibits treating the detected stationary point as
  a proved unique global maximum. The result explicitly records the same
  limitation. Its `gridMin`/`gridMax` fields are actual finite-grid extrema.
- If a physically nonnegative omitted small-drop flux were added at fixed
  positive `R`, it could only increase `F(R)` and the already-positive excess
  at each of the four anchors. This positivity fact does **not** by itself
  preserve the numerical two-point minimax bound for an unspecified augmented
  small-drop model: the two ratios and their separation could change. The
  calculated bound pertains to the stated `D ≥ 0.5 mm` law.
- The packet does not reconstruct or diagnose the unavailable private
  `6165f2` implementation. The submitted calculation has no drizzle-law,
  finite-particle, native-rendering, perceptual, weather-input-error, gain,
  width, physical-experiment or human-experiment calculation. The existing
  governing records' separate statements in those areas were not revalidated.
- The table, quadrature and inequality establish consequences of the supplied
  mathematical model. They do not establish its empirical accuracy, empirical
  uncertainty, practical tolerance, or product calibration. Floating-point
  precision and quadrature checks cannot supply those missing quantities.

## Independence attestation and reproducibility

I did not author the submitted protocol, script or result, and had no prior
authoring or review context for them. I read the exact submitted material to
identify and check its claims; this was not a blind comparison. I also read
the specifically designated governing inputs. I did not read
`phase3-gap-probe`, other prior reviewer outputs, author reasoning outside the
submitted calculation/designated inputs, or agent status lists.

The independent program was written for this task using incomplete gamma
functions and direct high-precision integrand quadrature, rather than importing
or running the submitted polynomial-moment and bisection implementation.
The shared equations, source documents, execution environment and filesystem
remain common inputs; no institutional or external-experiment independence is
claimed. No alternative model/provider, software installation, browser,
native/physical/human experiment, repository edit, GitHub comment, commit or
push was used. All writes were the three scratch files named below.

Reproduce the independent numerical result with:

```sh
python /workspace/scratch/03904059ffe0/receiving/volume-law-independent-calc.py
```

Files created:

- `volume-law-independent-check.md` — this factual report.
- `volume-law-independent-calc.py` — independent calculation; SHA-256
  `5719f4ab4b4fb33c85166cc8e57dc0ccbda41e8bc05b7a6d71920aa3af9232c8`.
- `volume-law-independent-numbers.json` — full-precision numerical outputs,
  including retained-grid discrepancy extrema and the five quadrature checks.

This report has no lifecycle, acceptance, readiness, publication or closure
authority.

# R0040 continuous liquid-volume sensitivity

This calculation advances the [existing volume finding](R0040-physics-findings.md)
using the filed equations in [issue145 sections C.2 and D.3](https://github.com/theislampill/salah_widget/issues/145).
It changes no source parameter, population, renderer, threshold or weather input.
The subject is the published source at
`c8a13b05b73bd46c4c6912012e838770e4e0bf6f`, tree
`df16aeb9fef3ec40daf12edbc12effc98abdd0d1`.

**Finding:** the selected continuous law's liquid-volume excess depends on its
rate parameter. A single rate-independent multiplier cannot make the flux equal
that parameter at all four previously reported rates. Even considering only
1.2 and5mm/h, any such multiplier leaves at least approximately **1.542128%**
relative error at one of those two points. This is a mathematical constraint
on a future proposal, not a calibration or permission to rescale the model.

## Declared mathematical subject

Diameter D is in millimetres; rate R is numerically in mm/h under the filed
slope convention. The supplied laws are

```
lambda = 4.1 R^(-0.21)
N(D;R) = 8000 exp(-lambda D)          [m^-3 mm^-1]
v(D)   = 9.65 - 10.3 exp(-0.6 D)      [m/s], D >= 0.5 mm
```

The calculation explicitly integrates from **0.5mm to infinity**. It does not
extend Atlas below0.5mm. The earlier report said "from D=.5 mm upward"; the
four original tabulated moments are reproduced with this explicit endpoint.
This does not reconstruct the unavailable private6165f2 model implementation.

Spherical drop volume is `(pi/6) D^3 * 1e-9 m^3`. Multiplication by number
density and terminal speed, followed by conversion from m/s to mm/h, supplies
the factor `1e-9 * 1000 * 3600 = .0036`. Thus

```
I3(a,d) = exp(-a*d) * (d^3/a + 3*d^2/a^2 + 6*d/a^3 + 6/a^4)
C      = .0036*pi*8000/6 = 4.8*pi
F(R)   = C * [9.65*I3(lambda,.5) - 10.3*I3(lambda+.6,.5)]  [mm/h]
q(R)   = F(R)/R
```

Projected width, image alpha, exposure gain and raster rounding are absent from
this liquid-volume integral. Changing them cannot correct this specific moment.
They retain their own separate optical and visibility questions.

## Actual numerical result

| R, mm/h | Continuous F(R), mm/h | Excess, % | Single-rate diagnostic R/F(R) |
|---:|---:|---:|---:|
| 1.2 | 1.3479447609 | 12.328730 | 0.890244196 |
| 2 | 2.2889836874 | 14.449184 | 0.873750220 |
| 5 | 5.7923750162 | 15.847500 | 0.863203778 |
| 12 | 13.7710408691 | 14.758674 | 0.871393827 |

The last column is a diagnostic algebraic ratio, not an adopted adjustment or
empirical estimate. Different values already refute exact constant
normalization across these points.

The frozen protocol additionally evaluated10001 logarithmically spaced rates
over inclusive[1.2,12]. Every row is retained. An analytic derivative scan found
one strict sign-change bracket. Bisection narrowed it to
`[5.024744328026189, 5.024744328095155] mm/h`; the independently computed
stationary point is approximately5.02474432805622mm/h, with15.8475377101% excess.
These are numerical sensitivity observations. A finite scan does not prove a
unique root or a global maximum; no such claim is made.

## Constraint on any constant multiplier

Use only the original1.2 and5mm/h points, with positive ratios
`q1 = 1.12328730071655...` and `q2 = 1.15847500323183...`.
For any real constant c, define relative residuals `ri = c*qi - 1` and
`E = max(abs(r1), abs(r2))`. Then

```
q2 - q1 = abs(q2*r1 - q1*r2)
        <= q2*abs(r1) + q1*abs(r2)
        <= (q1+q2)*E
```

Therefore `E >= (q2-q1)/(q2+q1) = 0.01542128312593776...`.
Equality for this two-point problem occurs at
`c = 2/(q1+q2) = 0.8765154882869189...`.
Any rate domain containing both points inherits this necessary lower bound.
The argument does not require5mm/h to be a maximum and does not claim that this
c is globally optimal over the full interval. It supplies no permissible
engineering tolerance and no adopted normalization.

Adding a physically nonnegative contribution below0.5mm to the same existing
population can only increase its already-positive flux excess at these four
points. Omitted small drops therefore cannot explain that excess away. However,
the **same numerical two-point bound does not automatically apply to an
unspecified augmented small-drop model**: its two ratios and their separation
would need to be recomputed. No small-drop or drizzle model is introduced here.

## Verification and evidence

The author calculation used Python3.12.14/SciPy1.17.0. Closed-form results were
checked against direct quadrature on[0.5,32] at the four anchors and the detected
root midpoint. The actual closed-form/finite-quadrature difference was at most
8.89e-15mm/h. The positive omitted tail is bounded separately by
`C*9.65*I3(lambda,32)`; its largest value at those five points is approximately
3.131e-28mm/h. Rounding residuals do not measure that tiny tail.

A fresh non-author arithmetic verifier independently derived the unit factor,
moment, derivative and two-point inequality. Its separate mpmath1.3.0 program
used80 decimal digits, incomplete-gamma moments and direct-integrand quadrature;
it did not execute or import the author's program. It also recomputed all10001
rows, finding maximum flux discrepancy approximately2.14e-14mm/h and maximum
ratio discrepancy approximately2.03e-15. Its independently found root lies
inside the retained bracket. This is technical AI verification of supplied
mathematics, with no human-evaluator or physical-experiment credit.

The first requested verifier accidentally exposed itself to prior triage through
an agent-status listing and returned NONVERDICT before substantive assessment.
It supplies no review credit. The separate fresh verifier performed the actual
arithmetic check above and records its independence limits.

- [Frozen calculation archive and member manifest](evidence/r0040-successor-20261129/volume-law/MANIFEST.json)
- [Complete original calculations, all rows and independent program](evidence/r0040-successor-20261129/volume-law/volume-law-calculation.zip)
- [Readable result summary](evidence/r0040-successor-20261129/volume-law/summary.json)
- [Independent arithmetic report](evidence/r0040-successor-20261129/volume-law/independent-arithmetic-check.md)

The archive preserves the original execution files and source snapshots,
including their original runtime paths; it is not an admitted browser recipe.
ProtocolSHA`a91c89e83315d4288a71507ee56914cdac20c09ef5c8f1f8396f6d1eebe52849`;
full resultSHA`e4f3e47ab5c4029b5a5c8f5861dc79df11553d99c3ec28f20865f31c812b2777`;
independent reportSHA`5b1263aaf4959f33fccd1f7f0acaf7e84cb398459ba40de7fbb7bceb09edbfdf`.

## Consequences and limits

The continuous distribution/speed-law combination is not an exact liquid-flux
identity for its nominal rate parameter. That finding is separate from
finite-particle number accounting and from the Canvas coverage/alpha problem.
A future model proposal must declare how its rate, distribution and speed law
join; it cannot silently hide a correction in gain, width or number density.

The calculation neither diagnoses the private sampler nor calibrates the
separate drizzle result. It proves no local rainfall distribution, real water
throughput, empirical uncertainty, native depiction, visibility, perception,
physical display or human response. The old D1 failures, layered column gap,
phase1 qualification, natural expiry cells, full scored pack, performance and
owner gates remain unchanged. No renderer or model correction is adopted.

# Twilight chroma diagnostic override

This branch adds an opt-in comparison surface. No arm is selected as a repair;
ordinary presentation retains main's chroma operator. This document is a QA
recipe, not an embed or preset.

Append one parameter to the URL **fragment** after `#`:

| Value | Experimental arm |
|---|---|
| `debugTwilightChroma=A:0.1` | Smooth activation of the retained reference-colour target |
| `debugTwilightChroma=B` | Luminance-preserving projection onto the red/blue ratio plane |
| `debugTwilightChroma=C:0.1` | Projection near the boundary, blending to the retained target |

A/C require a finite positive decimal width (decimal exponent notation is
accepted); compare `0.05`, `0.1`, and `0.2`. `.1` and `0.10` canonicalize to
`0.1`. Names are case-sensitive. B has **no width**; `B:0.1` is invalid.
Absent, malformed, zero, negative, infinite and underflow-to-zero widths use the
unchanged ordinary operator. Query parameters before `#` are not consumed.

The shared operator receives post-shoulder solar RGB `s=(R,G,B)`, its luminance
`Y`, retained reference white `w`, and existing directional/solar weight `beta`.
With `K=wR/wB`, `q=(R-KB)/Y`, `d=max(0,R-KB)`, `D=.2126*K+.0722`, and
`P=(R-.0722*d/D,G,B+.2126*d/D)`, define
`h=smoothstep(clamp(q/width,0,1))`. The outputs are:

- A: `s + beta*h*(Y*w-s)`.
- B: `s + beta*(P-s)`.
- C: `s + beta*((1-h)*P+h*Y*w-s)`.

At `Y<=0` or `q<=0` no chroma correction is applied. Exposure, shoulder, white,
camera, grids and non-solar contributors retain their existing owners. The
operator is display-only and does not alter physical radiance.

First paint, preview and refined acceptance use the same presenter. First paint
still follows its ordinary-clock admission rule: `simTime`, `simDate`, or
`timeScale` suppress that owner. To examine first paint, pin the harness clock
and omit those temporal fragment parameters.

Valid canonical arm/width values enter frame identity and
`qaState().cache.overrides`; malformed present values enter `inertOverrides`.
`qaState().cache.twilightChroma` and the raster's
`displayPresentation.twilightChroma.diagnostic` expose the parsed selection.
Equivalent width spellings share an identity. An invalid flag shares ordinary
identity and pixels. Diagnostics remain non-visual, as for existing overrides.

`tests/real-sky/native-twilight-chroma.test.mjs` covers the parser, identity,
operator, actual consumers and pure QA reads. Its fixed day/twilight/night and
preview/refined hashes in `tests/fixtures/twilight-chroma-main.json` were captured
from main `004339e4741a4478c49dc963489f4ad50f3cf20d` before implementation. Those
controls establish numerical neutrality for the recorded scenes; they do not
establish visual acceptance, browser/glass behaviour, or a production repair.

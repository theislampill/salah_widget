# R003D single-frame visual-noise prototypes

Amendments A and B measure the largest local fluctuation of the signed Lab response to a rendered byte image, relative to the expected stimulus for its declared quantizer or dither family. They return a raw score and the top-left location of its 40 × 40 pixel window. The controls qualify the numerical implementation only. Owner viewing and decisions about a perceptual threshold or adoption remain outstanding. The filed 0.30 ΔE00 row measures a different quantity. These scores do not qualify renderer grain, shimmer or banding.

## Use

Run `node --test tools/qa/r003d_visual_noise_test.mjs` from the repository root. This standalone Node test uses built-ins. The original PR178 registration deferral is historical: the owner's 2026-12-01 commission expressly resolves it. The relocated test and these prototypes are now inputs to the registered `r003d-prototype` command. Only the test's two relative source paths changed; its numerical assertions are retained.

**2026-12-01 reconciliation.** The owner confirms that the filed S-CIELAB grain measure could not reject its own ±2-code control. Viewing comes first; the 236-trial private single-observer kit remains separately checked and was not supplied here. Its seed and pixels remain private. The grain threshold is HELD and neither alternative is adopted. See [the current evaluation record](../../docs/state-contracts/R003D.md) and [proposed decisions](../../docs/state-contracts/R003D-owner-decisions-proposed.md). The exported FFT planner is additionally reused by the new structure instrument; the prototype scoring functions and their expectations are unchanged.

```js
import { evaluate, scoreResponse } from './tools/qa/r003d_visual_noise.mjs';

const width = 48, height = 44;
const sourceCodes = new Float64Array(width * height * 3).fill(128.25);
const tile = { kind: 'tile', width: 2, height: 1, offsets: [-0.5, 0.5] };
const rgb = Uint8Array.from(sourceCodes, (u, i) =>
  Math.floor(u + 0.5 + tile.offsets[Math.floor(i / 3) % width % 2]));
const { score, x, y, windows, response } = evaluate({
  width, height, sourceCodes, rgb, family: tile, amendment: 'A',
});
const patch = scoreResponse(response, { x: 5, y: 3, width: 40, height: 40 });
```

Inputs are row-major, interleaved RGB triples with no alpha. Source codes are fractional encoded sRGB values in [0, 255]. Rendered RGB contains integer bytes. The measurement uses binary64 throughout, including the full-canvas signed Lab response in `response.data`. Select `amendment: 'B'` for the second method.

| Function | Result |
| --- | --- |
| `bytesToXYZ(rgb)` | Interleaved display XYZ of the observed bytes |
| `meanStimulus(sourceCodes, family)` | Interleaved expected display XYZ at each pixel |
| `responseMap({width,height,xyz,meanXYZ,amendment})` | Low-level stimulus calculation returning `{width,height,amendment,data}`. Analytic tests can supply known XYZ directly. |
| `scoreResponse(response, region?)` | `{score,x,y,windows}` over a previously filtered full canvas |
| `evaluate({width,height,sourceCodes,rgb,family,amendment,region?})` | Validated byte-family entry point returning the score fields plus the full `response` |

## Expected stimulus and display

Let $u$ denote one source channel. For dither, draw **one shared scalar** $D$ per pixel for its three channels. Each channel independently disables its offset when $u\leq0.5$ or $u\geq254.5$. Otherwise the rendered byte is $Q(u,D)=\operatorname{clamp}(\lfloor u+0.5+D\rfloor,0,255)$.

| Family object | Probability model |
| --- | --- |
| `{kind:'clean',quantizer:'round'}` or `'floor'` | Deterministic $Q(u,0)$ or $\lfloor u\rfloor$. Every observed byte must equal that declared quantizer's result. E0 gives exactly zero response and score. |
| `{kind:'uniform',amplitude:a}` | $D\sim U[-a,a]$ for finite $a>0$. Each byte receives the fraction of this interval in its quantizer bin. Bytes 0 and 255 include the clipped tails. |
| `{kind:'tile',width:w,height:h,offsets}` | At 1:1 sampling, all $wh$ cyclic translations are equiprobable. Each pixel encounters each supplied offset once. Its byte probabilities are the corresponding counts divided by $wh$. The actual image retains its rendered spatial phase. |

The uniform family integrates the ideal continuous distribution over the byte bins using binary64 arithmetic. At amplitudes smaller than the spacing between representable values, adding a finite random draw to a source code can round away the offset and change the observed byte probabilities. To model a finite set of equally likely offsets, supply them as a tile. Each supplied offset then passes through the tile quantizer in binary64.

For byte $n$, decode $s=n/255$ and $g(s)=s/12.92$ for $s\leq0.04045$, otherwise $g(s)=((s+0.055)/1.055)^{2.4}$. Each display-linear channel is $d(n)=0.1+119.9g(s)$ in cd/m². The actual stimulus is $X=M_{RGB}(d_R,d_G,d_B)^T$. For the family mean $\mu$, replace each $d_c$ by $\sum_n P_c(n)d(n)$. This marginal calculation yields the full expected XYZ because the matrix is linear. It preserves nonlinear decoding of each possible byte before averaging.

```text
M_RGB = [[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]
white = [114.06, 120, 130.68]
```

Divide XYZ by this componentwise reference white. For the resulting $t$, use $f(t)=\sqrt[3]{t}$ above $(6/29)^3$, otherwise $f(t)=t/[3(6/29)^2]+4/29$. Form $(L^*,a^*,b^*)=(116f_y-16,500(f_x-f_y),200(f_y-f_z))$. Negative filtered XYZ uses the linear branch without clipping.

## Full-canvas filters

Mirror each axis by concatenating its samples with their reverse, duplicating both endpoints at the joins. For the resulting $2W\times2H$ DFT use signed bin indices $k,l$ and radial frequency $f=39.58\sqrt{[k/(2W)]^2+[l/(2H)]^2}$ cycles/degree. Multiply each opponent spectrum by its real radial transfer, inverse transform and crop the original $W\times H$ rectangle. The radix-2/Bluestein implementation pads only its internal chirp convolution. Exact constant planes receive their DC gain directly. Validated, exactly identical XYZ pairs return an all-zero map.

**A.** Transform $X$ and $\mu$ independently to opponents with the following row matrix, filter each channel, then transform back with the matrix inverse. Calling that operator $F$, the signed response is $z=Lab(F(X))-Lab(F(\mu))$.

```text
M_A = [[.2787336, .7218031, -.1065520],
       [-.4487736, .2898056, .0771569],
       [.0859513, -.5899859, .5011089]]
```

Each channel uses $H(f)=\sum_j w_j\exp(-\pi^2\sigma_j^2 f^2)/\sum_j w_j$, with unit DC gain.

| Channel | Weights $w_j$ | Spreads $\sigma_j$ in degrees |
| --- | --- | --- |
| 0 | .921, .105, −.108 | .0283, .133, 4.336 |
| 1 | .531, .330 | .0392, .494 |
| 2 | .488, .371 | .0536, .386 |

The spreads and weights above are from the table in Zhang and Wandell's 1996 paper. Their historical MATLAB implementation documents a separate halfwidth parameterization. R003D samples the specified continuous transfer directly on the mirror grid. [Zhang and Wandell, 1996, p. 3](https://www.cns.nyu.edu/csh/csh04/Articles/Zhang-Wandell-96.pdf) · [Stanford authors' separableFilters.m](https://github.com/wandell/SCIELAB-1996/blob/master/separableFilters.m)

**B.** Transform the residual $X-\mu$ with $M_E$ into $(X_E,Y_E,Z_E)$, then form $A=Y_E$, $C_1=X_E-Y_E$, $C_2=0.4(Y_E-Z_E)$.

```text
M_E = [[1.0503, .0271, -.0233], [.0391, .973, -.00927], [-.00241, .00266, .918]]
```

All three gains are exactly zero at DC. For $f>0$ use

$$
\begin{aligned}
H_A(f)&=75 f^{0.8}\exp(-0.2 f)/102.16,\\
H_{C1}(f)&=[109.1413\exp(-0.0004 f^{3.4244})+93.5971\exp(-0.0037 f^{2.1677})]/202.7384,\\
H_{C2}(f)&=\exp(-0.1039 f^{1.6487}).
\end{aligned}
$$

After filtering, recover the E components as $(A+C_1,A,A-C_2/0.4)$ and apply $M_E^{-1}$ to get the filtered XYZ residual $r$. The signed response is $z=Lab(\mu+r)-Lab(\mu)$. This ISO-inspired hybrid combines the 2012 CPIQ opponents and chromatic curves, the 2019 proposed luminance curve, and the 2021 amplitude weights. R003D specifies its own DC handling, reference and pooling. There is no additional high-pass filter, display MTF, resampling, glass compositing or temporal model. No ISO or S-CIELAB conformance is claimed. [Baxter et al., 2012, §§3.1–3.2](https://corp.dxomark.com/wp-content/uploads/2017/11/2012-CPIQ_Spacial_Metrics_Copyright.pdf) · [Wueller et al., 2019, eq. 2 and table 1](https://doi.org/10.2352/ISSN.2470-1173.2019.10.IQSP-315) · [Matsui et al., 2021, eq. 3](https://doi.org/10.2352/ISSN.2470-1173.2021.9.IQSP-219)

## Pooling and controls

Filter the full canvas once. An optional integer ROI in full-canvas coordinates selects all **complete** 40 × 40 windows it contains, at stride one. The default is the entire canvas. A 40 × 40 ROI scores one window. Within each window subtract each signed response channel's own mean, then calculate the three population variances $v_L,v_a,v_b$ with divisor 1600. A scores $\sqrt{v_L+v_a+v_b}$ and B scores $\sqrt{v_L+0.338^2v_a+0.395^2v_b}$. Report the largest value, retaining the first exact tie in raster order. The denominator depends only on the window's area, so surrounding calm pixels do not dilute a local maximum.

The four clean controls use explicit 45 × 41 ramps in the test, including opposed increments of +.49, +.28 and −.11 codes/pixel. Both deterministic quantizers and both amendments must give exactly zero. These are newly specified synthetic controls. The half-code, endpoint, clipped-tail and finite-tile controls exercise the quantizer separately.

The held-out 48 × 44 neutral controls use $u=128+p$ for $p=0,0.25,0.5$ and amplitudes 1, 2, 4, 8. Xorshift32 shifts (13, 17, 5) with seeds `0x5eb19d37`, `0x7ca4106b` and `0xd2603f85` produce paired scalar draws across amplitudes and phases. Integer-amplitude unguarded code variance is $v(a,p)=a^2/3+1/6-p^2$. Normalize each seed's scores to its amplitude-2 score, then take the median across seeds. The preregistered tolerance is 15% relative to $\sqrt{v(a,p)/v(2,p)}$, allowing for finite-window maxima and Lab nonlinearity near moderate gray. Strict ordering is required for each seed.

The spectral comparison uses a 40 × 40 orthonormal cosine basis, seed `0xe74c031`, a zero DC coefficient and equal power with random signs at all other coefficients. The high-frequency version retains only modes with both indices ≥30. Each realization has unit RMS in **each linear RGB channel** about 27 cd/m², with the same scalar applied to all channels. This is a prequantized analytic filter control, specific to those spectra. Separate 8 × 8 and 64 × 64 tile tests exercise quantized observations and complete translation means.

The quantized equal-RMS comparison uses two 40 × 40 neutral tiles with exactly 200, 400, 400, 400 and 200 occurrences of codes 126 through 130. These are the exact probabilities for a source code of 128 and uniform dither amplitude 2. The white control shuffles that multiset with Fisher–Yates and seed `0x394e1b75`. The high-frequency control assigns the same sorted bytes to the ranks of the high-frequency cosine field. Quantization can add energy outside the original spectral band. The two translation families have identical expected XYZ and equal per-channel display-linear RMS. The control requires a lower score for the rank-shaped tile in each amendment. This synthesized, directionally restricted comparison carries no claim about the shipped blue tile or other spectra.

A small brute-force complex 2-D DFT (5 × 3 original) and an oblique cosine field independently check the mirror convention, signed Lab branches and radial gain. The test executes two altered module copies in memory. Doubling the first A spread fails the cosine oracle (absolute tolerance $10^{-9}$ Lab units). Replacing B's $a^*$ amplitude weight by one fails the independent alternating-chroma RMS oracle ($10^{-12}$). The unaltered instrument must satisfy both assertions.

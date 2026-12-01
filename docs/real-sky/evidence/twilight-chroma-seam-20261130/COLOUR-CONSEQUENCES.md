# Colour consequences for owner review

**Show C at δ=0.1 first as a comparison, without adopting it.** It changes far fewer pixels than A or B, keeps the existing red/blue attenuation policy, and rejoins today's fully limited colour outside the transition. Its numerical temporal and tier checks pass at this width. Its spatial check still fails: up to 7.700 floating residual codes, against a proposed limit of one. No tested arm/width qualifies for adoption under all four numerical rows.

The comparison is against pinned main `004339e4` on the controlled 40° N, 75° W, 2026-03-20 fixture. The exact historical owner-accepted sunset images/scenes were not recovered. These results explain what would change in this representative twilight; they do **not** prove preservation of every previously accepted sunset. The owner must compare those exact exemplars before that claim can be made.

## Where to look

The strongest old seam is a curved colour boundary near the bottom of the raw sky: y≈501–526 at Sun −4°, 460–524 at −5°, 414–525 at −6°, 265–525 at −7°, and 385–527 at −8° (top is y=0; bottom is y=529). At −6°, it rises on the left and approaches the bottom on the right. This is the part of the image that will be seen through the card's lower translucent panel, subject to its measured canvas scaling and glass treatment. Weak changes also occur outside that strong contour, sometimes reaching the upper image; these bounds do not claim every changed pixel is at the bottom.

Use the [ten comparison strips](COMPARISON-RESULTS.md#retained-png-comparisons), in order **main | A | B | C**, at native panel size. They contain the raw Node atmosphere. Actual visibility through glass, text and row gaps remains unmeasured here.

## A — fade in the current correction

A leaves more of the original solar colour inside the transition. Across the changed region it generally removes a little blue and sometimes adds red: a slightly warmer, less blue twilight. Immediately around the old edge the direction can reverse: red and blue rise together while green falls, making a small local pink/lavender change. It is not one uniform colour wash.

At the nominal width, 5,176–48,881 of 172,250 refined pixels change over −4…−8°. The maximum is 4–9 channel codes out of 255; the 95th-percentile whole-frame change is zero or one code. A retains the legacy target beyond the ramp but changes more pixels than C. A wider ramp spreads the weakened limiting over more colours; the tested double width still fails the spatial bound.

## B — project toward the allowed red/blue boundary

B has no width and changes the whole positive-excess region, including colours that the old limiter had already settled. Much of that field loses some red and blue relative to green, appearing less violet and more neutral or greenish. Near the strongest old boundary it can instead add red and blue and reduce green, producing a local lavender change. Those two directions must not be described as a single global tint.

It changes 79,361–105,654 refined pixels over −4…−8°, roughly 46–61% of the image. The maximum is 5–9 channel codes and the whole-frame 95th percentile is 3–4 codes. At −8°, for example, its mean R/G/B changes are −0.481/+0.231/−0.789 codes. This is the broadest colour-policy change of the three. Its numerical spatial residual is the smallest tested, but still fails at 3.861 floating codes (integer maximum five).

## C — join the projection back to today's colour

C confines its departure from the old target to the transition and retains the existing red/blue-excess attenuation. Near the strong old boundary, red and blue can rise while green falls, slightly changing the edge toward pink/lavender. Elsewhere the changes are smaller and mixed; it should not be described as warming or cooling the whole image uniformly.

It changes 1,590–18,604 refined pixels over −4…−8°, roughly 0.9–10.8% of the frame. The maximum is 4–9 codes, but the whole-frame 95th percentile is zero or one. At −5°, C changes 15,882 pixels, compared with A's 48,881 and B's 105,654. The small footprint makes C the most conservative first colour comparison; it does not make the failed spatial criterion disappear.

## Sizes at the nominal comparison width

Each cell is **changed pixels / largest channel change / whole-frame p95 pixel change**. A/C use δ=0.1; B has no width. Main is zero throughout because it is the reference. Full preview/refined statistics, signed directions and per-channel percentiles are in [the numerical report](COMPARISON-RESULTS.md#full-frame-colour-changes-against-pinned-main) and [tc2.json](comparison/tc2.json).

| Sun | A | B | C |
| --- | --- | --- | --- |
| −4° | 43,409 / 5 / 1 | 96,586 / 6 / 4 | 9,358 / 5 / 1 |
| −5° | 48,881 / 9 / 1 | 105,654 / 9 / 4 | 15,882 / 9 / 1 |
| −6° | 37,696 / 8 / 1 | 85,085 / 9 / 3 | 8,837 / 8 / 1 |
| −7° | 39,165 / 8 / 1 | 80,921 / 8 / 3 | 18,604 / 8 / 1 |
| −8° | 5,176 / 4 / 0 | 79,361 / 5 / 3 | 1,590 / 4 / 0 |

All arms preserve the solar luminance by construction and the tested zero/non-solar/day/deep-night controls in encoded bytes. This does not guarantee identical perceived brightness after colour mapping or through the card glass. No human visibility or colour-acceptance verdict is inferred from these counts.

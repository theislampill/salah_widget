# R0022 compact lunar target epoch — implementation candidate

Refs #34. Base `8fb2ed0ed200161a5aedc33a7aa66d145c660c3f`.
Owner commission: 2026-12-01. Status: **PROPOSED; independent assessment and
browser/owner viewing remain outstanding.** This document grants no merge or
visual acceptance. The owner accepted the fixed look of `f090bf95`.

## Problem and authority

The native painted Moon target is a presentation input. Three producers sample
it, but the old publication guard compared only whether a slot existed. It
neither invalidated a displayed slotless result when geometry recovered nor
rejected a valid old target after a reset. Factor-history limiting treated the
symptom and introduced accumulated lag; it is not part of this repair.

One native-owned target record carries `{epoch, identity, generation,
establishedAtUtcMs, observedAtUtcMs, slot, needsWrite, reason}`. A slot carries the actual rounded SVG centre, its
accepted write/renewal UTC, and the origin of the continuous registration segment.
An absent slot is an ordinary record with an epoch, not a special admission
rule. Successful startup stages and commits the initial record synchronously;
the native writer takes custody of that same record at boot. No displayed-head
versus-native branch selects a different target for a capture.

Only the native producer changes this record. Target capture and QA read it without
changing target authority. `SalahNativeSkyHost.prepareMoonTarget()` is an explicit producer call,
used before numerical requests and on restoration. It uses the existing native
geometry freshness test, writes when geometry is due or a failed write needs retry, otherwise
renews a valid retained SVG transform. Preparation selects the geometry-only
writer path: it makes no material request. Ordinary presentation continues to
request current material. Restoration retains exactly one Moon request after
prayer publication. A failed/missing write cannot certify a
new target. The transform parser accepts the complete production transform
grammar and rejects unmodelled extra transforms.

## Rule and alternatives

The factor remains `1 - smoothstep((d - 8) / 32)`, on the physical projected
Moon and the captured presented target at the job UTC. The physical compact
partition and its pre-nonlinear subtraction do not change.

**Decision: retain the 0.025 logical px per accepted-second target slew.**
Without it the original latitude-80 3 px hour-angle wrap adds a factor step
of 0.1402130127 and seven codes in real held-geometry V5/sky output; main's
held-geometry control changes zero codes. Ordinary 0.1 px rounding alone adds
at most one code in the measured witness, but does not justify reintroducing
the larger wrap artifact. These are numerical fixtures, not browser judgments.

**Decision: remove the two-accepted-minute snap.** Elapsed time does not identify
a discontinuity: uninterrupted 1800x playback can cross it in a 70 ms frame.
Same-scene forward writes continue from the current registration point at any
gap. Scene/clock-anchor or generation reset, backwards accepted time, slot
loss/recovery and an explicit hidden/page lifecycle boundary establish a new
epoch and snap when a slot is next established. A long forward wall-clock jump
without an explicit reset continues the presentation segment; it is not
silently reclassified by a duration threshold. Physical Moon movement remains
an independent input to the law.

Direct use of the painted centre would remove interpolation state but fails
the original wrap requirement. Keeping the elapsed-gap snap with an epoch
would fix stale admission while preserving an unnecessary timing boundary.
Neither alternative is selected.

## Epoch transitions and fences

States of this one machine: absent; established and settled; established and
slewing. Reset/loss is a transition to absent. The epoch increases on first
establishment, renewal after absence/invalid authority, every explicit reset,
and loss of a previously established slot. The producer records its last accepted
UTC in this same record; a backwards observation starts a new epoch even within
a minute, while captures/QA do not advance that watermark. Repeated observation of the same
absence is idempotent. Ordinary forward geometry writes and progress within a
slew do not increase it. Epochs never decrease or reuse an earlier value.

Every native snapshot supplies `moonTargetEpoch`, even when slotless or using
the diagnostic bypass. `nativeJob()` copies it to `job.native.moonTargetEpoch`.
The sole target admission predicate is epoch equality. Old manual numerical
fixtures without an epoch use epoch zero; production always supplies it.

Scene/age/visibility retention remains separate from target admission. Old
pixels may remain while the replacement is scheduled or pending; their original
scene and 30-second age fences still apply. They cannot be numerically reused
or re-published for a newer target epoch. Refined scheduling, preview reuse,
pending decode and final publication all apply the same equality rule.
Successful same-frame recomposition restores the lifecycle scheduling memo;
failed composition retracts its candidate. A failure thrown before host
composition also retracts the lifecycle's tentative accepted record.

Restoration prepares native geometry before consumers capture: native visible
and pageshow paths do so before releasing pause, and explicit request/update
entrypoints call the producer before capturing. Final epoch checks remain
mandatory, including after fallible Moon composition. Listener order cannot
grant an old epoch permission to publish.

QA reports the committed displayed frame's factor, UTC and epoch. Its target age
is elapsed accepted time since that slot receipt was written or renewed, not
a separate physical-source age or a claim that the SVG was repainted then. It does not
substitute a pending or newly computed record while old pixels are retained.

## Numerical claims

For the same physical Moon/camera, painted centre p, presented target q and
fresh current-time cold centre c:

`|F(q)-F(c)| <= (1.5/32) * (|q-p| + |p-c|)`.

The second term includes the native minute-held geometry and is not generally
zero. Within a continuous target epoch, a geometry write holds q fixed, so its
factor-only output is identical at that instant. Declared reset writes are
excluded. Neither this result nor the slew-speed bound is a per-publication
RGB-code bound: physical motion, native geometry, catalogue, exposure and
material presentation can change between publications.

All 24 fixed scene/tier comparisons must remain byte-identical to f090bf95.
Playback comparisons must name their sampled window, pixel population, DPR,
cadence and comparison head. Separate factor-only changes from whole-scene
changes and separate any alpha-255 limb sample from interior samples. Do not
state a universal one-code playback bound; the wrap's transient target lag is
a known counterexample. Browser visual acceptance remains separate.

## Required evidence

- Original three-round reproductions, with historical failing controls.
- Behavioral epoch admission, reuse and restoration mutants, not text checks.
- Actual-host ordinary-composition retraction deletion killed by a test.
- Deterministic randomized producer/consumer interleavings and convergence
  after the final disruption; no newly committed stale-epoch frame.
- 24 fixed identities, true cold/playback bounds, wrap/rounding/reset pixels,
  and remeasured preview21s/refined4s tables against main and f090bf95.
- Registered suites, fresh census, authored ownership and two native builds,
  the second writing nothing. LF source and unchanged scientific/material data.

Browser-only: actual CSS easing, device backing-store sampling, event timing,
full-card layering, full terrain refinement, human motion and visual acceptance.

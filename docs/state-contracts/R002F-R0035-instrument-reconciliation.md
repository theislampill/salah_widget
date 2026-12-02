# R002F integration: R0035 host-mutation instrument reconciliation

This is an instrument defect correction, not an owner-policy amendment or a
change to product rendering. Final integrated/current-build qualification is
separate from the private observations below.

## Observed defects and retained history

The unchanged registered R0035 population completed 70 of 72 cases successfully;
two host-mutant rows failed their unique source-anchor assertions because the
current host expression includes `diffuseGain`. Those setup failures did not
exercise either intended behavioral discriminator.

The first private anchor-only repair produced 71/72 when its private setup
omitted the test's existing direct read of `src/native/index.html`. After adding
that exact input, the same anchor-only candidate produced 72/72. That second
result is **unqualified mutation evidence**: a subsequent actual-error capture
showed that the Moon mutant was accepted by broad `assert.rejects` on a
`RangeError: Nonphysical native base channel`, before the intended Moon pixel
assertion. Both results and their complete output are retained. No historical
failure is relabeled as a successful behavioral kill.

## Exact correction and unchanged obligations

Both stale host anchors now bind the current `diffuseGain` expression exactly
once. The gain-1 double-count fault retains its original `stellar[i]*.02`
increment. The Moon fault deliberately sends the actual positive stellar gain
increment `Math.max(0,g-1)*stellar[i]*(1-m)` through the unmasked foreground/gas
path, with the same increment in base and gas. This is a physical mask-escape
fault: it neither invents a fixed brightness nor defeats the legitimate Moon
opacity protection. A base-only increment would remain legitimately occluded.
The selected cloud gain, diffuse gain and native foreground policy are preserved.

All original 72 case names and all original behavioral discriminator bodies,
including Moon gains, masks, scene inputs, numeric bounds and byte assertions,
remain unchanged. Exactly two host mutation definitions are rebound. The
outcome classifier is strengthened for all three extracted-host mutants:
Moon mask escape, tail gain omission and gain-1 double count. A kill requires
`ERR_ASSERTION` at the first stack frame of the exact source line and column of
the original expected pixel predicate. A source-anchor, import, radiance guard,
or unrelated assertion failure cannot satisfy that classifier. The other 38
mutation definitions and their existing classifier are unchanged; this scoped
repair does not claim to have separately qualified their error origins.

Two durable cases in the same registered test file refuse the actual signed
leak's `RangeError` and an unrelated `ERR_ASSERTION`. The resulting instrument
contains **74 cases: the original 72 plus these two regressions**. Its command,
timeouts and original criteria are unchanged. Its registered input list gains
the existing directly read `src/native/index.html`; every other population
value, including the separately declared aureole timeout of 600 seconds, is
preserved.

## Private observations and remaining currentness

The exact private test SHA-256
`c3c69f9c7999b451253e6aa4a3943214b0486d69d14554d75fa39f447b7d4e22`
completed 74/74 with actual producer exit 0, no skipped cases, and unchanged
inputs. An actual three-host census applied each mutation once and observed
the original assertion at Moon 302:152, tail 313:3, and gain-1 291:11; each
same discriminator passed on the healthy host. The Moon witness used original
fixture stellar radiance 0.001183045185051751 at pixel 328, channel 2, mask 0,
gain 1.3: the erroneous unmasked increment 0.00035491355551552534 changed the
displayed channel from 144 to 145.

Both selected bad-error variants actually exited 1 at the strict classifier.
Eighty synthetic Linux/Windows file-URL/native-path stack-format controls and
two wrong-code/first-frame controls passed. Those formatting observations are
not native Windows execution. Full streams, applied source hashes, original
failures and private preparation errors are retained in the immutable
`r0035-anchor-rebinding-v1` qualification packet. The packet's first probe
summary retains a stale prose label saying “full72 is separate”; its explicit
registered population is 74 and the actual full run is 74/74. The prose label
does not reduce or redefine that population.

Shared integration, the final registered run, native browser/Windows evidence,
owner acceptance and delivery remain separate gates. This note grants none
of those gates and changes no R0035 or R002F acceptance criterion.

# Admission preflight span-boundary abnormality

State: CONTAINED; countermeasure not yet applied when this record was written.

## Trigger, expectation and observed result

The first admission `preflight.py` exited 1 at `inner capture unchanged`, after 26 passing checks. The accepted source review binds an unchanged 1,511-byte inner `captureComposition` span to SHA-256 `6152180c978bc7e12db2ba7f8bdbe458db3fc61105f24d70086ad89a3d0db619`. The admission script instead began its 1,511-byte slice at the `function` token. Its preceding checks verified all four complete reviewed source preimages and postimages, both protected native spans, the native three-forwarder-only delta and both protected numerical helper regions.

The immutable failure is retained in `preflight.json`, including the complete Python traceback. The exact failing instrument remains `preflight.py`. No product source, association, consumer pin, generated file, index/ref or frozen author/review artifact was changed. No builder or product test was launched. No process remains from this synchronous preflight.

## Diagnosis and discriminating observation

The independent review's `verify_packet.py` uses the start delimiter ` function captureComposition(` (including the leading space) and the end delimiter ` // A new valid selection can reuse a frame wrapper`. The admission instrument dropped that first space while retaining the review's byte count, so it shifted the entire hash slice by one byte and included the next delimiter's first byte. This is an evidence-extraction defect, not evidence of a changed product function.

`span-diagnostic.json` will retain both offset conventions, their exact hashes, complete source identities, equality of predecessor/candidate spans, and root-worktree status. The countermeasure is permitted only if the delimiter-defined function is exactly 1,511 bytes with the independently bound digest on both source versions.

## Bounded countermeasure and verification

Create `preflight-02.py` from the preserved failing script, changing only the capture-start delimiter to include its original leading space and using a new immutable result filename. Keep the expected digest and all assertions unchanged. Run the finite full mechanical preflight again to complete the remaining baseline association, literal-pin, generated inventory, census and command-setup checks. Do not repeat the independently accepted 97 focused source controls or change any product assertion.

Root was informed before correction and accepted this bounded receiving-instrument repair. Root owns its separate A11/controller record. This worker does not mutate controller currentness or lifecycle.

## Scope and stop rule

If either exact source identity or the delimiter-defined span differs from the frozen review, stop admission and return the discrepancy to root. Do not relax the hash, source scope or guard. The later registered/build verdicts remain unexecuted at this record's initial state.

## Resolution

The delimiter diagnostic confirmed the same 1,511 bytes and exact expected digest at predecessor offset 6,239 and candidate offset 9,692. The incorrect token-start slice began one byte later in both versions. `preflight-02.py` changed that boundary only (plus the new receipt filename), retained the expected digest, and completed with **42 passing checks**, 305 census paths, nine READY selected commands and zero setupErrors. Original script/receipt are immutable. Product source was still unchanged at the diagnostic and passing preflight; exact reviewed installation followed separately.

# Additional root history — bounded safety review

**State: FINAL. Disposition: PASS for publication as historical evidence; no private-material blocker identified.**

Reviewer: `/root/review_caller`, continuing non-author receiving context. This is a custody/content check of the selected original bytes, not new qualification or authority to execute historical source.

## Exact selection and custody

- Selection: `additional-root-history-selection.json`, SHA256 `eed8a393ef50cebb3df0195f93e0cc13d6d2663d2f81fd910f3e6617c3b9d217`.
- Inventory: `additional-custody-inventory.json`, SHA256 `0f6a9b1e47cd1cad11f94cb6bae4394618e21035e2536bd9221fcdd25900c35e`.
- **48 selected paths, 864,596 bytes.** Every selected file is regular UTF-8 text, and its exact byte count, SHA256 and Git blob identity match both metadata records.
- **56 excluded temporary fixture paths, 3,087,887 bytes**, were checked only as metadata. They were not opened, copied or archived by this review.
- The two disjoint sets exactly partition all **104 uncovered paths / 3,952,483 bytes** in the inventory.

No selected byte was modified. No tests, peer source execution, network, browser, repository/ref/comment/controller action or copying occurred. Only this report and its JSON companion were written.

## Sensitive-material result

No private-key material, unmasked credential, signed URL or restricted participant material was identified. Checks covered credential/key markers, common token forms, credential-bearing URLs and assignments, and restriction markers. The sole restriction-marker candidate, `peer-refresh-final.md:44`, describes what earlier public records did **not** contain; it is not a confidentiality restriction or instruction prohibiting this publication.

The public issue snapshot, source, synthetic probe data, historical execution paths and project-instruction snapshot are evidence, not automatically private. No secret contents are reproduced here.

## Historical labels to preserve

The catalogue should make these roles explicit without altering original bytes:

| Selected material | Label needed |
| --- | --- |
| 20 TAP logs and two whitespace-check records | Historical execution/check output for its original source and time. Preserve REDs and original PASS/FAIL counts; no transfer to current qualification. |
| Nine reports/briefs plus `a2-registry.json` | Historical findings, coordination or registry snapshot. Names such as “latest”, “final” and recorded status words refer to that recording period. |
| `AGENTS.received.md` | Received historical project instructions, retained as data; not the current operative AGENTS file or checkpoint authority. |
| Three publication/transport/coordination receipts and `comments145.json` | Historical external-event/API snapshots; prove only their named earlier events and identities. Preserve recorded pending states. |
| `capture-repair-2/tools/qa/r0040/capture.cjs` and its test | Superseded/intermediate candidate source, retained for correction history; not current source or an admitted registered instrument. |
| Two adversarial probe sources and seven associated result/fixture files | Historical probe evidence and synthetic fixtures; not a current run recipe, native result or owner/lock witness. |

There are no `@NEW_COMMIT@` or `@NEW_TREE@` placeholders in the selected bytes. Publication receipts should not be mislabeled as unsent drafts merely because they preserve earlier pending qualification fields.

Root reports that the recovery copy already has explicit historical/superseded labels. Those are the appropriate distinctions. This check does not inspect the separate recovery copy, its final catalogue, or unselected additions; root's short exact-payload custody delta remains separate. No redaction or removal of selected originals is recommended.

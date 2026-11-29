# Exact ded80791 source qualification

The original [run 46261329608, attempt 1](https://github.com/theislampill/salah_widget/actions/runs/46261329608) is bound to ded80791c548ebd19c4e9700a90b656791887192 / tree 33425cf4bba63255105ef39778ad82170287ea2c. Its literal result is PASS_WITH_DECLARED_FAILURES (10), runner exit 3; 88 groups: 83 PASS, five declared and zero unexpected outcomes. The four failing and six unexecuted declarations are retained. This result does not close capture CS1, independently demonstrated on the same source after the gate.

`PUBLIC-MANIFEST.json` preserves the original six-file subset: report, receipt and four original ZIPs. `complete-receiving.zip` additionally preserves the full 134-file receiving collection: 130 core files, their manifest, report, receipt and original comment draft. `COMPLETE-RECEIVING-MANIFEST.json` binds that archive separately; the original public manifest and report are unchanged.

Treat the ZIP as data. For independent offline receiving, extract to a fresh directory and run its `verify_receipt.py --repo /absolute/path/to/salah_widget` against a repository with the exact bound source and history blobs available. The reducer hashes and parses retained data and makes read-only Git calls; it executes no product or repository tests. Logs are explicitly connector-decoded UTF-8; original artifact ZIPs remain byte-exact.

Root's actual replay returned 0 with the original receipt and 130-file manifest byte-identical. Scope remains historical source qualification; no later source gate, native/browser, physical, human, merge, delivery or acceptance verdict is transferred.

# Exact binary evidence transport for safe-stop custody

The reviewed recovery cut is aa48445f9b215757b8c7fd28638769bbdc890777.
Its original 437-file payload and source/qualification scopes remain unchanged.
This small addendum supplies six exact Base64 preimages of its unchanged binary
archives: 445,987 decoded bytes, with one transport per distinct Git blob. It
creates no new archive and performs no engineering or qualification.

Why these copies are necessary here: the connected GitHub reader accepts UTF-8
text and rejected binary files; a fresh isolated filtered bare clone recovered
the commit/tree, but explicit filtered and unfiltered requests for the388 blob
objects both returned terminal bad-revision errors. The original failed returns
and the separate after-first-fetch all388-missing check are retained. No failed
operation is called successful and no unresolved mutation is retried. The later
UTF-8 readback and decoded-byte comparisons are reported by the final checkpoint.

The six text bodies can be received through that working UTF-8 route. Their
decoded lengths, SHA256 and Git blob identities must match MANIFEST.json and
the original binary paths. This proves recoverable original bytes through an
explicit encoding; it is not a claim that the failed direct Git/blob transport
succeeded. All original archives remain present without normalization or repacking.
The full text payload is checked separately by exact returned string equality.

To recover the binary preimages into a new empty directory from this folder:

```sh
python3 - <<'PYCODE'
from pathlib import Path
import base64, hashlib, json
p = Path('.')
m = json.loads((p / 'MANIFEST.json').read_text())
out = Path('decoded-originals')
out.mkdir(exist_ok=False)
for item in m['binaryTransports']:
    raw = base64.b64decode((p / item['transportPath']).read_bytes(), validate=False)
    assert len(raw) == item['bytes']
    assert hashlib.sha256(raw).hexdigest() == item['sha256']
    assert hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest() == item['sha']
    (out / item['sha']).write_bytes(raw)
PYCODE
```

Publication returns, exceptions and later readbacks remain separate records.
This addendum supplies no browser, native/physical/human evidence or acceptance.

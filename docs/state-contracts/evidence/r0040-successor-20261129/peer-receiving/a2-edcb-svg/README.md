# Published A2 edcb receiving subset

This subset retains the complete receiver report, independent standard-library
reducer, its original reduction and root replay receipt. The original receiving
manifest inventories the larger local packet; PUBLIC-MANIFEST.json inventories
only this published subset. Their scopes are distinct.

The exact 5,040,751-byte source archive remains at its original public location:
https://github.com/theislampill/salah_widget/blob/edcbfec0b6d077f376367290a044f257f2688871/docs/state-contracts/evidence/R002F-A2-successor-svg-image/svg-image-source-reviews-and-outcome.tar.gz

Archive SHA-256: 87dd4980536832aa4e2a1b8ab8b3ba9bdb404d9cfd4139fbdf912c9bd714e0c2.
For offline reproduction, place those exact bytes beside the reducer under the
same archive basename and run `python -B reduce_received_svg.py`. The public
publication manifest is already retained at its required relative path. The
reducer writes the deterministic independent-reduction.json; preserve the old
receipt before replay and require exact equality. It reads retained bytes only,
executes no peer program, and supplies no production decoder/recorder owner.

All seven default small-blur paths remain identical before and after masking.
Diagnostic/impulse effects, expired source authority, qualification:false and
historical descriptor limitations retain their separate scope. The archive is
linked rather than duplicated; full original transport logs remain in the
received local packet and are described in the complete report.

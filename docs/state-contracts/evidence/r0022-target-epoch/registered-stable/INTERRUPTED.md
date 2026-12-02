# Provisional failed run, interrupted after diagnosis

The native-test-glob command completed with FAIL: 1580 tests, 1477 pass,
99 fail, four declared TODOs. Its original log and runner record are retained.
The next three commands completed: r0008-timezone 37/37, r0017-transport
32/32, r001d-diagnostics 21/21. The invocation was then interrupted during
real-sky-mjs to repair two extracted VM owner bindings and materialize
unchanged committed fixtures omitted by the sparse checkout.

The loopback fetch failure was also reproduced unchanged on exact 8fb2ed0e
and traced to Node's pre-bootstrap environment proxy. See verification's
loopback receipts for the isolated control and explicit final invocation.

This directory is not final qualification evidence. Disposable test temporary
directories were removed after interruption; test logs and results are retained.

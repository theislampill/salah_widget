### v1: `PASS`

- `verify_v1.py --negative-control`: exit 0 - PASS: frozen V1 payload and anchored manifest; PASS: disposable tamper rejected: Frozen payload changed or missing: v1/index.html
- `verify_v1.py --check-pages`: exit 0 - PASS: frozen V1 payload and anchored manifest; PASS: plain static V1 files; reviewed Jekyll configuration _config.yml e11bdd3d0dbe981f1ae6de2537e4353421dbc2e4b79f051e59242f1d01506a24; inclusion preflight only; deployment not checked

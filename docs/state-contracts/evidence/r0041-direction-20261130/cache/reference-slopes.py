#!/usr/bin/env python3
"""Sample the independent analytic model at the VM's exact 250 ms instants.

The source model is a contemporaneous research artifact in ../astronomy; this
does not read a pre-existing direction-study result. It supplies direction and
taper for all experimental rows and also the geometry fraction for the explicitly
labelled coherent-fraction rows; mixed-source rows retain the native fraction.
"""
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / 'astronomy/independent_series.py'
source_bytes = SOURCE.read_bytes()
spec = importlib.util.spec_from_file_location('cache_reference_series', SOURCE)
model = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = model
spec.loader.exec_module(model)

windows = []
for iso in ('2026-02-01T20:30:37Z', '2026-02-01T22:30:00Z',
            '2026-11-18T16:30:00Z'):
    jd0 = model.jd_from_iso(iso)
    jets = [model.illumination(jd0 + i * 0.25 / 86400)
            for i in range(7561)]
    rows = [j.d for j in jets]
    windows.append(dict(startISO=iso, stepMs=250, minutes=30,
                        forecastExtensionSeconds=90,
                        derivativePerDay=rows,
                        fraction=[j.v for j in jets]))
    print(f'{iso}: {len(rows)} exact-instant analytic slope evaluations', flush=True)

assert SOURCE.read_bytes() == source_bytes, 'Reference source changed while sampling'
(HERE / 'reference-slopes.json').write_text(json.dumps(dict(
    model='Independent Meeus47+full-VSOP87D geometric geocentric fraction',
    scriptSHA256=hashlib.sha256(source_bytes).hexdigest(),
    purpose='Direction/taper signal for experimental rows; geometry fraction only for explicitly labelled coherent-fraction rows',
    windows=windows), separators=(',', ':')) + '\n')

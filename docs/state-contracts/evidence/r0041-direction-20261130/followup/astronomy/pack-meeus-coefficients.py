#!/usr/bin/env python3
"""Research recovery: losslessly pack the unchanged independent coefficients."""
from pathlib import Path
import base64, hashlib, json, struct, sys, gzip, zlib

HERE=Path(__file__).resolve().parent
SOURCE=HERE.parent.parent/'astronomy'
sys.dont_write_bytecode=True
sys.path.insert(0,str(SOURCE))
import independent_series as series

lr=[x for row in series.LUNAR_LR for x in row]
b=[x for row in series.LUNAR_B for x in row]
groups=[[coordinate,power,len(terms)] for coordinate,power,terms in series.VSOP]
earth=[float(x) for _,_,terms in series.VSOP for row in terms for x in row]
raw=struct.pack('<'+'i'*len(lr),*lr)+struct.pack('<'+'i'*len(b),*b)+struct.pack('<'+'d'*len(earth),*earth)
digest=hashlib.sha256(raw).hexdigest()
expected='a69844e643784555373ee03f58bb6061180a1d4f3366b278ee14d980e8a967fa'
assert digest==expected,(digest,expected)
encoded=base64.b64encode(raw).decode('ascii')
module=("// Research only: exact retained Meeus lunar / full VSOP87D Earth coefficients.\n"
        "// Packed little-endian: 60x6 int32 LR, 60x5 int32 B, then 2425x3 float64.\n"
        "export const COEFFICIENT_BYTES=60840;\n"
        "export const VSOP_GROUPS="+json.dumps(groups,separators=(',',':'))+";\n"
        "export const COEFFICIENT_BASE64='"+encoded+"';\n")
(HERE/'meeus-coefficients.bin').write_bytes(raw)
(HERE/'meeus-coefficients.mjs').write_text(module)
manifest=dict(scope='Research only; regenerated from unchanged independent input after workspace loss',
    sourceHashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (SOURCE/'independent_series.py',SOURCE/'VSOP87D.ear')},
    lunarRows=[60,60],earthTerms=2425,lunarCoefficientBytes=2640,earthCoefficientBytes=58200,
    decodedCoefficientBytes=len(raw),base64Characters=len(encoded),coefficientBinarySha256=digest,
    matchesPriorCoefficientBinary=True,groups=groups,coefficientModuleRawBytes=len(module.encode()),
    coefficientModuleGzipBytes=len(gzip.compress(module.encode(),compresslevel=9,mtime=0)),
    gzipEngine={'python':sys.version,'zlib':zlib.ZLIB_RUNTIME_VERSION,'level':9})
(HERE/'meeus-coefficients-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps(manifest,indent=2))

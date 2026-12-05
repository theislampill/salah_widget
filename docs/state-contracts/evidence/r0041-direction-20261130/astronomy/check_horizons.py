#!/usr/bin/env python3
"""Independent DE441 geometric-vector calibration of own series extrema.

This is a cross-check, not the astronomical-series implementation. It reads
series_results.json produced without Horizons, asks JPL for simultaneous
geocentric position/velocity vectors, and computes k and k' independently by
differentiating the normalized Moon-to-Earth/Moon-to-Sun vector dot product.
No apparent observer-table illumination or published phase time is used.

Responses are cached verbatim, and request URLs and response hashes retained.
Run after independent_series.py. An internet connection is needed only for
uncached responses. The JPL requests are serial, never concurrent.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import urllib.parse
import urllib.request

import numpy as np

from independent_series import HERE, DAY_SECONDS, jd_from_iso, iso_from_jd


def fetch_vectors(body, times, label, requests):
    # Keep GET URLs short; this environment's gateway rejects longer TLISTs.
    # This changes transport only. Requests and raw responses remain retained.
    if len(times)>18:
        return np.concatenate([fetch_vectors(body,times[i:i+18],f'{label}_{i//18:02}',requests)
                               for i in range(0,len(times),18)])
    params=dict(format='text',COMMAND=f"'{body}'",OBJ_DATA="'NO'",
                MAKE_EPHEM="'YES'",EPHEM_TYPE="'VECTORS'",CENTER="'500@399'",
                TLIST=','.join(f"'{t:.12f}'" for t in times),
                TLIST_TYPE="'JD'",TIME_TYPE="'UT'",REF_SYSTEM="'ICRF'",
                REF_PLANE="'FRAME'",VEC_CORR="'NONE'",OUT_UNITS="'KM-D'",
                VEC_TABLE="'2'",CSV_FORMAT="'YES'",TIME_DIGITS="'FRACSEC'")
    url='https://ssd.jpl.nasa.gov/api/horizons.api?'+urllib.parse.urlencode(params)
    path=HERE/f'horizons_{body}_{label}.txt'
    if path.exists():
        data=path.read_bytes()
    else:
        with urllib.request.urlopen(url,timeout=45) as response:
            data=response.read()
        path.write_bytes(data)
    text=data.decode()
    if '$$SOE' not in text or '$$EOE' not in text:
        raise RuntimeError(f'Horizons did not return vectors: {path}')
    if '{source: DE441}' not in text or 'GEOMETRIC cartesian states' not in text:
        raise RuntimeError('Unexpected ephemeris source or correction convention')
    rows=[]
    for line in text.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines():
        pieces=line.split(',')
        rows.append([float(pieces[0])]+[float(s) for s in pieces[2:8]])
    if len(rows)!=len(times):
        raise RuntimeError(f'Expected {len(times)} vector rows, got {len(rows)}')
    rows=np.array(rows)
    # Horizons may sort input TLIST; pair rows by timestamp rather than order.
    result=[]
    for t in times:
        row=rows[np.argmin(np.abs(rows[:,0]-t))]
        if abs(row[0]-t)>1e-8:
            raise RuntimeError('Returned timestamp does not match requested time')
        result.append(row[1:])
    requests.append(dict(body=body,label=label,url=url,parameters=params,
                         response_file=path.name,response_sha256=hashlib.sha256(data).hexdigest(),
                         rows=len(rows)))
    return np.array(result)


def geometric_fraction_rate(moon, sun):
    # a and b point away from the Moon toward the Earth and Sun, respectively.
    # This is deliberately a different expression from the series evaluator.
    a,ad=-moon[:3],-moon[3:]
    b,bd=sun[:3]-moon[:3],sun[3:]-moon[3:]
    aa,bb=float(a@a),float(b@b)
    denom=(aa*bb)**0.5
    c=float(a@b)/denom
    cd=float(ad@b+a@bd)/denom-c*(float(a@ad)/aa+float(b@bd)/bb)
    return (1+c)/2,cd/2


def main():
    own=json.loads((HERE/'series_results.json').read_text())
    roots=own['extrema']
    offsets=np.array([-120.,0.,120.])
    witness_text=list(own['witnesses'])
    times=[r['jd_utc']+off/DAY_SECONDS for r in roots for off in offsets]
    times += [jd_from_iso(t) for t in witness_text]
    requests=[]
    m=fetch_vectors('301',times,'initial',requests)
    s=fetch_vectors('10',times,'initial',requests)
    values=[geometric_fraction_rate(a,b) for a,b in zip(m,s)]
    centers=[]
    for i,r in enumerate(roots):
        rates=np.array([values[3*i+j][1] for j in range(3)])
        if rates[0]*rates[2]>=0:
            raise RuntimeError('Initial +/-120s vectors did not bracket a turn')
        coefficients=np.polynomial.polynomial.polyfit(offsets,rates,2)
        candidates=np.polynomial.polynomial.polyroots(coefficients)
        shift=min([float(v.real) for v in candidates if abs(v.imag)<1e-6],key=abs)
        if abs(shift)>120:
            raise RuntimeError('Root interpolation escaped initial bracket')
        centers.append(r['jd_utc']+shift/DAY_SECONDS)
    # Two genuinely queried signs at each endpoint establish a narrow bracket
    # of the DE441 function, independent of the interpolation used to find it.
    halfwidth_seconds=0.05
    refined=[t+off/DAY_SECONDS for t in centers
             for off in (-halfwidth_seconds,0,halfwidth_seconds)]
    rm=fetch_vectors('301',refined,'refined',requests)
    rs=fetch_vectors('10',refined,'refined',requests)
    rv=[geometric_fraction_rate(a,b) for a,b in zip(rm,rs)]
    result=dict(comparison='own published-series roots versus JPL DE441 geometric vectors',
                definition='simultaneous Moon-to-Earth and Moon-to-Sun phase angle',
                origin='500@399',reference_frame='ICRF',corrections='NONE',
                time_type='UT (UTC in 2026)',vector_units='km and km/day',
                interpolation='quadratic in analytic rate over own root +/-120s; requery +/-0.05s',
                extrema=[],witnesses={},requests=requests)
    for i,(r,t) in enumerate(zip(roots,centers)):
        left,center,right=rv[3*i:3*i+3]
        if left[1]*right[1]>=0:
            raise RuntimeError('Refined bracket did not retain opposite rate signs')
        secderiv=(right[1]-left[1])/(2*halfwidth_seconds/DAY_SECONDS)
        item=dict(type=r['type'],series_utc=r['utc'],horizons_utc=iso_from_jd(t),
                  series_jd_utc=r['jd_utc'],horizons_jd_utc=t,
                  series_minus_horizons_seconds=(r['jd_utc']-t)*DAY_SECONDS,
                  horizons_fraction=center[0],series_fraction=r['fraction'],
                  fraction_difference=r['fraction']-center[0],
                  horizons_rate_per_day=center[1],
                  horizons_second_per_day2_estimate=secderiv,
                  horizons_bracket_jd_utc=[refined[3*i],refined[3*i+2]],
                  horizons_bracket_utc=[iso_from_jd(refined[3*i]),iso_from_jd(refined[3*i+2])],
                  horizons_bracket_width_seconds=(refined[3*i+2]-refined[3*i])*DAY_SECONDS,
                  horizons_bracket_rates_per_day=[left[1],right[1]])
        result['extrema'].append(item)
    for i,text in enumerate(witness_text):
        k,rate=values[3*len(roots)+i]
        result['witnesses'][text]=dict(fraction=k,derivative_per_day=rate)
    errors=[r['series_minus_horizons_seconds'] for r in result['extrema']]
    result['max_absolute_time_difference_seconds']=max(abs(e) for e in errors)
    result['rms_time_difference_seconds']=float(np.sqrt(np.mean(np.square(errors))))
    result['max_absolute_fraction_difference']=max(abs(r['fraction_difference']) for r in result['extrema'])
    (HERE/'horizons_comparison.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='requests'},indent=2))


if __name__=='__main__':
    main()

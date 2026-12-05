#!/usr/bin/env python3
"""Independent research model: Meeus 47 lunar series + full VSOP87D Earth.

This file does not import or evaluate either salah_widget ephemeris. It evaluates
the printed lunar periodic series and the official IMCCE VSOP87 coefficients.
All derivatives are analytic, carried as second-order forward-mode jets.

Public API:
    illumination(jd_utc) -> Jet(value, derivative_per_day, second_per_day2)
    illumination_iso('2026-02-01T22:30:00Z') -> Jet
    lunar(jd_tt, geometric=True) -> longitude(rad), latitude(rad), range(km)
    earth(jd_tt) -> heliocentric longitude(rad), latitude(rad), range(au)

The main result is simultaneous geometric geocentric spherical-disk fraction;
light travel, aberration, observer displacement, eclipses, lunar topography and
photometric opposition effects are outside this definition. Meeus p.337 embeds
a constant -0.70 arcsecond lunar light-time term. The geometric=True default
undoes that constant in the final longitude (not the dynamical arguments).
The as-printed convention is available as geometric=False.

UTC -> TT is exactly +69.184 seconds for calendar 2026 (IERS Bulletin C 72).
TT is used in VSOP87; TDB-TT, <0.002 s, is immaterial at this model's accuracy.
See README.md for literature, error qualifications and reproduction commands.
"""

from __future__ import annotations

import argparse
import csv
from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import re

import numpy as np


DAY_SECONDS = 86400.0
TT_MINUS_UTC = 69.184
J2000 = 2451545.0
AU_KM = 149597870.700
DEG = math.pi / 180.0
HERE = Path(__file__).resolve().parent


@dataclass(frozen=True)
class Jet:
    """Value and first/second derivatives with respect to elapsed days."""

    v: float
    d: float = 0.0
    dd: float = 0.0

    @staticmethod
    def cast(x):
        return x if isinstance(x, Jet) else Jet(float(x))

    def __add__(self, other):
        b = self.cast(other)
        return Jet(self.v + b.v, self.d + b.d, self.dd + b.dd)

    __radd__ = __add__

    def __neg__(self):
        return Jet(-self.v, -self.d, -self.dd)

    def __sub__(self, other):
        return self + -self.cast(other)

    def __rsub__(self, other):
        return self.cast(other) + -self

    def __mul__(self, other):
        b = self.cast(other)
        return Jet(self.v*b.v,
                   self.d*b.v+self.v*b.d,
                   self.dd*b.v+2*self.d*b.d+self.v*b.dd)

    __rmul__ = __mul__

    def __pow__(self, p):
        if p == 0:
            return Jet(1.0)
        if p == 1:
            return self
        return Jet(self.v**p,
                   p*self.v**(p-1)*self.d,
                   p*(p-1)*self.v**(p-2)*self.d*self.d
                   +p*self.v**(p-1)*self.dd)

    def __truediv__(self, other):
        return self * self.cast(other)**-1

    def __rtruediv__(self, other):
        return self.cast(other) * self**-1


def sin(a):
    a = Jet.cast(a)
    s, c = math.sin(a.v), math.cos(a.v)
    return Jet(s, c*a.d, c*a.dd-s*a.d*a.d)


def cos(a):
    a = Jet.cast(a)
    s, c = math.sin(a.v), math.cos(a.v)
    return Jet(c, -s*a.d, -s*a.dd-c*a.d*a.d)


def polynomial(x, coefficients):
    """Horner evaluation; coefficients are ordered constant through highest."""
    y = Jet(0)
    for c in reversed(coefficients):
        y = y*x + c
    return y


# Meeus, Astronomical Algorithms, second edition (1998), Table 47.A,
# pp.339-340. Columns: D, M, M', F, longitude (microdegree), range (0.001km).
# These numeric coefficients were transcribed from the printed table and
# visually checked against its two pages. There are 60 rows, including zeros.
LUNAR_LR = (
    (0,0,1,0,6288774,-20905355),
    (2,0,-1,0,1274027,-3699111),
    (2,0,0,0,658314,-2955968),
    (0,0,2,0,213618,-569925),
    (0,1,0,0,-185116,48888),
    (0,0,0,2,-114332,-3149),
    (2,0,-2,0,58793,246158),
    (2,-1,-1,0,57066,-152138),
    (2,0,1,0,53322,-170733),
    (2,-1,0,0,45758,-204586),
    (0,1,-1,0,-40923,-129620),
    (1,0,0,0,-34720,108743),
    (0,1,1,0,-30383,104755),
    (2,0,0,-2,15327,10321),
    (0,0,1,2,-12528,0),
    (0,0,1,-2,10980,79661),
    (4,0,-1,0,10675,-34782),
    (0,0,3,0,10034,-23210),
    (4,0,-2,0,8548,-21636),
    (2,1,-1,0,-7888,24208),
    (2,1,0,0,-6766,30824),
    (1,0,-1,0,-5163,-8379),
    (1,1,0,0,4987,-16675),
    (2,-1,1,0,4036,-12831),
    (2,0,2,0,3994,-10445),
    (4,0,0,0,3861,-11650),
    (2,0,-3,0,3665,14403),
    (0,1,-2,0,-2689,-7003),
    (2,0,-1,2,-2602,0),
    (2,-1,-2,0,2390,10056),
    (1,0,1,0,-2348,6322),
    (2,-2,0,0,2236,-9884),
    (0,1,2,0,-2120,5751),
    (0,2,0,0,-2069,0),
    (2,-2,-1,0,2048,-4950),
    (2,0,1,-2,-1773,4130),
    (2,0,0,2,-1595,0),
    (4,-1,-1,0,1215,-3958),
    (0,0,2,2,-1110,0),
    (3,0,-1,0,-892,3258),
    (2,1,1,0,-810,2616),
    (4,-1,-2,0,759,-1897),
    (0,2,-1,0,-713,-2117),
    (2,2,-1,0,-700,2354),
    (2,1,-2,0,691,0),
    (2,-1,0,-2,596,0),
    (4,0,1,0,549,-1423),
    (0,0,4,0,537,-1117),
    (4,-1,0,0,520,-1571),
    (1,0,-2,0,-487,-1739),
    (2,1,0,-2,-399,0),
    (0,0,2,-2,-381,-4421),
    (1,1,1,0,351,0),
    (3,0,-2,0,-340,0),
    (4,0,-3,0,330,0),
    (2,-1,2,0,327,0),
    (0,2,1,0,-323,1165),
    (1,1,-1,0,299,0),
    (2,0,3,0,294,0),
    (2,0,-1,-2,0,8752),
)

# Meeus Table 47.B, p.341. Columns: D, M, M', F, latitude (microdegree).
LUNAR_B = (
    (0,0,0,1,5128122),
    (0,0,1,1,280602),
    (0,0,1,-1,277693),
    (2,0,0,-1,173237),
    (2,0,-1,1,55413),
    (2,0,-1,-1,46271),
    (2,0,0,1,32573),
    (0,0,2,1,17198),
    (2,0,1,-1,9266),
    (0,0,2,-1,8822),
    (2,-1,0,-1,8216),
    (2,0,-2,-1,4324),
    (2,0,1,1,4200),
    (2,1,0,-1,-3359),
    (2,-1,-1,1,2463),
    (2,-1,0,1,2211),
    (2,-1,-1,-1,2065),
    (0,1,-1,-1,-1870),
    (4,0,-1,-1,1828),
    (0,1,0,1,-1794),
    (0,0,0,3,-1749),
    (0,1,-1,1,-1565),
    (1,0,0,1,-1491),
    (0,1,1,1,-1475),
    (0,1,1,-1,-1410),
    (0,1,0,-1,-1344),
    (1,0,0,-1,-1335),
    (0,0,3,1,1107),
    (4,0,0,-1,1021),
    (4,0,-1,1,833),
    (0,0,1,-3,777),
    (4,0,-2,1,671),
    (2,0,0,-3,607),
    (2,0,2,-1,596),
    (2,-1,1,-1,491),
    (2,0,-2,1,-451),
    (0,0,3,-1,439),
    (2,0,2,1,422),
    (2,0,-3,-1,421),
    (2,1,-1,1,-366),
    (2,1,0,1,-351),
    (4,0,0,1,331),
    (2,-1,1,1,315),
    (2,-2,0,-1,302),
    (0,0,1,3,-283),
    (2,1,1,-1,-229),
    (1,1,0,-1,223),
    (1,1,0,1,223),
    (0,1,-2,-1,-220),
    (2,1,-1,-1,-220),
    (1,0,1,1,-185),
    (2,-1,-2,-1,181),
    (0,1,2,1,-177),
    (4,0,-2,-1,176),
    (4,-1,-1,-1,166),
    (1,0,1,-1,-164),
    (4,0,1,-1,132),
    (1,0,-1,-1,-119),
    (4,-1,0,-1,115),
    (2,-2,0,1,107),
)


def lunar(jd_tt, geometric=True):
    """Meeus 47.1-47.6 and tables 47.A/B, mean ecliptic/equinox of date."""
    t = Jet((float(jd_tt)-J2000)/36525.0, 1/36525.0)
    lp = polynomial(t, (218.3164477, 481267.88123421, -0.0015786,
                        1/538841, -1/65194000))*DEG
    d = polynomial(t, (297.8501921, 445267.1114034, -0.0018819,
                       1/545868, -1/113065000))*DEG
    m = polynomial(t, (357.5291092, 35999.0502909, -0.0001536,
                       1/24490000))*DEG
    mp = polynomial(t, (134.9633964, 477198.8675055, 0.0087414,
                        1/69699, -1/14712000))*DEG
    f = polynomial(t, (93.2720950, 483202.0175233, -0.0036539,
                       -1/3526000, 1/863310000))*DEG
    a1 = polynomial(t, (119.75, 131.849))*DEG
    a2 = polynomial(t, (53.09, 479264.290))*DEG
    a3 = polynomial(t, (313.45, 481266.484))*DEG
    e = polynomial(t, (1, -0.002516, -0.0000074))
    eccentricities = (Jet(1), e, e*e)
    args = (d,m,mp,f)
    sl = Jet(0)
    sr = Jet(0)
    sb = Jet(0)
    for a,b,c,d_,cl,cr in LUNAR_LR:
        argument = sum(n*q for n,q in zip((a,b,c,d_),args))
        scale = eccentricities[abs(b)]
        sl += cl*scale*sin(argument)
        sr += cr*scale*cos(argument)
    for a,b,c,d_,cb in LUNAR_B:
        argument = sum(n*q for n,q in zip((a,b,c,d_),args))
        sb += cb*eccentricities[abs(b)]*sin(argument)
    sl += 3958*sin(a1)+1962*sin(lp-f)+318*sin(a2)
    sb += (-2235*sin(lp)+382*sin(a3)+175*sin(a1-f)+175*sin(a1+f)
           +127*sin(lp-mp)-115*sin(lp+mp))
    longitude = lp + sl*(DEG/1e6)
    if geometric:
        longitude += 0.70*DEG/3600
    return longitude, sb*(DEG/1e6), 385000.56+sr/1000


def load_vsop(path=HERE/'VSOP87D.ear'):
    """Read original A*cos(B+C*tau) terms, without truncating any term."""
    groups = []
    current = None
    for line in Path(path).read_text().splitlines():
        if line.startswith(' VSOP87'):
            if current is not None:
                assert len(current[3]) == current[2]
                groups.append((current[0], current[1], np.array(current[3])))
            m = re.search(r'VARIABLE\s+(\d).*\*T\*\*(\d)\s+(\d+) TERMS', line)
            if not m:
                raise ValueError('Unrecognized VSOP87 header')
            current = [int(m[1])-1, int(m[2]), int(m[3]), []]
        elif line.strip():
            if current is None:
                raise ValueError('Coefficient before header')
            current[3].append([float(x) for x in line.split()[-3:]])
    assert current is not None and len(current[3]) == current[2]
    groups.append((current[0], current[1], np.array(current[3])))
    assert sum(len(a) for _,_,a in groups) == 2425
    return groups


VSOP = load_vsop()


def earth(jd_tt):
    """Full VSOP87D Earth's heliocentric L,B,R and derivatives per day."""
    tau = Jet((float(jd_tt)-J2000)/365250.0, 1/365250.0)
    coords = [Jet(0),Jet(0),Jet(0)]
    for coordinate,power,terms in VSOP:
        a,b,c = terms.T
        angle = b+c*tau.v
        ca, sa = np.cos(angle), np.sin(angle)
        omega = c/365250.0
        series = Jet(float(np.sum(a*ca)),
                     float(np.sum(-a*sa*omega)),
                     float(np.sum(-a*ca*omega*omega)))
        coords[coordinate] += tau**power * series
    return tuple(coords)


def geometry(jd_utc, geometric=True):
    """Return (k,c,x) jets; c is elongation cosine and x=Moon/Sun range."""
    jd_tt = float(jd_utc) + TT_MINUS_UTC/DAY_SECONDS
    ml,mb,mr = lunar(jd_tt, geometric=geometric)
    el,eb,er = earth(jd_tt)
    # Geocentric Sun is the negative of the heliocentric Earth vector.
    sl, sb, sr = el+math.pi, -eb, er*AU_KM
    c = sin(mb)*sin(sb)+cos(mb)*cos(sb)*cos(ml-sl)
    x = mr/sr
    h = 1+x*x-2*x*c
    k = (1+(x-c)/h**0.5)/2
    return k,c,x


def illumination(jd_utc, geometric=True):
    return geometry(jd_utc, geometric=geometric)[0]


def jd_from_iso(text):
    return datetime.fromisoformat(text.replace('Z','+00:00')).timestamp()/DAY_SECONDS+2440587.5


def iso_from_jd(jd, timespec='milliseconds'):
    return datetime.fromtimestamp((jd-2440587.5)*DAY_SECONDS, timezone.utc).isoformat(timespec=timespec).replace('+00:00','Z')


def illumination_iso(utc_text, geometric=True):
    return illumination(jd_from_iso(utc_text), geometric=geometric)


def root_bracket(fn, lo, hi, width_seconds=0.005):
    """Retain a sign-changing bisection bracket; return its endpoints."""
    flo, fhi = fn(lo),fn(hi)
    if not math.isfinite(flo+fhi) or flo*fhi >= 0:
        raise ValueError('Expected strict finite sign-changing bracket')
    while (hi-lo)*DAY_SECONDS > width_seconds:
        mid = (lo+hi)/2
        fm = fn(mid)
        if fm == 0:
            # Keep a true sign-changing bracket rather than claiming an exact
            # floating-point zero is the exact mathematical root.
            pad = max(width_seconds/DAY_SECONDS/4, math.ulp(mid)*2)
            lo2, hi2 = mid-pad,mid+pad
            if fn(lo2)*fn(hi2)<0:
                return lo2,hi2
        if flo*fm <= 0:
            hi, fhi = mid,fm
        else:
            lo,flo = mid,fm
    return lo,hi


def extrema(year=2026, step_hours=6.0, geometric=True):
    start = jd_from_iso(f'{year}-01-01T00:00:00Z')
    end = jd_from_iso(f'{year+1}-01-01T00:00:00Z')
    step = step_hours/24.0
    times = np.linspace(start,end,math.ceil((end-start)/step)+1)
    deriv = [illumination(t,geometric).d for t in times]
    roots=[]
    for a,b,fa,fb in zip(times[:-1],times[1:],deriv[:-1],deriv[1:]):
        if fa*fb<0:
            lo,hi = root_bracket(lambda t:illumination(t,geometric).d,a,b)
            t=(lo+hi)/2
            k=illumination(t,geometric)
            roots.append(dict(type='maximum' if k.dd<0 else 'minimum',
                              utc=iso_from_jd(t),jd_utc=t,fraction=k.v,
                              derivative_per_day=k.d,second_per_day2=k.dd,
                              bracket_utc=[iso_from_jd(lo),iso_from_jd(hi)],
                              bracket_width_seconds=(hi-lo)*DAY_SECONDS,
                              bracket_jd_utc=[lo,hi]))
    return roots


def verify():
    """Published examples plus independent central differences (not oracles)."""
    ml,mb,mr=lunar(2448724.5,geometric=False)
    example = dict(longitude_degrees=(ml.v/DEG)%360,
                   latitude_degrees=mb.v/DEG,distance_km=mr.v)
    # Meeus example 47.a, pp342-343, values rounded as in the printed book.
    assert abs(example['longitude_degrees']-133.162655)<1e-6
    assert abs(example['latitude_degrees']-(-3.229126))<1e-6
    assert abs(example['distance_km']-368409.7)<0.05
    official=json.loads((HERE/'vsop_earth_checkpoints.json').read_text())
    vsop_checks=[]
    for row in official['records']:
        got=earth(row['jd'])
        values=[got[0].v%(2*math.pi),got[1].v,got[2].v]
        errors=[v-e for v,e in zip(values,row['lbr'])]
        rate_errors=[v.d-e for v,e in zip(got,row['lbr_derivatives_per_day'])]
        # The authors print ten decimal places in vsop87.chk.
        assert max(abs(e) for e in errors+rate_errors)<5.1e-11
        vsop_checks.append(dict(jd=row['jd'],coordinate_errors=errors,
                                derivative_errors_per_day=rate_errors))
    jd=jd_from_iso('2026-02-01T22:30:00Z')
    j=illumination(jd)
    differences=[]
    for h in (0.01,0.001,0.0001):
        p,m=illumination(jd+h),illumination(jd-h)
        differences.append(dict(step_days=h,
                                first_central=(p.v-m.v)/(2*h),
                                first_error=(p.v-m.v)/(2*h)-j.d,
                                second_from_first=(p.d-m.d)/(2*h),
                                second_error=(p.d-m.d)/(2*h)-j.dd))
    # An algebraically different expression for the same derivative.
    k,c,x=geometry(jd)
    h=1+x.v*x.v-2*x.v*c.v
    hp=2*x.v*x.d-2*x.d*c.v-2*x.v*c.d
    n=x.d*(1-c.v*c.v)+(x.v*c.v-1)*c.d
    np_=x.dd*(1-c.v*c.v)-x.d*c.v*c.d+x.v*c.d*c.d+(x.v*c.v-1)*c.dd
    derivative=n/(2*h**1.5)
    second=(np_*h-1.5*n*hp)/(2*h**2.5)
    assert abs(derivative-k.d)<1e-17
    assert abs(second-k.dd)<1e-16
    return dict(meeus_example_47a=example,analytic_derivative=k.d,
                analytic_second=k.dd,central_difference_checks=differences,
                simplified_formula_derivative=derivative,
                simplified_formula_second=second,
                official_vsop87d_checkpoints=vsop_checks,
                lunar_table_rows=[len(LUNAR_LR),len(LUNAR_B)],
                vsop_term_count=sum(len(a) for _,_,a in VSOP),
                vsop_sha256=hashlib.sha256((HERE/'VSOP87D.ear').read_bytes()).hexdigest())


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--year',type=int,default=2026)
    parser.add_argument('--step-hours',type=float,default=6)
    parser.add_argument('--output',type=Path,default=HERE/'series_results.json')
    parser.add_argument('--grid-output',type=Path)
    parser.add_argument('--grid-step-minutes',type=float,default=60)
    args=parser.parse_args()
    result=dict(model='Meeus47+full-VSOP87D geometric geocentric',
                year=args.year,utc_to_tt_seconds=TT_MINUS_UTC,
                scan_step_hours=args.step_hours,verification=verify(),
                extrema=extrema(args.year,args.step_hours),witnesses={})
    for text in ('2026-02-01T20:30:37Z','2026-02-01T22:30:00Z',
                 '2026-02-01T23:13:00Z'):
        k=illumination_iso(text)
        result['witnesses'][text]=dict(fraction=k.v,
                                      derivative_per_day=k.d,
                                      second_per_day2=k.dd)
    args.output.write_text(json.dumps(result,indent=2)+'\n')
    if args.grid_output:
        start=jd_from_iso(f'{args.year}-01-01T00:00:00Z')
        count=round((jd_from_iso(f'{args.year+1}-01-01T00:00:00Z')-start)*1440/args.grid_step_minutes)
        with args.grid_output.open('w',newline='') as stream:
            writer=csv.writer(stream)
            writer.writerow(['utc','jd_utc','fraction','derivative_per_day','second_per_day2'])
            for i in range(count+1):
                t=start+i*args.grid_step_minutes/1440
                k=illumination(t)
                writer.writerow([iso_from_jd(t),t,k.v,k.d,k.dd])
    print(json.dumps(result,indent=2))


if __name__=='__main__':
    main()

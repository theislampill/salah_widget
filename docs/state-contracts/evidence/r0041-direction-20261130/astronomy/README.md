# Independent lunar illumination extrema, UTC 2026

## Result and scope

This research independently implements a published astronomical series. It
does not call either ephemeris bundled in `salah_widget`, SunCalc, an astronomy
package, or a phase-calendar service to obtain its primary results.

The implementation finds **25 extrema: 13 maxima and 12 minima** of simultaneous
geometric, geocentric illuminated fraction in UTC calendar 2026. Its February
maximum is **2026-02-01 22:32:09.043 UTC**. An independent DE441 geometric-vector
cross-check places the corresponding root inside **22:32:00.937–22:32:01.037 UTC**.
Thus both **20:30:37** and **22:30:00** on February 1 have increasing illuminated
fraction. **23:13 UTC is already after this maximum**.

The date February 1 is the interpretation of the request's February witness;
the supplied project contract has no literal February witness date. That
interpretation must not be represented as a quotation from the contract.

These are extrema of an ideal spherical Moon's geometric illuminated fraction,
seen from Earth's center. They are not times of maximum apparent brightness,
an Earth-surface observer's illuminated fraction, an eclipse light curve, or
the conventional ecliptic-longitude New/Full Moon phases. Eclipses are excluded
from the geometric definition even on dates when an eclipse occurs.

## Literature and data

1. **Jean Meeus, _Astronomical Algorithms_, second edition (Willmann-Bell,
   1998), chapter 47, pp.337–343**, equations 47.1–47.6 and complete tables
   47.A and 47.B: lunar longitude, latitude and Earth–Moon distance. The
   implementation contains all 60 longitude/range rows, all 60 latitude rows,
   eccentricity factors and nine additive longitude/latitude terms. The table
   pages and formulae were inspected visually in the printed scan at
   <https://auass.com/wp-content/uploads/2021/01/Astronomical-Algorithms.pdf>.
   Chapter 48, equations 48.1–48.2, supplies the illuminated-fraction geometry.
2. **M. Chapront-Touzé and J. Chapront, “The lunar ephemeris ELP 2000,”
   _Astronomy and Astrophysics_ 124, 50–62 (1983)**. This is the underlying lunar
   theory from which Meeus selects terms, not a claim that the full ELP theory
   is implemented here. Paper:
   <https://articles.adsabs.harvard.edu/pdf/1983A%26A...124...50C>.
3. **P. Bretagnon and G. Francou, “Planetary theories in rectangular and
   spherical variables. VSOP 87 solutions,” _Astronomy and Astrophysics_ 202,
   309–315 (1988)**. The solar calculation evaluates the **full VSOP87D Earth
   series, 2,425 terms**, from the authors' coefficient file:
   <https://ftp.imcce.fr/pub/ephem/planets/vsop87/VSOP87D.ear>.
   Archive and notice:
   <https://ftp.imcce.fr/pub/ephem/planets/vsop87/> and
   <https://ftp.imcce.fr/pub/ephem/planets/vsop87/vsop87.doc>.
   The retained `VSOP87D.ear` SHA-256 is
   `8b160c859136d467f2be7fc29efa8a9652e95516dfbde00e4c739d7ddc90ca91`.
   Download hashes and source locators are retained in `source_manifest.json`.
4. **IERS Bulletin C 72 (6 July 2026)** confirms UTC−TAI = −37 seconds and no
   leap second at the end of December 2026:
   <https://datacenter.iers.org/data/html/bulletinc-072.html>.
   The conversion used throughout the 2026 calculation is **TT = UTC + 69.184 s**.
5. **IAU 2012 Resolution B2** defines the astronomical unit as exactly
   149,597,870,700 metres:
   <https://www.iau.org/static/resolutions/IAU2012_English.pdf>.
6. **JPL Horizons API and manual**, for the independent numerical-ephemeris
   cross-check: <https://ssd-api.jpl.nasa.gov/doc/horizons.html> and
   <https://ssd.jpl.nasa.gov/horizons/manual.html>. The actual returned headers
   identify both the Moon and Earth/Sun source as **DE441**, with geometric
   Cartesian states and no corrections. The request and response records here
   are the evidence for that particular run.
7. **US Naval Observatory**, definitions and primary phases:
   <https://aa.usno.navy.mil/faq/moon_phases> and
   <https://aa.usno.navy.mil/calculated/moon/phases?date=2026-01-01&nump=50&submit=Get+Data>.
   The listed February Full Moon is 22:09 UT. Its definition is a longitude
   difference, so that tabulation is not used as the oracle for this calculation.

The VSOP notice specifies dynamical time TAI+32.184 s. TT is therefore the
implemented series argument. Differences between TT and the TDB argument used
internally by modern numerical ephemerides are millisecond scale; the direct
UTC Horizons comparison includes that convention difference in the residual.

## Geometry and derivative

Let `u_m` and `u_s` be unit vectors from the geocenter toward the Moon and Sun,
`c = u_m · u_s`, `Delta` the Earth–Moon distance, `R` the Earth–Sun distance,
and `x = Delta/R`. With `h = 1 + x*x - 2*x*c`, the phase-angle cosine and
illuminated fraction are

```text
cos(i) = (x-c)/sqrt(h)
f = (1+cos(i))/2
f' = [x'*(1-c*c) + (x*c-1)*c'] / [2*h^(3/2)].
```

The distance derivative is retained. Both lunar and solar latitude are retained
in `c`. The geocentric solar vector is the negative heliocentric Earth vector:
solar longitude = Earth longitude + pi, solar latitude = −Earth latitude.
Coordinates share the mean ecliptic and equinox of date. A common nutation or
equator rotation cannot change their dot product.

Every polynomial, sine, cosine, product, quotient and square root propagates its
value and first two derivatives by the chain rule in a `Jet`. VSOP terms are
evaluated as `tau^n * A*cos(B+C*tau)`, with `tau=(JD_TT−2451545)/365250`, and
their first and second derivatives are evaluated directly. Root finding uses
the resulting **analytic f'**, not a finite difference of rounded illumination.
The derivative and second derivative are also checked against independent
algebraic rearrangements; central differences are diagnostics only.

The root equation is not ecliptic longitude difference = 0 or pi. Lunar
latitude and its velocity affect `c'`. At the February series maximum the
lunar latitude is 2.276263 degrees and the Moon−Sun ecliptic-longitude
difference is 180.201646 degrees. Consequently a phase-calendar “Full Moon”
time is not an interchangeable definition of the maximum used here.

## Geometric versus as-printed lunar convention

Meeus explicitly says on p.337 that his mean lunar longitude contains a
constant −0.70 arcsecond light-time correction. For the principal simultaneous
geometric result this implementation adds 0.70 arcsecond to the final lunar
longitude. It does not apply solar aberration, nutation, or observer light time.
The `geometric=False` switch retains the printed lunar convention. That switch
shifts these 25 roots later by only **1.177–1.549 seconds**. It shifts February's
root from 22:32:09.043 to approximately 22:32:10.320 UTC. Neither convention
produces a maximum near 23:13 UTC. This is a small explicitly declared model
convention; it is not an exact physical light-propagation calculation.

## Numerical accuracy, model discrepancy and completeness

The error categories are deliberately separate:

* **Numerical localization in this series:** each root retains an opposite-sign
  bisection bracket narrower than 0.005 seconds. The 6-hour scan's brackets are
  0.002575 seconds wide. This is a floating-point numerical bracket, not a
  formal outward-rounded interval-arithmetic proof or an astronomical error bar.
* **Series verification:** Meeus example 47.a at JD(TT) 2448724.5 reproduces
  longitude 133.162654685 degrees, latitude −3.229126419 degrees and distance
  368409.684816 km, agreeing with the printed rounded result. The VSOP evaluator
  and its analytic first derivatives reproduce **all ten official VSOP87D Earth
  checkpoints** to the last printed decimal (absolute errors below 5.1e−11 in
  radians/au and radians/day or au/day).
* **Independent reference comparison:** every one of the 25 computed extrema
  was cross-checked using DE441 position and velocity vectors. Separate vector
  geometry differentiates the normalized Moon-to-Earth and Moon-to-Sun dot
  product, rather than calling the series evaluator's phase formula. A quadratic
  in the analytic rate at −120, 0 and +120 seconds identifies a candidate. The
  service is then queried again at candidate ±0.05 seconds; every pair has
  opposite signs. The retained DE441 brackets are approximately 0.10002 seconds
  wide. Maximum absolute series-to-DE441 time discrepancy is **13.504896 s**,
  RMS is **7.145735 s**, and maximum fraction discrepancy at the extrema is
  **2.501705e−7** of the disk (0.000025017 percentage points).
* **Working astronomical allowance for this report:** **±60 seconds around
  each independent-series root** is a deliberately conservative empirical
  allowance for this 2026 comparison. It is not a rigorous bound on nature,
  a confidence interval derived from a covariance model, a promised accuracy
  for other years, or a configurable publication deadband. Meeus's stated
  approximate position accuracy (10 arcseconds longitude, 4 arcseconds
  latitude) alone does not prove a bound on derivative-zero timing; an omitted
  term's frequency matters as well as its positional amplitude.
* **Completeness of the numerical census:** the whole half-open UTC year was
  scanned at 6-hour spacing and repeated independently at 1-hour spacing.
  Both scans found the same alternating 25 roots, agreeing within 0.002173 s.
  Every root is nondegenerate (`f''` is nonzero; magnitudes here approximately
  0.01789–0.03123 day^−2), and every independently checked DE441 bracket has the
  same maximum/minimum classification. This is a dense numerical census of
  this smooth model, not an interval proof that arbitrary unmodelled physics
  cannot introduce additional stationary points.

## Every 2026 extremum

Times below retain milliseconds for reproducibility; the adopted astronomical
allowance for the own-series column is **±60 s**, as qualified above. The
DE441 column is a cross-check, not the source used to generate the own-series
roots. Fraction is a number from 0 to 1. `Delta t` is series minus DE441.

| Type | Own-series UTC | Fraction | DE441 UTC | Delta t, s |
|---|---|---:|---|---:|
| Maximum | 2026-01-03 10:26:19.585 | 0.9986143011 | 2026-01-03 10:26:14.599 | +4.986 |
| Minimum | 2026-01-18 20:23:52.543 | 0.0008627765 | 2026-01-18 20:23:55.817 | −3.274 |
| Maximum | 2026-02-01 22:32:09.043 | 0.9996043411 | 2026-02-01 22:32:00.987 | +8.056 |
| Minimum | 2026-02-17 12:12:34.983 | 0.0000652312 | 2026-02-17 12:12:30.785 | +4.198 |
| Maximum | 2026-03-03 11:34:27.048 | 0.9999901682 | 2026-03-03 11:34:21.475 | +5.572 |
| Minimum | 2026-03-19 01:06:17.700 | 0.0002337168 | 2026-03-19 01:06:04.713 | +12.986 |
| Maximum | 2026-04-02 01:43:30.094 | 0.9993764096 | 2026-04-02 01:43:32.837 | −2.743 |
| Minimum | 2026-04-17 11:27:16.109 | 0.0011557095 | 2026-04-17 11:27:02.604 | +13.505 |
| Maximum | 2026-05-01 16:59:39.044 | 0.9984359998 | 2026-05-01 16:59:35.735 | +3.309 |
| Minimum | 2026-05-16 19:54:07.407 | 0.0018662607 | 2026-05-16 19:53:58.163 | +9.244 |
| Maximum | 2026-05-31 08:52:45.112 | 0.9981360264 | 2026-05-31 08:52:38.272 | +6.841 |
| Minimum | 2026-06-15 03:11:12.683 | 0.0016726609 | 2026-06-15 03:11:07.372 | +5.311 |
| Maximum | 2026-06-30 00:28:35.758 | 0.9987584874 | 2026-06-30 00:28:36.075 | −0.317 |
| Minimum | 2026-07-14 10:08:56.673 | 0.0007833988 | 2026-07-14 10:08:58.824 | −2.151 |
| Maximum | 2026-07-29 15:00:36.001 | 0.9996755908 | 2026-07-29 15:00:29.876 | +6.125 |
| Minimum | 2026-08-12 17:46:24.410 | 0.0000607982 | 2026-08-12 17:46:34.252 | −9.842 |
| Maximum | 2026-08-28 04:13:44.057 | 0.9999835842 | 2026-08-28 04:13:34.511 | +9.546 |
| Minimum | 2026-09-11 03:09:49.601 | 0.0002144118 | 2026-09-11 03:09:57.991 | −8.390 |
| Maximum | 2026-09-26 16:22:41.664 | 0.9993613180 | 2026-09-26 16:22:45.881 | −4.217 |
| Minimum | 2026-10-10 15:21:19.160 | 0.0011194263 | 2026-10-10 15:21:20.142 | −0.982 |
| Maximum | 2026-10-26 03:52:36.586 | 0.9984150247 | 2026-10-26 03:52:42.969 | −6.384 |
| Minimum | 2026-11-09 06:53:18.117 | 0.0018593779 | 2026-11-09 06:53:11.973 | +6.143 |
| Maximum | 2026-11-24 15:00:55.678 | 0.9981383884 | 2026-11-24 15:00:45.273 | +10.405 |
| Minimum | 2026-12-09 01:16:26.856 | 0.0016140451 | 2026-12-09 01:16:25.231 | +1.626 |
| Maximum | 2026-12-24 01:53:23.909 | 0.9988575154 | 2026-12-24 01:53:14.494 | +9.415 |

The late-June maximum is on **June 30 UTC**, although the conventional Full Moon
phase is on June 29 UTC. This is a useful concrete distinction between the
definitions.

## February witness derivatives

| UTC, February 1 | Own-series fraction | Own-series f', day^-1 | DE441 f', day^-1 | Direction |
|---|---:|---:|---:|---|
| 20:30:37 | 0.999511063830 | +0.002212258396 | +0.002209714610 | Increasing |
| 22:30:00 | 0.999604311918 | +0.000039050730 | +0.000036610710 | Increasing |
| 23:13:00 | 0.999593827910 | −0.000740985778 | −0.000743387101 | Decreasing |

22:30 is approximately 121 seconds before the DE441 maximum and 129 seconds
before the independent-series maximum. It is also outside the explicitly
chosen ±60-second working allowance around the independent-series root.

## Files, API and reproduction

`independent_series.py` needs Python 3 and NumPy. No astronomy library is used.
It returns `Jet(v,d,dd)`, where `d` and `dd` are per day and per day squared.

```python
import independent_series as series
sample = series.illumination_iso("2026-02-01T22:30:00Z")
fraction, derivative, second = sample.v, sample.d, sample.dd
# Alternatively: series.illumination(julian_day_utc).
```

Run from this directory:

```bash
python independent_series.py
python independent_series.py --step-hours 1 --output series_hourly_scan.json
python check_horizons.py
```

The first command writes `series_results.json`, the independent roots,
derivatives and published-example checks. The second repeats the full-year
census at a different spacing. The third reuses retained responses if present;
otherwise it makes serialized requests to the public JPL API. It writes
`horizons_comparison.json`, which includes the precise request parameters,
URLs, response filenames and SHA-256 hashes. The raw `horizons_*.txt` responses
preserve provenance and make this comparison repeatable offline.

`extrema_2026.csv` is the compact complete table. `convention_sensitivity.json`
records all 25 as-printed versus geometric shifts. `vsop_earth_checkpoints.json`
retains the ten relevant records from the official VSOP check file, with the
original file's URL and SHA-256. No product source, renderer, cache behavior,
vendored scientific core, or generated artifact is changed by this research.

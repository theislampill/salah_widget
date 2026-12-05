#!/usr/bin/env python3
"""Regenerate the retained hourly independent comparison from unchanged Python."""
from pathlib import Path
from datetime import datetime, timezone
import sys, json, gzip, hashlib, math, struct, csv
import numpy as np
HERE=Path(__file__).resolve().parent
SOURCE=HERE.parent.parent/'astronomy'
sys.dont_write_bytecode=True
sys.path.insert(0,str(SOURCE))
import independent_series as model
DAY=86400000.0
START=1767225600000.0
END=1798761600000.0
minute=np.frombuffer(gzip.decompress((HERE/'minute-grid.f64.gz').read_bytes()),dtype='<f8').reshape((-1,3))
hours=minute[::60]
times=START+np.arange(8760)*3600000.0
meeus=[]
for i,ms in enumerate(times):
    k=model.illumination(ms/DAY+2440587.5)
    meeus.append([k.v,k.d,k.dd])
    if i%1000==0: print('Python independent hourly reference',i,flush=True)
meeus=np.array(meeus)
grid=np.column_stack((times,hours,meeus))
grid_file='hourly-model-comparison.f64.gz'
raw=grid.astype('<f8').tobytes()
(HERE/grid_file).write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))

def stats(x):
    q=np.quantile(x,[0,.5,.9,.95,.99,1])
    return dict(zip(['min','p50','p90','p95','p99','max'],map(float,q)))|{'mean':float(np.mean(x)),'rms':float(np.sqrt(np.mean(x*x)))}
def compare(a,b):
    f=np.abs(a-b)
    p=52*np.abs(np.arccos(np.clip(2*a-1,-1,1))-np.arccos(np.clip(2*b-1,-1,1)))
    return {'absoluteFractionDifference':stats(f),'angularProxyD104':stats(p),
            'worstFractionUtc':datetime.fromtimestamp(times[np.argmax(f)]/1000,timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z'),
            'worstProxyUtc':datetime.fromtimestamp(times[np.argmax(p)]/1000,timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')}
series=json.loads((SOURCE/'series_results.json').read_text())
de=json.loads((SOURCE/'horizons_comparison.json').read_text())
comparisons=[]
for s,r in zip(series['extrema'],de['extrema']):
    assert s['type']==r['type']
    delta=(s['jd_utc']-r['horizons_jd_utc'])*86400
    comparisons.append({'type':s['type'],'meeusUtc':s['utc'],'de441Utc':r['horizons_utc'],'meeusMinusDE441Seconds':delta})
boundaries=[]
rates=list(meeus[:,1])+[model.illumination(END/DAY+2440587.5).d]
for i in range(8760):
    if (abs(rates[i])<.01)!=(abs(rates[i+1])<.01):
        lo,hi=model.root_bracket(lambda t:abs(model.illumination(t).d)-.01,(START+i*3600000)/DAY+2440587.5,(START+(i+1)*3600000)/DAY+2440587.5,width_seconds=.0005)
        jd=(lo+hi)/2
        boundaries.append({'ms':(jd-2440587.5)*DAY,'utc':model.iso_from_jd(jd),'entering':bool(abs(rates[i+1])<.01),'bracketJd':[lo,hi],'bracketWidthSeconds':(hi-lo)*86400})
intervals=[]
for i in range(0,len(boundaries),2):
    a,b=boundaries[i:i+2]
    assert a['entering'] and not b['entering']
    intervals.append({'startMs':a['ms'],'endMs':b['ms'],'startUtc':a['utc'],'endUtc':b['utc'],'hours':(b['ms']-a['ms'])/3600000})
checkpoints=[]
for i in range(100):
    ms=START+(i+.371)*(END-START)/100
    k=model.illumination(ms/DAY+2440587.5)
    checkpoints.append({'utcMs':ms,'fraction':k.v,'ratePerDay':k.d,'secondPerDay2':k.dd})
(HERE/'meeus-python-checkpoints.json').write_text(json.dumps({'scope':'Unchanged independent Python evaluator; 100 fractional UTC instants','checkpoints':checkpoints},indent=2)+'\n')
result={'scope':'Research only; regenerated after workspace loss from unchanged independent Python evaluator and exact recovered Schlyter minute grid',
        'sampleCount':8760,'hourlyGrid':{'filename':grid_file,'rows':8760,'columns':['utcMs','nativeFraction','schlyterFraction','schlyterRatePerDay','meeusFraction','meeusRatePerDay','meeusSecondPerDay2'],
        'encoding':'gzip of little-endian Float64, seven columns, no header','sha256':hashlib.sha256((HERE/grid_file).read_bytes()).hexdigest()},
        'nativeVsMeeus':compare(hours[:,0],meeus[:,0]),'schlyterVsMeeus':compare(hours[:,1],meeus[:,0]),
        'meeusVsDE441':{'comparisons':comparisons,'wrongSignHours':sum(abs(r['meeusMinusDE441Seconds']) for r in comparisons)/3600,'maxAbsoluteRootResidualSeconds':max(abs(r['meeusMinusDE441Seconds']) for r in comparisons),
                       'limit':'Sign schedule from retained independently verified roots; numerical brackets are not physical error bounds'},
        'meeusTaper':{'thresholdPerDay':.01,'boundaries':boundaries,'intervals':intervals,'totalHours':sum(r['hours'] for r in intervals)},
        'sourceHashes':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [SOURCE/'independent_series.py',SOURCE/'VSOP87D.ear',SOURCE/'series_results.json',SOURCE/'horizons_comparison.json']}}
(HERE/'independent-comparison.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k not in ['meeusTaper','meeusVsDE441']},indent=2))
print('Meeus wrong-sign hours',result['meeusVsDE441']['wrongSignHours'],'taper hours',result['meeusTaper']['totalHours'])

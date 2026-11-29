#!/usr/bin/env python3
"""Reduce an existing Linux diagnostic capture without browser or source writes.

Usage: python score_linux_capture.py CAPTURE_DIR NEW_OUTPUT_DIR
Each complete webkit*.json receipt is scored over all 80 100 ms pairs at0..8000.
This does not qualify Windows, Safari, native cadence or human acceptance.
"""
import argparse
import csv
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import platform
import re
import shutil
import sys

import numpy as np
from PIL import Image, ImageDraw

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('capture',type=Path)
parser.add_argument('output',type=Path)
parser.add_argument('--observer',type=Path,help='Immutable observer version matching the terminal digest')
parser.add_argument('--runner',type=Path,help='Immutable capture-runner version, when retained separately')
parser.add_argument('--allow-batch-failure',action='store_true',help='Reduce complete receipts while retaining an explicitly failed batch and unscored partial frame sets')
parser.add_argument('--runtime',type=Path,help='Explicit relocated immutable runtime, checked against the terminal and receipt hashes')
parser.add_argument('--frames-root',type=Path,help='Explicit relocated frames root; each recorded frame-directory basename must exist directly below it')
parser.add_argument('--browser-wrapper',type=Path,help='Explicit matching browser wrapper retained for custody')
args=parser.parse_args()
def explicit_path(value,label,directory=False):
    if not value.is_absolute():parser.error(label+' must be an absolute path')
    if not (value.is_dir() if directory else value.is_file()):parser.error(label+' is missing or has the wrong type')
    return value.resolve()
bound_runtime=explicit_path(args.runtime,'runtime',directory=True) if args.runtime else None
bound_frames_root=explicit_path(args.frames_root,'frames root',directory=True) if args.frames_root else None
bound_browser_wrapper=explicit_path(args.browser_wrapper,'browser wrapper') if args.browser_wrapper else None
CAP=args.capture.resolve(); OUT=args.output.resolve()
if OUT.exists():
    assert sorted(p.name for p in OUT.iterdir())==['REPORT.md']
    assert (OUT/'REPORT.md').read_text().startswith('Report state: PARTIAL')
else:
    OUT.mkdir(parents=True)
(OUT/'REPORT.md').write_text('Report state: PARTIAL\n\nExisting Linux capture reduction in progress. No browser or product mutation.\n')

def sha(p):
    with Path(p).open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def load(p):return json.loads(Path(p).read_text(encoding='utf8'))
def save(name,value):(OUT/name).write_text(json.dumps(value,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
def bind(p):
    p=Path(p)
    return {'path':str(p),'size':p.stat().st_size,'sha256':sha(p)}

# Relocation promises a closed input root. Validate every case and PNG before
# opening or hashing it, including partial cases that never receive an S1 score.
def relocated_case(folder):
    if bound_frames_root is None:return folder
    resolved=folder.resolve()
    if resolved.parent!=bound_frames_root or not resolved.is_dir():
        raise ValueError('bound frame directory is missing or escapes the explicit frames root')
    return resolved

def relocated_png(path,folder):
    if bound_frames_root is None:return path
    resolved=path.resolve()
    if resolved.parent!=folder.resolve() or not resolved.is_file():
        raise ValueError('bound PNG is missing or escapes its validated frame directory')
    return resolved
shutil.copyfile(Path(__file__).resolve(),OUT/'score_linux_capture.py')

def lum(rgb):
    a=np.asarray(rgb,dtype=np.float32)
    return .2126*a[...,0]+.7152*a[...,1]+.0722*a[...,2]

terminal=load(CAP/'terminal.json')
assert terminal.get('exitCode')==0 or args.allow_batch_failure,terminal
assert (CAP/'chain.done').read_text().strip()==str(terminal['exitCode'])
command=terminal['command']; recorded_runtime=Path(command[3]);runtime=bound_runtime or recorded_runtime;recorded_observer=Path(command[1])
observer=args.observer.resolve() if args.observer else recorded_observer
runner=args.runner.resolve() if args.runner else recorded_observer.parent/'run-capture.py'
assert sha(observer)==terminal['instrumentSha256']
browser_wrapper=bound_browser_wrapper or next((p for p in [observer.parent/'webkit-with-local-libs.sh',runner.parent/'webkit-with-local-libs.sh'] if p.exists()),observer.parent/'webkit-with-local-libs.sh')
instrumentations=[]
for p in sorted(set(observer.parent.glob('instrumentation*.json')) | set(runner.parent.glob('instrumentation*.json'))):
    meta=load(p)
    if terminal['instrumentSha256'] in [meta.get(k) for k in ('adaptedSha256','observerSha256','observerV3Sha256','observerV4Sha256','observerV6Sha256')] or (p.name == {'observer-linux-v3.cjs':'instrumentation-v3.json','observer-linux-v4.cjs':'instrumentation-v4.json','observer-linux-v6.cjs':'instrumentation-v6.json'}.get(observer.name) and any(Path(f.get('path','')).name==observer.name and f.get('sha256')==terminal['instrumentSha256'] for f in meta.get('files',[]))):
        instrumentations.append(p)
runtime_index=runtime/'index.html'; served=CAP/'served-index.html'
assert sha(runtime_index)==terminal['runtimeIndexSha256']
assert sha(served)==terminal['harnessTransform']['servedIndexSha256']
expected,n=re.subn(r'<link[^>]+href="https://fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?','',runtime_index.read_text())
assert n==terminal['harnessTransform']['removedOptionalFontLinkCount']==3
assert expected.encode('utf8')==served.read_bytes()
source_manifest=runtime/'source-identity.json'
source=load(source_manifest) if source_manifest.exists() else None
asset_bindings=[]
if source:
    for name,m in source.get('assets',{}).items():
        p=runtime/name
        b={'relativePath':name,**bind(p),'expected':m}
        b['matchesManifest']=b['sha256']==m['sha256'] and b['size']==m['size' if 'size' in m else 'bytes']
        asset_bindings.append(b)

evidence_files=[CAP/'terminal.json',CAP/'chain.done',CAP/'stdout.log',CAP/'stderr.log',served,
                observer,recorded_observer.with_suffix('.patch'),
                runner,browser_wrapper,runtime_index]
evidence_files.extend(instrumentations)
evidence_files=[p for p in evidence_files if p.exists()]
if source_manifest.exists():evidence_files.append(source_manifest)
bindings={'reportState':'PARTIAL','captureCommand':command,'terminal':terminal,
          'observerBinding':{'recordedPath':str(recorded_observer),'validatedImmutablePath':str(observer),
                             'recordedSha256':terminal['instrumentSha256'],'validatedSha256':sha(observer),
                             'currentRecordedPathSha256':sha(recorded_observer) if recorded_observer.is_file() else None,
                             'recordedPathPresent':recorded_observer.is_file()},
          'sourceDeclaredCandidateTree':source.get('candidateTree') if source else None,
          'runtimeRoot':str(runtime),'fontTransformReproducedExactly':True,
          'runtimeBinding':{'recordedPath':str(recorded_runtime),'validatedPath':str(runtime),'explicitOverride':bound_runtime is not None},
          'framesRootBinding':str(bound_frames_root) if bound_frames_root else None,
          'runtimeAssetBindings':asset_bindings,
          'files':[bind(p) for p in evidence_files],
          'reduction':{'command':[sys.executable,*sys.argv],
                       'script':bind(__file__),'platform':platform.platform(),
                       'executedScriptCopy':bind(OUT/'score_linux_capture.py'),
                       'python':platform.python_version(),'numpy':np.__version__,'pillow':Image.__version__,
                       'atUtc':datetime.now(timezone.utc).isoformat()},'receipts':[]}
for p in [CAP/'terminal.json',CAP/'stdout.log',CAP/'stderr.log',served,observer,
          *instrumentations,source_manifest,runner,browser_wrapper]:
    if p.exists():shutil.copyfile(p,OUT/p.name)

regions={'upper_0_166':(0,0,325,166),'middle_166_330':(0,166,325,330),'lower_330_530':(0,330,325,530),
         'upper_left_150x145':(0,0,150,145),'upper_right_175x145':(150,0,325,145)}
arms=[];csv_rows=[];complete_frame_dirs=[]
for receipt_path in sorted(CAP.glob('webkit*.json')):
    d=load(receipt_path);shutil.copyfile(receipt_path,OUT/receipt_path.name)
    assert d['host']['platform']=='linux' and d['host']['headless'] is True
    assert d['observedIndexSha256']==sha(served)
    for name,h in d['assetHashes'].items():assert sha(runtime/name)==h,(name,h)
    samples=[s for s in d['samples'] if s.get('frame') and s['t']>=0]
    assert [s['t'] for s in samples]==list(range(0,8001,100))
    recorded_frames=Path(d['framesDir'])
    if bound_frames_root:
        if not recorded_frames.name or recorded_frames.name in ('.','..'):raise ValueError('recorded frame-directory basename is invalid')
        frames=relocated_case(bound_frames_root/recorded_frames.name)
    else:
        frames=recorded_frames
    png_files=sorted(frames.glob('*.png'))
    complete_frame_dirs.append(frames.resolve())
    png_bindings=[];pixels={}
    for p in png_files:
        image_path=relocated_png(p,frames)
        with Image.open(image_path) as im:
            rgb=im.convert('RGB');assert rgb.size==(325,530)
            b=bind(image_path)|{'rgbSha256':hashlib.sha256(rgb.tobytes()).hexdigest(),'sizePx':[325,530]}
            if bound_frames_root:b.update(recordedPath=str(p),validatedPath=str(image_path))
            png_bindings.append(b)
            t=int(re.search(r'_t(-?\d+)\.png$',p.name).group(1))
            if t>=0:pixels[t]=np.array(rgb)
    pairs=[]
    for a,b in zip(samples,samples[1:]):
        prev,cur=pixels[a['t']],pixels[b['t']]
        diff=np.abs(lum(cur)-lum(prev));value=float(diff.mean())
        r={}
        for key,(x1,y1,x2,y2) in regions.items():
            crop=diff[y1:y2,x1:x2]
            r[key]={'rect':[x1,y1,x2,y2],'meanAbsLuma':float(crop.mean()),
                    'wholeCardContribution':float(crop.sum(dtype=np.float64)/diff.size)}
        p={'fromT':a['t'],'toT':b['t'],'fromFrame':a['frame'],'toFrame':b['frame'],
           's1':value,'s1Rounded4':round(value,4),'aboveCeiling':value>3.0,
           'sampleWallDeltaMs':b['wall']-a['wall'],
           'changedRgbPixels':int(np.any(cur!=prev,axis=2).sum()),'pixelsAbsLumaAbove10':int((diff>10).sum()),
           'regions':r}
        pairs.append(p)
        csv_rows.append({'scenario':d['scenario'],'variant':d['variant'],**{k:v for k,v in p.items() if k!='regions'},
                         **{k+'Contribution':r[k]['wholeCardContribution'] for k in ['upper_0_166','middle_166_330','lower_330_530']}})
    assert len(pairs)==80
    def summary(p):return {k:p[k] for k in ['fromT','toT','fromFrame','toFrame','s1','s1Rounded4','aboveCeiling']}
    maximum=max(pairs,key=lambda p:p['s1']);exceedances=[summary(p) for p in pairs if p['aboveCeiling']]
    ownership=[];old=None
    for s in samples:
        state={k:s['sky'][k] for k in ['refined','preview','composed','previewReady','status','previewStatus']}
        state|={'workerStatus':s['rs']['status'],'renders':s['rs']['renders'],'accepted':s['rs']['accepted']}
        if state!=old:ownership.append({'t':s['t'],'state':state,'rs':s['rs']});old=state
    wall_deltas=[p['sampleWallDeltaMs'] for p in pairs]
    windows={}
    for key,start,end in [('nominal_0_to_3500',100,3500),('nominal_3500_to_5100',3600,5100),('nominal_5100_to_5600',5200,5600),
                         ('nominal_5600_to_7200',5700,7200),('nominal_7200_to_8000',7300,8000)]:
        pp=[p for p in pairs if start<=p['toT']<=end]
        windows[key]={'pairCount':len(pp),'maximum':summary(max(pp,key=lambda p:p['s1'])),
                      'exceedanceCount':sum(p['aboveCeiling'] for p in pp)}
    if d['readmittedAtMs'] is not None:
        pp=[p for p in pairs if p['toT']>=d['readmittedAtMs']]
        windows['post_admission']={'readmittedAtMs':d['readmittedAtMs'],'pairCount':len(pp),
                                   'maximum':summary(max(pp,key=lambda p:p['s1'])),
                                   'exceedanceCount':sum(p['aboveCeiling'] for p in pp)}
    else:
        windows['post_admission']={'readmittedAtMs':None,'pairCount':0,'maximum':None,'exceedanceCount':None}
    first_refined=next((s['t'] for s in samples if s['sky']['composed'] or s['sky']['refined']=='visible'),None)
    arm={'scenario':d['scenario'],'variant':d['variant'],'host':d['host'],'engine':d['engine'],
         'browserVersion':d['browserVersion'],'receipt':str(receipt_path),'receiptSha256':sha(receipt_path),
         'runtimeAssetHashes':d['assetHashes'],'servedIndexSha256':d['observedIndexSha256'],
         'frameCount':len(png_files),'scoredFrameCount':len(samples),'pairCount':len(pairs),
         'diagnosticCeiling':3.0,'diagnosticVerdict':'FAIL' if exceedances else 'WITHIN_CEILING',
         'maximum':summary(maximum),'exceedances':exceedances,
         'topTen':[summary(p) for p in sorted(pairs,key=lambda p:p['s1'],reverse=True)[:10]],
         'windows':windows,'network':d['network'],'pageErrors':d['pageErrors'],
         'requestsRelativeToB':d['requestsRelativeToB'],'staleFactualSamples':d['staleFactualSamples'],
         'withdrawnAtMs':d['withdrawnAtMs'],'readmittedAtMs':d['readmittedAtMs'],
         'ownershipTransitions':ownership,'firstRefinedVisibleAtMs':first_refined,
         'refinedOwnershipChangedDuringScoredWindow':len({(s['sky']['composed'],s['sky']['refined']=='visible') for s in samples})>1,
         'workerStatusValues':sorted({s['rs']['status'] for s in samples}),
         'workerErrors':sorted({e for s in samples for e in s['rs'].get('errors',[])}),
         'pacing':{'stepMs':d['stepMs'],'wallPerMock':d['wallPerMock'],
                   'scoredSampleWallSpanMs':samples[-1]['wall']-samples[0]['wall'],
                   'sampleWallDeltaMsMin':min(wall_deltas),'sampleWallDeltaMsMedian':float(np.median(wall_deltas)),
                   'sampleWallDeltaMsMax':max(wall_deltas)},
         'controlledRenderFailure':d['controlledRenderFailure'],'prayerRevision':d['prayerRevision'],
         'contrastSwitch':d['contrastSwitch'],'loadExposed':d['loadExposed'],'exposures':d['exposures'],
         'pairs':pairs}
    arms.append(arm)
    bindings['receipts'].append({'receipt':bind(receipt_path),'frames':png_bindings,
                                'recordedFramesDir':str(recorded_frames),'validatedFramesDir':str(frames)})
    safe_scenario=d['scenario']
    states=[]
    for s in samples:
        compact={k:s.get(k) for k in ['t','wall','frame','sel','wt','wi','fx','precip','lightning','wxTruth',
                                    'selectedReceiptAt','mass','painted','cx','cy','qaClouds','layerDifference',
                                    'scrim','decorativePalette','prayerTransitionControl','rs','sky']}
        compact=json.loads(json.dumps(compact))
        optical=compact['sky'].get('opticalCloud')
        if optical:
            cols=optical.pop('columns');optical['columnsSummary']={'count':len(cols),'min':min(cols),'max':max(cols),'nonzero':sum(x!=0 for x in cols)}
        states.append(compact)
    save(safe_scenario+'-sampled-state.json',states)
    # Keep one exact before/after/map row per requested bracket, without changing source frames.
    ends=sorted(set([maximum['toT'],3900,4200,5100,5700,5800,7200]))
    w,h,g,title=325,530,12,28
    sheet=Image.new('RGB',(3*w+4*g,len(ends)*(h+title+g)+g),'#111820');draw=ImageDraw.Draw(sheet)
    for i,t in enumerate(ends):
        a,b=pixels[t-100],pixels[t];delta=np.abs(lum(b)-lum(a));power=np.clip(delta/30,0,1)
        heat=np.zeros((*delta.shape,3),np.uint8);heat[...,0]=(power*255).astype(np.uint8);heat[...,1]=(power*220).astype(np.uint8)
        p=next(p for p in pairs if p['toT']==t);y=g+i*(h+title+g)
        for j,(img,label) in enumerate([(a,f't = +{t-100} ms'),(b,f't = +{t} ms'),(heat,f'abs luma delta; S1 = {p["s1Rounded4"]}')]):
            x=g+j*(w+g);draw.text((x,y+5),label,fill='white');sheet.paste(Image.fromarray(img),(x,y+title))
    sheet.save(OUT/(safe_scenario+'-diagnostic-pairs.png'))
    print(d['variant'],d['scenario'],'MAX',summary(maximum),'EXCEEDANCES',exceedances)
    print('OWNERSHIP',ownership,'WALL/MOCK',d['wallPerMock'],'REQUESTS',d['requestsRelativeToB'])

partial_sets=[]
for folder in sorted((bound_frames_root or CAP/'frames').iterdir()):
    if not folder.is_dir():continue
    validated_folder=relocated_case(folder)
    if validated_folder.resolve() in complete_frame_dirs:continue
    frames=[];times=[]
    for p in sorted(folder.glob('*.png')):
        image_path=relocated_png(p,validated_folder)
        record=bind(image_path)
        if bound_frames_root:record.update(recordedPath=str(p),validatedPath=str(image_path))
        match=re.search(r'_t(-?\d+)\.png$',p.name)
        if match:record['t']=int(match.group(1));times.append(record['t'])
        try:
            with Image.open(image_path) as image:
                rgb=image.convert('RGB');record['rgbSha256']=hashlib.sha256(rgb.tobytes()).hexdigest();record['sizePx']=list(rgb.size)
        except Exception as error:record['decodeError']=str(error)
        frames.append(record)
    partial_sets.append({'directory':str(folder),**({'validatedDirectory':str(validated_folder)} if bound_frames_root else {}),'status':'INCOMPLETE_NOT_SCORED','completeReceiptPresent':False,
                         'frameCount':len(frames),'firstT':min(times) if times else None,'lastT':max(times) if times else None,
                         'missingScoredTimes':[t for t in range(0,8001,100) if t not in times],'frames':frames})
capture_errors=[]
for line in (CAP/'stdout.log').read_text().splitlines():
    try:value=json.loads(line)
    except json.JSONDecodeError:continue
    if isinstance(value,dict) and 'error' in value:capture_errors.append(value)
bindings['partialFrameSets']=partial_sets
batch={'terminalExitCode':terminal['exitCode'],'status':'COMPLETED' if terminal['exitCode']==0 else 'FAILED_WITH_COMPLETED_RECEIPTS',
       'completeReceiptCount':len(arms),'partialFrameSetCount':len(partial_sets),'captureErrors':capture_errors,
       'partialFrameSets':[{k:v for k,v in x.items() if k!='frames'} for x in partial_sets]}
save('batch-status.json',batch)
with (OUT/'all-pairs.csv').open('w',newline='',encoding='utf8') as f:
    writer=csv.DictWriter(f,fieldnames=list(csv_rows[0]));writer.writeheader();writer.writerows(csv_rows)
bindings['reportState']='FINAL';save('bindings.json',bindings)
save('results.json',{'reportState':'FINAL','scope':'Linux WPE headless diagnostic only; no original-host or human acceptance',
                     'batch':batch,
                     'sourceDeclaredCandidateTree':bindings['sourceDeclaredCandidateTree'],
                     'metric':'mean(abs(Y_next-Y_prev)), float32, Y=.2126R+.7152G+.0722B, 8-bit RGB',
                     'arms':arms})
save('compact-results.json',{'reportState':'FINAL','batch':batch,'arms':[{k:v for k,v in a.items() if k not in ['pairs','topTen']} for a in arms]})

report=['Report state: FINAL','',f'# Linux WPE diagnostic reduction: {CAP.name}',
        '', '**This is Linux x64 headless WebKit/WPE diagnostic evidence. It is separate from original Windows WebKit 26.4 acquisition and confers no native, Safari, physical, human or release acceptance.**',
        '',f'Source-declared candidate tree: `{bindings["sourceDeclaredCandidateTree"]}`. Runtime index SHA-256 `{terminal["runtimeIndexSha256"]}`. Served index SHA-256 `{sha(served)}`.',
        '',f'Observer SHA-256 `{sha(observer)}`. Capture terminal exit `{terminal["exitCode"]}`; start `{terminal["startedUtc"]}`; duration `{terminal["durationSeconds"]}` seconds.',
        '', f'**Batch status: {batch["status"]}.** Complete receipts: {len(arms)}. Partial frame sets without complete receipts: {len(partial_sets)}. Partial sets are retained and bound, never given an 80-pair score or a passing verdict.',
        '', f'The exact harness transform was independently reproduced: three optional Google font link tags removed from runtime index to prevent preconnects; no other served-index text difference. Runtime assets in the source manifest: {len(asset_bindings)}; mismatches against supplied source identity: {sum(not a["matchesManifest"] for a in asset_bindings)}.',
        '', 'This is a headless Linux WPE 26.5 capture with a private shared-library wrapper. Observer and runner bytes, the exact control environment, source and served HTML are bound above and in the receipt. Later instrumentation versions extend passive traces and offer explicitly selected local-blob, warmup, prayer/focus/contrast and controlled-failure arms; inspect the recorded environment before comparing acquisition paths. All complete rows retain the original 0..8000 ms, 80 adjacent 100 ms pairs and 3.0 ceiling. Original Windows evidence is unchanged.',
        '', '## Capture command','', '```text', ' '.join(command),'```',
        '', '## Results']
for a in arms:
    report += ['',f'### {a["scenario"]}', '',f'Engine `{a["engine"]}` version `{a["browserVersion"]}`; host `{a["host"]}`.',
               '',f'Frames: {a["frameCount"]} total, {a["scoredFrameCount"]} in 0..8000 ms; exactly {a["pairCount"]} adjacent 100 ms pairs. Diagnostic verdict: **{a["diagnosticVerdict"]}**. Maximum **{a["maximum"]["s1Rounded4"]}** at **+{a["maximum"]["fromT"]} → +{a["maximum"]["toT"]} ms**. Exceedance count: **{len(a["exceedances"])}**.',
               '', '| Ending time | S1 | Above 3.0? | Upper contribution | Middle contribution | Lower contribution |',
               '|---:|---:|:---:|---:|---:|---:|']
    times=sorted(set([a['maximum']['toT'],3900,4200,5100,5700,5800,7200]+[p['toT'] for p in a['exceedances']]))
    for t in times:
        p=next(p for p in a['pairs'] if p['toT']==t);r=p['regions']
        report += [f'| +{t} | {p["s1"]:.4f} | {"Yes" if p["aboveCeiling"] else "No"} | {r["upper_0_166"]["wholeCardContribution"]:.4f} | {r["middle_166_330"]["wholeCardContribution"]:.4f} | {r["lower_330_530"]["wholeCardContribution"]:.4f} |']
    report += ['', 'The three full-width bands are disjoint. Their contributions add to whole-card S1; they locate pixels but do not isolate a causal renderer plane. The diagnostic pair sheet contains exact before/after RGB and an absolute-luminance map clipped at 30 levels for display only. Numerical scoring is unclipped.',
               '', f'**Refined ownership changed during the scored window: {a["refinedOwnershipChangedDuringScoredWindow"]}.** First observed refined-visible or composed sample: `{a["firstRefinedVisibleAtMs"]}`. Ownership transitions: `{a["ownershipTransitions"]}`.',
               '', f'Worker statuses: `{a["workerStatusValues"]}`. Errors: `{a["workerErrors"]}`. These are recorded lifecycle observations, separate from pageErrors `{a["pageErrors"]}`.',
               '',f'Requests relative to B: `{a["requestsRelativeToB"]}`. Network receipt: `{a["network"]}`. First withdrawn sampled frame: `{a["withdrawnAtMs"]}` ms; first readmitted sampled frame: `{a["readmittedAtMs"]}` ms (null means not observed); stale-factual samples: `{a["staleFactualSamples"]}`. The route ledger is not independent socket-egress proof.',
               '', f'Pacing: `{a["pacing"]}`. Sample wall deltas are before-screenshot observation spacing, not native compositor cadence. The 100 ms grid is mocked elapsed time.',
               '',f'Controlled render failure: `{a["controlledRenderFailure"]}`; prayer revision: `{a["prayerRevision"]}`; contrast switch: `{a["contrastSwitch"]}`. No additional advanced control is inferred from missing fields or a successful terminal.',
               '', '## All-pair appendix', '', '| Ending t (ms) | S1 |', '|---:|---:|']
    report += [f'| {p["toT"]} | {p["s1"]:.4f} |' for p in a['pairs']]
report += ['', '## Incomplete frame sets and batch errors', '', json.dumps(batch,indent=2),
           '', '## Interpretation limits and next discriminator',
           '', 'This reduction binds the existing host, files, observer, receipt and RGB pixels. It does not establish equivalence with another OS, browser build, typography, acquisition pace or renderer owner. The full 80-pair diagnostic result must remain separate from original Windows results. A changed implementation should be compared on its own exact served-index/source identity and the same retained factual/request/ownership checks.',
           '', 'Comparisons require a separately bound diagnostic label on the same host and an explicit accounting of acquisition differences. This reduction command performs no browser launch, source edit or original-capture alteration.',
           '', 'Artifacts: `bindings.json`, `results.json`, `compact-results.json`, `all-pairs.csv`, each original receipt, served index, source identity, observer, terminal/stdout/stderr copies, sampled state and diagnostic pair sheets. All frame PNG and RGB hashes are bound in `bindings.json`; source frame files remain in their original capture directory.']
(OUT/'REPORT.md').write_text('\n'.join(report)+'\n',encoding='utf8')
save('artifact-manifest.json',{'reportState':'FINAL','artifacts':[bind(p) for p in sorted(OUT.iterdir()) if p.is_file() and p.name!='artifact-manifest.json']})

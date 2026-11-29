#!/usr/bin/env python3
"""Bounded R0035 product-observation caller; not a replacement R0040 recorder.

All dependencies are explicit. The unchanged reviewed PID-fd supervisor owns
cleanup; this caller never signals a numeric PID or process group. --check-only
hashes inputs without creating outputs, reserving the common lock, or launching.
Playwright SHA is the complete two-package inventory digest produced by
package_inventory(), not only package.json. PNGs remain private output artifacts.
The pinned canonical PNG decoder runs inside the supervised driver. This parent
independently receives its PNG/RGBA hashes and decoder binding, not a second decode.
It also receives the complete auxiliary-CDP custody/attempt joins; it does not
independently re-acquire response bodies or claim native startup performance.
No browser execution or native/perceptual qualification is implied by source tests.
"""
from __future__ import annotations
import argparse
import hashlib
import importlib.util
import json
import math
import os
from pathlib import Path
import re
import secrets
import struct
import sys
import time
from urllib.parse import urlsplit

SUPERVISOR_SHA='68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d'
CAPABILITY_SHA='f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b'
PNG_DECODER_SHA='9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567'
OBSERVER_BOUNDS={'attempts':512,'bodyBytes':33554432,'totalBytes':268435456,'commands':2048,
 'directWorkers':2,'nestedWorkers':4,'maxDepth':2,'setupMs':5000,'bodyMs':30000,
 'pageResource':33554432,'pageTotal':67108864,'workerResource':67108864,'workerTotal':100663296,
 'nestedResource':1048576,'nestedTotal':1048576,'aggregateBuffers':272629760,'errors':128,'errorChars':4096}

def digest(path):
    h=hashlib.sha256()
    with Path(path).open('rb') as stream:
        for b in iter(lambda:stream.read(1024*1024),b''):h.update(b)
    return h.hexdigest()

def absolute_path(p):
    p=Path(p)
    if not p.is_absolute():raise ValueError('absolute path required')
    return p.resolve()

def check_deadline(value):
    if not isinstance(value,(int,float)) or isinstance(value,bool) or not math.isfinite(value) or not 1<=value<=300:
        raise ValueError('whole-run deadline must be finite, 1..300 seconds')
    return value

def file_identity(p):
    p=Path(p)
    if p.is_symlink() or not p.is_file():raise ValueError('regular nonsymlink input required: '+str(p))
    return {'path':str(p),'bytes':p.stat().st_size,'sha256':digest(p)}

def validate_generated_input(expected):
    if file_identity(Path(expected['path']))!=expected:raise ValueError('generated driver input changed')

def lock_matches(lock,owner,identity):
    """Release only the exact directory acquired by this parent and its owner."""
    try:
        f=lock/'owner.txt';st=lock.stat()
        return (not lock.is_symlink() and lock.is_dir() and not f.is_symlink() and f.is_file()
                and {'device':st.st_dev,'inode':st.st_ino}==identity and f.read_bytes()==owner
                and sorted(p.name for p in lock.iterdir())==['owner.txt'])
    except OSError:return False

def admit_manifest(root,manifest):
    root=absolute_path(root)
    if manifest.get('schema')!='salah-r0035-source-manifest/1':raise ValueError('source manifest schema')
    rows=manifest.get('files')
    if not isinstance(rows,list) or not 1<=len(rows)<=512:raise ValueError('source population bound')
    out=[];seen=set();total=0
    for f in rows:
        p=f.get('path')
        if not isinstance(p,str) or not re.fullmatch(r'[A-Za-z0-9_-][A-Za-z0-9._/-]*',p) or any(v in ('','.','..') for v in p.split('/')) or p in seen:
            raise ValueError('source path declaration')
        seen.add(p);resolved=root
        for part in p.split('/'):
            resolved=resolved/part
            if resolved.is_symlink():raise ValueError('source symlink')
        if f.get('role') not in ('asset','prayer-fixture') or not isinstance(f.get('mime'),str) or not re.fullmatch('[a-z-]+/[a-z0-9.+-]+',f['mime']):raise ValueError('source role/MIME')
        actual=file_identity(resolved)
        if type(f.get('bytes')) is not int or not 0<=f['bytes']<=128*1024*1024 or actual['bytes']!=f['bytes'] or actual['sha256']!=f.get('sha256'):
            raise ValueError('source identity '+p)
        total+=actual['bytes']
        if total>256*1024*1024:raise ValueError('source population bytes')
        out.append({'path':p,'bytes':actual['bytes'],'sha256':actual['sha256'],'mime':f['mime'],'role':f['role']})
    return out

def package_inventory(playwright_root,core_root):
    rows=[];lines=[];total=0
    for label,root,name in [('playwright',playwright_root,'playwright'),('playwright-core',core_root,'playwright-core')]:
        root=absolute_path(root)
        if json.loads((root/'package.json').read_bytes()).get('name')!=name:raise ValueError('explicit Playwright package root')
        for p in sorted(root.rglob('*')):
            if p.is_symlink():raise ValueError('runtime package symlink')
            if p.is_dir():continue
            row=file_identity(p);total+=row['bytes'];rows.append(row)
            if len(rows)>10000 or total>512*1024*1024:raise ValueError('runtime package bound')
            lines.append(label+'/'+p.relative_to(root).as_posix()+'\0'+str(row['bytes'])+'\0'+row['sha256']+'\n')
    return hashlib.sha256(''.join(lines).encode()).hexdigest(),rows

def validate_observer(raw,source_snapshot):
    """Receive pinned-driver custody and joins, not an independent body acquisition."""
    def need(ok,why):
        if not ok:raise ValueError('observer '+why)
    def finite(v):return type(v) in (int,float) and math.isfinite(v) and v>=0
    def ordered(*values):return all(finite(v) for v in values) and all(a<=b for a,b in zip(values,values[1:]))
    def mime(value):return value.split(';')[0].strip().lower() if isinstance(value,str) else None
    def sha(value):return isinstance(value,str) and re.fullmatch('[a-f0-9]{64}',value) is not None
    try:
        obs=raw.get('observer');need(isinstance(obs,dict),'receipt required')
        need(obs.get('schema')=='salah-r0035-response-observer/1' and obs.get('transport')=='public-page-cdp-nonflat/1','schema/transport')
        need(obs.get('bounds')==OBSERVER_BOUNDS,'declared bounds')
        need(all(obs.get(k) is True for k in ('ready','complete','closed')) and obs.get('nativeStartupPerformance') is False
             and obs.get('diagnosticTruncated') is False and obs.get('errors')==[],'terminal evidence')
        need(not any(re.search('error|failure',k,re.I) for k in obs if k!='errors'),'error/failure field')
        need(all(type(obs.get(k)) is int and obs[k]==0 for k in ('pendingCommands','pendingBodies','pendingSetups')),'pending census')
        need(ordered(obs.get('startedHostMs'),obs.get('readyHostMs'),obs.get('closingHostMs'),obs.get('closedHostMs'))
             and obs['closedHostMs']-obs['startedHostMs']<=300000,'whole deadline/timings')
        population=obs.get('sessions');commands=obs.get('commands');requests=obs.get('requests');pw=raw.get('requests')
        need(isinstance(population,list) and 1<=len(population)<=7,'session population')
        need(isinstance(commands,list) and 3<=len(commands)<=2048,'command population')
        need(isinstance(requests,list) and isinstance(pw,list) and 2<=len(requests)==len(pw)<=512,'request populations')
        need(type(obs.get('joinedCount')) is int and obs['joinedCount']==len(requests),'joined census')
        ledger=raw.get('attemptLedger');proxy=raw.get('proxyBlocked')
        need(isinstance(ledger,dict) and ledger.get('schema')=='salah-r0035-attempt-ledger/1','attempt ledger required')
        need(ledger.get('limit')==512 and ledger.get('methodChars')==32 and ledger.get('urlChars')==8192,'attempt bounds')
        need(ledger.get('overflow') is False and ledger.get('truncated') is False and ledger.get('errors')==[],'attempt overflow/truncation/error')
        need(isinstance(proxy,list) and len(proxy)<=512,'attempt proxy population')
        counts={'pwCount':len(pw),'proxyCount':len(proxy),'proxyRetained':len(proxy),'totalCount':len(pw)+len(proxy)}
        need(all(type(ledger.get(k)) is int and ledger[k]==v for k,v in counts.items()) and ledger['totalCount']<=512,'attempt total/count census')
        for attempt in proxy:
            need(isinstance(attempt,dict) and set(attempt)=={'method','url','kind'},'attempt proxy record')
            method=attempt.get('method');url=attempt.get('url')
            need(isinstance(method,str) and 1<=len(method)<=32 and isinstance(url,str) and 1<=len(url)<=8192,'attempt proxy string bounds')
            need(method=='CONNECT' and url in ('fonts.googleapis.com:443','fonts.gstatic.com:443') and attempt.get('kind')=='fonts-denied','attempt unexpected proxy destination')
        sessions={};targets=set();aggregate=0
        for s in population:
            need(isinstance(s,dict) and isinstance(s.get('key'),str) and s['key'] not in sessions,'unique session')
            need(isinstance(s.get('targetId'),str) and re.fullmatch('[A-Za-z0-9_.-]{1,128}',s['targetId']) and s['targetId'] not in targets,'unique target')
            need(not any(re.search('error|failure',k,re.I) for k in s),'session error field')
            depth=s.get('depth');need(type(depth) is int and 0<=depth<=2,'target depth')
            prefix='page' if depth==0 else 'worker' if depth==1 else 'nested'
            limits={'maxResourceBufferSize':OBSERVER_BOUNDS[prefix+'Resource'],'maxTotalBufferSize':OBSERVER_BOUNDS[prefix+'Total']}
            need(s.get('buffers')==limits,'session buffer parameters');aggregate+=limits['maxTotalBufferSize']
            need(s.get('transportClosed') is True and s.get('closedBy') in ('page-session-close','target-detached'),'session close')
            need(ordered(obs['startedHostMs'],s.get('attachedHostMs'),s.get('networkEnabledAt'),s.get('autoAttachAt'),obs['closingHostMs'])
                 and ordered(obs['closingHostMs'],s.get('closedHostMs'),obs['closedHostMs']),'session setup/close timing')
            if depth==0:
                need(s['key']=='page' and s.get('parentKey') is None and s.get('sessionId') is None and s.get('type')=='page'
                     and s.get('waitingForDebugger') is False and s.get('resumeSentAt') is None and s.get('resumeAckAt') is None,'page identity')
            else:
                parent=sessions.get(s.get('parentKey'));sid=s.get('sessionId')
                need(parent is not None and depth==parent['depth']+1 and isinstance(sid,str) and re.fullmatch('[A-Za-z0-9_.-]{1,128}',sid)
                     and s['key']==parent['key']+'/'+sid and s.get('type')=='worker' and s.get('waitingForDebugger') is True,'worker identity/hold')
                need(ordered(parent['autoAttachAt'],s['attachedHostMs']) and ordered(s['autoAttachAt'],s.get('resumeSentAt'),s.get('resumeAckAt'),obs['closingHostMs']),'worker resume order')
            sessions[s['key']]=s;targets.add(s['targetId'])
        need('page' in sessions and sum(s['depth']==1 for s in population)<=2 and sum(s['depth']==2 for s in population)<=4
             and aggregate<=272629760,'target/buffer census')
        ids=set();methods={'Target.getTargetInfo','Network.enable','Target.setAutoAttach','Runtime.runIfWaitingForDebugger','Target.sendMessageToTarget','Network.getResponseBody'}
        for c in commands:
            need(isinstance(c,dict) and type(c.get('id')) is int and c['id']>0 and c['id'] not in ids and c.get('sessionKey') in sessions,'command identity');ids.add(c['id'])
            need(c.get('method') in methods and c.get('status')=='ack' and not any(k in c for k in ('message','error','failure','lateAcknowledgement')),'inner command acknowledgement')
            need(ordered(obs['startedHostMs'],c.get('startedHostMs'),c.get('finishedHostMs'),obs['closingHostMs'])
                 and ordered(c['finishedHostMs'],c.get('deadlineHostMs')),'command deadline/timing')
            limit=30000 if c['method']=='Network.getResponseBody' else 5000
            need(0<c['deadlineHostMs']-c['startedHostMs']<=limit+0.000001,'command deadline bound')
        def exactly(key,method,request_id=None):
            hits=[c for c in commands if c['sessionKey']==key and c['method']==method and (request_id is None or c.get('requestId')==request_id)]
            need(len(hits)==1,'required exact command '+method);return hits[0]
        info=exactly('page','Target.getTargetInfo')
        for s in population:
            network=exactly(s['key'],'Network.enable');attach=exactly(s['key'],'Target.setAutoAttach')
            need(network.get('parameters')==s['buffers'] and attach.get('parameters')=={'autoAttach':True,'waitForDebuggerOnStart':True,'flatten':False},'acknowledged setup parameters')
            need(ordered(s['attachedHostMs'],network['startedHostMs'],network['finishedHostMs'],s['networkEnabledAt'],attach['startedHostMs'],attach['finishedHostMs'],s['autoAttachAt']),'acknowledged setup order')
            if s['depth']:
                resume=exactly(s['key'],'Runtime.runIfWaitingForDebugger')
                need(ordered(s['autoAttachAt'],s['resumeSentAt'],resume['startedHostMs'],resume['finishedHostMs'],s['resumeAckAt']),'acknowledged resume order')
            else:need(ordered(info['finishedHostMs'],network['startedHostMs'],s['autoAttachAt'],obs['readyHostMs']),'page readiness order')
        need(isinstance(source_snapshot,list),'source snapshot required');sources={f['path']:f for f in source_snapshot}
        need(len(sources)==len(source_snapshot),'source snapshot unique');urls=set();keys=set();total=0;source_responses={}
        for r in requests:
            need(isinstance(r,dict) and r.get('sessionKey') in sessions,'response session identity');s=sessions[r['sessionKey']]
            rid=r.get('requestId');need(isinstance(rid,str) and re.fullmatch('[A-Za-z0-9_.-]{1,128}',rid),'request ID')
            need(r.get('targetId')==s['targetId'] and r.get('key')==s['key']+':'+rid and r['key'] not in keys,'request target/key');keys.add(r['key'])
            url=r.get('url');need(isinstance(url,str) and len(url)<=8192 and url not in urls and r.get('method')=='GET','unique request URL/method');urls.add(url)
            need(isinstance(r.get('requestType'),str) and 1<=len(r['requestType'])<=32,'request type')
            need(r.get('responseReceived') is True and r.get('verified') is True and r.get('transportState') in ('finished','failed'),'received response completeness')
            need(not any(re.search('error|failure',k,re.I) for k in r if k!='transportFailure'),'response error field')
            expected=r.get('expected');need(isinstance(expected,dict),'response declaration')
            n=r.get('bytes');need(type(n) is int and 0<=n<=33554432 and n==expected.get('bytes'),'received bytes');total+=n
            need(sha(r.get('responseSha256')) and r['responseSha256']==expected.get('sha256'),'received body digest')
            need(r.get('status')==expected.get('status') and mime(r.get('contentType'))==mime(r.get('mimeType'))==expected.get('mime'),'received status/MIME')
            need(ordered(s['autoAttachAt'] if not s['depth'] else s['resumeSentAt'],r.get('startedHostMs'),r.get('completedHostMs'),r.get('bodyStartedHostMs'),r.get('bodyFinishedHostMs'),obs['closingHostMs']),'response timing')
            body=exactly(s['key'],'Network.getResponseBody',rid)
            need(ordered(r['bodyStartedHostMs'],body['startedHostMs'],body['finishedHostMs'],r['bodyFinishedHostMs']),'same-session body command join')
            kind=r.get('kind')
            if kind=='source':
                path=r.get('path');need(isinstance(path,str) and path.startswith('/'),'source path');f=sources.get(path[1:])
                need(f is not None and f.get('role')=='asset' and f.get('sha256')==r.get('sourceSha256')==r['responseSha256']
                     and f.get('bytes')==n and f.get('mime')==mime(r['contentType']) and r['status']==200,'received exact source member')
                need(url=='http://127.0.0.1:39235'+path or (path=='/real-sky/native-data.js' and url=='http://127.0.0.1:39235'+path+'?nativeSkyGeneration=1'),'source request URL')
                source_responses[path]={'path':path,'sourceSha256':r['sourceSha256'],'responseSha256':r['responseSha256'],'status':200,'contentType':r['contentType']}
            else:
                hosts={'prayer-fixture':('api.aladhan.com',),'weather-unavailable':('api.open-meteo.com',),'fonts-denied':('fonts.googleapis.com','fonts.gstatic.com'),'radar-unavailable':('api.rainviewer.com',)}
                parsed=urlsplit(url);need(kind in hosts and parsed.scheme=='https' and parsed.hostname in hosts[kind] and parsed.port is None and not parsed.username and not parsed.password,'fixture destination')
                need(r['status']==(200 if kind=='prayer-fixture' else 503),'fixture status')
                if kind!='prayer-fixture':need(n==0 and r['responseSha256']==hashlib.sha256(b'').hexdigest() and mime(r['contentType'])=='text/plain','unavailable fixture body')
            if r['transportState']=='failed':need(kind not in ('source','prayer-fixture') and n==0 and isinstance(r.get('transportFailure'),str)
                                                and 1<=len(r['transportFailure'])<=4096,'declared failed transport body')
            else:need('transportFailure' not in r,'contradictory transport failure')
            i=r.get('joinedPwId');need(type(i) is int and 0<=i<len(pw),'PW join index');p=pw[i]
            need(isinstance(p,dict),'PW request record')
            need(not any(re.search('error|failure',k,re.I) for k in p if k!='transportFailure'),'PW error field')
            terms=p.get('pwTerminals');need(isinstance(terms,list) and len(terms)==1 and 'pwTerminalsTruncated' not in p,'PW terminal population')
            term=terms[0];need(isinstance(term,dict) and term.get('state')==r['transportState'] and term.get('duringClose') is False,'PW terminal transport state agreement')
            need(ordered(obs['readyHostMs'],term.get('atHostMs'),obs['closingHostMs']),'PW terminal timing')
            if r['transportState']=='failed':
                need(set(term)=={'state','atHostMs','duringClose','errorText'} and term.get('errorText')==r['transportFailure']==p.get('transportFailure'),'PW terminal failure agreement')
            else:need(set(term)=={'state','atHostMs','duringClose'} and 'transportFailure' not in p,'PW finished terminal contradiction')
            need(p.get('id')==i and all(p.get(k)==r.get(k) for k in ('url','method','requestType','kind','path','status','contentType','responseSha256')),'PW metadata join')
            need(all(p.get(k) is True for k in ('seen','routed','verified')) and p.get('fulfilledBytes')==n and p.get('fulfilledSha256')==r['responseSha256'],'PW attempt/fulfillment join')
            need(p.get('auxiliary')=={'sessionKey':s['key'],'targetId':s['targetId'],'requestId':rid},'PW same-session body identity')
            need(p.get('pwResponse',{}).get('status')==r['status'] and mime(p.get('pwResponse',{}).get('contentType'))==mime(r['contentType']),'independent PW metadata')
            if kind=='source':need(p.get('response')==source_responses[r['path']],'PW source response join')
        need(len({r['joinedPwId'] for r in requests})==len(pw) and len({p.get('url') for p in pw})==len(pw),'unique complete PW population')
        need(type(obs.get('receivedBytes')) is int and obs['receivedBytes']==total<=268435456,'received aggregate byte census')
        need(sum(c['method']=='Network.getResponseBody' for c in commands)==len(requests),'complete body command population')
        resources=raw.get('observation',{}).get('resources');need(isinstance(resources,list) and len(resources)>=2,'core resource subset')
        need(len({r.get('path') for r in resources})==len(resources) and all(r==source_responses.get(r.get('path')) for r in resources),'core resource response joins')
        need(all(p in {r['path'] for r in resources} for p in ('/index.html','/real-sky/native-sky.css')),'required entry/CSS responses')
        return []
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,OverflowError) as e:
        return [str(e) if str(e).startswith('observer ') else 'observer malformed receipt: '+str(e)]

def validate_terminal(raw,lease,supervision,expected):
    errors=[]
    def need(ok,why):
        if not ok:errors.append(why)
    need(raw.get('schema')=='salah-r0035-observation-driver/1','driver schema')
    need(raw.get('runId')==lease.get('runId')==expected['runId'],'run identity')
    need(raw.get('inputs')==expected['inputs'],'runtime/source/caller inputs')
    need(not any(re.search('error|failure|close',k,re.I) for k in raw),'raw error/close/failure field present')
    need(raw.get('completed') is True and raw.get('childExited') is True,'driver incomplete')
    need(type(supervision.get('driverReturnCode')) is int and supervision['driverReturnCode']==0,'driver exit')
    for obj in (raw,lease):
        need(type(obj.get('childExitCode')) is int and obj['childExitCode']==0 and 'childSignal' in obj and obj['childSignal'] is None,'browser clean 0/null exit')
        need(obj.get('ownerSha256')==expected['ownerSha256'] and obj.get('supervisorPid')==expected['supervisorPid'],'owner binding')
    need(lease.get('schema')=='r0040-portable-capability-lease/1' and lease.get('released') is True,'lease release')
    observed=supervision.get('browserLeaseIdentity') or {};ident=raw.get('browserProcessIdentity') or {}
    need(ident==lease.get('browserProcessIdentity'),'browser identity source/lease')
    need(raw.get('browserPid')==lease.get('browserPid')==observed.get('pid') and type(raw.get('browserPid')) is int,'browser PID identity')
    need(all(ident.get(k)==observed.get(k) for k in ('pid','pgid','sid','bootId'))
         and str(ident.get('startTicks'))==str(observed.get('startTicks'))
         and ident.get('ppid')==supervision.get('driverPid') and ident.get('executable')==expected['executable'],'browser process identity')
    need(supervision.get('cleanTerminal') is True and supervision.get('cleanupIntervention') is False
         and supervision.get('deadlineExceeded') is False and supervision.get('failures')==[] and supervision.get('leaseParseError') is None,'supervision terminal')
    need(supervision.get('allObservedOwnedProcessesAbsent') is True and supervision.get('remainingOwnedProcesses')==[]
         and supervision.get('remainingLiveOwnedProcesses')==[],'supervised empty census')
    captures=(raw.get('observation') or {}).get('captures')
    need(isinstance(captures,list) and len(captures)==expected['captureCount']
         and [c.get('index') for c in captures]==list(range(expected['captureCount'])),'complete ordered frames')
    admission=raw.get('admission') or {}
    need(admission.get('admitted') is True and admission.get('errors')==[] and admission.get('nativeQualified') is False
         and admission.get('exactScreenshotPublication')=='NOT_ESTABLISHED','bounded observation admission')
    errors.extend(validate_observer(raw,expected.get('sourceSnapshot')))
    return errors

def validate_frames(child_out,raw,count,expected_decoder):
    """Receive original PNG and straight RGBA bytes from the pinned driver decoder."""
    allowed={'lease.json','driver-receipt.json'};received=[]
    captures=raw['observation']['captures']
    if len(captures)!=count:raise ValueError('missing required frames')
    for i,c in enumerate(captures):
        name=f'frame-{i:03d}.png';p=child_out/name;allowed.add(name);meta=c['png']
        if p.is_symlink() or not p.is_file() or meta.get('filename')!=name:raise ValueError('frame path')
        decoding=meta.get('decoding')
        if not isinstance(decoding,dict) or decoding.get('schema')!='salah-r0035-png-decoding/1':raise ValueError('canonical PNG decoding receipt required')
        if expected_decoder.get('sha256')!=PNG_DECODER_SHA or decoding.get('decoderSha256')!=expected_decoder['sha256'] or decoding.get('decoderPath')!=expected_decoder['path']:
            raise ValueError('PNG decoder identity')
        if (decoding.get('width'),decoding.get('height'),decoding.get('rgbaBytes'),decoding.get('bitDepth'))!=(325,530,689000,8) or decoding.get('colorType') not in (2,6):raise ValueError('decoded PNG dimensions/data')
        if decoding.get('nativeQualified') is not False or decoding.get('requireOpaque') is not False:raise ValueError('bounded unchanged-alpha decoding required')
        if p.stat().st_size>64*1024*1024:raise ValueError('PNG byte bound')
        b=p.read_bytes()
        if len(b)<45 or b[:8]!=b'\x89PNG\r\n\x1a\n' or b[12:16]!=b'IHDR' or struct.unpack('>II',b[16:24])!=(325,530) or b[-12:]!=b'\0\0\0\0IEND\xaeB`\x82':raise ValueError('PNG structural frame identity')
        if hashlib.sha256(b).hexdigest()!=meta.get('sha256') or (meta.get('width'),meta.get('height'))!=(325,530):raise ValueError('PNG frame hash/extent')
        if decoding.get('pngSha256')!=meta['sha256'] or decoding.get('pngBytes')!=len(b):raise ValueError('decoded original PNG hash/bytes')
        rgba_name=f'frame-{i:03d}.rgba';rgba_path=child_out/rgba_name;allowed.add(rgba_name)
        if decoding.get('rgbaFilename')!=rgba_name or rgba_path.is_symlink() or not rgba_path.is_file() or rgba_path.stat().st_size!=689000:raise ValueError('decoded RGBA file/bytes')
        if digest(rgba_path)!=decoding.get('rgbaSha256'):raise ValueError('decoded RGBA hash')
        received.append({'pngFilename':name,'pngSha256':meta['sha256'],'pngBytes':len(b),'rgbaFilename':rgba_name,
            'rgbaSha256':decoding['rgbaSha256'],'rgbaBytes':689000,'width':325,'height':530,
            'decoderPath':expected_decoder['path'],'decoderSha256':expected_decoder['sha256'],'independentDecodeExecution':False})
    if {p.name for p in child_out.iterdir()}!=allowed:raise ValueError('partial/unexpected driver output population')
    return received

def arguments(argv=None):
    p=argparse.ArgumentParser(description=__doc__)
    paths=('node','supervisor','capability-source','driver','core','png-decoder','playwright-root','playwright-core-root','executable','source-root','manifest','plan','out','lock')
    hashes=('node','supervisor','capability','driver','core','png-decoder','playwright','executable','manifest','plan')
    for name in paths:p.add_argument('--'+name,type=Path,required=True)
    for name in hashes:p.add_argument('--expected-'+name+'-sha256',required=True)
    p.add_argument('--deadline-seconds',type=float,default=240)
    p.add_argument('--check-only',action='store_true')
    a=p.parse_args(argv);check_deadline(a.deadline_seconds)
    for name in paths:
        key=name.replace('-','_');value=getattr(a,key)
        if key in ('out','lock') and (value.is_symlink() or value.parent.resolve()!=value.parent):raise ValueError('output/common lock parent must be canonical, not symlink')
        setattr(a,key,absolute_path(value))
    for name in hashes:
        if not re.fullmatch('[a-f0-9]{64}',getattr(a,'expected_'+name.replace('-','_')+'_sha256')):raise ValueError('expected SHA-256 must be lowercase hexadecimal')
    if a.expected_supervisor_sha256!=SUPERVISOR_SHA or a.expected_capability_sha256!=CAPABILITY_SHA:raise ValueError('unchanged reviewed supervision/capability source required')
    if a.expected_png_decoder_sha256!=PNG_DECODER_SHA:raise ValueError('unchanged reviewed PNG decoder required')
    if a.out==a.lock or a.out.is_relative_to(a.lock) or a.lock.is_relative_to(a.out):raise ValueError('fresh output and genuine common lock must be separate')
    return a

def preflight(a):
    if sys.platform!='linux':raise ValueError('Linux PID-fd supervisor required')
    if a.out.exists() or a.lock.exists():raise FileExistsError('fresh output and unheld common lock required')
    if not a.out.parent.is_dir() or not a.lock.parent.is_dir():raise FileNotFoundError('existing output and common-lock parents required')
    files=[];inputs={}
    for name,key in [('node','node'),('supervisor','supervisor'),('capability','capability_source'),('driver','driver'),('core','core'),('png_decoder','png_decoder'),('executable','executable'),('manifest','manifest'),('plan','plan')]:
        row=file_identity(getattr(a,key))
        if row['sha256']!=getattr(a,'expected_'+name+'_sha256'):raise ValueError('pinned input identity '+name)
        files.append(row);inputs[name]=row['sha256']
    for name,p in [('wrapper',Path(__file__).resolve()),('python',Path(sys.executable).resolve())]:
        row=file_identity(p);files.append(row);inputs[name]=row['sha256']
    inputs['playwright'],packages=package_inventory(a.playwright_root,a.playwright_core_root)
    if inputs['playwright']!=a.expected_playwright_sha256:raise ValueError('Playwright complete package inventory identity')
    files.extend(packages)
    manifest=json.loads(a.manifest.read_bytes());source=admit_manifest(a.source_root,manifest);plan=json.loads(a.plan.read_bytes())
    if type(plan.get('captureCount')) is not int or not 1<=plan['captureCount']<=60:raise ValueError('capture population')
    return {'inputs':inputs,'inputFiles':files,'sourceSnapshot':source,'plan':plan}

def unchanged(before,a):
    for f in before['inputFiles']:
        if file_identity(Path(f['path']))!=f:raise ValueError('input changed: '+f['path'])
    package_sha,_=package_inventory(a.playwright_root,a.playwright_core_root)
    if package_sha!=before['inputs']['playwright']:raise ValueError('runtime package population changed')
    if admit_manifest(a.source_root,json.loads(a.manifest.read_bytes()))!=before['sourceSnapshot']:raise ValueError('source population changed')

def main(argv=None):
    started=time.monotonic();a=arguments(argv);before=preflight(a)
    if a.check_only:
        print(json.dumps({'status':'PREFLIGHT_ONLY','inputs':before['inputs'],'sourceCount':len(before['sourceSnapshot']),'browserLaunched':False}));return 0
    remaining=a.deadline_seconds-(time.monotonic()-started)
    if remaining<=1:raise ValueError('whole-run deadline consumed by preparation')
    sys.dont_write_bytecode=True
    spec=importlib.util.spec_from_file_location('reviewed_r0040_supervisor',a.supervisor)
    supervisor=importlib.util.module_from_spec(spec);spec.loader.exec_module(supervisor)
    a.out.mkdir(mode=0o700);child_out=a.out/'observation';run_id='r35-'+secrets.token_hex(16)
    owner=f'R0040 supervised R0035 observation {run_id} / PID {os.getpid()} / {supervisor.utc()}\n'.encode()
    owner_sha=hashlib.sha256(owner).hexdigest();owner_file=a.lock/'owner.txt'
    lock_identity=None;lock_acquired=False;supervision_entered=False
    lock={'path':str(a.lock),'directoryIdentity':None,'ownerFile':str(owner_file),'ownerSha256':owner_sha,
          'supervisorPid':os.getpid(),'released':False,'releaseBasis':None}
    result={'schema':'salah-r0035-observation-wrapper/1','runId':run_id,'admitted':False,'failures':[],
            'scope':'Caller-bound passive diagnostic observations only; no native/perceptual or exact-publication acceptance'}
    terminal=None
    try:
        # Coverage begins before acquisition. A matching complete owner can still
        # be proved if flush/fsync raises; uncertain ownership is never released.
        a.lock.mkdir(mode=0o700);lock_acquired=True
        st=a.lock.stat();lock_identity={'device':st.st_dev,'inode':st.st_ino};lock['directoryIdentity']=lock_identity
        with owner_file.open('xb') as stream:stream.write(owner);stream.flush();os.fsync(stream.fileno())
        supervisor.write_new(a.out/'inputs-before.json',before)
        supervisor.write_new(a.out/'lock-acquisition.json',lock)
        path_names=('node','supervisor','capability_source','driver','core','png_decoder','playwright_root','playwright_core_root','executable','source_root','manifest','plan')
        cfg={'runId':run_id,'paths':{k:str(getattr(a,k)) for k in path_names},'inputs':before['inputs'],'inputFiles':before['inputFiles'],
             'sourceSnapshot':before['sourceSnapshot'],'ownerFile':str(owner_file),'ownerSha256':owner_sha,'childOut':str(child_out),
             'remainingSeconds':max(0,a.deadline_seconds-(time.monotonic()-started))}
        if cfg['remainingSeconds']<=1:raise ValueError('whole-run deadline before launch')
        cfg_path=a.out/'driver-input.json';supervisor.write_new(cfg_path,cfg)
        cfg_identity=file_identity(cfg_path)
        command=[str(a.node),str(a.driver),'--input',str(cfg_path),'--expected-input-sha256',cfg_identity['sha256']]
        supervisor.write_new(a.out/'invocation.json',{'argv':command,'cwd':str(a.driver.parent),'deadlineSeconds':cfg['remainingSeconds'],
            'inputIdentity':cfg_identity,'supervisorSha256':SUPERVISOR_SHA,'termSeconds':5,'killSeconds':5})
        # Explicit env avoids ambient proxy/Node loaders changing the reviewed tuple.
        env={k:v for k,v in os.environ.items() if k not in ('NODE_OPTIONS','NODE_PATH','NODE_USE_ENV_PROXY','HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy')}
        # Once this boundary is entered, an exception may follow a real spawn.
        # Only a returned canonical empty census can then authorize lock release.
        supervision_entered=True
        terminal=supervisor.supervise(command,a.driver.parent,a.out/'supervision',child_out/'lease.json',a.executable,
            deadline_seconds=cfg['remainingSeconds'],term_seconds=5,kill_seconds=5,env=env)
        validate_generated_input(cfg_identity)
        raw=supervisor.read_json(child_out/'driver-receipt.json');lease=supervisor.read_json(child_out/'lease.json')
        expected={'runId':run_id,'inputs':before['inputs'],'ownerSha256':owner_sha,'supervisorPid':os.getpid(),
                  'executable':str(a.executable),'captureCount':before['plan']['captureCount'],'sourceSnapshot':before['sourceSnapshot']}
        errors=validate_terminal(raw,lease,terminal,expected)
        if raw.get('sourceSnapshot')!=before['sourceSnapshot']:errors.append('source snapshot differs')
        if raw.get('ownerFile')!=str(owner_file):errors.append('owner path differs')
        if not isinstance(raw.get('launchArgv'),list) or not raw['launchArgv'] or raw['launchArgv'][0]!=str(a.executable):errors.append('actual browser argv absent/different')
        decoded_outputs=validate_frames(child_out,raw,expected['captureCount'],{'path':str(a.png_decoder),'sha256':before['inputs']['png_decoder']})
        unchanged(before,a);validate_generated_input(cfg_identity)
        if time.monotonic()-started>a.deadline_seconds+10:errors.append('whole-run plus cleanup bound exceeded')
        supervisor.write_new(a.out/'validation.json',{'errors':errors,'sourceUnchanged':True,'inputFilesUnchanged':True,
            'generatedInputUnchanged':True,'generatedInputIdentity':cfg_identity,'receivedDecodings':decoded_outputs,
            'rawReceiptSha256':digest(child_out/'driver-receipt.json'),
            'scope':'Independent PNG/RGBA byte, decoder and complete auxiliary-CDP receipt receiving; no independent body re-acquisition, decode execution, native startup-performance or perceptual judgment'})
        if errors:raise ValueError('; '.join(errors))
        result['admitted']=True
    except (Exception,KeyboardInterrupt) as e:
        result['failures'].append({'type':type(e).__name__,'message':str(e)})
    finally:
        absent=isinstance(terminal,dict) and terminal.get('allObservedOwnedProcessesAbsent') is True and terminal.get('remainingOwnedProcesses')==[] and terminal.get('remainingLiveOwnedProcesses')==[]
        release_basis='supervision-never-entered' if not supervision_entered else 'supervised-empty-owned-census' if absent else None
        try:
            if lock_acquired and release_basis and lock_matches(a.lock,owner,lock_identity):
                owner_file.unlink();a.lock.rmdir();lock['released']=True;lock['releaseBasis']=release_basis
            elif lock_acquired:result['failures'].append({'type':'CleanupOrOwnerUnproved'})
        except OSError as e:result['failures'].append({'type':'LockRelease','message':str(e)})
        lock['acquired']=lock_acquired;lock['supervisionEntered']=supervision_entered
        # No child census is invented for the never-started or uncertain paths.
        if isinstance(terminal,dict):lock['allObservedOwnedProcessesAbsent']=terminal.get('allObservedOwnedProcessesAbsent')
        try:supervisor.write_new(a.out/'lock-terminal.json',lock)
        except OSError as e:result['failures'].append({'type':'LockTerminalReceipt','message':str(e)})
    result['admitted']=result['admitted'] and lock['released'] and not result['failures'];result['lockReleased']=lock['released']
    result['elapsedSeconds']=time.monotonic()-started
    try:supervisor.write_new(a.out/'wrapper-receipt.json',result)
    except OSError as e:result['admitted']=False;result['failures'].append({'type':'WrapperReceipt','message':str(e)})
    try:supervisor.write_new(a.out/'artifact-manifest.json',{'files':[{'path':str(p.relative_to(a.out)),'bytes':p.stat().st_size,'sha256':digest(p)} for p in sorted(a.out.rglob('*')) if p.is_file()]})
    except OSError as e:result['admitted']=False;result['failures'].append({'type':'ArtifactManifest','message':str(e)})
    # A positive receipt is never sufficient without the clean wrapper exit.
    # If output storage fails, stdout preserves the failures and exit is nonzero.
    print(json.dumps(result));return 0 if result['admitted'] else 2

if __name__=='__main__':raise SystemExit(main())

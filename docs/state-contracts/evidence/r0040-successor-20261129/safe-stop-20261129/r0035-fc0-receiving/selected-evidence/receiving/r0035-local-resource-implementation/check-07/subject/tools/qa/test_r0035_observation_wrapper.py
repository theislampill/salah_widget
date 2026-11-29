"""Pure wrapper admission controls. Never launch a supervisor, Node or browser."""
import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import struct
import unittest
from unittest import mock
from types import SimpleNamespace
from contextlib import redirect_stdout
import io
import zlib

DECODER_SHA='9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567'
DECODER={'path':'/declared/canonical/png.cjs','sha256':DECODER_SHA}

def observer_fixture():
    """Hand-declared complete receipt; parent never re-acquires its received bodies."""
    bounds={'attempts':512,'bodyBytes':33554432,'totalBytes':268435456,'commands':2048,
            'directWorkers':2,'nestedWorkers':4,'maxDepth':2,'setupMs':5000,'bodyMs':30000,
            'pageResource':33554432,'pageTotal':67108864,'workerResource':67108864,'workerTotal':100663296,
            'nestedResource':1048576,'nestedTotal':1048576,'aggregateBuffers':272629760,'errors':128,'errorChars':4096,
            'pngBytes':5242880,'pngUrlChars':6990530,'blobUrlChars':256,'scriptBytes':262144,'debuggerCache':262144,'parseEvents':64}
    sessions=[{'key':'page','parentKey':None,'sessionId':None,'targetId':'T0','type':'page','depth':0,'waitingForDebugger':False,
               'attachedHostMs':0,'networkEnabledAt':2,'autoAttachAt':3,'resumeSentAt':None,'resumeAckAt':None,
               'buffers':{'maxResourceBufferSize':33554432,'maxTotalBufferSize':67108864},'transportClosed':True,'closedBy':'page-session-close','closedHostMs':12},
              {'key':'page/w','parentKey':'page','sessionId':'w','targetId':'TW','type':'worker','depth':1,'waitingForDebugger':True,
               'attachedHostMs':4,'networkEnabledAt':5,'autoAttachAt':6,'resumeSentAt':7,'resumeAckAt':8,
               'buffers':{'maxResourceBufferSize':67108864,'maxTotalBufferSize':100663296},'transportClosed':True,'closedBy':'page-session-close','closedHostMs':12}]
    commands=[]
    for session,method,start,end in [('page','Target.getTargetInfo',0,1),('page','Network.enable',1,2),('page','Target.setAutoAttach',2,3),
                                    ('page/w','Network.enable',4,5),('page/w','Target.setAutoAttach',5,6),('page/w','Runtime.runIfWaitingForDebugger',7,8)]:
        commands.append({'sessionKey':session,'id':len(commands)+1,'method':method,'startedHostMs':start,'finishedHostMs':end,'deadlineHostMs':start+5000,'status':'ack'})
        if method=='Network.enable':commands[-1]['parameters']=copy.deepcopy(next(s['buffers'] for s in sessions if s['key']==session))
        if method=='Target.setAutoAttach':commands[-1]['parameters']={'autoAttach':True,'waitForDebuggerOnStart':True,'flatten':False}
    requests=[];pw=[];sources=[];resources=[]
    for i,(p,mime,body,session,target) in enumerate([('index.html','text/html',b'<html>','page','T0'),('real-sky/native-sky.css','text/css',b'.c{}','page','T0'),('asset.bin','application/octet-stream',b'abc','page/w','TW')]):
        digest=hashlib.sha256(body).hexdigest();request_id='R'+str(i);url='http://127.0.0.1:39235/'+p
        request={'key':session+':'+request_id,'sessionKey':session,'targetId':target,'requestId':request_id,'url':url,'method':'GET','requestType':'fetch',
                 'kind':'source','path':'/'+p,'startedHostMs':8,'expected':{'status':200,'mime':mime,'bytes':len(body),'sha256':digest},
                 'responseReceived':True,'responseCount':1,'terminalCount':1,'responseHostMs':8.2,'status':200,'contentType':mime,'mimeType':mime,'completedHostMs':8.5,'transportState':'finished',
                 'bodyStartedHostMs':8.6,'bodyFinishedHostMs':9,'bytes':len(body),'responseSha256':digest,'sourceSha256':digest,'verified':True,'joinedPwId':i}
        requests.append(request)
        commands.append({'sessionKey':session,'id':len(commands)+1,'method':'Network.getResponseBody','requestId':request_id,
                         'startedHostMs':8.6,'finishedHostMs':9,'deadlineHostMs':30008.6,'status':'ack'})
        response={'path':'/'+p,'sourceSha256':digest,'responseSha256':digest,'status':200,'contentType':mime}
        pw.append({'id':i,'url':url,'method':'GET','requestType':'fetch','kind':'source','path':'/'+p,'seen':True,'routed':True,'verified':True,
                   'fulfilledSha256':digest,'fulfilledBytes':len(body),'pwResponse':{'status':200,'contentType':mime},
                   'pwTerminals':[{'state':'finished','atHostMs':8.7,'duringClose':False}],
                   'auxiliary':{'sessionKey':session,'targetId':target,'requestId':request_id},'status':200,'contentType':mime,'responseSha256':digest,'response':response})
        sources.append({'path':p,'bytes':len(body),'sha256':digest,'mime':mime,'role':'asset'})
        if i<2:resources.append(response)
    script=b'self.onmessage=()=>2;';script_hash=hashlib.sha256(script).hexdigest()
    sky_owner={'path':'real-sky/native-sky.js','bytes':3,'sha256':hashlib.sha256(b'abc').hexdigest(),'mime':'text/javascript','role':'asset'}
    sources.append(sky_owner)
    def url_identity(value,scheme):
        return {'scheme':scheme,'length':len(value),'sha256':hashlib.sha256(value.encode()).hexdigest(),'hashOmitted':False,
                'preview':'blob:[identifier redacted]' if scheme=='blob' else 'data:[payload redacted]'}
    catalogue={'schema':'salah-r0035-local-catalogue/1','workers':{
        'sky':{'ownerPath':'/real-sky/native-sky.js','ownerSha256':sky_owner['sha256'],'anchor':'startNativeSkyAssets(pack=>startNativeSky(pack,',
               'bytes':20,'sha256':hashlib.sha256(b'self.onmessage=()=>1;').hexdigest()},
        'moon':{'ownerPath':'/index.html','ownerSha256':sources[0]['sha256'],'anchor':'window.SalahMoonRuntime?.installWorkerSource(',
                'bytes':len(script),'sha256':script_hash}},'png':[]}
    for role,encoded,payload,anchor in [('albedo','YQ==',b'a','const MOON_ALBEDO='),('normal','Yg==',b'b','const MOON_NORMAL=')]:
        catalogue['png'].append({'role':role,'ownerPath':'/index.html','ownerSha256':sources[0]['sha256'],'anchor':anchor,
            'urlIdentity':url_identity('data:image/png;base64,'+encoded,'data'),'payloadBytes':1,'payloadSha256':hashlib.sha256(payload).hexdigest()})
    blob=url_identity('blob:http://127.0.0.1:39235/00000000-0000-4000-8000-000000000001','blob')
    parse={'sessionKey':'page/w','scriptId':'entry','urlIdentity':copy.deepcopy(blob),'language':'JavaScript','isLiveEdit':False,'atHostMs':8.05,'kind':'entry'}
    def command(method,start,end,**fields):
        c={'sessionKey':'page/w','id':len(commands)+1,'method':method,'startedHostMs':start,'finishedHostMs':end,
           'deadlineHostMs':start+5000,'acknowledgedHostMs':end,'status':'ack',**fields};commands.append(c);return c
    command('Debugger.enable',6.1,6.2,parameters={'maxScriptsCacheSize':262144})
    source_command=command('Debugger.getScriptSource',8.06,8.1,scriptId='entry')
    command('Debugger.disable',8.12,8.15)
    sessions[1].update(urlIdentity=blob,debuggerEnabledAt=6.2,debuggerDisabledAt=8.15,entryParse=parse,sourceStarted=True,
        entrySource={'sessionKey':'page/w','targetId':'TW','scriptId':'entry','commandId':source_command['id'],'role':'moon',
                     'bytes':len(script),'sha256':script_hash,'receivedHostMs':8.11})
    for c in list(commands):
        c['acknowledgedHostMs']=c['finishedHostMs']
        if c['startedHostMs']>=8.2:c['deadlineHostMs']=min(c['deadlineHostMs'],108.2)
        if c['sessionKey']=='page/w':
            outer={'sessionKey':'page','id':len(commands)+1,'method':'Target.sendMessageToTarget','childSessionId':'w',
                   'innerCommandId':c['id'],'innerMethod':c['method'],'startedHostMs':c['startedHostMs'],
                   'finishedHostMs':c['finishedHostMs'],'acknowledgedHostMs':c['finishedHostMs'],
                   'deadlineHostMs':min(c['deadlineHostMs'],c['startedHostMs']+5000),'status':'ack'}
            c['outerCommandId']=outer['id'];commands.append(outer)
    requests.append({'key':'page:B','sessionKey':'page','targetId':'T0','requestId':'B','urlIdentity':copy.deepcopy(blob),
        'method':'GET','requestType':'script','kind':'local-blob-worker','startedHostMs':7.5,'responseHostMs':7.6,'responseUrlIdentity':copy.deepcopy(blob),
        'responseReceived':True,'responseCount':1,'terminalCount':1,'status':200,'contentType':'text/javascript','mimeType':'text/javascript',
        'completedHostMs':7.7,'transportState':'finished','verified':True})
    receipt={'schema':'salah-r0035-response-observer/2','transport':'public-page-cdp-nonflat/1','nativeStartupPerformance':False,'bounds':bounds,
             'ready':True,'complete':True,'closed':True,'diagnosticTruncated':False,'sessions':sessions,'commands':commands,'requests':requests,'errors':[],
             'receivedBytes':13+len(script),'byteCounts':{'http':13,'png':0,'scripts':len(script)},'catalogue':catalogue,'parseEvents':[parse],
             'workerGroups':[{'mode':'parent-group','ownerSessionKey':'page','urlSha256':blob['sha256'],'targetKeys':['page/w'],'requestKeys':['page:B'],'pwIds':[]}],
             'localCounts':{'png':0,'blob':1,'rejected':0,'unclassified':0},'overflowRequests':{'count':0,'first':None},'eventCounts':{'requests':4,'responses':4,'terminals':4},
             'readiness':{'navigationReturnedHostMs':8.2,'startedHostMs':8.2,'deadlineHostMs':108.2,'positiveHostMs':9.5},
             'deadlineHostMs':300000,'pendingCommands':0,'pendingBodies':0,'pendingSetups':0,'pendingSources':0,
             'startedHostMs':0,'readyHostMs':3,'closingHostMs':11,'closedHostMs':12,'joinedCount':3}
    return receipt,pw,sources,resources

def frame_fixture():
    def chunk(kind,data):
        return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data))
    rgba=bytes(325*530*4)
    body=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',325,530,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(bytes((325*4+1)*530)))+chunk(b'IEND',b'')
    decoding={'schema':'salah-r0035-png-decoding/1','decoderPath':DECODER['path'],'decoderSha256':DECODER_SHA,
              'pngSha256':hashlib.sha256(body).hexdigest(),'pngBytes':len(body),'rgbaSha256':hashlib.sha256(rgba).hexdigest(),
              'rgbaBytes':len(rgba),'rgbaFilename':'frame-000.rgba','width':325,'height':530,'bitDepth':8,'colorType':6,
              'requireOpaque':False,'allOpaque':False,'nativeQualified':False,'alphaSource':'rgba'}
    raw={'observation':{'captures':[{'png':{'filename':'frame-000.png','sha256':decoding['pngSha256'],'width':325,'height':530,'decoding':decoding}}]}}
    return body,rgba,raw

HERE=Path(__file__).resolve().parent
api=None
if (HERE/'run-r0035-observation.py').exists():
    spec=importlib.util.spec_from_file_location('r35_observation_wrapper',HERE/'run-r0035-observation.py')
    api=importlib.util.module_from_spec(spec);spec.loader.exec_module(api)

class Admission(unittest.TestCase):
    def call(self,name,*args):
        self.assertTrue(callable(getattr(api,name,None)),'caller '+name+' is implemented')
        return getattr(api,name)(*args)

    def witness(self):
        identity={'pid':22,'ppid':21,'pgid':22,'sid':22,'startTicks':'123','bootId':'boot','executable':'/cft'}
        inputs={'driver':'a'*64,'node':'b'*64,'playwright':'c'*64,'executable':'d'*64,'core':'e'*64}
        expected={'runId':'r35-a','inputs':inputs,'ownerSha256':'f'*64,'supervisorPid':20,'executable':'/cft','captureCount':2}
        raw={'schema':'salah-r0035-observation-driver/1','runId':'r35-a','inputs':copy.deepcopy(inputs),'completed':True,
             'ownerSha256':'f'*64,'supervisorPid':20,'browserPid':22,'browserProcessIdentity':identity,
             'childExited':True,'childExitCode':0,'childSignal':None,
             'observation':{'captures':[{'index':0,'beforeHostMs':9.6,'afterHostMs':9.8},{'index':1,'beforeHostMs':10,'afterHostMs':10.2}]},
             'admission':{'admitted':True,'errors':[],'nativeQualified':False,'exactScreenshotPublication':'NOT_ESTABLISHED'}}
        lease={'schema':'r0040-portable-capability-lease/1','runId':'r35-a','ownerSha256':'f'*64,'supervisorPid':20,
               'browserPid':22,'browserProcessIdentity':copy.deepcopy(identity),'released':True,'childExitCode':0,'childSignal':None}
        sup={'cleanTerminal':True,'allObservedOwnedProcessesAbsent':True,'driverPid':21,'driverReturnCode':0,
             'browserLeaseIdentity':copy.deepcopy(identity),'remainingOwnedProcesses':[],'remainingLiveOwnedProcesses':[],
             'failures':[],'cleanupIntervention':False,'deadlineExceeded':False,'leaseParseError':None}
        observer,requests,sources,resources=observer_fixture()
        raw['observer']=observer;raw['requests']=requests;raw['sourceSnapshot']=copy.deepcopy(sources);expected['sourceSnapshot']=sources
        expected['localCatalogue']=copy.deepcopy(observer['catalogue']);expected['readinessMs']=100
        raw['observation']['resources']=resources
        raw['proxyBlocked']=[]
        raw['attemptLedger']={'schema':'salah-r0035-attempt-ledger/2','limit':512,'methodChars':32,'urlChars':8192,
                              'pwCount':3,'pwHttpCount':3,'pwLocalCount':0,'auxiliaryLocalCount':1,'proxyCount':0,'totalCount':4,'proxyRetained':0,
                              'overflow':False,'truncated':False,'errors':[],'budgetScope':'conservative-observations; HTTP auxiliary counterparts excluded'}
        return raw,lease,sup,expected

    def reject(self,edit,part):
        values=self.witness();edit(*values)
        errors=self.call('validate_terminal',*values)
        self.assertTrue(any(part in e for e in errors),errors)

    def test_clean_exact_terminal_is_admitted_as_observation_only(self):
        self.assertEqual(self.call('validate_terminal',*self.witness()),[])

    def test_foreign_owner_and_changed_start_identity_are_refused(self):
        self.reject(lambda r,l,s,e:l.update(ownerSha256='0'*64),'owner')
        self.reject(lambda r,l,s,e:s['browserLeaseIdentity'].update(startTicks='124'),'identity')

    def test_nonzero_driver_and_browser_exit_are_refused(self):
        self.reject(lambda r,l,s,e:s.update(driverReturnCode=2),'driver')
        self.reject(lambda r,l,s,e:r.update(childExitCode=1),'browser')
        self.reject(lambda r,l,s,e:r.update(childExitCode=False),'browser')
        self.reject(lambda r,l,s,e:l.pop('childSignal'),'browser')

    def test_even_empty_error_field_is_refused(self):
        self.reject(lambda r,l,s,e:r.update(error=None),'error')

    def test_missing_or_partial_observer_receipt_is_refused(self):
        self.reject(lambda r,l,s,e:r.pop('observer'),'observer')
        for key,value in [('complete',False),('closed',False),('pendingBodies',1),('diagnosticTruncated',True),('schema','old')]:
            self.reject(lambda r,l,s,e:r['observer'].update({key:value}),'observer')

    def test_observer_errors_and_unacknowledged_inner_commands_are_refused(self):
        self.reject(lambda r,l,s,e:r['observer']['errors'].append({'sessionKey':'page/w','message':'original protocol error'}),'observer')
        self.reject(lambda r,l,s,e:r['observer']['commands'][3].update(status='pending'),'observer')
        self.reject(lambda r,l,s,e:r['observer']['commands'].pop(5),'observer')

    def test_observer_cannot_hide_a_failed_source_attempt_in_the_pw_population(self):
        self.reject(lambda r,l,s,e:r['requests'][0].update(transportFailure='net::ERR_ABORTED'),'observer')
        self.reject(lambda r,l,s,e:r['requests'][0].update(error=None),'observer')

    def unavailable_witness(self,failed=False):
        values=self.witness();raw=values[0];aux=raw['observer']['requests'][2];pw=raw['requests'][2]
        empty=hashlib.sha256(b'').hexdigest();url='https://api.open-meteo.com/v1/forecast?latitude=24.47&longitude=39.61'
        common={'url':url,'kind':'weather-unavailable','status':503,'contentType':'text/plain','responseSha256':empty}
        aux.update(common);pw.update(common)
        for row in (aux,pw):row.pop('path',None);row.pop('sourceSha256',None)
        aux.update(mimeType='text/plain',bytes=0,expected={'status':503,'mime':'text/plain','bytes':0,'sha256':empty})
        pw.update(fulfilledBytes=0,fulfilledSha256=empty,pwResponse={'status':503,'contentType':'text/plain'});pw.pop('response')
        raw['observer']['receivedBytes']=10+raw['observer']['byteCounts']['scripts'];raw['observer']['byteCounts']['http']=10
        if failed:
            aux.update(transportState='failed',transportFailure='net::ERR_ABORTED');pw['transportFailure']='net::ERR_ABORTED'
            pw['pwTerminals'][0].update(state='failed',errorText='net::ERR_ABORTED')
        return values

    def test_observer_matching_finished_and_allowed_failed_terminals_remain_admissible(self):
        for failed in (False,True):self.assertEqual(self.call('validate_terminal',*self.unavailable_witness(failed)),[])

    def test_observer_requires_an_explicit_pw_terminal_for_every_request(self):
        self.reject(lambda r,l,s,e:r['requests'][0].pop('pwTerminals'),'observer')
        self.reject(lambda r,l,s,e:r['requests'][0].update(pwTerminals=[]),'observer')

    def test_observer_refuses_disagreeing_pw_and_aux_terminal_states(self):
        for aux_failed in (False,True):
            values=self.unavailable_witness(aux_failed);pw=values[0]['requests'][2]
            if aux_failed:pw['pwTerminals'][0]={'state':'finished','atHostMs':8.7,'duringClose':False};pw.pop('transportFailure')
            else:pw['pwTerminals'][0].update(state='failed',errorText='net::ERR_ABORTED');pw['transportFailure']='net::ERR_ABORTED'
            self.assertTrue(any('observer' in e for e in self.call('validate_terminal',*values)))

    def test_observer_refuses_unequal_failed_terminal_diagnostics(self):
        values=self.unavailable_witness(True);pw=values[0]['requests'][2]
        pw['transportFailure']='net::ERR_FAILED';pw['pwTerminals'][0]['errorText']='net::ERR_FAILED'
        self.assertTrue(any('observer' in e for e in self.call('validate_terminal',*values)))

    def test_observer_refuses_duplicate_late_or_unbounded_pw_terminals(self):
        self.reject(lambda r,l,s,e:r['requests'][0]['pwTerminals'].append(copy.deepcopy(r['requests'][0]['pwTerminals'][0])),'observer')
        self.reject(lambda r,l,s,e:r['requests'][0]['pwTerminals'][0].update(duringClose=True),'observer')
        self.reject(lambda r,l,s,e:r['requests'][0]['pwTerminals'][0].update(atHostMs=12),'observer')
        self.reject(lambda r,l,s,e:r['requests'][0].update(pwTerminalsTruncated=True),'observer')
        values=self.unavailable_witness(True);pw=values[0]['requests'][2];aux=values[0]['observer']['requests'][2]
        pw['transportFailure']=aux['transportFailure']='X'*4097;pw['pwTerminals'][0]['errorText']=pw['transportFailure']
        self.assertTrue(any('observer' in e for e in self.call('validate_terminal',*values)))

    def proxy_witness(self,count):
        values=self.witness();raw=values[0]
        raw['proxyBlocked']=[{'method':'CONNECT','url':'fonts.googleapis.com:443','kind':'fonts-denied'} for _ in range(count)]
        raw['attemptLedger'].update(proxyCount=count,proxyRetained=count,totalCount=4+count)
        return values

    def test_parent_admits_512_combined_attempts_and_refuses_513(self):
        self.assertEqual(self.call('validate_terminal',*self.proxy_witness(508)),[])
        self.assertTrue(any('attempt' in e for e in self.call('validate_terminal',*self.proxy_witness(509))))

    def test_parent_requires_complete_attempt_counts_and_refuses_overflow_or_truncation(self):
        self.reject(lambda r,l,s,e:r.pop('attemptLedger'),'attempt')
        self.reject(lambda r,l,s,e:r.pop('proxyBlocked'),'attempt')
        for key,value in [('pwCount',2),('proxyCount',1),('totalCount',3),('proxyRetained',1),('overflow',True),('truncated',True),('errors',['original overflow'])]:
            self.reject(lambda r,l,s,e:r['attemptLedger'].update({key:value}),'attempt')

    def test_parent_refuses_oversized_or_unexpected_retained_proxy_attempts(self):
        for patch in ({'method':'X'*33},{'url':'x'*8193},{'url':'unlisted.invalid:443'},{'kind':'unexpected'}):
            values=self.proxy_witness(1);values[0]['proxyBlocked'][0].update(patch)
            self.assertTrue(any('attempt' in e for e in self.call('validate_terminal',*values)))

    def test_observer_wrong_session_source_bytes_and_url_ambiguity_are_refused(self):
        self.reject(lambda r,l,s,e:r['observer']['requests'][0].update(sessionKey='foreign'),'observer')
        self.reject(lambda r,l,s,e:r['requests'][0]['auxiliary'].update(targetId='foreign'),'observer')
        self.reject(lambda r,l,s,e:r['observer']['requests'][0].update(responseSha256='0'*64),'observer')
        self.reject(lambda r,l,s,e:r['observer']['requests'][1].update(url=r['observer']['requests'][0]['url']),'observer')
        self.reject(lambda r,l,s,e:r['observer']['requests'][0].update(joinedPwId=1),'observer')
        self.reject(lambda r,l,s,e:r['observation']['resources'][0].update(responseSha256='0'*64),'observer')

    def test_observer_setup_order_deadlines_and_declared_caps_are_required(self):
        self.reject(lambda r,l,s,e:r['observer']['sessions'][1].update(resumeSentAt=4.5),'observer')
        self.reject(lambda r,l,s,e:r['observer']['sessions'][1].update(waitingForDebugger=False),'observer')
        self.reject(lambda r,l,s,e:r['observer']['sessions'][1]['buffers'].update(maxTotalBufferSize=999999999),'observer')
        self.reject(lambda r,l,s,e:r['observer']['commands'][0].update(finishedHostMs=6000),'observer')
        self.reject(lambda r,l,s,e:r['observer'].update(receivedBytes=268435457),'observer')

    def test_observer_terminal_census_requires_every_received_request_and_actual_source_member(self):
        self.reject(lambda r,l,s,e:r['observer']['requests'].pop(),'observer')
        self.reject(lambda r,l,s,e:r['requests'].pop(),'observer')
        self.reject(lambda r,l,s,e:e['sourceSnapshot'].pop(),'observer')
        self.reject(lambda r,l,s,e:r['observer']['sessions'][1].update(transportClosed=False),'observer')

    def test_missing_frame_stale_run_and_changed_input_are_refused(self):
        self.reject(lambda r,l,s,e:r['observation']['captures'].pop(),'frames')
        self.reject(lambda r,l,s,e:r.update(runId='old'),'run')
        self.reject(lambda r,l,s,e:r['inputs'].update(core='0'*64),'inputs')

    def test_supervised_census_and_no_intervention_are_required(self):
        self.reject(lambda r,l,s,e:s.update(remainingOwnedProcesses=[{'pid':22}]),'census')
        self.reject(lambda r,l,s,e:s.update(cleanupIntervention=True),'supervision')

    def test_source_manifest_checks_bytes_and_refuses_traversal_symlinks(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);body=b'unchanged';(root/'index.html').write_bytes(body)
            manifest={'schema':'salah-r0035-source-manifest/1','files':[{'path':'index.html','bytes':9,
                'sha256':hashlib.sha256(body).hexdigest(),'mime':'text/html','role':'asset'}]}
            self.assertEqual(len(self.call('admit_manifest',root,manifest)),1)
            (root/'index.html').write_bytes(b'changed')
            with self.assertRaisesRegex(ValueError,'identity'):self.call('admit_manifest',root,manifest)
            manifest['files'][0]['path']='../index.html'
            with self.assertRaisesRegex(ValueError,'path'):self.call('admit_manifest',root,manifest)
            manifest['files'][0]['path']='index.html';(root/'index.html').unlink();(root/'other').write_bytes(body);(root/'index.html').symlink_to('other')
            with self.assertRaisesRegex(ValueError,'symlink'):self.call('admit_manifest',root,manifest)

    def test_deadline_and_genuine_absolute_lock_are_not_optional(self):
        with self.assertRaisesRegex(ValueError,'deadline'):self.call('check_deadline',301)
        with self.assertRaisesRegex(ValueError,'deadline'):self.call('check_deadline',float('nan'))
        self.assertEqual(self.call('check_deadline',300),300)
        with self.assertRaisesRegex(ValueError,'absolute'):self.call('absolute_path',Path('relative-lock'))

    def test_owner_symlink_or_replaced_lock_cannot_be_released(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);lock=root/'common.lock';lock.mkdir();owner=lock/'owner.txt';owner.write_bytes(b'owner')
            identity={'device':lock.stat().st_dev,'inode':lock.stat().st_ino}
            self.assertTrue(self.call('lock_matches',lock,b'owner',identity))
            (root/'foreign-owner').write_bytes(b'owner');owner.unlink();owner.symlink_to(root/'foreign-owner')
            self.assertFalse(self.call('lock_matches',lock,b'owner',identity))
            owner.unlink();lock.rename(root/'old-lock');lock.mkdir();(lock/'owner.txt').write_bytes(b'owner')
            self.assertFalse(self.call('lock_matches',lock,b'owner',identity))

    def test_actual_frame_population_and_hash_are_required(self):
        # Parent receives canonical decoding evidence; only the Node controls execute the decoder.
        body,rgba,raw=frame_fixture()
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);frame=root/'frame-000.png';frame.write_bytes(body)
            (root/'frame-000.rgba').write_bytes(rgba)
            (root/'lease.json').write_text('{}');(root/'driver-receipt.json').write_text('{}')
            self.call('validate_frames',root,raw,1,DECODER)
            frame.write_bytes(body[:-13]+b'x'+body[-12:])
            with self.assertRaisesRegex(ValueError,'hash'):self.call('validate_frames',root,raw,1,DECODER)
            frame.write_bytes(body);(root/'old-frame.png').write_bytes(body)
            with self.assertRaisesRegex(ValueError,'population'):self.call('validate_frames',root,raw,1,DECODER)
            (root/'old-frame.png').unlink();frame.unlink()
            with self.assertRaisesRegex(ValueError,'path'):self.call('validate_frames',root,raw,1,DECODER)

    def test_old_header_only_fixture_without_decoding_evidence_is_refused(self):
        body=b'\x89PNG\r\n\x1a\n'+struct.pack('>I',13)+b'IHDR'+struct.pack('>II',325,530)+b'\0'*9+b'\0\0\0\0IEND\xaeB`\x82'
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);(root/'frame-000.png').write_bytes(body)
            (root/'lease.json').write_text('{}');(root/'driver-receipt.json').write_text('{}')
            raw={'observation':{'captures':[{'png':{'filename':'frame-000.png','sha256':hashlib.sha256(body).hexdigest(),'width':325,'height':530}}]}}
            with self.assertRaisesRegex(ValueError,'decoding'):self.call('validate_frames',root,raw,1,DECODER)

    def test_parent_receives_decoder_identity_and_actual_rgba_hash(self):
        body,rgba,raw=frame_fixture()
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);(root/'frame-000.png').write_bytes(body);(root/'frame-000.rgba').write_bytes(rgba)
            (root/'lease.json').write_text('{}');(root/'driver-receipt.json').write_text('{}')
            decoding=raw['observation']['captures'][0]['png']['decoding'];decoding['decoderSha256']='0'*64
            with self.assertRaisesRegex(ValueError,'decoder'):self.call('validate_frames',root,raw,1,DECODER)
            decoding['decoderSha256']=DECODER_SHA;(root/'frame-000.rgba').write_bytes(b'x'+rgba[1:])
            with self.assertRaisesRegex(ValueError,'RGBA'):self.call('validate_frames',root,raw,1,DECODER)
            (root/'frame-000.rgba').write_bytes(rgba);decoding['width']=324
            with self.assertRaisesRegex(ValueError,'dimensions'):self.call('validate_frames',root,raw,1,DECODER)

    def test_generated_input_identity_is_retained_then_checked(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'driver-input.json';p.write_text('{"runId":"original"}')
            identity=self.call('file_identity',p)
            self.call('validate_generated_input',identity)
            p.write_text('{"runId":"modified"}')
            with self.assertRaisesRegex(ValueError,'generated driver input'):self.call('validate_generated_input',identity)

    def main_case(self,root,case):
        """Execute real parent flow with explicit process/import boundaries doubled."""
        names=('node','supervisor','capability_source','driver','core','png_decoder','playwright_root','playwright_core_root','executable','source_root','manifest','plan')
        a=SimpleNamespace(**{n:root/n for n in names},out=root/'out',lock=root/'common.lock',deadline_seconds=240,check_only=False)
        before={'inputs':{'png_decoder':DECODER_SHA},'inputFiles':[],'sourceSnapshot':[],'plan':{'captureCount':1,'readinessMs':100},'localCatalogue':observer_fixture()[0]['catalogue']}
        calls=[]
        def write_new(p,v):
            if case=='all-output-writes':raise OSError('injected unavailable output storage')
            if case=='prelaunch-write' and p.name=='inputs-before.json':raise OSError('injected prelaunch output failure')
            with p.open('x') as stream:json.dump(v,stream)
        def supervise(command,*args,**kwargs):
            calls.append(command)
            if case=='uncertain-supervision':raise RuntimeError('injected uncertain supervision entry')
            if case=='changed-generated-input':Path(command[3]).write_text('{"changed":true}')
            if case=='driver-failed-before-frames':
                cfg=json.loads(Path(command[3]).read_text());child=Path(cfg['childOut']);child.mkdir()
                raw={'schema':'salah-r0035-observation-driver/1','runId':cfg['runId'],'inputs':cfg['inputs'],
                     'sourceSnapshot':cfg['sourceSnapshot'],'ownerFile':cfg['ownerFile'],
                     'ownerSha256':cfg['ownerSha256'],'supervisorPid':api.os.getpid(),'completed':False,
                     'launchArgv':[str(a.executable)],'error':{'name':'AssertionError','message':'request URL bound'}}
                write_new(child/'driver-receipt.json',raw);write_new(child/'lease.json',{})
            return {'allObservedOwnedProcessesAbsent':True,'remainingOwnedProcesses':[],'remainingLiveOwnedProcesses':[]}
        def read_json(p):
            if case=='driver-failed-before-frames':return json.loads(p.read_text())
            raise AssertionError('terminal input identity must reject before child receipts are read')
        supervisor=SimpleNamespace(utc=lambda:'2026-11-29T00:00:00Z',write_new=write_new,supervise=supervise,read_json=read_json)
        spec=SimpleNamespace(loader=SimpleNamespace(exec_module=lambda module:None))
        stdout=io.StringIO()
        with mock.patch.object(api,'arguments',return_value=a),mock.patch.object(api,'preflight',return_value=before),\
             mock.patch.object(api.importlib.util,'spec_from_file_location',return_value=spec),\
             mock.patch.object(api.importlib.util,'module_from_spec',return_value=supervisor),\
             mock.patch.object(api,'unchanged'),redirect_stdout(stdout):
            if case=='owner-fsync':
                with mock.patch.object(api.os,'fsync',side_effect=OSError('injected owner fsync failure')):code=api.main([])
            else:code=api.main([])
        result=json.loads((a.out/'wrapper-receipt.json').read_bytes()) if (a.out/'wrapper-receipt.json').exists() else json.loads(stdout.getvalue())
        lock=json.loads((a.out/'lock-terminal.json').read_bytes()) if (a.out/'lock-terminal.json').exists() else None
        return code,a,calls,result,lock

    def test_real_parent_releases_exact_lock_on_prelaunch_failure_without_child_census(self):
        with tempfile.TemporaryDirectory() as d:
            code,a,calls,result,lock=self.main_case(Path(d),'prelaunch-write')
            self.assertEqual(code,2);self.assertEqual(calls,[]);self.assertFalse(a.lock.exists());self.assertTrue(result['lockReleased'])
            self.assertTrue(any('prelaunch output failure' in f.get('message','') for f in result['failures']))
            self.assertEqual(lock['releaseBasis'],'supervision-never-entered');self.assertNotIn('allObservedOwnedProcessesAbsent',lock)

    def test_owner_write_exception_is_inside_release_coverage(self):
        with tempfile.TemporaryDirectory() as d:
            code,a,calls,result,lock=self.main_case(Path(d),'owner-fsync')
            self.assertEqual(code,2);self.assertEqual(calls,[]);self.assertFalse(a.lock.exists());self.assertTrue(result['lockReleased'])
            self.assertTrue(any('fsync' in f.get('message','') for f in result['failures']))

    def test_uncertain_supervision_entry_retains_lock_without_fabricated_census(self):
        with tempfile.TemporaryDirectory() as d:
            code,a,calls,result,lock=self.main_case(Path(d),'uncertain-supervision')
            self.assertEqual(code,2);self.assertEqual(len(calls),1);self.assertTrue(a.lock.exists());self.assertFalse(result['lockReleased'])
            self.assertNotIn('allObservedOwnedProcessesAbsent',lock)

    def test_real_parent_rehashes_generated_input_immediately_after_child_return(self):
        with tempfile.TemporaryDirectory() as d:
            code,a,calls,result,lock=self.main_case(Path(d),'changed-generated-input')
            self.assertEqual(code,2);self.assertEqual(len(calls),1);self.assertFalse(a.lock.exists())
            self.assertTrue(any('generated driver input' in f.get('message','') for f in result['failures']),result)

    def test_real_parent_preserves_driver_failure_before_missing_frames(self):
        # Removing the terminal guard previously replaces the actual driver error
        # with KeyError('observation') before validation.json can be retained.
        with tempfile.TemporaryDirectory() as d:
            code,a,calls,result,lock=self.main_case(Path(d),'driver-failed-before-frames')
            self.assertEqual(code,2);self.assertEqual(len(calls),1);self.assertFalse(result['admitted'])
            self.assertTrue(result['lockReleased']);self.assertFalse(a.lock.exists())
            self.assertTrue(any('request URL bound' in f.get('message','') for f in result['failures']),result)
            self.assertFalse(any(f.get('type')=='KeyError' for f in result['failures']),result)
            validation=json.loads((a.out/'validation.json').read_text())
            self.assertTrue(any('driver' in e for e in validation['errors']))
            self.assertEqual(validation['receivedDecodings'],[])
            self.assertEqual(validation['frameReceiving'],'NOT_RUN_TERMINAL_REFUSED')

    def test_unwritable_receipts_preserve_failure_on_stdout_after_safe_prelaunch_release(self):
        with tempfile.TemporaryDirectory() as d:
            code,a,calls,result,lock=self.main_case(Path(d),'all-output-writes')
            self.assertEqual(code,2);self.assertEqual(calls,[]);self.assertFalse(a.lock.exists());self.assertTrue(result['lockReleased'])
            self.assertFalse(result['admitted']);self.assertIsNone(lock)
            self.assertTrue(any('unavailable output storage' in f.get('message','') for f in result['failures']))

    def test_local_receipt_readiness_cannot_reset_after_initial_drain(self):
        values=self.witness();raw,_,_,expected=values
        expected['readinessMs']=100
        raw['observer']['readiness']={'navigationReturnedHostMs':2,'startedHostMs':8,'deadlineHostMs':108,'positiveHostMs':9}
        self.assertTrue(self.call('validate_terminal',*values),'reset readiness interval must be refused')

    def test_local_receipt_cannot_hide_unclassified_events(self):
        values=self.witness();values[0]['observer']['localCounts']={'png':0,'blob':0,'rejected':0,'unclassified':1}
        self.assertTrue(self.call('validate_terminal',*values),'unclassified auxiliary event must be refused')

    def test_local_receipt_cannot_forge_payload_byte_subtotals(self):
        values=self.witness();values[0]['observer']['byteCounts']={'http':12,'png':1,'scripts':0}
        self.assertTrue(self.call('validate_terminal',*values),'payload subtotal must be recomputed')

    def test_local_receipt_cannot_assert_a_catalogue_without_source_custody(self):
        values=self.witness();values[0]['observer']['catalogue']={'schema':'salah-r0035-local-catalogue/1','workers':{'sky':{'sha256':'0'*64}}}
        self.assertTrue(self.call('validate_terminal',*values),'worker catalogue must be bound to expected source')

    def local_data_witness(self):
        values=self.witness();raw=values[0];obs=raw['observer'];png=obs['catalogue']['png'][0]
        obs['requests'].append({'key':'page:D','sessionKey':'page','targetId':'T0','requestId':'D','urlIdentity':copy.deepcopy(png['urlIdentity']),
            'responseUrlIdentity':copy.deepcopy(png['urlIdentity']),'method':'GET','requestType':'image','kind':'local-data-png','startedHostMs':8.3,
            'responseHostMs':8.4,'completedHostMs':8.5,'responseReceived':True,'responseCount':1,'terminalCount':1,'transportState':'finished',
            'status':200,'mimeType':'image/png','contentType':None,'verified':True,'payloadBytes':1,'payloadSha256':png['payloadSha256'],
            'provenance':'static-source-literal'})
        obs['byteCounts']['png']=1;obs['receivedBytes']+=1;obs['localCounts']['png']=1
        obs['eventCounts']={'requests':5,'responses':5,'terminals':5};raw['attemptLedger']['auxiliaryLocalCount']=2;raw['attemptLedger']['totalCount']=5
        return values

    def test_local_data_payload_scope_can_be_received_without_an_http_body_or_pw_row(self):
        self.assertEqual(self.call('validate_terminal',*self.local_data_witness()),[])

    def test_local_response_identity_must_equal_its_actual_request_identity(self):
        values=self.local_data_witness();values[0]['observer']['requests'][-1]['responseUrlIdentity']['sha256']='0'*64
        self.assertTrue(self.call('validate_terminal',*values),'local response descriptor must independently join request')

    def test_local_source_command_identity_and_outer_ack_cannot_be_forged(self):
        for field,value in [('scriptId','foreign'),('commandId',999),('targetId','other')]:
            values=self.witness();values[0]['observer']['sessions'][1]['entrySource'][field]=value
            self.assertTrue(self.call('validate_terminal',*values))
        values=self.witness();commands=values[0]['observer']['commands']
        source=next(c for c in commands if c['method']=='Debugger.getScriptSource')
        outer=next(c for c in commands if c['id']==source['outerCommandId']);outer['innerMethod']='Network.getResponseBody'
        self.assertTrue(self.call('validate_terminal',*values))

    def test_local_worker_groups_are_recomputed_from_exact_targets_and_loads(self):
        for field,value in [('targetKeys',['page/foreign']),('requestKeys',[]),('ownerSessionKey','page/w')]:
            values=self.witness();values[0]['observer']['workerGroups'][0][field]=value
            self.assertTrue(self.call('validate_terminal',*values))

    def test_local_payload_bytes_and_static_source_identity_are_recomputed(self):
        for field,value in [('payloadSha256','0'*64),('payloadBytes',2),('provenance','derived-local-png/producer-not-independently-attributed')]:
            values=self.local_data_witness();values[0]['observer']['requests'][-1][field]=value
            self.assertTrue(self.call('validate_terminal',*values))

    def test_local_source_must_be_received_before_its_capture_bracket(self):
        values=self.witness();values[0]['observer']['sessions'][1]['entrySource']['receivedHostMs']=10
        self.assertTrue(self.call('validate_terminal',*values))

    def test_local_catalogue_extraction_reads_actual_generated_source(self):
        root=HERE.parents[1];sources=[]
        for name,mime in [('index.html','text/html'),('real-sky/native-sky.js','text/javascript')]:
            b=(root/name).read_bytes();sources.append({'path':name,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'role':'asset','mime':mime})
        catalogue=self.call('extract_local_catalogue',root,sources)
        self.assertEqual(set(catalogue['workers']),{'sky','moon'});self.assertEqual(len(catalogue['png']),2)
        self.assertEqual(catalogue['workers']['moon']['ownerSha256'],sources[0]['sha256'])

if __name__=='__main__':unittest.main()

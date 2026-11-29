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
             'observation':{'captures':[{'index':0},{'index':1}]},
             'admission':{'admitted':True,'errors':[],'nativeQualified':False,'exactScreenshotPublication':'NOT_ESTABLISHED'}}
        lease={'schema':'r0040-portable-capability-lease/1','runId':'r35-a','ownerSha256':'f'*64,'supervisorPid':20,
               'browserPid':22,'browserProcessIdentity':copy.deepcopy(identity),'released':True,'childExitCode':0,'childSignal':None}
        sup={'cleanTerminal':True,'allObservedOwnedProcessesAbsent':True,'driverPid':21,'driverReturnCode':0,
             'browserLeaseIdentity':copy.deepcopy(identity),'remainingOwnedProcesses':[],'remainingLiveOwnedProcesses':[],
             'failures':[],'cleanupIntervention':False,'deadlineExceeded':False,'leaseParseError':None}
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
        before={'inputs':{'png_decoder':DECODER_SHA},'inputFiles':[],'sourceSnapshot':[],'plan':{'captureCount':1}}
        calls=[]
        def write_new(p,v):
            if case=='all-output-writes':raise OSError('injected unavailable output storage')
            if case=='prelaunch-write' and p.name=='inputs-before.json':raise OSError('injected prelaunch output failure')
            with p.open('x') as stream:json.dump(v,stream)
        def supervise(command,*args,**kwargs):
            calls.append(command)
            if case=='uncertain-supervision':raise RuntimeError('injected uncertain supervision entry')
            if case=='changed-generated-input':Path(command[3]).write_text('{"changed":true}')
            return {'allObservedOwnedProcessesAbsent':True,'remainingOwnedProcesses':[],'remainingLiveOwnedProcesses':[]}
        def read_json(p):raise AssertionError('terminal input identity must reject before child receipts are read')
        supervisor=SimpleNamespace(utc=lambda:'2026-11-29T00:00:00Z',write_new=write_new,supervise=supervise,read_json=read_json)
        spec=SimpleNamespace(loader=SimpleNamespace(exec_module=lambda module:None))
        stdout=io.StringIO()
        with mock.patch.object(api,'arguments',return_value=a),mock.patch.object(api,'preflight',return_value=before),\
             mock.patch.object(api.importlib.util,'spec_from_file_location',return_value=spec),\
             mock.patch.object(api.importlib.util,'module_from_spec',return_value=supervisor),redirect_stdout(stdout):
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

    def test_unwritable_receipts_preserve_failure_on_stdout_after_safe_prelaunch_release(self):
        with tempfile.TemporaryDirectory() as d:
            code,a,calls,result,lock=self.main_case(Path(d),'all-output-writes')
            self.assertEqual(code,2);self.assertEqual(calls,[]);self.assertFalse(a.lock.exists());self.assertTrue(result['lockReleased'])
            self.assertFalse(result['admitted']);self.assertIsNone(lock)
            self.assertTrue(any('unavailable output storage' in f.get('message','') for f in result['failures']))

if __name__=='__main__':unittest.main()

"""Receive exact publication evidence and package only manifest-bounded inputs. No writes to Git."""
import datetime
import gzip
import hashlib
import importlib.util
import io
import json
from pathlib import Path, PurePosixPath
import re
import tarfile

ROOT=Path('/workspace/scratch/b36a38df86ff')
PACKAGE=ROOT/'publication-receipt-package'
HERE=PACKAGE/'docs/state-contracts/evidence/R002F-A2-successor-publication'
EVIDENCE=ROOT/'successor-evidence'
BASE='93b5d033c01aa3c394734817622b92315f29cc7b'
BOOTSTRAP='86b4a64763dd08bb8fdb6f251325f3caffee5f81'
INTERMEDIATE='888077b676a17af47bac51cea6386f3a1da298d3'
FINAL='ecf996e495dcfd33306dab46635d6a522d571293'
TARGET='e7e127ccf00b427728e7cf312ff0c0bb3d82da79'
PIN='58f46d6774485051a833d59859c4e66ff24d53cf73bc03bc52faed9f16cadf8e'
REF='refs/heads/pro/successor-r002f-a2-20261129'
MEMBERS={}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def oid(kind,data):
    return hashlib.sha1((kind+' '+str(len(data))+'\0').encode()+data).hexdigest()


def dump(path,data):
    path.write_text(json.dumps(data,indent=2,sort_keys=True)+'\n')


def add_member(name,path):
    logical=PurePosixPath(name)
    assert not logical.is_absolute() and not {'..','.git'} & set(logical.parts)
    assert path.is_file() and not path.is_symlink()
    assert name not in MEMBERS
    data=path.read_bytes()
    MEMBERS[name]=dict(path=path,bytes=len(data),sha256=sha(data))


def bounded_manifest(folder,manifest_name,prefix,expected):
    manifest_path=folder/manifest_name
    raw=manifest_path.read_bytes()
    assert sha(raw)==expected
    manifest=json.loads(raw)
    for row in manifest['files']:
        logical=PurePosixPath(row['path'])
        assert not logical.is_absolute() and not {'..','.git'} & set(logical.parts)
        path=folder/row['path'];data=path.read_bytes()
        assert len(data)==row['bytes'] and sha(data)==row['sha256']
        add_member(prefix+'/'+row['path'],path)
    add_member(prefix+'/'+manifest_name,manifest_path)
    return manifest


def main():
    payload_review=bounded_manifest(ROOT/'transport-payload-review','REVIEW-OUTPUT-MANIFEST.json','payload-review',
        '755c253103f49bacffc2aeec4f6335956e596341b2aa14f9330ac19af0a6a24b')
    assert len(payload_review['files'])==44
    ci_proposal=bounded_manifest(ROOT/'successor-ci-proposal','MANIFEST-FINAL.json','ci-proposal',
        '7496edccafb4032546849e1e2c5f94172372721fd7d3761b7a97dfe557b1373c')
    ci_review_path=ROOT/'successor-ci-review/EVIDENCE-MANIFEST.json'
    ci_review_hash=sha(ci_review_path.read_bytes())
    ci_review=bounded_manifest(ROOT/'successor-ci-review','EVIDENCE-MANIFEST.json','ci-review',ci_review_hash)
    assert len(ci_proposal['files'])==22 and len(ci_review['files'])==20
    live_names=[
        'publication-live-state.json','publication-hosted-job.log','publication-remote-readback.json',
        'publication-local-association.json','publication-frozen-target.json','publication-allowed-paths.json',
        'publication-native-fetch.json','publication-native-fetch.stdout','publication-native-fetch.stderr',
        'publication-bootstrap-tree.json','publication-workflow-effects.json','publication-external-state.json',
        'publication-package-preparation.json','publication-package.stdout','publication-package.stderr',
        'publication-comment-readbacks.json','publication-pr168-readback.json',
        'successor-ci-canonical-guards.json','successor-ci-canonical-guards.stdout','successor-ci-canonical-guards.stderr']
    for name in live_names:add_member('live/'+name,EVIDENCE/name)
    add_member('independent/reviewer-api-readback.json',HERE/'reviewer-api-readback.json')
    add_member('independent/receive_publication.py',Path(__file__))
    source_members=[dict(path=name,bytes=row['bytes'],sha256=row['sha256']) for name,row in sorted(MEMBERS.items())]
    dump(HERE/'input-inventory.json',dict(schema='a2-publication-receiving-inputs/1',files=source_members,
        manifestBoundedPayloadReviewMembers=44,manifestBoundedCiProposalMembers=22,manifestBoundedCiReviewMembers=20,
        gitDirectoriesCopied=False))
    exact=json.loads((ROOT/'transport-payload-review/rehearsal-receipt.json').read_text())
    frozen=json.loads((EVIDENCE/'publication-frozen-target.json').read_text())
    live=json.loads((EVIDENCE/'publication-live-state.json').read_text())
    remote=json.loads((EVIDENCE/'publication-remote-readback.json').read_text())
    local=json.loads((EVIDENCE/'publication-local-association.json').read_text())
    fresh=json.loads((HERE/'reviewer-api-readback.json').read_text())
    fresh_by_name={row['name']:json.loads(row['rawContent']) for row in fresh['responses']}
    assert exact['targetTree']==TARGET==exact['cleanupTree']==frozen['targetTree']==local['tree']
    assert exact['manifestSha256']==PIN
    assert fresh_by_name['ref']['ref']==REF and fresh_by_name['ref']['object']['sha']==FINAL
    assert fresh_by_name['commit']==remote['commit']
    assert remote['successor']['object']['sha']==FINAL and local['finalCommit']==FINAL
    assert live['run']['id']==46242589333 and live['run']['conclusion']=='success'
    assert fresh_by_name['run']['id']==46242589333 and fresh_by_name['run']['conclusion']=='success'
    job,=fresh_by_name['jobs']['jobs']
    assert job['id']==141282522927 and job['run_id']==46242589333 and job['status']=='completed' and job['conclusion']=='success'
    assert job['head_sha']==BOOTSTRAP and all(step['conclusion']=='success' for step in job['steps'])
    assert fresh_by_name['run']['run_attempt']==1 and fresh_by_name['run']['event']=='push'
    program=ROOT/'source-publication-proposal-v2/materialize.py'
    assert sha(program.read_bytes())=='8f9f7478c1df893321831dfd8be53c3ba2d32e19bd37d0bb93433d980d54accb'
    spec=importlib.util.spec_from_file_location('receipt_git',program)
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
    g=m.Git(ROOT/'salah_widget',dict(m.child_env(),GIT_OPTIONAL_LOCKS='0'))
    index_path=ROOT/'salah_widget/.git/index'
    before=dict(head=g.one('rev-parse','HEAD'),indexSha256=sha(index_path.read_bytes()),refsSha256=sha(g.run('show-ref')),
                status=g.run('status','--porcelain=v1').decode())
    assert before['head']==FINAL
    expected_chain=[(BOOTSTRAP,BASE,exact['syntheticBootstrapTree']),
                    (INTERMEDIATE,BOOTSTRAP,exact['syntheticIntermediateTree']),(FINAL,INTERMEDIATE,TARGET)]
    commit_rows=[]
    for commit,parent,tree in expected_chain:
        body=g.run('cat-file','commit',commit)
        assert oid('commit',body)==commit
        headers=body.split(b'\n\n',1)[0].splitlines()
        assert [line[7:].decode() for line in headers if line.startswith(b'parent ')]==[parent]
        assert [line[5:].decode() for line in headers if line.startswith(b'tree ')]==[tree]
        commit_rows.append(dict(commit=commit,soleParent=parent,tree=tree,bytes=len(body),sha256=sha(body),rawCommit=body.decode()))
    assert live['intermediate']['sha']==INTERMEDIATE
    assert live['intermediate']['tree']['sha']==exact['syntheticIntermediateTree']
    assert [p['sha'] for p in live['intermediate']['parents']]==[BOOTSTRAP]
    assert remote['commit']['tree']['sha']==TARGET and [p['sha'] for p in remote['commit']['parents']]==[INTERMEDIATE]
    trees={row['sha']:row for row in remote['trees']}
    assert len(trees)==11
    tree_rows=[]
    for tree in trees.values():
        assert tree['truncated'] is False
        assert all('/' not in entry['path'] and '\0' not in entry['path'] for entry in tree['tree'])
        ordered=sorted(tree['tree'],key=lambda row:(row['path']+('/' if row['type']=='tree' else '')).encode())
        raw=b''.join((format(int(row['mode'],8),'o')+' '+row['path']).encode()+b'\0'+bytes.fromhex(row['sha']) for row in ordered)
        assert oid('tree',raw)==tree['sha'] and raw==g.run('cat-file','tree',tree['sha'])
        tree_rows.append(dict(tree=tree['sha'],bytes=len(raw),sha256=sha(raw),apiEntries=len(ordered)))
    def resolve(path):
        tree=TARGET
        parts=path.split('/')
        for i,part in enumerate(parts):
            matches=[entry for entry in trees[tree]['tree'] if entry['path']==part]
            assert len(matches)==1
            entry=matches[0]
            if i<len(parts)-1:
                assert entry['type']=='tree';tree=entry['sha']
        return entry
    remote_rows={row['path']:row for row in remote['rows']}
    local_rows={row['path']:row for row in local['affectedBindings']}
    assert sorted(remote_rows)==sorted(local_rows)==frozen['paths'] and len(remote_rows)==72
    bindings=[]
    for row in frozen['files']:
        path=row['path'];entry=resolve(path);mapped=remote_rows[path]
        assert entry['mode']=='100644' and entry['type']=='blob' and entry['sha']==row['gitBlob'] and entry['size']==row['bytes']
        assert {k:mapped[k] for k in ['mode','type','sha','size']}=={k:entry[k] for k in ['mode','type','sha','size']}
        assert local_rows[path]==row
        blob=g.run('cat-file','blob',row['gitBlob'])
        assert len(blob)==row['bytes'] and sha(blob)==row['sha256'] and oid('blob',blob)==row['gitBlob']
        assert (ROOT/'salah_widget'/path).read_bytes()==blob
        bindings.append(dict(**row,mode='100644',apiTreeAssociationVerified=True,rawGitObjectHashVerified=True))
    del blob
    assert g.one('rev-parse',BASE+':.github')==g.one('rev-parse',FINAL+':.github')=='64ef8717653492587de93275832112a52db8df2c'
    assert sorted(m.changes(g,BASE,FINAL))==frozen['paths']
    assert sorted(m.changes(g,BASE,BOOTSTRAP))==sorted(m.SEED)
    assert sorted(m.changes(g,BOOTSTRAP,INTERMEDIATE))==frozen['paths']
    cleanup=m.changes(g,INTERMEDIATE,FINAL)
    assert set(cleanup)==set(m.SEED) and all(old and new is None for old,new in cleanup.values())
    assert g.one('rev-parse',BOOTSTRAP+':.github/workflows')==g.one('rev-parse',INTERMEDIATE+':.github/workflows')
    logs=(EVIDENCE/'publication-hosted-job.log').read_text()
    records=[]
    for line in logs.splitlines():
        if ' {"bootstrap":' in line:
            records.append(json.loads(line[line.index('{'):]))
    assert len(records)==2 and records[0]['stage']=='verified-before-push'
    assert records[0]['bootstrap']==records[1]['bootstrap']==BOOTSTRAP
    assert records[0]['intermediate']==records[1]['intermediate']==records[1]['observedRef']==INTERMEDIATE
    assert records[0]['intermediateTree']==records[1]['intermediateTree']==exact['syntheticIntermediateTree']
    assert records[0]['targetTree']==records[1]['expectedFinalTree']==TARGET
    assert PIN in logs and '8f9f7478c1df893321831dfd8be53c3ba2d32e19bd37d0bb93433d980d54accb' in logs
    native_fetch=json.loads((EVIDENCE/'publication-native-fetch.json').read_text())
    assert native_fetch['returncode']==128 and native_fetch['perFileBoundBytes']==67108864
    assert local['boundedFetchExit128Preserved'] and local['removedOwnedIncompleteTemporary']['path'].endswith('/tmp_pack_918lwz')
    guards=json.loads((EVIDENCE/'successor-ci-canonical-guards.json').read_text())
    assert guards['baseCommit']==FINAL and guards['returncode']==0
    for stream in ['stdout','stderr']:
        assert sha((EVIDENCE/('successor-ci-canonical-guards.'+stream)).read_bytes())==guards[stream+'Sha256']
    assert 'Ran 4 tests' in (EVIDENCE/'successor-ci-canonical-guards.stderr').read_text()
    ci_paths=ci_proposal['changedPaths']
    assert ci_paths==['.github/workflows/qualification.yml','tests/test_r002a_qualification.py']
    ci_bindings=[]
    for change in guards['changes']:
        path=change['path'];baseline=g.run('cat-file','blob',FINAL+':'+path);working=(ROOT/'salah_widget'/path).read_bytes()
        assert sha(baseline)==change['beforeSha256'] and sha(working)==change['afterSha256']
        assert working==(ROOT/'successor-ci-proposal'/path).read_bytes()
        before_token=b"'pro/completion-r002f-a2']"
        after_token=b"'pro/completion-r002f-a2', 'pro/successor-r002f-a2-20261129']"
        assert working.count(after_token)==1 and working.replace(after_token,before_token)==baseline
        ci_bindings.append(change)
    assert sorted(g.run('diff','--name-only','--no-ext-diff','--no-textconv').decode().splitlines())==ci_paths
    assert g.run('diff','--cached','--name-only')==b''
    ci_negatives=[]
    for number in ['', '-002','-003']:
        record=json.loads((ROOT/'successor-ci-proposal'/('RECEIPT'+number+'.json')).read_text())
        assert record['exitCode']==1
        for stream in ['stdout','stderr']:
            assert sha((ROOT/'successor-ci-proposal'/('controls'+number+'.'+stream)).read_bytes())==record[stream+'SHA256']
        negative=(ROOT/'successor-ci-proposal'/('controls'+number+'.stderr')).read_text()
        assert 'Ran 54 tests' in negative and 'FAILED (failures=1)' in negative
        ci_negatives.append(dict(receipt='RECEIPT'+number+'.json',testMethods=54,passed=53,failed=1,exitCode=1))
    comments=json.loads((EVIDENCE/'publication-comment-readbacks.json').read_text())
    assert [(row['issue'],row['id']) for row in comments]==[(96,7253211656),(102,7253211911),(140,7253212153),(145,7253212368)]
    pr=json.loads((EVIDENCE/'publication-pr168-readback.json').read_text())
    assert pr['number']==168 and pr['draft'] is True and pr['head']['sha']==FINAL and pr['state']=='open'
    assert pr['base']['ref']=='pro/successor-integration-four-lane-20261129' and pr['base']['sha']=='57399549a2808eca631fc19fbfe1876df1cc81c7'
    after=dict(head=g.one('rev-parse','HEAD'),indexSha256=sha(index_path.read_bytes()),refsSha256=sha(g.run('show-ref')),
               status=g.run('status','--porcelain=v1').decode())
    assert before==after
    association=dict(schema='a2-publication-independent-association/1',receivedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        method='Independent fresh GitHub GET ref/final-commit/run/jobs; raw local commit/tree/blob hashes and retained API tree traversal; no new tests.',
        finalCommit=FINAL,targetTree=TARGET,chain=commit_rows,apiTrees=tree_rows,affectedBindings=bindings,
        hostedLogRecords=records,sourceDeltaPaths=72,bootstrapAdditions=4,cleanupDeletions=4,noGithubTargetDelta=True,
        sourceBefore=before,sourceAfter=after,canonicalIndexRefsAndWorktreeUnchangedByReviewer=True)
    dump(HERE/'independent-association.json',association)
    receipt=dict(schema='a2-successor-publication-receipt/1',disposition='RECEIVED',scope='Contents transport and exact source association only',
        repository='theislampill/salah_widget',ref=REF,base=BASE,bootstrap=BOOTSTRAP,intermediate=INTERMEDIATE,finalCommit=FINAL,
        bootstrapTree=exact['syntheticBootstrapTree'],intermediateTree=exact['syntheticIntermediateTree'],finalTree=TARGET,
        payloadManifestSha256=PIN,packSha256=exact['packetSha256'],packBytes=exact['packetBytes'],resourceAccounting=exact['accounting'],
        affectedPaths=72,apiTreeResponsesVerified=11,allAffectedRawBlobHashesVerified=True,
        run=dict(id=46242589333,attempt=1,event='push',head=BOOTSTRAP,status='completed',conclusion='success',url=fresh_by_name['run']['html_url']),
        job=dict(id=141282522927,status=job['status'],conclusion=job['conclusion'],url=job['html_url']),
        earlierJobSnapshot=dict(status=live['jobs']['jobs'][0]['status'],conclusion=live['jobs']['jobs'][0]['conclusion'],retainedUnchanged=True),
        collectionObservation=remote['orchestrationObservation'],nativeFetch=dict(**native_fetch,successfulFetchClaimed=False),
        localAssociationCaveat=local['fetchCaveat'],removedOwnedIncompleteTemporary=local['removedOwnedIncompleteTemporary'],
        originalBranchesRecorded=dict(completion=remote['originalCompletion'],integration=remote['originalIntegration']),
        ci=dict(proposalManifestSha256='7496edccafb4032546849e1e2c5f94172372721fd7d3761b7a97dfe557b1373c',
            reviewManifestSha256=ci_review_hash,reviewReportSha256=ci_review['reportSha256'],
            publishedInFinalCommit=False,installedLocallySeparately=True,exactChanges=ci_bindings,
            scopedCanonicalGuards=dict(testMethods=4,passed=4,exitCode=0),retainedFullInstrumentNegatives=ci_negatives,
            fullHostedGate='PENDING',excludeTwoLineCiDeltaFromIntegration=True),
        publicCommentReadbacks=[dict(issue=row['issue'],id=row['id'],url=row['html_url'],bodySha256=sha(row['body'].encode())) for row in comments],
        draftPullRequest=dict(number=168,url=pr['html_url'],draft=True,state='open',head=pr['head']['sha'],headRef=pr['head']['ref'],
            base=pr['base']['sha'],baseRef=pr['base']['ref'],bodySha256=sha(pr['body'].encode())),
        productQualification='NOT_CLAIMED',nativeQualification='NOT_CLAIMED',ownerAcceptance='NOT_CLAIMED',lifecycleState='NOT_CLAIMED',
        reviewerGitHubWrites=False,reviewerCanonicalEdits=False,reviewerNewTests=False)
    dump(HERE/'publication-receipt.json',receipt)
    for name in ['input-inventory.json','independent-association.json','publication-receipt.json']:
        add_member('independent/'+name,HERE/name)
    archive=HERE/'publication-evidence.tar.gz'
    with archive.open('wb') as destination:
        with gzip.GzipFile(fileobj=destination,mode='wb',filename='',mtime=0) as zipped:
            with tarfile.open(fileobj=zipped,mode='w',format=tarfile.PAX_FORMAT) as tar:
                for name,row in sorted(MEMBERS.items()):
                    data=row['path'].read_bytes();assert len(data)==row['bytes'] and sha(data)==row['sha256']
                    info=tarfile.TarInfo(name);info.size=len(data);info.mode=0o644;info.uid=info.gid=0;info.uname=info.gname='';info.mtime=0
                    tar.addfile(info,io.BytesIO(data))
    checked=[]
    with tarfile.open(archive,'r:gz') as tar:
        for member in tar:
            assert member.isfile() and member.name in MEMBERS and '.git' not in PurePosixPath(member.name).parts
            data=tar.extractfile(member).read();row=MEMBERS[member.name]
            assert len(data)==row['bytes'] and sha(data)==row['sha256']
            checked.append(member.name)
    assert len(checked)==len(MEMBERS) and set(checked)==set(MEMBERS)
    archive_manifest=dict(schema='a2-successor-publication-archive/1',archive=archive.name,bytes=archive.stat().st_size,sha256=sha(archive.read_bytes()),
        memberCount=len(MEMBERS),memberBytes=sum(row['bytes'] for row in MEMBERS.values()),noGitDirectories=True,
        files=[dict(path=name,bytes=row['bytes'],sha256=row['sha256']) for name,row in sorted(MEMBERS.items())])
    dump(HERE/'archive-manifest.json',archive_manifest)
    copies={
        'payload-review.md':ROOT/'transport-payload-review/FINDINGS.md',
        'payload-review-manifest.json':ROOT/'transport-payload-review/REVIEW-OUTPUT-MANIFEST.json',
        'ci-proposal-review.md':ROOT/'successor-ci-review/REVIEW.md',
        'ci-proposal-review-manifest.json':ROOT/'successor-ci-review/EVIDENCE-MANIFEST.json'}
    for name,source in copies.items():(HERE/name).write_bytes(source.read_bytes())
    for name,row in MEMBERS.items():
        current=row['path'].read_bytes();assert len(current)==row['bytes'] and sha(current)==row['sha256']
    dump(HERE/'packaging-receipt.json',dict(schema='a2-publication-package-verification/1',exitCode=0,
        sourceManifestFilesVerified=dict(payloadReview=44,ciProposal=22,ciReview=20),
        archiveMembersVerified=len(checked),allInputHashesPreserved=True,noGitDirectoryCopied=True,
        canonicalBeforeEqualsAfter=True,noNewTests=True,noCanonicalEdits=True,noGitHubWrites=True,
        archiveSha256=archive_manifest['sha256'],archiveBytes=archive_manifest['bytes']))
    print(json.dumps(dict(disposition='RECEIVED',finalCommit=FINAL,tree=TARGET,rawCommitsVerified=3,apiTreesVerified=11,
        blobsVerified=72,runConclusion='success',jobConclusion='success',archiveMembers=len(checked),archiveBytes=archive_manifest['bytes'],
        archiveSha256=archive_manifest['sha256'],inputHashesPreserved=True)))


if __name__=='__main__':
    main()

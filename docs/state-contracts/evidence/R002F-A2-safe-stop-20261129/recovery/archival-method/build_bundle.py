#!/usr/bin/env python3
"""Package the frozen recovery content once; no source or repository writes."""
import os,json,gzip,hashlib,tarfile,io,shutil,datetime
from pathlib import Path
R=Path('/dev/shm/a2-safe-stop-recovery-yk09lmig');B=R/'bundle';LIMIT=2900000
def sha(b):return hashlib.sha256(b).hexdigest()
def enc(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def put(name,data):
 p=B/name;p.parent.mkdir(parents=True,exist_ok=True)
 with open(p,'xb') as f:f.write(data);f.flush();os.fsync(f.fileno())

def main():
 B.mkdir()
 inv=json.loads((R/'work/SOURCE-INVENTORY.json').read_bytes())
 cl=json.loads((R/'work/CONTENT-CLASSIFICATION.json').read_bytes())
 cat=json.loads((R/'work/DURABLE-CATALOG.json').read_bytes())
 coverage=json.loads((R/'review/RECOVERY-COVERAGE.json').read_bytes())
 assert cl['summary']['counts']['restricted-pending-owner-review']['unique_contents']==0
 allowed={x['commit']:x['tree'] for x in cat['history']}
 extra=cat['additional_published_recovery_cut'];allowed[extra['commit']]=extra['tree']
 content={};loc_stats={}
 for digest,row in cl['contents'].items():
  if row['status']=='novel-object':content[digest]=dict(kind='delta-object',bytes=row['bytes'],tar_member='sha256/'+digest)
  else:
   locator=row['locator'];base=locator['archive'] if locator['kind']=='archive-member' else locator
   assert base['kind']=='git-blob' and base['commit'] in allowed and base['tree']==allowed[base['commit']] and base['path']
   content[digest]=dict(kind='published-reference',bytes=row['bytes'],locator=locator)
   key=base['commit'];s=loc_stats.setdefault(key,dict(unique_contents=0,unique_bytes=0,archive_member_contents=0))
   s['unique_contents']+=1;s['unique_bytes']+=row['bytes'];s['archive_member_contents']+=locator['kind']=='archive-member'
 file_rows=[]
 for f in inv['files']:
  row={k:v for k,v in f.items() if k!='source_absolute'}
  row['original_absolute_observation']=f.get('original_source_observation',f['source_absolute'])
  file_rows.append(row)
 index=dict(schema='a2-safe-stop-recovery-index/1',created=datetime.datetime.now(datetime.timezone.utc).isoformat(),
            authority='OWNER SAFE STOP; archival recovery only; no active source/test/registry adoption or qualification',
            active_release_commit=inv['base_commit'],active_release_tree=inv['base_tree'],
            published_recovery_parent=extra['commit'],allowed_reused_commits=allowed,
            logical_root_mapping={'workspace':'<restore-output>/workspace','tmpfs':'<restore-output>/tmpfs','canonical-working-overlay':'<restore-output>/canonical-working-overlay'},
            files=file_rows,contents=content,symlinks=inv['symlinks'],directories=inv['directories'],
            packet_roots=inv['packet_roots'],physical_container_exclusions=inv['exclusions'],
            reused_blob_routes_outside_allowed_refs=0,
            source_inventory_sha256=sha((R/'work/SOURCE-INVENTORY.json').read_bytes()),
            locator_basis='Every reused source is an actual verified Git blob at an immutable path in released 4bb ancestry or remotely verified31557cf7; archive member chains were decoded and hashed. No local868 or unreferenced-only object is a recovery dependency.',
            closing_draft_snapshot_count=3,late_root_publication_receipts='owner appends separately; explicitly excluded from this frozen snapshot')
 put('RECOVERY-INDEX.json.gz',gzip.compress(enc(index),mtime=0))
 put('LOCATOR-COVERAGE.json',enc(dict(allowed_published_refs=allowed,counts_by_ref=loc_stats,other_remote_blob_routes=0,
    unreferenced_blob_dependencies=0,unpublished_local_commit_dependencies=0,
    remote_recovery_readback_basis='owner verified31557cf7 ref/commit and all37 actual immutable URL file bodies,5382014B; exact eight evidence paths and three redirected pin candidates are included')))
 selected={'bridge-v4-canonical-installation-epy2vmfd','cloud-image-resource-canonical-port','a2-passive-pin-rebind-proposal-v1'}
 maps=[]
 for group in coverage['candidate_mappings']:
  if group['name'] in selected:
   for m in group['mappings']:
    assert m['sha256'] in content
    maps.append(dict(candidate_set=group['name'],source_logical_path=m['source'],intended_canonical_path=m['intended_canonical_path'],
                     bytes=m['bytes'],sha256=m['sha256'],mode=m['mode'],status=group['status'],
                     recovery_locator=content[m['sha256']],active_adoption=False))
 assert len(maps)==22
 put('CANDIDATE-MAPPINGS.json',enc(dict(schema='a2-safe-stop-candidate-mappings/1',historical_helper_postimages=11,uninstalled_pin_candidates=3,
    uninstalled_cloud_port_paths=8,mappings=maps,all_historical_mapping_sets=coverage['candidate_mappings'],
    boundary='The eleven helper paths are historical local installation evidence. All22 are recovery candidates; committed active product/test/registry remains4bb.')))
 roots=[]
 for root in inv['packet_roots']:
  rows=[f for f in inv['files'] if root['path'] in f['packet_roots']]
  name=root['path'].lower()
  role=('review' if 'review' in name else 'proposal/candidate' if any(x in name for x in ['proposal','canonical-port','backend-plan']) else
        'custody/receiving' if any(x in name for x in ['custody','receiving','relocation']) else 'execution/operation evidence' if any(x in name for x in ['execution','installation','operation']) else 'source/publication record')
  roots.append(dict(path=root['path'],role=role,files=len(rows),bytes=sum(f['bytes'] for f in rows),
                    count_note='root membership; relocated aliases share physical records and content objects, so root subtotals are not additive'))
 put('SOURCE-CLASSIFICATION.json',enc(dict(roots=roots,physical_files=len(inv['files']),logical_file_paths=sum(len(f['logical_paths']) for f in inv['files']),
       distinct_contents=len(content),unique_bytes=sum(x['bytes'] for x in content.values()),
       closing_files='Original manifests/seals are regular indexed files, not omitted from payload-only counts.',
       borrowed_venues='475 original link records retained with portable logical/relative canonical target associations; baseline directory targets are not recursively duplicated.')))
 put('EXCLUDED-PHYSICAL-CONTAINERS.json',enc(inv['exclusions']))
 put('COVERAGE-STATUS.json',enc(dict(source_packet_gaps=[],two_raw_index_versions=cl['summary']['raw_index_versions'],
       raw_index_transition='UNATTRIBUTED; recovering both byte versions does not identify the writer or authorize refresh',
       bridge_results={'new69':'PASS','original46runner':'INCOMPLETE; passing child does not change runner disposition','authorized_later46runner':'PASS'},
       conditional_sources='Borrowed baseline aliases remain references; restore data into a fresh directory and attach a pinned release venue explicitly before any future execution.',
       moving_draft_observations='Three mutable closing drafts were snapshotted after a failed census check; old/new fingerprints and snapshot labels are retained. Later final root closing documents are separately authoritative.')))
 for name,source in [
  ('RESTRICTED-CONTENT-DISPOSITION.json',R/'RESTRICTED-CONTENT-DISPOSITION.json'),
  ('RESTRICTED-SCREENING-FLAGS.json',None),
  ('CLASSIFICATION-CHANGED-SOURCES.json',R/'work/CLASSIFICATION-CHANGED-SOURCES.json'),
  ('INDEPENDENT-COVERAGE.json',R/'review/RECOVERY-COVERAGE.json'),
  ('INDEPENDENT-COVERAGE.md',R/'review/RECOVERY-COVERAGE.md'),
  ('MANIFEST-COVERAGE.json',R/'review/manifest-coverage.json'),
  ('RECOVER.py',R/'work/RECOVER.py')]:
  put(name,enc(cl['summary']['restricted_findings']) if source is None else source.read_bytes())
 for name in ('inventory.py','catalog.py','classify.py','build_bundle.py'):
  put('archival-method/'+name,(R/'work'/name).read_bytes())
 # Each unique novel byte sequence occurs exactly once in this deterministic TAR stream.
 raw=io.BytesIO();novel=sorted((d,x) for d,x in cl['contents'].items() if x['status']=='novel-object')
 with tarfile.open(fileobj=raw,mode='w',format=tarfile.USTAR_FORMAT) as tf:
  for digest,row in novel:
   data=Path(row['frozen_object']).read_bytes();assert len(data)==row['bytes'] and sha(data)==digest
   info=tarfile.TarInfo('sha256/'+digest);info.size=len(data);info.mode=0o444;info.mtime=0;info.uid=info.gid=0
   tf.addfile(info,io.BytesIO(data))
 compressed=gzip.compress(raw.getvalue(),compresslevel=6,mtime=0);parts=[]
 for number,start in enumerate(range(0,len(compressed),LIMIT)):
  chunk=compressed[start:start+LIMIT];digest=sha(chunk);name=f'delta/part-{number:03d}-{digest[:16]}.bin'
  put(name,chunk);parts.append(dict(path=name,bytes=len(chunk),sha256=digest))
 put('DELTA-PARTS.json',enc(dict(schema='a2-content-addressed-delta-parts/1',codec='concatenated chunks of one gzip-compressed USTAR stream',
    maximum_part_bytes=LIMIT,novel_objects=len(novel),novel_uncompressed_bytes=sum(x['bytes'] for _,x in novel),
    tar_bytes=len(raw.getvalue()),compressed_bytes=len(compressed),combined_sha256=sha(compressed),parts=parts)))
 readme=f'''# A2 owner safe-stop recovery bundle

This is archival data and a restart inventory, not an implementation release. The active product, tests and registry remain at `4bb53f18fa863e17334e1f66373750e1fedf476e` / tree `1a0ec9ee9a4cf3ce6980def350c89bab43775f19`. The recovery-only first cut is remotely published at `31557cf7c3136f531fc9393a0cf357e2fd2d0f62` / tree `c2cb4ab7a3f1b125d8462f3ff2118c528b495763`. The unpublished local868 commit is not a recovery dependency.

## Complete inventory and stored delta

The index contains {len(inv['files'])} distinct physical file records, {sum(len(f['logical_paths']) for f in inv['files'])} logical file paths and {len(content)} distinct byte contents across {len(inv['packet_roots'])} packet/program roots. Relocated workspace and tmpfs copies are coalesced by their actual file location; identical contents across different packets are stored once. Original file sizes, SHA-256, modes, mtimes, identities, source paths and closing manifests/seals are retained. All packet restore paths use portable `workspace/`, `tmpfs/` or `canonical-working-overlay/` namespaces beneath a caller-selected output directory.

Exactly {len(novel)} novel byte contents ({sum(x['bytes'] for _,x in novel)} bytes) occur once in the delta TAR stream. Its gzip stream is {len(compressed)} bytes split into {len(parts)} immutable chunks of at most {LIMIT} bytes. Every new publication file is below 3,000,000 bytes. The published gate and pin-review archives are referenced, not repeated in these chunks.

Every reused byte locator binds an immutable published commit, exact Git path/blob and, when applicable, exact archive member chain. Allowed refs are the released4bb ancestry listed in `LOCATOR-COVERAGE.json` plus verified31557cf7. No reused blob requires a remote route beyond those refs. The catalog verified actual local Git bytes and complete published archive member contents; root independently verified all37 immutable remote file bodies in31557cf7. A local repository containing those published objects is sufficient; a shallow checkout may need the named historical blobs supplied separately.

## Verify or recover without running any project code

Keep this directory and all `delta/` parts together. With a local repository containing the published object history:

```sh
python3 RECOVER.py --verify-only --repo /path/to/published/salah_widget
python3 RECOVER.py --repo /path/to/published/salah_widget --output /path/to/new-recovery-directory
python3 RECOVER.py --repo /path/to/published/salah_widget --output /path/to/new-packet-directory --prefix workspace/parent-bridge-proposal-v4
```

The helper verifies chunk hashes, the complete novel-object census, raw Git blob IDs, outer archive identities, every recovered content SHA-256 and byte count. It never fetches, mutates Git or executes recovered code/tests. An optional `--blob-map` JSON mapping exact Git blob IDs to available local files can substitute for missing local published objects. Those files are checked against their raw Git IDs.

Restoration writes only to a new/empty output directory. It materializes indexed regular-file logical views and preserves their modes/mtimes. Historical directory/file aliases and borrowed venue links are retained as exact metadata in the index and `RECOVERED-LINK-AND-VENUE-METADATA.json`. Attach borrowed venues explicitly using the recorded canonical relative targets and a received pinned release checkout; no original absolute path is required for byte recovery. Restoring packet data does not authorize recreating an execution environment, adopting a candidate or running qualification.

## Candidate and negative-state boundaries

`CANDIDATE-MAPPINGS.json` names all11 historical helper postimages, all3 uninstalled pin candidates and all8 uninstalled cloud prepared-port paths, with exact source and intended canonical mapping. They are evidence/candidates only. The historical69 PASS, original46 runner INCOMPLETE, later authorized46 PASS and both raw index byte versions are retained. The raw-index transition remains unattributed. No prior negative was relabeled or removed.

The complete bootstrap review, local custody source/reviews and30-operation journal, all four relocation scopes/programs/proofs, bridgeV3/V4 and prepared/actual packets, cloud plan/V1/V2 and full205-file prepared packet, R0040 receiving, failed gate195-file packet and pin88-file review are indexed. The bridge actual packet has118 total files including its manifest/seal, rather than only116 payload files.

Three changing closing drafts were snapshotted as observations; failed old/new census fingerprints remain in `CLASSIFICATION-CHANGED-SOURCES.json`. Root publishes later final launch/state and first-cut publication receipts separately. They supersede draft observations without changing frozen author/review/execution evidence.

## Intentional exclusions and screening

Canonical repository duplication, full Git stores and two full quarantine pack containers are omitted and named in `EXCLUDED-PHYSICAL-CONTAINERS.json`. The retained thinpack carriers, exact source-object bindings and both required raw index snapshots remain recoverable. No bit-exact reconstruction of omitted physical pack containers is claimed. System-owned non-task settings and root's explicitly excluded still-growing publication receipts are not copied.

Credential/private evaluation-key screening found no actual restricted material. The preserved detector flags refer only to a35-byte BEGIN-marker literal in a transport negative control, with no key body; exact findings and disposition are both retained. No credential values are reproduced by the screening report.

This packet has no formal controller, acceptance, adoption or readiness authority. Owner SAFE STOP remains in force; restoration is data recovery only.
'''
 put('README.md',readme.encode())
 for p in B.rglob('*'):
  if p.is_file():assert p.stat().st_size<3000000,p
 ready=dict(bundle=str(B),source_packet_roots=len(inv['packet_roots']),physical_file_records=len(inv['files']),logical_file_paths=sum(len(x['logical_paths']) for x in inv['files']),
            novel_objects=len(novel),novel_bytes=sum(x['bytes'] for _,x in novel),compressed_delta_bytes=len(compressed),parts=len(parts),
            files_before_final_verification=sum(p.is_file() for p in B.rglob('*')),
            bytes_before_final_verification=sum(p.stat().st_size for p in B.rglob('*') if p.is_file()))
 (R/'READY-PREVERIFICATION.json').write_text(json.dumps(ready,indent=2)+'\n');print(json.dumps(ready,indent=2),flush=True)

if __name__=='__main__':main()

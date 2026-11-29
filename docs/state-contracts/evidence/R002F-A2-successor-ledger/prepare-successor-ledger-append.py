"""Append bounded successor proof without changing any historical event/receipt."""
import copy, datetime, hashlib, json, pathlib, subprocess

B = pathlib.Path('/workspace/scratch/b36a38df86ff')
R = B / 'salah_widget'
OUT = B / 'successor-ledger-package-v2'
OUT.mkdir(exist_ok=False)
source = R / 'docs/state-contracts/R002F-A2-evidence-ledger.json'
raw = source.read_bytes()
before = json.loads(raw)
after = copy.deepcopy(before)
now = datetime.datetime.now(datetime.timezone.utc).isoformat()

def digest(data): return hashlib.sha256(data).hexdigest()
def event_digest(value):
    return digest(json.dumps({k:v for k,v in value.items() if k != 'event_sha256'}, sort_keys=True, separators=(',',':'), ensure_ascii=False).encode())

for event in before['events']:
    assert event_digest(event) == event['event_sha256'], event['id']

actor = {'executor':'R002F-A2 successor ChatGPT Pro',
         'receiver':'Root receiving of exact non-author review packets and remote readbacks',
         'authority':'Bounded engineering/evidence under owner succession commission; no formal controller receipt, native, owner acceptance or closure authority'}

def receipt(rid, path, scope, published_at=None):
    p = pathlib.Path(path)
    full = p if p.is_absolute() else R / p
    data = full.read_bytes()
    row = {'id':rid,'kind':'exact_source_or_independent_review_receipt','bytes':len(data),'sha256':digest(data),'scope':scope}
    if published_at:
        row['public_url'] = f'https://github.com/theislampill/salah_widget/blob/{published_at}/{p.as_posix()}'
        committed = subprocess.run(['git','show',published_at+':'+p.as_posix()],cwd=R,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        assert committed.returncode == 0 and committed.stdout == data, (rid, committed.stderr.decode())
    else:
        row['public_path'] = 'docs/state-contracts/evidence/R002F-A2-successor-svg-image/' + full.name
    assert rid not in after['receipt_catalog']
    after['receipt_catalog'][rid] = row

receipt('SUCCESSOR-ECF-SOURCE-REVIEW','docs/state-contracts/R002F-A2-successor-source.md',
        'Optional component source review, preserved failed controls and actual generated source associations; no actual parent activation.', 'ecf996e495dcfd33306dab46635d6a522d571293')
receipt('SUCCESSOR-ECF-PUBLICATION','docs/state-contracts/R002F-A2-successor-publication.md',
        'Exact 72-path source publication, transport chain and remote readback; documentation landed subsequently at d4.', 'd4b665ae9bffb9c457661b7f51013ec78c42c821')
receipt('SUCCESSOR-D4-GATE-REVIEW','docs/state-contracts/evidence/R002F-A2-successor-gate-d4b665/REVIEW.md',
        'Independent complete exact-d4 hosted source-gate receiving; ten declared failures remain.', 'bb13ad870ae2a8d2fee38d94620783f265171e99')
receipt('SUCCESSOR-D4-GATE-ARCHIVE','docs/state-contracts/evidence/R002F-A2-successor-gate-d4b665/hosted-source-gate-d4b665.tar.gz',
        'Complete 179-member independent review and original artifacts; previous failures preserved.', 'bb13ad870ae2a8d2fee38d94620783f265171e99')
receipt('SUCCESSOR-NONBLANK-WITNESS','docs/state-contracts/R002F-A2-successor-nonblank-witness.md',
        'One actual nonblank software source capture and independently received original pixels, clock interval and geometry; no selected-parent/native qualification.', 'bb13ad870ae2a8d2fee38d94620783f265171e99')
receipt('SUCCESSOR-NONBLANK-ARCHIVE','docs/state-contracts/evidence/R002F-A2-successor-nonblank/nonblank-outcome-publication.tar.gz',
        'Complete 215-member source/review/outcome publication including V1 failure and V2 correction.', 'bb13ad870ae2a8d2fee38d94620783f265171e99')
receipt('SUCCESSOR-SVG-OUTCOME-REVIEW',B/'svg-image-publication-package/OUTCOME-REVIEW.md',
        'Independent verification of frozen-source SVG-image experiment; default no-effect and R0040 prospective descriptor limitation retained.')
receipt('SUCCESSOR-SVG-ARCHIVE',B/'svg-image-publication-package/svg-image-source-reviews-and-outcome.tar.gz',
        'Complete 331-member source, source-review and outcome-review archive with exact actual run and operator records.')

events = [
 {'id':'E17-SUCCESSOR-ECF-OPTIONAL-COMPONENT','kind':'published_source_component_and_bounded_review',
  'subject':{'commit':'ecf996e495dcfd33306dab46635d6a522d571293','tree':'e7e127ccf00b427728e7cf312ff0c0bb3d82da79',
             'component_sha256':'794bcfc44694a75f8d7171b7efc70ff11134a706a259b5191674b6d6023d00e1'},
  'result':{'source_opinion':'PASS at optional component scope','distinct_independent_controls':145,
            'net_published_paths_over_93b5':72,'remote_readback':'Exact tree and all 72 path/blob/mode/size bindings received; temporary carriers absent',
            'generated':'Canonical build followed by repeat with 0 written / 117 unchanged; exact source/generated associations retained'},
  'receipts':['SUCCESSOR-ECF-SOURCE-REVIEW','SUCCESSOR-ECF-PUBLICATION'],
  'requirements':['A2-CLOCKS','A2-FENCES','A2-CLOUD','A2-SUN','X-COMPOSITION','X-R003F','G-REVIEW'],
  'limitations':['Actual preview/refined parent adoption remains separate.',
    'Earlier callback, cleanup/capture-custody and reentry failed populations remain unchanged.',
    'No live cloud operator, product geometry, native, physical, human, owner or whole-work-order acceptance.']},
 {'id':'E18-SUCCESSOR-D4-HOSTED-TERMINAL','kind':'complete_registered_hosted_source_qualification',
  'subject':{'commit':'d4b665ae9bffb9c457661b7f51013ec78c42c821','tree':'870681ec4b8cb439eb05809b20c1a8008f2a3e75'},
  'result':{'verdict':'PASS_WITH_DECLARED_FAILURES (10)','command_groups':85,
    'counts':{'PASS':80,'PASS_WITH_DECLARED_FAILURES':5,'FAIL':0,'INCOMPLETE':0},
    'runner_exit_code':3,'workflow_gate_exit_code':0,'source_unchanged':True,'required_source_inputs_verified':237,
    'native_glob_files':72,'native_tests':1600,'native_pass':1596,'native_todo':4,
    'qualification_instrument_tests_passed':54,'parity':'Both builds 0 written / 117 unchanged','v1':'PASS at reported scope','pins':'PASS'},
  'instrument':{'run_id':46244434767,'run_attempt':1,'selection_filter':None,
    'public_url':'https://github.com/theislampill/salah_widget/actions/runs/46244434767'},
  'declared_ledger_entries':['R28-L01','R28-L02','R28-L03','R28-L04','R28-L08','R28-L09','R28-L10','R28-L13','R28-L15','R28-L16'],
  'receipts':['SUCCESSOR-D4-GATE-REVIEW','SUCCESSOR-D4-GATE-ARCHIVE'],'requirements':['G-REGRESSIONS'],
  'limitations':['Result belongs only to exact d4, not bb13, later source, or the combined branch.',
    'The ten declared findings remain unconditional; three conditional cases passed without deleting their ledger entries.',
    'Scientific child retains literal FAIL with exit 0/1/0; no assertion or expected-failure change.',
    'Earlier failed source/instrument runs remain unchanged.',
    'Exclude only A2 lane workflow/assertion deltas from integration, not the associated evidence publications.',
    'No native/S1, physical/human, owner acceptance, production delivery or closure.']},
 {'id':'E19-SUCCESSOR-NONBLANK-SOURCE-WITNESS','kind':'bounded_software_product_source_capture_and_independent_receiving',
  'subject':{'commit':'ecf996e495dcfd33306dab46635d6a522d571293','tree':'e7e127ccf00b427728e7cf312ff0c0bb3d82da79',
    'published_evidence_commit':'bb13ad870ae2a8d2fee38d94620783f265171e99',
    'published_evidence_tree':'bbf39d18cae8399c8813636f4f026910e3c03674'},
  'result':{'scope':'One actual source epoch, private copy and geometry observation',
    'duration_ms':118.20000000111759,'original_bound_ms':200,'renewals':0,'size':[144,232],
    'nonzero_alpha_pixels':9475,'alpha_sum':1921154,'raw_rgba_sha256':'6e357c2da74f64c1b39a38be731583056320b41a1452f2e0914ad9bc210ecc6c',
    'all_four_png_rgba_pairs_exact':True,'css_response_content_type':'text/css','wrapper_exit_code':0,'owned_processes_absent':True,'lock_released':True},
  'instrument':{'source_manifest_sha256':'3f03c322db91e23d43a984667cf8ba2c1b95b85c08edd04f02afabcd790e437c',
    'caller_sha256':'6543bab2b26524a765764fa9ac19fb23bd0e4b2a4b839229aaacd7dce50dc7c5',
    'operator_receipt_sha256':'0aaf7d1120680b85b851bc996e5b1ee8cf1871b65fdd522acfbff56c86d5aed8',
    'outcome_review_manifest_sha256':'ed8e95b0101675c82016e5c6c65f38416a9f6633e9086a52e26b6efbd0ff2543'},
  'receipts':['SUCCESSOR-NONBLANK-WITNESS','SUCCESSOR-NONBLANK-ARCHIVE'],
  'requirements':['A2-CLOUD','X-COMPOSITION','G-INSTRUMENT'],
  'limitations':['Synthetic weather/timetable and one software browser; original cloud hidden and refined canvas visible.',
    'Selected sky, exposure/foreground/gain-one join and factual TTL source/retrieval witnesses are absent.',
    'Legacy derivatives remain UNQUALIFIED; context screenshot starts 231 ms after source epoch.',
    'Original MIME/blank, V1 midnight, and reduced-motion S1 failures remain unchanged.',
    'No native, physical/human, selected-parent or full new canonical caller-contract qualification.']},
 {'id':'E20-SUCCESSOR-SVG-IMAGE-RESEARCH','kind':'frozen_source_software_experiment_and_independent_outcome_receiving',
  'subject':{'commit':'ecf996e495dcfd33306dab46635d6a522d571293','tree':'e7e127ccf00b427728e7cf312ff0c0bb3d82da79',
    'source_relation':'Exact retained original cloud/helper bytes; no new live product execution',
    'canonical_at_execution_commit':'bb13ad870ae2a8d2fee38d94620783f265171e99','canonical_at_execution_tree':'bbf39d18cae8399c8813636f4f026910e3c03674'},
  'result':{'disposition':'RESEARCH_OBSERVED','qualification':False,'invocations':1,'research_frame_pairs':31,
    'all_png_rgba_pairs_verified':32,'raw_rgba_bytes':14867336,'comparisons_recomputed':59,'images_loaded':6,
    'impulse_4_1':'SVG filtered equals inline ellipse; differs from scalar',
    'default_cloud':'All seven unmasked paths exact; all seven masked paths exact; no measured small-blur effect',
    'diagnostic_cloud_4_4':'SVG filtered equals scalar/inline comparators and differs from unfiltered',
    'operator_elapsed_seconds':6.299740675000066,'wrapper_exit_code':0,'driver_exit_code':0,'browser_exit_code':0,
    'owned_process_identities':8,'ownership_events':11,'terminal_owned_population':[],'lock_released':True},
  'instrument':{'source_manifest_sha256':'13b22abc301e389f90076c6a4a41ccdf9e57ccad8fbca1aead668aed1ed3d425',
    'operator_sha256':'42b884dbe3e03875dbf05e42b9d261e4411a967dba711fcd2ec87f793adb1dfc',
    'research_receipt_sha256':'7a117de191898a7854713e5dcdcc49a67b04f3030bd1576b7c8b662cbd91c4d4',
    'outcome_manifest_sha256':'2857dc6c1b548e5dc7d8731a83a8cbf82b8a819205b543d55995f95b9ee6fc24'},
  'receipts':['SUCCESSOR-SVG-OUTCOME-REVIEW','SUCCESSOR-SVG-ARCHIVE'],
  'requirements':['A2-CLOUD','X-COMPOSITION','G-INSTRUMENT'],
  'limitations':['Original product epoch expired; this is frozen-source research, not live currentness/publication.',
    'Same non-author reviewer continued its source review; no new conversation or formal audit route is claimed.',
    'Post-open/unretained PID-fd source defect in #145/7254565440 was first received by root after this completed invocation; no actual-browser incident was claimed.',
    'Clean process terminal does not prove all descriptor lifetimes or full new caller-contract admission; no further browser invocation until canonical correction is reconciled.',
    'Prior data-URL/use, Blob/no-effect and viewport-resampling negatives remain unchanged.',
    'No selected-parent/backend, native/S1, physical/experiential, human or owner acceptance.']}
]

for event in events:
    event['observed_at_utc'] = now
    event['actor'] = actor
    event['observation_time_scope'] = 'Root append/receiving time; exact execution timestamps remain in bound original receipts.'
    event['event_sha256'] = event_digest(event)
    after['events'].append(event)
assert after['events'][:len(before['events'])] == before['events']
assert all(after['receipt_catalog'][key] == value for key,value in before['receipt_catalog'].items())
assert all(after[key] == value for key,value in before.items() if key not in ('events','receipt_catalog'))
ids = {r['id'] for r in json.loads((R/'docs/state-contracts/R002F-A2-acceptance-map.json').read_bytes())['requirements']}
assert len({e['id'] for e in after['events']}) == len(after['events'])
assert all(set(e['requirements']) <= ids for e in events)
assert all(all(r in after['receipt_catalog'] for r in e['receipts']) for e in events)
for event in after['events']: assert event_digest(event) == event['event_sha256']
target = OUT / source.name
target.write_text(json.dumps(after,indent=2,ensure_ascii=False)+'\n')
receipt_body = {'schema':'a2-successor-ledger-append-receiving/1','sourceSha256':digest(raw),'resultSha256':digest(target.read_bytes()),
 'priorEvents':len(before['events']),'priorReceipts':len(before['receipt_catalog']),'newEventIds':[e['id'] for e in events],
 'newReceiptIds':sorted(set(after['receipt_catalog'])-set(before['receipt_catalog'])),
 'everyPriorEventAndDigestUnchanged':True,'everyPriorReceiptUnchanged':True,'allOtherMetadataUnchanged':True,
 'allNewRequirementsAndReceiptsResolve':True,'candidateAcceptanceProjectionChanged':False,
 'allSixPublishedReceiptUrlsMatchExactGitObjectBytes':True,
 'priorDraftCorrection':'Initial structural-only receiving did not test public URLs. A separate immutable-object read found the ecf publication report was not yet present at ecf (git show exit 128). Its correct publication commit is d4. Initial draft and negative are retained; no product/source/gate result changed.',
 'scope':'Append-only evidence record; original candidate metadata is historical and was preserved.'}
(OUT/'LEDGER-APPEND-RECEIVING.json').write_text(json.dumps(receipt_body,indent=2)+'\n')
(OUT/pathlib.Path(__file__).name).write_bytes(pathlib.Path(__file__).read_bytes())
print(json.dumps(receipt_body,indent=2))

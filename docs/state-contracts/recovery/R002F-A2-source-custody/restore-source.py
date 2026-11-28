"""Restore the pinned source on the one authorized branch; no acceptance claim."""
import base64
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path

REPOSITORY = 'theislampill/salah_widget'
BRANCH = 'refs/heads/pro/completion-r002f-a2'
BASE = 'df644ef60156b67b5c487395176369bcec7a0d7b'
CANDIDATE = '0e1794df9e2e189cf65ba372fa5de6c81b8b300b'
TREE = 'ab94dfbb7dd7de4ce899aef3fcdfeb39679d5f00'
PROJECTION = '8d050302c92fe3d8a1a467618d7a8344409a5085'
BUNDLE_SHA = '65fd9bb4f0ae969f65280fab06ed3f9970e69d2b5cb6720aa2e2267562dde3d3'
PREFIX = Path('docs/state-contracts/recovery/R002F-A2-source-custody')


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def git(*args, data=None):
    result = subprocess.run(['git', *args], input=data, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, check=True)
    return result.stdout


def main():
    require(os.environ.get('GITHUB_REPOSITORY') == REPOSITORY, 'wrong repository')
    require(os.environ.get('GITHUB_REF') == BRANCH, 'wrong branch')
    bootstrap = os.environ['GITHUB_SHA']
    require(re.fullmatch('[0-9a-f]{40}', bootstrap), 'invalid bootstrap identity')
    require(git('rev-parse', 'HEAD').decode().strip() == bootstrap, 'wrong checkout')
    bundle = base64.b64decode((PREFIX / 'r002f-a2-source.bundle.b64').read_bytes(), validate=True)
    require(len(bundle) == 190685, 'wrong bundle length')
    require(hashlib.sha256(bundle).hexdigest() == BUNDLE_SHA, 'wrong bundle digest')
    manifest = json.loads((PREFIX / 'SOURCE.json').read_text())
    require(manifest['base'] == BASE and manifest['target'] == CANDIDATE and
            manifest['targetTree'] == TREE, 'wrong source manifest')
    bundle_path = Path(os.environ['RUNNER_TEMP']) / 'r002f-a2-source.bundle'
    with bundle_path.open('xb') as stream:
        stream.write(bundle)
    git('fetch', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', BASE)
    git('bundle', 'verify', str(bundle_path))
    require(git('bundle', 'list-heads', str(bundle_path)).decode().strip() ==
            CANDIDATE + ' ' + BRANCH, 'unexpected bundle refs')
    git('fetch', str(bundle_path), BRANCH + ':refs/remotes/r002f-a2-recovery/candidate')
    require(git('rev-parse', 'refs/remotes/r002f-a2-recovery/candidate').decode().strip() == CANDIDATE,
            'wrong received commit')
    require(git('rev-parse', CANDIDATE + '^{tree}').decode().strip() == TREE, 'wrong received tree')
    require(git('rev-list', '--parents', BASE + '..' + CANDIDATE).decode().splitlines() ==
            [CANDIDATE + ' ' + PROJECTION, PROJECTION + ' ' + BASE], 'unexpected source ancestry')
    git('merge-base', '--is-ancestor', BASE, CANDIDATE)
    changed = git('diff-tree', '-r', '--no-commit-id', '--name-only', BASE, CANDIDATE).decode().splitlines()
    require(changed == [entry['path'] for entry in manifest['files']], 'wrong changed-path census')
    for entry in manifest['files']:
        require(entry['status'] in ('A', 'M'), 'unexpected deletion')
        require(not entry['path'].startswith('docs/state-contracts/evidence/R002F/continuity/'),
                'private historical archive is forbidden')
        locator = CANDIDATE + ':' + entry['path']
        require(git('rev-parse', locator).decode().strip() == entry['sha'], 'wrong blob identity')
        data = git('show', locator)
        require(len(data) == entry['bytes'] and hashlib.sha256(data).hexdigest() == entry['sha256'],
                'wrong source bytes')
    require(git('ls-remote', 'origin', BRANCH).decode().strip() == bootstrap + '\t' + BRANCH,
            'remote branch changed')
    git('config', 'user.name', 'github-actions[bot]')
    git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com')
    message = ('R002F-A2 establish exact reviewed source custody\n\n'
               'Restore candidate ' + CANDIDATE + ' and exact tree ' + TREE + '.\n'
               'Remove the temporary publication workflow and carrier from the tip.\n'
               'Source custody only; historical registered 66/16/3 FAIL remains.\n'
               'No acquisition, deployment, acceptance or issue closure.\n\n'
               'Refs #96\n\nCo-Authored-By: ChatGPT <noreply@openai.com>\n')
    commit = git('commit-tree', TREE, '-p', bootstrap, '-p', CANDIDATE,
                 data=message.encode()).decode().strip()
    require(re.fullmatch('[0-9a-f]{40}', commit), 'invalid resulting commit')
    require(git('rev-parse', commit + '^{tree}').decode().strip() == TREE, 'wrong resulting tree')
    git('merge-base', '--is-ancestor', bootstrap, commit)
    # No force: a competing forward descendant rejects this push.
    git('push', 'origin', commit + ':' + BRANCH)
    require(git('ls-remote', 'origin', BRANCH).decode().strip() == commit + '\t' + BRANCH,
            'remote readback mismatch')
    print('SOURCE_CUSTODY_ONLY commit=' + commit + ' tree=' + TREE)


if __name__ == '__main__':
    main()

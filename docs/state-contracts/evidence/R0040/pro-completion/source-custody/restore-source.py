"""Restore one digest-bound source candidate on one authorized branch; no acceptance claim."""
import base64
import hashlib
import os
import re
import subprocess
from pathlib import Path

REPOSITORY = 'theislampill/salah_widget'
BRANCH = 'refs/heads/pro/completion-r0040'
BASE = 'df644ef60156b67b5c487395176369bcec7a0d7b'
CANDIDATE = '9f047cbe2cd2d57eb88a667b4c856e502aa1993a'
TREE = '802a9e776d8d559bc26c7e3201e4130f648918dc'
BUNDLE_SHA = 'cafeb41b0ed3ac4b257e112c82a7d03e2ca5991f8d08b4f17ff2458941a281eb'
PREFIX = Path('docs/state-contracts/evidence/R0040/pro-completion/source-custody')

def git(*args, data=None):
    p = subprocess.run(['git', *args], input=data, stdout=subprocess.PIPE,
                       stderr=subprocess.PIPE, check=True)
    return p.stdout

def main():
    assert os.environ.get('GITHUB_REPOSITORY') == REPOSITORY
    assert os.environ.get('GITHUB_REF') == BRANCH
    bootstrap = os.environ['GITHUB_SHA']
    assert re.fullmatch('[0-9a-f]{40}', bootstrap)
    assert git('rev-parse', 'HEAD').decode().strip() == bootstrap
    encoded = (PREFIX / 'r0040-source.bundle.b64').read_bytes()
    bundle = base64.b64decode(encoded, validate=True)
    assert len(bundle) == 82906
    assert hashlib.sha256(bundle).hexdigest() == BUNDLE_SHA
    bundle_path = Path(os.environ['RUNNER_TEMP']) / 'r0040-source.bundle'
    assert not bundle_path.exists()
    bundle_path.write_bytes(bundle)
    git('fetch', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', BASE)
    git('bundle', 'verify', str(bundle_path))
    git('fetch', str(bundle_path),
        'refs/heads/pro/completion-r0040:refs/remotes/r0040-recovery/candidate')
    assert git('rev-parse', 'refs/remotes/r0040-recovery/candidate').decode().strip() == CANDIDATE
    assert git('rev-parse', CANDIDATE + '^{tree}').decode().strip() == TREE
    git('merge-base', '--is-ancestor', BASE, CANDIDATE)
    assert hashlib.sha256(git('show', CANDIDATE + ':index.html')).hexdigest() == '3917b738a907a64d27aeab589bcdcb1b0f147c77d9f2aee9e2151a27c9855b43'
    assert git('rev-parse', CANDIDATE + ':offline.html').decode().strip() == '870af5829d7ae44d1c7f72125cc04862326030cc'
    assert git('ls-remote', 'origin', BRANCH).decode().strip() == bootstrap + '\t' + BRANCH
    git('config', 'user.name', 'github-actions[bot]')
    git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com')
    message = ('R0040 establish exact reviewed source custody\n\n'
               'Restore candidate ' + CANDIDATE + ' and exact tree ' + TREE + '.\n'
               'Remove the temporary publication workflow and source carrier from the tip.\n'
               'This is source custody only. Prior canonical FAIL 79 PASS / 5 PASS_WITH_DECLARED_FAILURES / 2 FAIL remains.\n'
               'No renderer selection, acceptance, deployment or issue closure.\n\n'
               'Refs #145\n\nCo-Authored-By: ChatGPT <noreply@openai.com>\n')
    commit = git('commit-tree', TREE, '-p', bootstrap, '-p', CANDIDATE,
                 data=message.encode()).decode().strip()
    assert re.fullmatch('[0-9a-f]{40}', commit)
    assert git('rev-parse', commit + '^{tree}').decode().strip() == TREE
    git('merge-base', '--is-ancestor', bootstrap, commit)
    # No force: any competing descendant rejects this push instead of overwriting it.
    git('push', 'origin', commit + ':' + BRANCH)
    assert git('ls-remote', 'origin', BRANCH).decode().strip() == commit + '\t' + BRANCH
    print('SOURCE_CUSTODY_ONLY commit=' + commit + ' tree=' + TREE)

if __name__ == '__main__':
    main()

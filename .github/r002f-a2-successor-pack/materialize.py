"""Verify exact Git objects in quarantine and publish one normal intermediate child."""
import hashlib
import json
import os
from pathlib import Path
import re
import resource
import struct
import subprocess
import sys
import tempfile
import zlib

BASE = "edcbfec0b6d077f376367290a044f257f2688871"
REPO = "theislampill/salah_widget"
REF = "refs/heads/pro/successor-r002f-a2-20261129"
REMOTE = "https://github.com/" + REPO + ".git"
PREFIX = ".github/r002f-a2-successor-pack/"
MANIFEST = PREFIX + "manifest.json"
PACK = PREFIX + "objects.pack"
SEED = (".github/workflows/r002f-a2-successor-pack.yml", PREFIX + "materialize.py", MANIFEST, PACK)
MAX_PACK = 4_500_000
MAX_FILES = 100
MAX_OBJECTS = 1000
MAX_OBJECT_BYTES = 100_000_000
MAX_TREE_BYTES = 4_500_000
MAX_DELTA_BYTES = 8_000_000
MAX_RESULTS = 160_000_000
MAX_WORK = 512_000_000
MAX_DEPTH = 16
MAX_CHILD_AS = 1536 * 1024 * 1024
MAX_CHILD_FILE = 384 * 1024 * 1024
MAX_STDOUT = 128 * 1024 * 1024
CHUNK = 65536
OID = re.compile(r"[0-9a-f]{40}")
HASH = re.compile(r"[0-9a-f]{64}")
# Refuse recognizable private keys and access tokens without logging a match.
SECRET_BYTES = re.compile(rb"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|"
                          rb"github_pat_[A-Za-z0-9_]{40,}|gh[pousr]_[A-Za-z0-9]{36,}")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def child_env():
    # Checkout's repository-local auth include remains Git-managed. Never read its values.
    names = ["PATH", "HOME", "RUNNER_TEMP", "XDG_CONFIG_HOME", "SYSTEMROOT"]
    env = {key: os.environ[key] for key in names if key in os.environ}
    env.update(LC_ALL="C", GIT_NO_REPLACE_OBJECTS="1", GIT_TERMINAL_PROMPT="0",
               GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull, GIT_NO_LAZY_FETCH="1")
    return env


def limit_child():
    # POSIX single-threaded runner. Keep stricter inherited hard/soft limits.
    for kind, ceiling in [(resource.RLIMIT_AS, MAX_CHILD_AS), (resource.RLIMIT_FSIZE, MAX_CHILD_FILE),
                          (resource.RLIMIT_CPU, 240)]:
        soft, hard = resource.getrlimit(kind)
        bound = min(n for n in (soft, hard, ceiling) if n != resource.RLIM_INFINITY)
        resource.setrlimit(kind, (bound, bound))


class Git:
    def __init__(self, root, env=None):
        self.root = str(Path(root).resolve())
        self.env = dict(env if env is not None else child_env())

    def run(self, *args, data=None):
        with tempfile.TemporaryFile() as output:
            p = subprocess.run(["git", "-C", self.root, "-c", "core.hooksPath=" + os.devnull,
                                "-c", "core.fsmonitor=false", "-c", "core.packedGitWindowSize=16m",
                                "-c", "core.packedGitLimit=128m", "-c", "core.deltaBaseCacheLimit=64m",
                                "-c", "pack.threads=1", "-c", "pack.windowMemory=96m", *args],
                               input=data, stdout=output, stderr=subprocess.DEVNULL, env=self.env,
                               preexec_fn=limit_child, timeout=300)
            require(p.returncode == 0, "Git operation failed: " + args[0])
            require(output.tell() <= MAX_STDOUT, "Git output ceiling")
            output.seek(0)
            return output.read()

    def one(self, *args):
        return self.run(*args).decode("ascii").strip()


def entries(g, tree):
    result = {}
    for rec in g.run("ls-tree", "-r", "-z", "--full-tree", tree).split(b"\0")[:-1]:
        meta, path = rec.split(b"\t", 1)
        mode, typ, obj = meta.decode("ascii").split()
        result[path] = (mode, typ, obj)
    return result


def tree_objects(g, tree):
    lines = g.run("ls-tree", "-r", "-t", "--format=%(objectname)", tree).decode("ascii").splitlines()
    return set(lines) | {tree}


def product_path(name):
    # Exact authorized paths are supplied independently to prepare.py and reviewed in
    # the digest-pinned manifest. This additional envelope excludes other namespaces.
    if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9_./-]{0,210}", name):
        return False
    if any(not part or part.startswith(".") for part in name.split("/")):
        return False
    if re.search(r"(secret|credential|private[-_.]?key|token[-_.]?store|\.pem$|\.key$)", name, re.I):
        return False
    return (name in {"GENERATED.json", "index.html", "offline.html", "moon/BUILD.json",
                     "real-sky/native-sky.js", "real-sky/native-composition.mjs",
                     "real-sky/native-cloud-transfer.mjs", "tests/regression-population.json",
                     "tests/native-script-contract.js", "IMPLICIT_STATES.md",
                     "tests/r0017-transport.cjs", "tests/rlgwo-docs-contract.cjs",
                     "tools/build_native.py", "real-sky/native-composition-bridge.mjs",
                     "real-sky/native-composition-host-inputs.mjs",
                     "real-sky/native-composition-bootstrap.mjs",
                     "tests/real-sky/native-composition-adapters.test.mjs",
                     "tests/real-sky/native-composition-bootstrap.test.mjs",
                     "tests/native-composition-topology.test.cjs"}
            or name.startswith("docs/state-contracts/evidence/R002F-A2-successor-")
            or re.fullmatch(r"docs/state-contracts/R002F-A2-[A-Za-z0-9_-]+\.(md|json)", name) is not None
            or re.fullmatch(r"tests/real-sky/native-(publication|cloud|solar)[A-Za-z0-9_-]*\.test\.mjs", name) is not None)


def changes(g, before, after):
    old, new = entries(g, before), entries(g, after)
    result = {}
    for key in sorted(old.keys() | new.keys()):
        if old.get(key) != new.get(key):
            result[key.decode("ascii")] = (old.get(key), new.get(key))
    return result


def describe(g, base, target):
    delta = changes(g, base, target)
    require(0 < len(delta) <= MAX_FILES, "product path population")
    rows = []
    for name, (old, new) in delta.items():
        require(product_path(name), "out-of-scope product path")
        require(new and new[:2] == ("100644", "blob") and
                (not old or old[:2] == ("100644", "blob")), "forbidden change type or mode")
        n = int(g.one("cat-file", "-s", new[2]))
        require(0 <= n <= MAX_OBJECT_BYTES, "product blob size")
        blob = g.run("cat-file", "blob", new[2])
        require(len(blob) == n, "product blob length")
        require(not SECRET_BYTES.search(blob), "credential-shaped content in reviewed path")
        rows.append(dict(path=name, before=old[2] if old else None, after=new[2],
                         mode="100644", bytes=n, sha256=sha(blob)))
    return rows


def checked_additions(g, before, after, allowed):
    delta = changes(g, before, after)
    require(set(delta) == set(allowed), "unexpected transport path delta")
    result = {}
    for name, (old, new) in delta.items():
        require(old is None and new and new[:2] == ("100644", "blob"), "transport must add ordinary files")
        result[name] = new[2]
    return result


def parse_manifest(raw, expected, base):
    require(len(raw) < 512_000 and HASH.fullmatch(expected) and sha(raw) == expected, "manifest digest or size")
    def unique(pairs):
        d = dict(pairs)
        require(len(pairs) == len(d), "duplicate manifest key")
        return d
    m = json.loads(raw, object_pairs_hook=unique)
    require(set(m) == {"schema", "base", "baseTree", "targetTree", "files", "objects", "packBytes", "packSha256"}
            and m["schema"] == "r002f-a2-successor-pack/1" and m["base"] == base, "manifest schema or base")
    require(all(isinstance(m[k], str) and OID.fullmatch(m[k]) for k in ["baseTree", "targetTree"]), "tree identity")
    require(type(m["packBytes"]) is int and 32 < m["packBytes"] <= MAX_PACK and HASH.fullmatch(m["packSha256"]), "pack metadata")
    objects = m["objects"]
    require(isinstance(objects, list) and 0 < len(objects) <= MAX_OBJECTS and
            all(isinstance(o, str) and OID.fullmatch(o) for o in objects) and objects == sorted(set(objects)), "pack inventory")
    files = m["files"]
    require(isinstance(files, list) and 0 < len(files) <= MAX_FILES, "file inventory")
    for row in files:
        require(set(row) == {"path", "before", "after", "mode", "bytes", "sha256"} and product_path(row["path"])
                and row["mode"] == "100644" and (row["before"] is None or OID.fullmatch(row["before"]))
                and OID.fullmatch(row["after"]) and HASH.fullmatch(row["sha256"])
                and type(row["bytes"]) is int and 0 <= row["bytes"] <= MAX_OBJECT_BYTES, "invalid product entry")
    require([x["path"] for x in files] == sorted({x["path"] for x in files}), "product path population or order")
    return m


def byte_at(data, pos, end):
    require(pos < end, "truncated pack size or offset")
    return data[pos]


def var_tail(data, pos, end, byte, value, shift):
    # All admissible lengths fit in 27 bits. Refuse unbounded/noncanonical integers.
    while byte & 128:
        require(shift <= 25, "pack integer overflow")
        byte = byte_at(data, pos, end)
        pos += 1
        require(byte != 0, "redundant pack integer encoding")
        value |= (byte & 127) << shift
        shift += 7
    return value, pos


def delta_size(data, pos):
    byte = byte_at(data, pos, len(data))
    return var_tail(data, pos + 1, len(data), byte, byte & 127, 7)


def inflate_membership(pack, pos, end, expected):
    # Read through one zlib member to locate the next object. Retain only the
    # first two size varints and a bounded output chunk, regardless of ratio.
    decoder = zlib.decompressobj()
    prefix = bytearray()
    produced = 0
    while not decoder.eof:
        require(pos < end, "truncated zlib member")
        part = pack[pos:min(pos + CHUNK, end)]
        try:
            chunk = decoder.decompress(part, min(CHUNK, expected - produced + 1))
        except zlib.error as exc:
            raise ValueError("invalid pack compression") from exc
        unconsumed = decoder.unused_data if decoder.eof else decoder.unconsumed_tail
        consumed = len(part) - len(unconsumed)
        require(consumed or chunk, "stalled pack decompression")
        pos += consumed
        produced += len(chunk)
        require(produced <= expected, "inflated representation exceeds header")
        prefix.extend(chunk[:max(0, 16 - len(prefix))])
    require(produced == expected, "incomplete object representation")
    return bytes(prefix), pos


def preflight_objects(q, pack, count, base_objects):
    # Git remains the delta-instruction/content validator. Before it can index,
    # account for every representation, delta source/result and appended base.
    pos, end = 12, len(pack) - 20
    offsets, external = {}, {}
    work = results = 0
    for _ in range(count):
        start = pos
        first = byte_at(pack, pos, end)
        kind = (first >> 4) & 7
        size, pos = var_tail(pack, pos + 1, end, first, first & 15, 4)
        require(kind in (2, 3, 6, 7), "pack contains a non-product object")
        cap = {2: MAX_TREE_BYTES, 3: MAX_OBJECT_BYTES, 6: MAX_DELTA_BYTES, 7: MAX_DELTA_BYTES}[kind]
        require(size <= cap, "pack representation size ceiling")
        work += size
        if kind in (2, 3):
            typ, result, depth = ("tree" if kind == 2 else "blob"), size, 0
        elif kind == 6:
            byte = byte_at(pack, pos, end)
            pos += 1
            offset = byte & 127
            while byte & 128:
                require(offset < MAX_PACK, "pack offset overflow")
                byte = byte_at(pack, pos, end)
                pos += 1
                offset = ((offset + 1) << 7) | (byte & 127)
            require(start - offset in offsets, "unknown backwards delta base")
            typ, base_size, prior_depth = offsets[start - offset]
            depth = prior_depth + 1
        else:
            require(pos + 20 <= end, "truncated external base")
            base = pack[pos:pos + 20].hex()
            pos += 20
            # Internal deltas from our producer use backwards offsets. REF_DELTA
            # is reserved for base-tree objects, bounding chains and thin repair.
            require(base in base_objects, "pack population or external delta base")
            if base not in external:
                info = q.run("cat-file", "--batch-check=%(objecttype) %(objectsize)", data=(base + "\n").encode())
                typ, length = info.decode("ascii").split()
                base_size = int(length)
                require(typ in {"tree", "blob"} and 0 <= base_size <=
                        (MAX_TREE_BYTES if typ == "tree" else MAX_OBJECT_BYTES), "external base size")
                external[base] = typ, base_size
                work += base_size
            typ, base_size = external[base]
            depth = 1
        require(depth <= MAX_DEPTH and work <= MAX_WORK, "pack depth or aggregate work ceiling")
        if kind in (2, 3):
            require(results + result <= MAX_RESULTS and work + result <= MAX_WORK, "aggregate result or work ceiling")
        prefix, pos = inflate_membership(pack, pos, end, size)
        if kind in (6, 7):
            declared_base, at = delta_size(prefix, 0)
            result, _ = delta_size(prefix, at)
            require(declared_base == base_size and result <=
                    (MAX_TREE_BYTES if typ == "tree" else MAX_OBJECT_BYTES), "delta base/result size ceiling")
            work += base_size
        results += result
        work += result
        require(results <= MAX_RESULTS and work <= MAX_WORK, "aggregate result or work ceiling")
        offsets[start] = typ, result, depth
    require(pos == end, "unlisted trailing pack data")
    return dict(resultBytes=results, workBytes=work, externalBases=len(external))


def verify_pack(q, pack, m, base_objects, quarantine):
    require(len(pack) == m["packBytes"] and sha(pack) == m["packSha256"] and pack[:4] == b"PACK", "pack bytes")
    version, count = struct.unpack(">II", pack[4:12])
    require(version in (2, 3) and count == len(m["objects"]) and hashlib.sha1(pack[:-20]).digest() == pack[-20:], "pack header or trailer")
    preflight_objects(q, pack, count, base_objects)
    q.run("index-pack", "--strict", "--stdin", "--fix-thin", "--max-input-size=" + str(MAX_PACK), data=pack)
    idx, = (quarantine / "pack").glob("*.idx")
    received, appended = set(), set()
    for line in q.one("verify-pack", "-v", str(idx)).splitlines():
        f = line.split()
        if f and OID.fullmatch(f[0]):
            require(f[1] in {"tree", "blob"}, "pack contains a non-product object")
            destination = received if int(f[4]) < len(pack) - 20 else appended
            require(f[0] not in destination, "duplicate indexed object")
            destination.add(f[0])
    require(received == set(m["objects"]) and len(received) == count and appended <= base_objects,
            "pack population or external delta base")
    require(tree_objects(q, m["targetTree"]) - base_objects == received, "tree reachability mismatch")


def verified_child(g, seed, base, expected, area):
    require(OID.fullmatch(seed) and g.one("rev-parse", "HEAD") == seed and
            g.one("show", "-s", "--format=%P", seed) == base, "bootstrap ancestry")
    btree = g.one("rev-parse", base + "^{tree}")
    staged = checked_additions(g, btree, seed, SEED)
    require(int(g.one("cat-file", "-s", staged[MANIFEST])) < 512_000, "manifest size")
    m = parse_manifest(g.run("cat-file", "blob", staged[MANIFEST]), expected, base)
    require(m["baseTree"] == btree and int(g.one("cat-file", "-s", staged[PACK])) == m["packBytes"], "base tree or pack size")
    pack = g.run("cat-file", "blob", staged[PACK])
    objects = area / "objects"
    objects.mkdir()
    real_odb = g.one("rev-parse", "--path-format=absolute", "--git-path", "objects")
    q = Git(g.root, dict(g.env, GIT_OBJECT_DIRECTORY=str(objects), GIT_ALTERNATE_OBJECT_DIRECTORIES=real_odb,
                        GIT_INDEX_FILE=str(area / "index")))
    base_objects = tree_objects(g, btree)
    verify_pack(q, pack, m, base_objects, objects)
    require(describe(q, btree, m["targetTree"]) == m["files"], "exact product delta mismatch")
    q.run("read-tree", m["targetTree"])
    for name, oid in staged.items():
        q.run("update-index", "--add", "--cacheinfo", "100644," + oid + "," + name)
    tree = q.one("write-tree")
    require(checked_additions(q, m["targetTree"], tree, SEED) == staged, "intermediate equation")
    require(q.one("rev-parse", tree + ":.github/workflows") ==
            q.one("rev-parse", seed + ":.github/workflows"), "intermediate workflow subtree")
    stamp = g.one("show", "-s", "--format=%ct", seed) + " +0000"
    q.env.update(GIT_AUTHOR_NAME="R002F-A2 materializer", GIT_COMMITTER_NAME="R002F-A2 materializer",
                 GIT_AUTHOR_EMAIL="materializer@users.noreply.github.com", GIT_COMMITTER_EMAIL="materializer@users.noreply.github.com",
                 GIT_AUTHOR_DATE=stamp, GIT_COMMITTER_DATE=stamp)
    child = q.one("commit-tree", tree, "-p", seed, "-m", "Transport reviewed R002F-A2 source and generated objects")
    require(q.one("show", "-s", "--format=%P %T", child) == seed + " " + tree, "intermediate commit")
    return q, child, tree, m["targetTree"]


def advertise(g, remote):
    line = g.one("ls-remote", "--exit-code", "--refs", remote, REF).split()
    require(len(line) == 2 and OID.fullmatch(line[0]) and line[1] == REF, "remote advertisement")
    return line[0]


def normal_push(g, seed, child, area, remote):
    # remote is fixed in the hosted entry point. Local controls use only file remotes.
    require(advertise(g, remote) == seed, "remote has moved")
    require(g.one("show", "-s", "--format=%P", child) == seed, "non-child push refused")
    hooks = area / "guard"
    hooks.mkdir()
    flag = area / "advertisement-accepted"
    g.env.update(EXPECT_OLD=seed, EXPECT_NEW=child, EXPECT_REF=REF, GUARD_FLAG=str(flag))
    guard = hooks / "pre-push"
    guard.write_text("""#!/bin/sh
set -eu
IFS=' ' read -r src new dst old extra
test -z "$extra"
test "$src" = "$EXPECT_NEW"
test "$new" = "$EXPECT_NEW"
test "$dst" = "$EXPECT_REF"
test "$old" = "$EXPECT_OLD"
if IFS= read -r more; then exit 1; fi
( set -C; : > "$GUARD_FLAG" )
""")
    guard.chmod(0o700)
    # An interrupted receiver may already have updated the branch. Never retry.
    try:
        g.run("-c", "core.hooksPath=" + str(hooks),
              "-c", "http.followRedirects=false", "-c", "http.sslVerify=true", "push",
              "--porcelain", "--no-follow-tags", "--recurse-submodules=no", remote, child + ":" + REF)
    except (ValueError, subprocess.TimeoutExpired):
        pass
    observed = advertise(g, remote)
    require(flag.is_file() and observed == child, "push uncertain or refused; reconcile exact remote state")
    return observed


def hosted():
    env = os.environ
    seed = env.get("GITHUB_SHA", "")
    require(env.get("GITHUB_ACTIONS") == "true" and env.get("GITHUB_REPOSITORY") == REPO
            and env.get("GITHUB_REF") == REF and env.get("GITHUB_EVENT_NAME") == "push"
            and env.get("GITHUB_RUN_ATTEMPT") == "1" and env.get("EXPECTED_BEFORE") == BASE
            and OID.fullmatch(seed), "wrong event, branch, parent, SHA or run attempt")
    root = Path(env["GITHUB_WORKSPACE"]).resolve()
    g = Git(root)
    # Only exit status is consumed, never config values. Retain checkout's scoped auth include.
    bad = subprocess.run(["git", "-C", g.root, "config", "--name-only", "--get-regexp",
                          r"^(trace2\.|url\..*\.(insteadof|pushinsteadof)$|push\.pushoption$|http\..*proxy$|http\.proxy$)"],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=g.env, preexec_fn=limit_child, timeout=30)
    require(bad.returncode == 1, "unexpected redirect, trace, proxy or push config")
    with tempfile.TemporaryDirectory(dir=env["RUNNER_TEMP"]) as tmp:
        q, child, tree, target = verified_child(g, seed, BASE, env["MANIFEST_SHA256"], Path(tmp))
        print(json.dumps(dict(stage="verified-before-push", bootstrap=seed, intermediate=child,
                              intermediateTree=tree, targetTree=target), sort_keys=True), flush=True)
        observed = normal_push(q, seed, child, Path(tmp), REMOTE)
        print(json.dumps(dict(bootstrap=seed, intermediate=child, intermediateTree=tree,
                              expectedFinalTree=target, observedRef=observed,
                              scope="contents transport only; connector finalization pending"), sort_keys=True))


if __name__ == "__main__":
    try:
        hosted()
    except Exception as e:
        # The runner is not a raw diagnostic sink. Avoid propagating Git stderr or unknown values.
        print("Materialization stopped (" + type(e).__name__ + "). Verify remote identity before recovery.", file=sys.stderr)
        sys.exit(1)

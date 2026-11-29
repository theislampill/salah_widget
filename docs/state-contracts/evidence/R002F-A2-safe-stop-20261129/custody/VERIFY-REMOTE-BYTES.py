#!/usr/bin/env python3
"""Exact remote custody reads and local receipts. No remote writes or retries."""
from pathlib import Path, PurePosixPath
import concurrent.futures
import datetime
import hashlib
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request


def main():
    manifest_path, commit, output_path = sys.argv[1:]
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("exact immutable commit required")
    manifest_bytes = Path(manifest_path).read_bytes()
    manifest = json.loads(manifest_bytes)
    rows = manifest["files"]
    out = Path(output_path)
    out.mkdir()
    paths = [row["path"] for row in rows]
    if len(paths) != len(set(paths)):
        raise ValueError("duplicate publication paths")
    for row in rows:
        path = PurePosixPath(row["path"])
        if path.is_absolute() or ".." in path.parts or "\0" in row["path"]:
            raise ValueError("unsafe publication path")

    def verify(row):
        url = (
            "https://raw.githubusercontent.com/theislampill/salah_widget/"
            + commit + "/" + urllib.parse.quote(row["path"], safe="/-_.")
        )
        record = {
            "path": row["path"], "url": url, "expected": row,
            "started_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "state": "RUNNING", "automatic_retry": False,
        }
        filename = out / (hashlib.sha256(row["path"].encode()).hexdigest() + ".json")
        with filename.open("x") as stream:
            json.dump(record, stream, indent=2)
            stream.write("\n")
        try:
            with urllib.request.urlopen(url, timeout=30) as response:
                body = response.read(row["bytes"] + 1)
                record.update(
                    status=response.status, headers=dict(response.headers),
                    bytes=len(body), sha256=hashlib.sha256(body).hexdigest(),
                    blob=hashlib.sha1(b"blob " + str(len(body)).encode() + b"\0" + body).hexdigest(),
                )
            record["state"] = "VERIFIED" if (
                record["status"] == 200
                and all(record[key] == row[key] for key in ("bytes", "sha256", "blob"))
            ) else "MISMATCH"
        except urllib.error.HTTPError as exc:
            error_body = exc.read(65537)
            record.update(
                state="FAILED", exception_type=type(exc).__name__, exception=str(exc),
                status=exc.code, headers=dict(exc.headers),
                original_error_body_utf8=error_body[:65536].decode("utf-8", "replace"),
                error_body_truncated=len(error_body) > 65536,
            )
        except BaseException as exc:
            record.update(state="FAILED", exception_type=type(exc).__name__, exception=str(exc))
        record["ended_at"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
        filename.write_text(json.dumps(record, indent=2) + "\n")
        return record

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(verify, rows))
    result = {
        "schema": "a2-safe-stop-remote-byte-readback/2", "commit": commit,
        "manifest": manifest_path,
        "manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest(),
        "runtime": sys.version, "files": len(results),
        "bytes": sum(row.get("bytes", 0) for row in results),
        "verified": sum(row["state"] == "VERIFIED" for row in results),
        "failures": [row for row in results if row["state"] != "VERIFIED"],
        "records": results,
        "scope": "Actual immutable public remote bodies; archival custody only, no qualification.",
    }
    (out / "REMOTE-BYTE-READBACK.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps({key: value for key, value in result.items() if key != "records"}))
    if result["failures"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()

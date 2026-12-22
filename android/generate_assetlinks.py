"""Generate an association draft for the *actual* CI-signed TWA preview APK.
Do not publish at an origin without authorized origin-wide approval.
Never use a disposable test key as the Play App Signing certificate."""
import json
import re
import sys
from pathlib import Path

text = Path(sys.argv[1]).read_text(encoding="utf-8")
assert re.search(r"Number of signers:\s*1\b", text), "expected one signer"
matches = re.findall(r"Signer #1 certificate SHA-256 digest:\s*([0-9a-fA-F]{64})\b", text)
assert len(matches) == 1, "missing or ambiguous certificate digest"
digest = matches[0].upper()
fingerprint = ":".join(digest[i:i+2] for i in range(0, 64, 2))
statement = [{
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
        "namespace": "android_app",
        "package_name": "io.github.iqmath88.nippur.cloud.staging",
        "sha256_cert_fingerprints": [fingerprint]
    }
}]
Path(sys.argv[2]).write_text(json.dumps(statement, indent=2) + "\n", encoding="utf-8")
print("Draft association matches the signed preview certificate. No deployment performed.")

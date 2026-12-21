"""Read-only DAL verification. Refuse redirects, incompatible media types and mismatched identity."""
import json
import re
import sys
from urllib.request import HTTPRedirectHandler, Request, build_opener
from pathlib import Path

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def validate_origin(origin):
    if not re.fullmatch(r"https://[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+", origin):
        raise ValueError("Expected dedicated HTTPS origin, no path, query, credentials or port")
    if origin == "https://iqmath88.github.io":
        raise ValueError("Shared origin is out of scope")
    return origin

def matches(actual, draft):
    expected = draft[0]["target"]
    if not isinstance(actual, list):
        return False
    for item in actual:
        if not isinstance(item, dict):
            continue
        t = item.get("target")
        if not isinstance(t, dict):
            continue
        rel = item.get("relation")
        certs = t.get("sha256_cert_fingerprints")
        if (isinstance(rel, list) and "delegate_permission/common.handle_all_urls" in rel
            and t.get("namespace") == "android_app"
            and t.get("package_name") == expected["package_name"]
            and isinstance(certs, list)
            and set(expected["sha256_cert_fingerprints"]).issubset(c for c in certs if isinstance(c, str))):
            return True
    return False

def verify(origin, draft):
    validate_origin(origin)
    opener = build_opener(NoRedirect())
    with opener.open(Request(origin + "/.well-known/assetlinks.json", headers={"Accept":"application/json"}), timeout=15) as response:
        if response.status != 200 or response.headers.get_content_type() != "application/json":
            raise ValueError("DAL must respond directly with HTTP 200 application/json")
        body = response.read(65537)
        if len(body) > 65536:
            raise ValueError("DAL exceeds safety limit")
        if not matches(json.loads(body), draft):
            raise ValueError("Package/certificate association mismatch")
    print("HTTPS root association matches candidate. Physical-device launch still required.")

if __name__ == "__main__":
    verify(sys.argv[1], json.loads(Path(sys.argv[2]).read_text(encoding="utf-8")))

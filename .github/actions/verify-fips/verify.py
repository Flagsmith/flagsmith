"""Assert the image operates in FIPS mode: approved algorithms work, others fail."""

import hashlib
import hmac
import ssl
import sys

from cryptography.hazmat.backends.openssl.backend import backend
from cryptography.hazmat.primitives import hashes

failures: list[str] = []

print(f"ssl linked against: {ssl.OPENSSL_VERSION}")
print(f"cryptography linked against: {backend.openssl_version_text()}")

try:
    hashlib.sha256(b"flagsmith").hexdigest()
    print("hashlib sha256: allowed (expected)")
except Exception as exc:
    failures.append(f"hashlib sha256 should be approved but raised {exc!r}")

try:
    hmac.new(b"key", b"flagsmith", hashlib.sha1).hexdigest()
    print("hmac-sha1: allowed (expected, approved for HMAC)")
except Exception as exc:
    failures.append(f"hmac-sha1 should be approved but raised {exc!r}")

try:
    hashlib.md5(b"flagsmith").hexdigest()
    failures.append("hashlib md5 was allowed; the image is not in FIPS mode")
except ValueError:
    print("hashlib md5: blocked (expected)")

try:
    digest = hashes.Hash(hashes.SHA256())
    digest.update(b"flagsmith")
    digest.finalize()
    print("cryptography sha256: allowed (expected)")
except Exception as exc:
    failures.append(f"cryptography sha256 should be approved but raised {exc!r}")

try:
    digest = hashes.Hash(hashes.MD5())
    digest.update(b"flagsmith")
    digest.finalize()
    failures.append(
        "cryptography md5 was allowed; it is linked against its own bundled "
        "OpenSSL rather than the system one"
    )
except Exception as exc:
    print(f"cryptography md5: blocked (expected, {type(exc).__name__})")

for failure in failures:
    print(f"FAIL: {failure}", file=sys.stderr)
sys.exit(1 if failures else 0)

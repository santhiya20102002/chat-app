import datetime
import hashlib
import hmac
import os

import jwt

SECRET = os.getenv("JWT_SECRET", "dev-secret-change-me-this-is-only-for-local-development-use")
ITERATIONS = 200_000


def hash_password(password: str, salt: bytes | None = None):
    salt = salt or os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS)
    return digest.hex(), salt.hex()


def verify_password(password: str, stored_hash: str, salt_hex: str) -> bool:
    new_hash, _ = hash_password(password, bytes.fromhex(salt_hex))
    return hmac.compare_digest(new_hash, stored_hash)


def create_token(user_id: int, username: str) -> str:
    exp = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=12)
    payload = {"sub": str(user_id), "username": username, "exp": exp}
    return jwt.encode(payload, SECRET, algorithm="HS256")


def decode_token(token: str) -> dict:
    return jwt.decode(token, SECRET, algorithms=["HS256"])
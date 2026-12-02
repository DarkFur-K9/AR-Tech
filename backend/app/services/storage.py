from functools import lru_cache
from urllib.parse import urlparse
from supabase import Client, create_client

from app.core.config import get_settings


@lru_cache
def get_supabase_client() -> Client:
    settings = get_settings()
    parsed = urlparse(settings.SUPABASE_URL.strip())
    root_url = f"{parsed.scheme}://{parsed.netloc}"
    return create_client(root_url, settings.SUPABASE_SERVICE_ROLE_KEY)


class StorageService:
    def __init__(self) -> None:
        settings = get_settings()
        self.bucket = settings.SUPABASE_STORAGE_BUCKET
        self.client = get_supabase_client()

    def ensure_bucket_exists(self) -> None:
        buckets = self.client.storage.list_buckets()
        if any(b.name == self.bucket for b in buckets):
            return
        self.client.storage.create_bucket(self.bucket, options={"public": False})

    def upload_bytes(
        self, path: str, data: bytes, content_type: str, upsert: bool = True
    ) -> str:
        file_options = {
            "content-type": content_type,
            "upsert": "true" if upsert else "false",
        }
        self.client.storage.from_(self.bucket).upload(path, data, file_options)
        return path

    def download_bytes(self, path: str) -> bytes:
        return self.client.storage.from_(self.bucket).download(path)

    def create_signed_url(self, path: str, expires_in: int = 900) -> str:
        res = self.client.storage.from_(self.bucket).create_signed_url(path, expires_in)
        signed = res.get("signedURL") or res.get("signedUrl")
        if not signed:
            raise RuntimeError(f"Failed to create signed URL for {path}: {res}")
        return signed

    def delete_paths(self, paths: list[str]) -> None:
        clean = [p for p in paths if p]
        if clean:
            self.client.storage.from_(self.bucket).remove(clean)

"""
Object storage abstraction layer.
Supports MinIO (development) and Alibaba Cloud OSS (production).
See TECH_SPEC §8.1 storage architecture.
"""

import io
from abc import ABC, abstractmethod
from typing import Optional

from minio import Minio
from minio.error import S3Error

from app.config import settings


class StorageBackend(ABC):
    """Abstract object storage backend. S3-compatible interface."""

    @abstractmethod
    async def upload(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
        """Upload object. Returns public URL."""
        pass

    @abstractmethod
    async def download(self, key: str) -> bytes:
        pass

    @abstractmethod
    async def delete(self, key: str) -> None:
        pass

    @abstractmethod
    async def exists(self, key: str) -> bool:
        pass

    @abstractmethod
    async def get_presigned_url(self, key: str, expires: int = 3600) -> str:
        pass


class MinIOStorage(StorageBackend):
    """MinIO object storage backend (S3-compatible, for development)."""

    def __init__(self, endpoint: str, access_key: str, secret_key: str, bucket: str, secure: bool = False):
        self._client = Minio(
            endpoint,
            access_key=access_key,
            secret_key=secret_key,
            secure=secure,
        )
        self.endpoint = endpoint
        self.bucket = bucket
        self._secure = secure
        self._ensure_bucket()

    def _ensure_bucket(self):
        if not self._client.bucket_exists(self.bucket):
            self._client.make_bucket(self.bucket)
            # Set public read policy via anonymous access
            policy = {
                "Version": "2012-10-17",
                "Statement": [
                    {
                        "Effect": "Allow",
                        "Principal": {"AWS": "*"},
                        "Action": ["s3:GetObject"],
                        "Resource": [f"arn:aws:s3:::{self.bucket}/*"],
                    }
                ],
            }
            self._client.set_bucket_policy(self.bucket, policy)

    async def upload(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
        self._client.put_object(
            self.bucket,
            key,
            io.BytesIO(data),
            length=len(data),
            content_type=content_type,
        )
        return self._public_url(key)

    async def download(self, key: str) -> bytes:
        try:
            response = self._client.get_object(self.bucket, key)
            return response.read()
        finally:
            response.close()
            response.release_conn()

    async def delete(self, key: str) -> None:
        self._client.remove_object(self.bucket, key)

    async def exists(self, key: str) -> bool:
        try:
            self._client.stat_object(self.bucket, key)
            return True
        except S3Error:
            return False

    async def get_presigned_url(self, key: str, expires: int = 3600) -> str:
        import datetime as dt
        return self._client.presigned_get_object(self.bucket, key, expires=dt.timedelta(seconds=expires))

    def _public_url(self, key: str) -> str:
        protocol = "https" if self._secure else "http"
        return f"{protocol}://{self.endpoint}/{self.bucket}/{key}"


class OSSStorage(StorageBackend):
    """Aliyun OSS storage backend (for production)."""

    def __init__(self, endpoint: str, access_key: str, secret_key: str, bucket: str):
        self.endpoint = endpoint
        self.access_key = access_key
        self.secret_key = secret_key
        self.bucket = bucket

    async def upload(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
        raise NotImplementedError

    async def download(self, key: str) -> bytes:
        raise NotImplementedError

    async def delete(self, key: str) -> None:
        raise NotImplementedError

    async def exists(self, key: str) -> bool:
        raise NotImplementedError

    async def get_presigned_url(self, key: str, expires: int = 3600) -> str:
        raise NotImplementedError


def get_storage() -> StorageBackend:
    """Factory: returns MinIO (dev) or OSS (prod) storage backend."""
    if settings.OSS_ENDPOINT:
        return OSSStorage(
            endpoint=settings.OSS_ENDPOINT,
            access_key=settings.OSS_ACCESS_KEY,
            secret_key=settings.OSS_SECRET_KEY,
            bucket=settings.OSS_BUCKET,
        )
    return MinIOStorage(
        endpoint=settings.MINIO_ENDPOINT,
        access_key=settings.MINIO_ACCESS_KEY,
        secret_key=settings.MINIO_SECRET_KEY,
        bucket=settings.MINIO_BUCKET,
        secure=settings.MINIO_SECURE,
    )

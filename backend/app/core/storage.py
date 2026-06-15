"""
Object storage abstraction layer.
Supports MinIO (development) and Alibaba Cloud OSS (production).
See TECH_SPEC §8.1 storage architecture.
"""

import asyncio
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
    """Aliyun OSS storage backend (for production / DashScope 联调)。

    oss2 是同步 SDK，用 asyncio.to_thread 包装避免阻塞事件循环。
    endpoint 形如 ``oss-cn-hangzhou.aliyuncs.com``（不含协议）。
    """

    def __init__(self, endpoint: str, access_key: str, secret_key: str, bucket: str):
        import os as _os
        import oss2

        self.endpoint = endpoint.replace("https://", "").replace("http://", "").rstrip("/")
        self.bucket_name = bucket

        # OSS 国内直连即可，不经过系统代理；但 requests 会从 Windows 注册表
        # 自动读取代理（127.0.0.1:7890），导致 OSS 请求被代理误断。
        # 通过 NO_PROXY 让 OSS 域名绕过代理，其他请求不受影响。
        _no_proxy = _os.environ.get("NO_PROXY", "")
        if ".aliyuncs.com" not in _no_proxy:
            _new = f"{_no_proxy},*.aliyuncs.com" if _no_proxy else "*.aliyuncs.com"
            _os.environ["NO_PROXY"] = _new

        auth = oss2.Auth(access_key, secret_key)
        self._bucket = oss2.Bucket(auth, f"https://{self.endpoint}", bucket)

    async def upload(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
        await asyncio.to_thread(
            self._bucket.put_object, key, data, headers={"Content-Type": content_type}
        )
        return self._public_url(key)

    async def download(self, key: str) -> bytes:
        obj = await asyncio.to_thread(self._bucket.get_object, key)
        return obj.read()

    async def delete(self, key: str) -> None:
        await asyncio.to_thread(self._bucket.delete_object, key)

    async def exists(self, key: str) -> bool:
        return await asyncio.to_thread(self._bucket.object_exists, key)

    async def get_presigned_url(self, key: str, expires: int = 3600) -> str:
        return await asyncio.to_thread(self._bucket.sign_url, "GET", key, expires)

    def _public_url(self, key: str) -> str:
        return f"https://{self.bucket_name}.{self.endpoint}/{key}"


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

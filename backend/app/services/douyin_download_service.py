"""
Douyin video download service using TikTokDownloader's ABogus for API signing.
Downloads video from Douyin share link and stores in MinIO.
"""
import io
import importlib.util
import logging
import re
import sys
from pathlib import Path
from urllib.parse import quote, urlencode

import httpx

# Add TikTokDownloader to Python path (parent of src/)
_TT_ROOT = Path(__file__).resolve().parents[2] / "third_party" / "TikTokDownloader"
if str(_TT_ROOT) not in sys.path:
    sys.path.insert(0, str(_TT_ROOT))

# Direct module import to bypass __init__.py chain that requires emoji/rich/etc.
_spec = importlib.util.spec_from_file_location(
    "aBogus", str(_TT_ROOT / "src" / "encrypt" / "aBogus.py")
)
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)
ABogus = _mod.ABogus  # noqa: F811

from src.custom.internal import DATA_HEADERS, USERAGENT, TIMEOUT  # noqa: E402

logger = logging.getLogger("ai-spokesperson")

DOUYIN_VIDEO_ID_PATTERNS = [
    re.compile(r"https?://www\.douyin\.com/(?:video|note|slides)/(\d{19})"),
    re.compile(r"https?://www\.iesdouyin\.com/share/(?:video|note|slides)/(\d{19})/"),
    re.compile(r"modal_id=(\d{19})"),
    re.compile(r"video/(\d{19})"),
    re.compile(r"(\d{19})"),
]


class DouyinDownloadService:
    """Download Douyin videos via direct API calls with ABogus signing."""

    def __init__(self):
        from app.core.storage import get_storage
        self.storage = get_storage()
        self._client: httpx.AsyncClient | None = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(
                timeout=httpx.Timeout(TIMEOUT, connect=10.0),
                follow_redirects=True,
                headers={"User-Agent": USERAGENT},
            )
        return self._client

    async def close(self):
        if self._client:
            await self._client.aclose()
            self._client = None

    async def download_from_link(self, url: str) -> dict:
        """
        Download a Douyin video and upload to MinIO.

        Args:
            url: Douyin share link (v.douyin.com, douyin.com/video/, etc.)

        Returns:
            dict: { video_url, cover_url, title, duration, author, video_id }

        Raises:
            ValueError: Invalid link or video not found
            RuntimeError: Douyin API or download failure
        """
        # Step 1: Resolve short link + extract video ID
        video_id = await self._resolve_video_id(url)
        if not video_id:
            raise ValueError("无法从链接中提取视频ID，请检查链接格式")
        logger.info("Resolved video ID: %s", video_id)

        # Step 2: Call Douyin API to get video metadata
        detail = await self._get_video_detail(video_id)

        # Step 3: Extract metadata
        title = detail.get("desc", "") or ""
        duration = detail.get("duration", 0) or 0
        author_info = detail.get("author", {}) or {}
        author = author_info.get("nickname", "") if author_info else ""
        video_data = detail.get("video", {}) or {}

        # Step 4: Get video download URL
        play_addr = video_data.get("play_addr", {}) or {}
        url_list = play_addr.get("url_list", []) or []
        download_url = self._pick_best_url(url_list)
        if not download_url:
            # Try bit_rate alternatives
            for br in (video_data.get("bit_rate") or []):
                pa = br.get("play_addr", {}) or {}
                ul = pa.get("url_list", []) or []
                download_url = self._pick_best_url(ul)
                if download_url:
                    break
        if not download_url:
            raise RuntimeError("无法获取视频下载地址")
        logger.info("Video download URL: %s", download_url[:120])

        # Step 5: Download video bytes
        video_bytes = await self._download_file(download_url)
        logger.info("Downloaded video: %d bytes", len(video_bytes))

        # Step 6: Upload video to MinIO
        video_key = f"downloads/{video_id}.mp4"
        video_url = await self.storage.upload(video_key, video_bytes, content_type="video/mp4")

        # Step 7: Download and upload cover image
        cover_url = ""
        cover_data = video_data.get("cover", {}) or {}
        cover_list = cover_data.get("url_list", []) or []
        if cover_list:
            try:
                cover_bytes = await self._download_file(cover_list[0])
                cover_key = f"downloads/{video_id}_cover.jpg"
                cover_url = await self.storage.upload(cover_key, cover_bytes, content_type="image/jpeg")
            except Exception:
                logger.warning("Failed to download cover, trying dynamic cover")
        if not cover_url:
            dyn_cover = video_data.get("dynamic_cover", {}) or {}
            dyn_list = dyn_cover.get("url_list", []) or []
            if dyn_list:
                try:
                    cover_bytes = await self._download_file(dyn_list[0])
                    cover_key = f"downloads/{video_id}_cover.jpg"
                    cover_url = await self.storage.upload(cover_key, cover_bytes, content_type="image/jpeg")
                except Exception:
                    logger.warning("Failed to download dynamic cover")

        return {
            "video_url": video_url,
            "cover_url": cover_url,
            "title": title,
            "duration": duration,
            "author": author,
            "video_id": video_id,
        }

    async def _resolve_video_id(self, url: str) -> str | None:
        """Resolve short share links and extract 19-digit video ID."""
        client = await self._get_client()

        # Follow redirect for v.douyin.com short links
        if "v.douyin.com" in url:
            try:
                resp = await client.get(url, follow_redirects=True)
                resolved = str(resp.url)
                if resolved and resolved != url:
                    logger.info("Resolved short link: %s -> %s", url[:60], resolved[:120])
                    url = resolved
            except Exception as e:
                logger.warning("Failed to resolve short link %s: %s", url[:60], e)

        logger.info("Extracting video ID from: %s", url[:200])

        # Try each pattern
        for pattern in DOUYIN_VIDEO_ID_PATTERNS:
            m = pattern.search(url)
            if m:
                vid = m.group(1)
                if len(vid) == 19:
                    return vid

        return None

    async def _get_video_detail(self, video_id: str) -> dict:
        """Call Douyin aweme/detail API with ABogus signing."""
        client = await self._get_client()
        ab = ABogus()

        # Build params matching Douyin web client
        params = {
            "device_platform": "webapp",
            "aid": "6383",
            "channel": "channel_pc_web",
            "pc_client_type": "1",
            "version_code": "190500",
            "version_name": "19.5.0",
            "cookie_enabled": "true",
            "screen_width": "1536",
            "screen_height": "864",
            "browser_language": "zh-CN",
            "browser_platform": "Win32",
            "browser_name": "Chrome",
            "browser_version": "139.0.0.0",
            "browser_online": "true",
            "engine_name": "Blink",
            "engine_version": "139.0.0.0",
            "os_name": "Windows",
            "os_version": "10",
            "cpu_core_num": "16",
            "device_memory": "8",
            "platform": "PC",
            "downlink": "10",
            "effective_type": "4g",
            "round_trip_time": "200",
            "aweme_id": video_id,
        }

        encoded_params = urlencode(params, quote_via=quote)
        a_bogus = ab.get_value(encoded_params, "GET")
        api_url = f"https://www.douyin.com/aweme/v1/web/aweme/detail/?{encoded_params}&a_bogus={a_bogus}"

        headers = {
            **DATA_HEADERS,
            "Accept": "application/json, text/plain, */*",
            "Referer": "https://www.douyin.com/",
        }

        try:
            resp = await client.get(api_url, headers=headers, timeout=15.0)
            resp.raise_for_status()
            data = resp.json()
        except httpx.TimeoutException:
            raise RuntimeError("抖音API请求超时")
        except httpx.HTTPStatusError as e:
            raise RuntimeError(f"抖音API请求失败: HTTP {e.response.status_code}")

        aweme_detail = data.get("aweme_detail")
        if not aweme_detail:
            logger.error("Douyin API missing aweme_detail: %s", str(data)[:500])
            raise RuntimeError("视频数据解析失败，可能该视频已被删除或设置了隐私权限")

        return aweme_detail

    async def _download_file(self, url: str) -> bytes:
        """Download a file (video/image) from URL."""
        client = await self._get_client()
        headers = {
            "Accept": "*/*",
            "Range": "bytes=0-",
            "Referer": "https://www.douyin.com/",
            "User-Agent": USERAGENT,
        }
        try:
            resp = await client.get(url, headers=headers, timeout=60.0, follow_redirects=True)
            resp.raise_for_status()
            return resp.content
        except httpx.TimeoutException:
            raise RuntimeError("视频下载超时")
        except httpx.HTTPStatusError as e:
            raise RuntimeError(f"视频下载失败: HTTP {e.response.status_code}")

    @staticmethod
    def _pick_best_url(url_list: list) -> str | None:
        """Pick best available URL from the url_list."""
        if not url_list:
            return None
        for u in reversed(url_list):
            if u and isinstance(u, str) and u.startswith("http"):
                return u
        return None


douyin_download_service = DouyinDownloadService()

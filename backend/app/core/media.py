import asyncio
import os
import subprocess


def _run_ffmpeg(cmd: list[str]) -> None:
    """同步调用 ffmpeg（供 asyncio.to_thread 包装）。"""
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)


def _pick_frames(out_dir: str, max_frames: int) -> list[str]:
    return sorted(
        os.path.join(out_dir, f)
        for f in os.listdir(out_dir)
        if f.startswith("frame_")
    )[:max_frames]


async def extract_keyframes(
    video_path: str,
    out_dir: str,
    max_frames: int = 12,
    scene_threshold: float = 0.3,
) -> list[str]:
    """场景切变抽帧，封顶 max_frames。返回帧文件路径列表。"""
    os.makedirs(out_dir, exist_ok=True)
    pattern = os.path.join(out_dir, "frame_%03d.jpg")

    # 场景切变 + 缩放，按出现顺序编号
    vf = f"select='gt(scene,{scene_threshold})',scale=640:-1"
    await asyncio.to_thread(_run_ffmpeg, [
        "ffmpeg", "-y", "-i", video_path, "-vf", vf,
        "-vsync", "vfr", "-frames:v", str(max_frames), pattern,
    ])

    frames = _pick_frames(out_dir, max_frames)
    if not frames:
        # 无明显场景切变 → 退化为均匀抽 3 帧
        await asyncio.to_thread(_run_ffmpeg, [
            "ffmpeg", "-y", "-i", video_path,
            "-vf", "fps=1/2,scale=640:-1", "-frames:v", "3", pattern,
        ])
        frames = _pick_frames(out_dir, 3)

    return frames

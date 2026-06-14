import os, asyncio, subprocess, tempfile, pytest
from app.core.media import extract_keyframes

@pytest.mark.asyncio
async def test_extract_keyframes_caps_count():
    d = tempfile.mkdtemp()
    src = os.path.join(d, "src.mp4")
    # 生成 6s 测试视频
    subprocess.run(["ffmpeg","-y","-f","lavfi","-i","testsrc=duration=6:size=320x240:rate=10",
                    src], check=True, capture_output=True)
    frames = await extract_keyframes(src, d, max_frames=4)
    assert 1 <= len(frames) <= 4
    assert all(os.path.exists(f) for f in frames)

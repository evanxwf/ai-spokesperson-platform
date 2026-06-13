"""
Generate TTS voice sample MP3 files using Microsoft Edge TTS (free).
Maps the 6 mock voice presets to Edge TTS neural voices.
"""

import asyncio
import os
import sys

# Add backend to path for imports if needed
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

VOICE_MAPPING = [
    {
        "voice_id": "zh_female_gentle",
        "name": "温柔女声",
        "edge_voice": "zh-CN-XiaoxiaoNeural",
        "text": "你好，我是温柔女声，这是我的音色试听。温柔甜美，适合美妆和生活方式类内容。",
    },
    {
        "voice_id": "zh_female_energetic",
        "name": "活力女声",
        "edge_voice": "zh-CN-XiaoyiNeural",
        "text": "你好，我是活力女声，这是我的音色试听。充满能量，非常适合促销和种草类内容。",
    },
    {
        "voice_id": "zh_female_professional",
        "name": "专业女声",
        "edge_voice": "zh-CN-XiaoxiaoNeural",
        "text": "你好，我是专业女声，这是我的音色试听。沉稳大气，适合商务和知识分享类内容。",
    },
    {
        "voice_id": "zh_male_magnetic",
        "name": "磁性男声",
        "edge_voice": "zh-CN-YunxiNeural",
        "text": "你好，我是磁性男声，这是我的音色试听。低沉有磁性，适合高端产品和品牌宣传。",
    },
    {
        "voice_id": "zh_male_sunny",
        "name": "阳光男声",
        "edge_voice": "zh-CN-YunyangNeural",
        "text": "你好，我是阳光男声，这是我的音色试听。年轻有朝气，适合运动和科技类内容。",
    },
    {
        "voice_id": "zh_male_calm",
        "name": "沉稳男声",
        "edge_voice": "zh-CN-YunjianNeural",
        "text": "你好，我是沉稳男声，这是我的音色试听。成熟稳重，适合财经和房产类内容。",
    },
]

OUTPUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "app", "static", "voices")


async def generate_sample(voice_info: dict) -> str:
    import edge_tts

    output_path = os.path.join(OUTPUT_DIR, f"{voice_info['voice_id']}.mp3")
    communicate = edge_tts.Communicate(
        text=voice_info["text"],
        voice=voice_info["edge_voice"],
    )
    await communicate.save(output_path)
    return output_path


async def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    for info in VOICE_MAPPING:
        path = await generate_sample(info)
        print(f"Generated: {info['name']} ({info['voice_id']}) -> {path}")

    print(f"\nAll {len(VOICE_MAPPING)} voice samples generated in: {OUTPUT_DIR}")


if __name__ == "__main__":
    asyncio.run(main())

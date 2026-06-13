from app.providers.content.jzl import JZLProvider, ExtractedContent

jzl = JZLProvider()


async def extract_from_link(url: str) -> ExtractedContent:
    """从抖音链接提取文案"""
    return await jzl.extract(url)

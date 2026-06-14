import pytest
from app.models.db_models import VideoAnalysis

def test_video_analysis_table_columns():
    cols = {c.name for c in VideoAnalysis.__table__.columns}
    assert {"id","video_id","user_id","status","transcript",
            "visual_summary","parsed_script","error_message","cost",
            "created_at","updated_at"} <= cols
    assert VideoAnalysis.__tablename__ == "video_analysis"

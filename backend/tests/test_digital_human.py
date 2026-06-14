from app.models.db_models import DigitalHumanVideo


def test_digital_human_video_columns():
    cols = {c.name for c in DigitalHumanVideo.__table__.columns}
    assert {"id","user_id","source_video_id","image_url","script_text","voice_id",
            "status","audio_url","video_url","did_talk_id","error_message","cost",
            "created_at","updated_at"} <= cols
    assert DigitalHumanVideo.__tablename__ == "digital_human_video"

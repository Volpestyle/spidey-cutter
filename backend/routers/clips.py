"""Clip cutting and output listing."""

from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from backend.services import video_service as vs
from backend.services import clip_service

router = APIRouter(prefix="/api", tags=["clips"])


class CutRequest(BaseModel):
    highlights: list[dict]


@router.post("/videos/{video_id}/cut")
def cut_video(video_id: str, req: CutRequest):
    path = vs.find_video(video_id)
    if not path:
        raise HTTPException(404, "Video not found")
    results = clip_service.cut_clips(str(path), req.highlights)
    return {"clips": results}


@router.get("/clips")
def list_clips():
    return clip_service.list_clips()


@router.get("/clips/{clip_id}/stream")
def stream_clip(clip_id: str):
    from backend.config import OUTPUT_DIR
    clip_path = OUTPUT_DIR / f"{clip_id}.mkv"
    if not clip_path.exists():
        raise HTTPException(404, "Clip not found")
    return FileResponse(str(clip_path), media_type="video/x-matroska")

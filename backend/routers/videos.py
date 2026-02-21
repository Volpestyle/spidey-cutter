"""Video listing, streaming, thumbnails, and upload."""

import shutil
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse

from backend.config import CLIPS_DIR
from backend.services import video_service as vs

router = APIRouter(prefix="/api/videos", tags=["videos"])

CHUNK_SIZE = 1024 * 1024  # 1 MB


@router.get("")
def list_videos():
    return vs.list_videos()


@router.get("/{video_id}/info")
def video_info(video_id: str):
    path = vs.find_video(video_id)
    if not path:
        raise HTTPException(404, "Video not found")
    return vs.get_metadata(path)


@router.get("/{video_id}/stream.mp4")
async def stream_video(video_id: str, request: Request):
    """Stream remuxed MP4 with HTTP Range support for full seeking."""
    path = vs.find_video(video_id)
    if not path:
        raise HTTPException(404, "Video not found")

    mp4 = vs.get_remuxed_mp4(path)
    if not mp4.exists():
        raise HTTPException(500, "Remux failed")

    file_size = mp4.stat().st_size
    range_header = request.headers.get("range")

    if range_header:
        # Parse "bytes=START-END"
        range_spec = range_header.replace("bytes=", "")
        parts = range_spec.split("-")
        start = int(parts[0]) if parts[0] else 0
        end = int(parts[1]) if parts[1] else file_size - 1
        end = min(end, file_size - 1)
        length = end - start + 1

        def iter_range():
            with open(mp4, "rb") as f:
                f.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = f.read(min(CHUNK_SIZE, remaining))
                    if not chunk:
                        break
                    remaining -= len(chunk)
                    yield chunk

        return StreamingResponse(
            iter_range(),
            status_code=206,
            media_type="video/mp4",
            headers={
                "Content-Range": f"bytes {start}-{end}/{file_size}",
                "Accept-Ranges": "bytes",
                "Content-Length": str(length),
            },
        )

    # Full file (no range)
    return FileResponse(str(mp4), media_type="video/mp4")


@router.get("/{video_id}/thumbnail")
def thumbnail(video_id: str):
    path = vs.find_video(video_id)
    if not path:
        raise HTTPException(404, "Video not found")
    thumb = vs.get_thumbnail(path)
    if not thumb.exists():
        raise HTTPException(500, "Thumbnail extraction failed")
    return FileResponse(str(thumb), media_type="image/jpeg")


@router.post("/upload")
async def upload_video(file: UploadFile):
    if not file.filename or not file.filename.lower().endswith(".mkv"):
        raise HTTPException(400, "Only .mkv files are supported")

    dest = CLIPS_DIR / file.filename
    if dest.exists():
        raise HTTPException(409, "File already exists")

    with open(dest, "wb") as f:
        shutil.copyfileobj(file.file, f)

    return {"filename": file.filename, "id": vs.video_id(dest)}

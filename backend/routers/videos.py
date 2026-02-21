"""Video listing, streaming, thumbnails, and upload."""

import asyncio
from pathlib import Path

import aiofiles
from fastapi import APIRouter, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse

from backend.config import CLIPS_DIR
from backend.services import video_service as vs

router = APIRouter(prefix="/api/videos", tags=["videos"])

CHUNK_SIZE = 1024 * 1024  # 1 MB


def _parse_range_header(range_header: str, file_size: int) -> tuple[int, int]:
    if not range_header.lower().startswith("bytes="):
        raise ValueError("Invalid range unit")

    range_spec = range_header.split("=", 1)[1].split(",", 1)[0].strip()
    if "-" not in range_spec:
        raise ValueError("Invalid range format")

    start_str, end_str = range_spec.split("-", 1)
    if not start_str and not end_str:
        raise ValueError("Invalid range values")

    if start_str:
        start = int(start_str)
        end = int(end_str) if end_str else file_size - 1
    else:
        suffix_len = int(end_str)
        if suffix_len <= 0:
            raise ValueError("Invalid suffix range")
        start = max(0, file_size - suffix_len)
        end = file_size - 1

    if start >= file_size or start < 0:
        raise IndexError("Range start out of bounds")
    end = min(end, file_size - 1)
    if end < start:
        raise ValueError("Invalid range end")
    return start, end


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
    path = await asyncio.to_thread(vs.find_video, video_id)
    if not path:
        raise HTTPException(404, "Video not found")

    mp4 = await asyncio.to_thread(vs.get_remuxed_mp4, path)
    if not mp4.exists():
        raise HTTPException(500, "Remux failed")

    file_size = mp4.stat().st_size
    range_header = request.headers.get("range")

    if range_header:
        try:
            start, end = _parse_range_header(range_header, file_size)
        except ValueError as exc:
            raise HTTPException(400, f"Invalid Range header: {exc}") from exc
        except IndexError as exc:
            raise HTTPException(
                416,
                "Range Not Satisfiable",
                headers={"Content-Range": f"bytes */{file_size}"},
            ) from exc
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

    safe_name = Path(file.filename).name
    if safe_name != file.filename:
        raise HTTPException(400, "Invalid filename")

    dest = CLIPS_DIR / safe_name
    if dest.exists():
        raise HTTPException(409, "File already exists")

    try:
        async with aiofiles.open(dest, "wb") as f:
            while True:
                chunk = await file.read(CHUNK_SIZE)
                if not chunk:
                    break
                await f.write(chunk)
    except Exception as exc:
        dest.unlink(missing_ok=True)
        raise HTTPException(500, f"Upload failed: {exc}") from exc
    finally:
        await file.close()

    if dest.stat().st_size == 0:
        dest.unlink(missing_ok=True)
        raise HTTPException(400, "Empty upload")

    return {"filename": safe_name, "id": vs.video_id(dest)}

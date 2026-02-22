"""Analysis endpoints — start jobs, SSE progress, results."""

import asyncio
import json

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from backend.config import MODELS, MAX_CONCURRENT_ANALYSIS
from backend.tasks import create_job_if_capacity, get_job, cancel_job, JobStatus
from backend.services import video_service as vs
from backend.services import analysis_service

router = APIRouter(prefix="/api", tags=["analysis"])


class AnalysisRequest(BaseModel):
    video_id: str
    model: str = "ollama-7b"
    padding_secs: float | None = None
    frame_interval: int | None = None
    merge_gap: float | None = None
    highlight_thresh: float | None = None
    audio_multiplier: float | None = None


@router.get("/models")
def available_models():
    return MODELS


@router.post("/analysis/start")
async def start_analysis(req: AnalysisRequest):
    if req.model not in MODELS:
        raise HTTPException(400, f"Unknown model: {req.model}")

    path = await asyncio.to_thread(vs.find_video, req.video_id)
    if not path:
        raise HTTPException(404, "Video not found")

    loop = asyncio.get_running_loop()
    job = create_job_if_capacity(req.video_id, req.model, loop, MAX_CONCURRENT_ANALYSIS)
    if job is None:
        raise HTTPException(
            429,
            f"Too many active analysis jobs (limit: {MAX_CONCURRENT_ANALYSIS})",
        )

    # Collect optional analysis params
    analysis_params = {}
    for key in ("padding_secs", "frame_interval", "merge_gap", "highlight_thresh", "audio_multiplier"):
        val = getattr(req, key)
        if val is not None:
            analysis_params[key] = val
    job.analysis_params = analysis_params

    # Run analysis in a background thread
    loop.run_in_executor(
        None, analysis_service.run_analysis, job, str(path)
    )

    return {"job_id": job.id, "status": job.status.value}


@router.get("/analysis/{job_id}/progress")
async def analysis_progress(job_id: str, request: Request):
    """SSE stream of progress events."""
    job = get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")

    async def event_stream():
        while True:
            if await request.is_disconnected():
                break
            try:
                msg = await asyncio.wait_for(job.queue.get(), timeout=30.0)
                event_type = msg["event"]
                data = json.dumps(msg["data"])
                yield f"event: {event_type}\ndata: {data}\n\n"
                if event_type in ("done", "error", "cancelled"):
                    break
            except asyncio.TimeoutError:
                # Recover terminal states even if the terminal event was dropped.
                if job.status == JobStatus.DONE and job.result is not None:
                    yield f"event: done\ndata: {json.dumps(job.result)}\n\n"
                    break
                if job.status == JobStatus.FAILED:
                    payload = {"message": job.error or "Analysis failed"}
                    yield f"event: error\ndata: {json.dumps(payload)}\n\n"
                    break
                if job.status == JobStatus.CANCELLED:
                    yield "event: cancelled\ndata: {}\n\n"
                    break
                yield f"event: ping\ndata: {{}}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.get("/analysis/{job_id}/result")
def analysis_result(job_id: str):
    job = get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    if job.status == JobStatus.DONE:
        return job.result
    if job.status == JobStatus.FAILED:
        raise HTTPException(500, job.error or "Analysis failed")
    return {"status": job.status.value}


@router.delete("/analysis/{job_id}")
def cancel_analysis(job_id: str):
    if cancel_job(job_id):
        return {"status": "cancelled"}
    raise HTTPException(400, "Job cannot be cancelled")


@router.get("/videos/{video_id}/highlights")
def get_highlights(video_id: str):
    data = analysis_service.load_highlights(video_id)
    if data is None:
        return {"highlights": []}
    return data


@router.put("/videos/{video_id}/highlights")
async def save_highlights(video_id: str, body: dict):
    analysis_service.save_highlights(video_id, body)
    return {"status": "saved"}

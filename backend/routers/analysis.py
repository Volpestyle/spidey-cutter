"""Analysis endpoints — start jobs, SSE progress, results."""

import asyncio
import json

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from backend.config import MODELS
from backend.tasks import create_job, get_job, cancel_job, list_jobs, JobStatus
from backend.services import video_service as vs
from backend.services import analysis_service

router = APIRouter(prefix="/api", tags=["analysis"])


class AnalysisRequest(BaseModel):
    video_id: str
    model: str = "ollama-7b"


@router.get("/models")
def available_models():
    return MODELS


@router.post("/analysis/start")
async def start_analysis(req: AnalysisRequest):
    if req.model not in MODELS:
        raise HTTPException(400, f"Unknown model: {req.model}")

    path = vs.find_video(req.video_id)
    if not path:
        raise HTTPException(404, "Video not found")

    loop = asyncio.get_running_loop()
    job = create_job(req.video_id, req.model, loop)

    # Run analysis in a background thread
    loop.run_in_executor(
        None, analysis_service.run_analysis, job, str(path)
    )

    return {"job_id": job.id, "status": job.status.value}


@router.get("/analysis/{job_id}/progress")
async def analysis_progress(job_id: str):
    """SSE stream of progress events."""
    job = get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")

    async def event_stream():
        while True:
            try:
                msg = await asyncio.wait_for(job.queue.get(), timeout=30.0)
                event_type = msg["event"]
                data = json.dumps(msg["data"])
                yield f"event: {event_type}\ndata: {data}\n\n"
                if event_type in ("done", "error", "cancelled"):
                    break
            except asyncio.TimeoutError:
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

"""Threaded analysis runner with progress callbacks for SSE."""

import json
from pathlib import Path

from backend.config import SPIDEY_META_DIR
from backend.tasks import Job, JobStatus, emit_sync, set_job_status

# Import the core analysis engine
import spidey_cutter


def _highlights_path(video_id: str) -> Path:
    return SPIDEY_META_DIR / f"{video_id}_highlights.json"


def load_highlights(video_id: str) -> dict | None:
    p = _highlights_path(video_id)
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    return None


def save_highlights(video_id: str, data: dict):
    p = _highlights_path(video_id)
    p.write_text(json.dumps(data, indent=2), encoding="utf-8")


def run_analysis(job: Job, video_path: str):
    """
    Blocking analysis — meant to run in asyncio.to_thread().
    Emits progress events via the job's async queue.
    """
    def on_progress(phase, current, total, detail):
        if job.cancel_event.is_set():
            raise InterruptedError("Job cancelled")
        emit_sync(job, "progress", {
            "phase": phase,
            "current": current,
            "total": total,
            "detail": detail if isinstance(detail, (str, dict)) else str(detail),
        })

    if job.cancel_event.is_set():
        set_job_status(job, JobStatus.CANCELLED)
        emit_sync(job, "cancelled", {})
        return

    set_job_status(job, JobStatus.RUNNING)
    try:
        result = spidey_cutter.analyze_video(
            video_path, model=job.model, on_progress=on_progress,
            **job.analysis_params,
        )
        set_job_status(job, JobStatus.DONE, result=result)

        # Persist highlights
        save_highlights(job.video_id, result)

        emit_sync(job, "done", result)
    except InterruptedError:
        set_job_status(job, JobStatus.CANCELLED)
        emit_sync(job, "cancelled", {})
    except Exception as exc:
        set_job_status(job, JobStatus.FAILED, error=str(exc))
        emit_sync(job, "error", {"message": str(exc)})

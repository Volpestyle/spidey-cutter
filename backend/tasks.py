"""In-memory job registry with SSE pub/sub for analysis progress."""

import asyncio
import uuid
from dataclasses import dataclass, field
from enum import Enum
from typing import Any


class JobStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    DONE = "done"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass
class Job:
    id: str
    video_id: str
    model: str
    status: JobStatus = JobStatus.PENDING
    progress: dict = field(default_factory=dict)
    result: dict | None = None
    error: str | None = None
    queue: asyncio.Queue = field(default_factory=asyncio.Queue)
    cancel_event: asyncio.Event = field(default_factory=asyncio.Event)
    _loop: asyncio.AbstractEventLoop | None = field(default=None, repr=False)


# Global job registry
_jobs: dict[str, Job] = {}


def create_job(video_id: str, model: str, loop: asyncio.AbstractEventLoop) -> Job:
    job_id = uuid.uuid4().hex[:12]
    job = Job(id=job_id, video_id=video_id, model=model, _loop=loop)
    _jobs[job_id] = job
    return job


def get_job(job_id: str) -> Job | None:
    return _jobs.get(job_id)


def list_jobs() -> list[Job]:
    return list(_jobs.values())


def cancel_job(job_id: str) -> bool:
    job = _jobs.get(job_id)
    if job and job.status == JobStatus.RUNNING:
        job.cancel_event.set()
        job.status = JobStatus.CANCELLED
        return True
    return False


async def emit(job: Job, event_type: str, data: Any):
    """Push an SSE event onto the job's queue (from async context)."""
    await job.queue.put({"event": event_type, "data": data})


def emit_sync(job: Job, event_type: str, data: Any):
    """Thread-safe emit — schedules onto the event loop from a worker thread."""
    if job._loop is None:
        return
    job._loop.call_soon_threadsafe(
        job.queue.put_nowait, {"event": event_type, "data": data}
    )

"""In-memory job registry with SSE pub/sub for analysis progress."""

import asyncio
import threading
import time
import uuid
from dataclasses import dataclass, field
from enum import Enum
from typing import Any

JOB_QUEUE_MAXSIZE = 512
JOB_TTL_SECONDS = 2 * 60 * 60
JOB_REGISTRY_MAX = 500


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
    queue: asyncio.Queue = field(default_factory=lambda: asyncio.Queue(maxsize=JOB_QUEUE_MAXSIZE))
    cancel_event: asyncio.Event = field(default_factory=asyncio.Event)
    _loop: asyncio.AbstractEventLoop | None = field(default=None, repr=False)
    analysis_params: dict = field(default_factory=dict)
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)


# Global job registry
_jobs: dict[str, Job] = {}
_jobs_lock = threading.Lock()


def _touch(job: Job):
    job.updated_at = time.time()


def _prune_jobs_unlocked():
    now = time.time()
    terminal = {JobStatus.DONE, JobStatus.FAILED, JobStatus.CANCELLED}
    for job_id, job in list(_jobs.items()):
        if job.status in terminal and (now - job.updated_at) > JOB_TTL_SECONDS:
            del _jobs[job_id]

    if len(_jobs) <= JOB_REGISTRY_MAX:
        return

    # If still oversized, evict oldest terminal jobs first.
    evictable = sorted(
        (
            (jid, j) for jid, j in _jobs.items()
            if j.status in terminal
        ),
        key=lambda pair: pair[1].updated_at,
    )
    overflow = len(_jobs) - JOB_REGISTRY_MAX
    for jid, _ in evictable[:overflow]:
        _jobs.pop(jid, None)


def create_job(video_id: str, model: str, loop: asyncio.AbstractEventLoop) -> Job:
    job_id = uuid.uuid4().hex[:12]
    job = Job(id=job_id, video_id=video_id, model=model, _loop=loop)
    with _jobs_lock:
        _prune_jobs_unlocked()
        _jobs[job_id] = job
    return job


def create_job_if_capacity(
    video_id: str,
    model: str,
    loop: asyncio.AbstractEventLoop,
    max_active: int,
) -> Job | None:
    with _jobs_lock:
        active = sum(
            1 for j in _jobs.values()
            if j.status in (JobStatus.PENDING, JobStatus.RUNNING)
        )
        if active >= max_active:
            return None
        _prune_jobs_unlocked()
        job_id = uuid.uuid4().hex[:12]
        job = Job(id=job_id, video_id=video_id, model=model, _loop=loop)
        _jobs[job_id] = job
        return job


def get_job(job_id: str) -> Job | None:
    with _jobs_lock:
        return _jobs.get(job_id)


def list_jobs() -> list[Job]:
    with _jobs_lock:
        return list(_jobs.values())


def count_active_jobs() -> int:
    with _jobs_lock:
        return sum(
            1 for j in _jobs.values()
            if j.status in (JobStatus.PENDING, JobStatus.RUNNING)
        )


def cancel_job(job_id: str) -> bool:
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job:
            return False
        if job.status in (JobStatus.PENDING, JobStatus.RUNNING):
            job.cancel_event.set()
            job.status = JobStatus.CANCELLED
            _touch(job)
            return True
        return False


def set_job_status(job: Job, status: JobStatus, *, result: dict | None = None, error: str | None = None):
    with _jobs_lock:
        job.status = status
        if result is not None:
            job.result = result
        if error is not None:
            job.error = error
        _touch(job)


def _enqueue_event(job: Job, event: dict):
    while True:
        try:
            job.queue.put_nowait(event)
            _touch(job)
            return
        except asyncio.QueueFull:
            try:
                job.queue.get_nowait()
            except asyncio.QueueEmpty:
                return


async def emit(job: Job, event_type: str, data: Any):
    """Push an SSE event onto the job's queue (from async context)."""
    _enqueue_event(job, {"event": event_type, "data": data})


def emit_sync(job: Job, event_type: str, data: Any):
    """Thread-safe emit — schedules onto the event loop from a worker thread."""
    if job._loop is None:
        return
    event = {"event": event_type, "data": data}
    job._loop.call_soon_threadsafe(_enqueue_event, job, event)

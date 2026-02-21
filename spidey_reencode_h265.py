#!/usr/bin/env python3
"""
spidey_reencode_h265.py
-----------------------
Standalone H.265 re-encoder for raw recordings.

Usage:
    python spidey_reencode_h265.py "D:/SPIDEY CLIPS/recording.mkv"
    python spidey_reencode_h265.py --all
    python spidey_reencode_h265.py --all --replace
"""

import argparse
import os
import subprocess
import sys
from pathlib import Path

# Keep these in sync with spidey_cutter.py
CLIPS_DIR = r"D:\SPIDEY CLIPS"
FFMPEG = r"C:\Users\volpe\Downloads\LosslessCut-win-x64 (1)\resources\ffmpeg.exe"


def run(cmd: list) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True)


def ffmpeg_supports_encoder(encoder: str) -> bool:
    """Return True if ffmpeg advertises the requested encoder."""
    result = run([FFMPEG, "-hide_banner", "-encoders"])
    if result.returncode != 0:
        return False
    return encoder in (result.stdout or "")


def resolve_encoder(encoder: str) -> str:
    """Resolve 'auto' to the best available encoder."""
    if encoder != "auto":
        return encoder
    if ffmpeg_supports_encoder("hevc_nvenc"):
        return "hevc_nvenc"
    return "libx265"


def build_encode_cmd(
    video_path: Path,
    output_path: Path,
    encoder: str,
    crf: int,
    preset: str,
    audio_bitrate: str,
) -> list[str]:
    base = [FFMPEG, "-y", "-i", str(video_path)]
    if encoder == "hevc_nvenc":
        # Use constant-quality VBR mode for GPU encode quality comparable to CRF workflows.
        return base + [
            "-c:v", "hevc_nvenc",
            "-rc:v", "vbr",
            "-cq:v", str(crf),
            "-b:v", "0",
            "-preset", preset,
            "-c:a", "aac",
            "-b:a", audio_bitrate,
            str(output_path),
        ]
    return base + [
        "-c:v", "libx265",
        "-crf", str(crf),
        "-preset", preset,
        "-c:a", "aac",
        "-b:a", audio_bitrate,
        str(output_path),
    ]


def run_encode(
    video_path: Path,
    output_path: Path,
    encoder: str,
    crf: int,
    preset: str,
    audio_bitrate: str,
) -> tuple[bool, str]:
    result = run(build_encode_cmd(video_path, output_path, encoder, crf, preset, audio_bitrate))
    if result.returncode != 0:
        err = (result.stderr or result.stdout).strip() or "ffmpeg encode failed"
        return False, err
    if not output_path.exists() or output_path.stat().st_size == 0:
        return False, "output file missing or empty"
    return True, ""


def h265_target_path(video_path: Path) -> Path:
    return video_path.parent / f"{video_path.stem}_h265.mkv"


def reencode_video(
    video_path: Path,
    crf: int,
    preset: str,
    audio_bitrate: str,
    encoder: str,
    replace: bool,
) -> bool:
    if not video_path.exists():
        print(f"Error: file not found: {video_path}")
        return False

    original_size = video_path.stat().st_size
    temp_output = video_path.parent / f"{video_path.stem}_h265_tmp.mkv"
    final_output = video_path if replace else h265_target_path(video_path)
    encode_output = temp_output if replace else final_output

    if not replace and final_output.exists():
        print(f"Skipping {video_path.name}: {final_output.name} already exists")
        return True

    selected_encoder = resolve_encoder(encoder)
    print(f"\nEncoding {video_path.name} -> {encode_output.name} [{selected_encoder}]")
    ok, err = run_encode(
        video_path,
        encode_output,
        selected_encoder,
        crf=crf,
        preset=preset,
        audio_bitrate=audio_bitrate,
    )

    if not ok and encoder == "auto" and selected_encoder != "libx265":
        if temp_output.exists():
            temp_output.unlink()
        print(f"  Warning: {selected_encoder} failed ({err}); retrying with libx265")
        ok, err = run_encode(
            video_path,
            encode_output,
            "libx265",
            crf=crf,
            preset=preset,
            audio_bitrate=audio_bitrate,
        )
        selected_encoder = "libx265"

    if not ok:
        print(f"  Failed: {err}")
        if temp_output.exists():
            temp_output.unlink()
        return False

    if replace:
        os.replace(temp_output, video_path)

    new_size = final_output.stat().st_size
    pct = (100 * new_size / original_size) if original_size else 0
    print(
        f"  Done ({selected_encoder}): "
        f"{original_size/1e9:.1f} GB -> {new_size/1e9:.1f} GB ({pct:.0f}% of original)"
    )
    return True


def collect_raws(min_size_bytes: int) -> list[Path]:
    return sorted(
        (f for f in Path(CLIPS_DIR).glob("*.mkv")
         if "cut-merged" not in f.name
         and "_hl_" not in f.name
         and "_h265" not in f.name
         and f.stat().st_size >= min_size_bytes),
        key=lambda f: f.stat().st_size,
        reverse=True,
    )


def main():
    parser = argparse.ArgumentParser(
        description="Standalone H.265 re-encoder for Spider-Man raw recordings"
    )
    parser.add_argument("video", nargs="?", help="Path to a recording to re-encode")
    parser.add_argument("--all", action="store_true", help="Re-encode all raw MKV files in CLIPS_DIR")
    parser.add_argument(
        "--replace", action="store_true",
        help="Replace source file in-place (default writes <name>_h265.mkv)"
    )
    parser.add_argument("--crf", type=int, default=28, help="x265 CRF value (default: 28)")
    parser.add_argument("--preset", default="medium", help="x265 preset (default: medium)")
    parser.add_argument(
        "--encoder",
        choices=["auto", "hevc_nvenc", "libx265"],
        default="auto",
        help="Video encoder (default: auto; prefers hevc_nvenc then falls back to libx265)",
    )
    parser.add_argument(
        "--audio-bitrate",
        default="128k",
        help="AAC audio bitrate (default: 128k)",
    )
    parser.add_argument(
        "--min-gb",
        type=float,
        default=1.0,
        help="Minimum file size in GB when using --all (default: 1.0)",
    )
    args = parser.parse_args()

    if args.video and args.all:
        print("Error: choose either a single video path or --all, not both")
        sys.exit(1)

    if not Path(FFMPEG).exists():
        print(f"Error: ffmpeg not found at configured path: {FFMPEG}")
        sys.exit(1)

    if args.encoder == "hevc_nvenc" and not ffmpeg_supports_encoder("hevc_nvenc"):
        print("Error: ffmpeg does not support hevc_nvenc on this system.")
        print("Use --encoder libx265 or --encoder auto.")
        sys.exit(1)

    resolved = resolve_encoder(args.encoder)
    if args.encoder == "auto":
        print(f"Encoder auto-selected: {resolved}")

    failures = 0
    if args.all:
        min_size_bytes = int(args.min_gb * 1_000_000_000)
        raws = collect_raws(min_size_bytes)
        if not raws:
            print("No raw files found for re-encode.")
            return
        print(f"Found {len(raws)} raw files:")
        for r in raws:
            print(f"  {r.name}  ({r.stat().st_size/1e9:.1f} GB)")
        for raw in raws:
            ok = reencode_video(
                raw,
                crf=args.crf,
                preset=args.preset,
                audio_bitrate=args.audio_bitrate,
                encoder=args.encoder,
                replace=args.replace,
            )
            failures += 0 if ok else 1
    elif args.video:
        ok = reencode_video(
            Path(args.video),
            crf=args.crf,
            preset=args.preset,
            audio_bitrate=args.audio_bitrate,
            encoder=args.encoder,
            replace=args.replace,
        )
        failures += 0 if ok else 1
    else:
        parser.print_help()
        return

    if failures:
        print(f"\nCompleted with {failures} failed file(s).")
        sys.exit(1)


if __name__ == "__main__":
    main()

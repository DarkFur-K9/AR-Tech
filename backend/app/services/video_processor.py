from dataclasses import dataclass
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

import cv2
import imageio_ffmpeg

ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov"}


@dataclass
class ProcessedVideoResult:
    video_bytes: bytes
    duration_sec: float
    width_px: int
    height_px: int
    has_audio: bool


def validate_video_extension(filename: str) -> str:
    lower = filename.lower()
    for ext in ALLOWED_VIDEO_EXTENSIONS:
        if lower.endswith(ext):
            return ext
    raise ValueError(
        f"Unsupported video format for '{filename}'. Allowed: MP4, MOV."
    )


def get_ffmpeg_exe() -> str:
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def _probe_video(path: Path, ffmpeg_exe: str) -> tuple[float, int, int, bool]:
    cap = cv2.VideoCapture(str(path))
    width_px = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height_px = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0)
    frame_count = float(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    cap.release()

    duration_sec = round(frame_count / fps, 2) if fps > 0 and frame_count > 0 else 0.0

    # Check if input contains an audio stream via ffmpeg -i stderr
    proc = subprocess.run(
        [ffmpeg_exe, "-i", str(path)],
        capture_output=True,
        text=True,
        check=False,
    )
    has_audio = bool(re.search(r"Stream #\d+:\d+.*Audio:", proc.stderr))
    return duration_sec, width_px, height_px, has_audio


def process_video(
    raw_bytes: bytes,
    original_filename: str,
    target_aspect_ratio: float | None = None,
) -> ProcessedVideoResult:
    ext = validate_video_extension(original_filename)
    ffmpeg_exe = get_ffmpeg_exe()

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        in_path = tmp_path / f"input{ext}"
        out_path = tmp_path / "output.mp4"
        in_path.write_bytes(raw_bytes)

        duration_sec, width_px, height_px, has_audio = _probe_video(in_path, ffmpeg_exe)

        # Build video filter: optional center-crop to match photo aspect ratio,
        # cap max dimension to 720px so Render 512MB containers don't OOM and mobile playback is fast,
        # and ensure even dimensions for libx264.
        vf_parts: list[str] = []
        if target_aspect_ratio and target_aspect_ratio > 0:
            ar_str = f"{target_aspect_ratio:.6f}"
            vf_parts.append(
                f"crop='min(iw,ih*{ar_str})':'min(ih,iw/{ar_str})'"
            )
        vf_parts.append("scale='min(720,iw)':-2")
        vf_parts.append("scale=trunc(iw/2)*2:trunc(ih/2)*2")
        vf_filter = ",".join(vf_parts)

        cmd = [
            ffmpeg_exe,
            "-y",
            "-i",
            str(in_path),
            "-vf",
            vf_filter,
            "-c:v",
            "libx264",
            "-profile:v",
            "main",
            "-pix_fmt",
            "yuv420p",
            "-preset",
            "ultrafast",
            "-threads",
            "1",
            "-crf",
            "24",
            "-movflags",
            "+faststart",
        ]
        if has_audio:
            cmd.extend(["-c:a", "aac", "-b:a", "128k"])
        else:
            cmd.append("-an")
        cmd.append(str(out_path))

        result = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if result.returncode != 0 or not out_path.exists():
            raise RuntimeError(f"FFmpeg transcoding failed: {result.stderr[-500:]}")

        out_duration, out_w, out_h, _ = _probe_video(out_path, ffmpeg_exe)
        return ProcessedVideoResult(
            video_bytes=out_path.read_bytes(),
            duration_sec=out_duration or duration_sec,
            width_px=out_w or width_px,
            height_px=out_h or height_px,
            has_audio=has_audio,
        )

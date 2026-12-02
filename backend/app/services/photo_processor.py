from dataclasses import dataclass
from io import BytesIO
from typing import Iterable

import cv2
import imagehash
import numpy as np
from PIL import Image, ImageOps
try:
    from pillow_heif import register_heif_opener

    register_heif_opener()
    HEIF_SUPPORTED = True
except (ImportError, OSError):
    HEIF_SUPPORTED = False

ALLOWED_PHOTO_EXTENSIONS = {".jpg", ".jpeg", ".png", ".heic"}
MAX_TARGET_DIMENSION = 1500
THUMBNAIL_MAX_DIMENSION = 400
DUPLICATE_PHASH_THRESHOLD = 10
LOW_DETAIL_FEATURE_THRESHOLD = 120


@dataclass
class ProcessedPhotoResult:
    target_bytes: bytes
    thumbnail_bytes: bytes
    width_px: int
    height_px: int
    aspect_ratio: float
    phash: str
    feature_score: int
    low_detail_flagged: bool


def validate_photo_extension(filename: str) -> str:
    lower = filename.lower()
    for ext in ALLOWED_PHOTO_EXTENSIONS:
        if lower.endswith(ext):
            return ext
    raise ValueError(
        f"Unsupported photo format for '{filename}'. Allowed: JPG, JPEG, PNG, HEIC."
    )


def process_photo(raw_bytes: bytes) -> ProcessedPhotoResult:
    with Image.open(BytesIO(raw_bytes)) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode != "RGB":
            img = img.convert("RGB")

        width_px, height_px = img.size
        aspect_ratio = round(width_px / height_px, 6)

        # Perceptual hash for duplicate detection
        phash_str = str(imagehash.phash(img))

        # Normalized target image (max 1500px) for deterministic MindAR compilation
        target_img = img.copy()
        target_img.thumbnail((MAX_TARGET_DIMENSION, MAX_TARGET_DIMENSION), Image.Resampling.LANCZOS)
        target_buf = BytesIO()
        target_img.save(target_buf, format="JPEG", quality=92)

        # OpenCV FAST feature density check on normalized target image
        gray = cv2.cvtColor(np.array(target_img), cv2.COLOR_RGB2GRAY)
        fast = cv2.FastFeatureDetector_create(threshold=20)
        keypoints = fast.detect(gray, None)
        feature_score = len(keypoints)

        # Thumbnail (max 400px)
        thumb_img = img.copy()
        thumb_img.thumbnail((THUMBNAIL_MAX_DIMENSION, THUMBNAIL_MAX_DIMENSION), Image.Resampling.LANCZOS)
        thumb_buf = BytesIO()
        thumb_img.save(thumb_buf, format="JPEG", quality=85)

        return ProcessedPhotoResult(
            target_bytes=target_buf.getvalue(),
            thumbnail_bytes=thumb_buf.getvalue(),
            width_px=width_px,
            height_px=height_px,
            aspect_ratio=aspect_ratio,
            phash=phash_str,
            feature_score=feature_score,
            low_detail_flagged=feature_score < LOW_DETAIL_FEATURE_THRESHOLD,
        )


def find_duplicate_phashes(
    new_phash: str, existing_phashes: Iterable[tuple[str, str]]
) -> list[str]:
    """
    existing_phashes: iterable of (target_code, phash_hex)
    Returns list of conflicting target_codes within DUPLICATE_PHASH_THRESHOLD.
    """
    new_hash = imagehash.hex_to_hash(new_phash)
    conflicts: list[str] = []
    for target_code, old_phash in existing_phashes:
        if not old_phash:
            continue
        try:
            dist = new_hash - imagehash.hex_to_hash(old_phash)
            if dist <= DUPLICATE_PHASH_THRESHOLD:
                conflicts.append(target_code)
        except ValueError:
            continue
    return conflicts

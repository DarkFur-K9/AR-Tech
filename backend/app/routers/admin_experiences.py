from uuid import UUID
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import require_admin
from app.db.models import (
    ARExperience,
    ARTarget,
    Admin,
    MediaAssociation,
    Photo,
    Video,
)
from app.db.session import get_db
from app.services.catalogue_compiler import rebuild_active_catalogue
from app.services.photo_processor import (
    find_duplicate_phashes,
    process_photo,
    validate_photo_extension,
)
from app.services.storage import StorageService
from app.services.video_processor import process_video, validate_video_extension

router = APIRouter(prefix="/api/v1/admin", tags=["admin-experiences"])


def _next_target_code(db: Session) -> str:
    codes = db.scalars(select(ARTarget.target_code)).all()
    max_num = 0
    for code in codes:
        if code.startswith("IMG") and code[3:].isdigit():
            max_num = max(max_num, int(code[3:]))
    return f"IMG{max_num + 1:03d}"


def _serialize_experience(
    exp: ARExperience,
    target: ARTarget | None,
    photo: Photo | None,
    video: Video | None,
    storage: StorageService,
    include_media_urls: bool = False,
) -> dict:
    thumb_url = (
        storage.create_signed_url(photo.thumbnail_path, 900)
        if photo and photo.thumbnail_path
        else None
    )
    data = {
        "id": str(exp.id),
        "name": exp.name,
        "reference_code": exp.reference_code,
        "status": exp.status,
        "target_code": target.target_code if target else None,
        "duplicate_flagged": exp.duplicate_flagged,
        "low_detail_flagged": exp.low_detail_flagged,
        "aspect_ratio": float(photo.aspect_ratio) if photo and photo.aspect_ratio else None,
        "has_audio": video.has_audio if video else None,
        "thumbnail_url": thumb_url,
        "created_at": exp.created_at.isoformat(),
    }
    if include_media_urls:
        data["photo_url"] = (
            storage.create_signed_url(photo.processed_storage_path or photo.raw_storage_path, 900)
            if photo
            else None
        )
        data["video_url"] = (
            storage.create_signed_url(video.processed_storage_path or video.raw_storage_path, 900)
            if video
            else None
        )
    return data


@router.get("/dashboard")
def get_dashboard_stats(
    _: Admin = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total_photos = db.scalar(select(func.count(Photo.id))) or 0
    active_count = (
        db.scalar(select(func.count(ARExperience.id)).where(ARExperience.status == "active"))
        or 0
    )
    inactive_count = (
        db.scalar(select(func.count(ARExperience.id)).where(ARExperience.status == "inactive"))
        or 0
    )
    draft_count = (
        db.scalar(select(func.count(ARExperience.id)).where(ARExperience.status == "draft"))
        or 0
    )
    warning_count = (
        db.scalar(
            select(func.count(ARExperience.id)).where(
                (ARExperience.duplicate_flagged.is_(True))
                | (ARExperience.low_detail_flagged.is_(True))
            )
        )
        or 0
    )
    return {
        "total_photos": total_photos,
        "active_experiences": active_count,
        "inactive_experiences": inactive_count,
        "draft_experiences": draft_count,
        "warning_experiences": warning_count,
    }


@router.get("/experiences")
def list_experiences(
    _: Admin = Depends(require_admin),
    db: Session = Depends(get_db),
):
    storage = StorageService()
    exps = db.scalars(
        select(ARExperience).order_by(ARExperience.created_at.desc())
    ).all()

    items = []
    for exp in exps:
        target = db.scalar(select(ARTarget).where(ARTarget.experience_id == exp.id))
        photo = db.get(Photo, target.photo_id) if target else None
        assoc = db.scalar(
            select(MediaAssociation).where(
                MediaAssociation.experience_id == exp.id,
                MediaAssociation.is_active.is_(True),
            )
        )
        video = db.get(Video, assoc.video_id) if assoc else None
        items.append(_serialize_experience(exp, target, photo, video, storage))
    return {"items": items}


@router.post("/experiences", status_code=status.HTTP_201_CREATED)
async def create_experience(
    name: str = Form(...),
    reference_code: str | None = Form(default=None),
    publish_immediately: bool = Form(default=False),
    photo: UploadFile = File(...),
    video: UploadFile = File(...),
    admin: Admin = Depends(require_admin),
    db: Session = Depends(get_db),
):
    photo_name = photo.filename or "photo.jpg"
    video_name = video.filename or "video.mp4"

    try:
        photo_ext = validate_photo_extension(photo_name)
        video_ext = validate_video_extension(video_name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    raw_photo_bytes = await photo.read()
    raw_video_bytes = await video.read()

    if not raw_photo_bytes or not raw_video_bytes:
        raise HTTPException(status_code=400, detail="Photo and video files must not be empty.")

    try:
        photo_res = process_photo(raw_photo_bytes)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid photo file: {exc}") from exc

    existing_phashes = db.execute(
        select(ARTarget.target_code, Photo.phash).join(Photo, Photo.id == ARTarget.photo_id)
    ).all()
    duplicate_codes = find_duplicate_phashes(photo_res.phash, existing_phashes)

    try:
        video_res = process_video(
            raw_video_bytes,
            video_name,
            target_aspect_ratio=photo_res.aspect_ratio,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Video processing failed: {exc}") from exc

    storage = StorageService()
    target_code = _next_target_code(db)

    exp = ARExperience(
        name=name.strip(),
        reference_code=reference_code.strip() if reference_code else None,
        status="active" if publish_immediately else "draft",
        duplicate_flagged=len(duplicate_codes) > 0,
        low_detail_flagged=photo_res.low_detail_flagged,
        created_by=admin.id,
    )
    db.add(exp)
    db.flush()

    raw_photo_path = f"raw-photos/{exp.id}{photo_ext}"
    target_img_path = f"target-images/{exp.id}.jpg"
    thumb_path = f"thumbnails/{exp.id}.jpg"
    raw_video_path = f"raw-videos/{exp.id}{video_ext}"
    proc_video_path = f"processed-videos/{exp.id}.mp4"

    storage.upload_bytes(raw_photo_path, raw_photo_bytes, photo.content_type or "image/jpeg")
    storage.upload_bytes(target_img_path, photo_res.target_bytes, "image/jpeg")
    storage.upload_bytes(thumb_path, photo_res.thumbnail_bytes, "image/jpeg")
    storage.upload_bytes(raw_video_path, raw_video_bytes, video.content_type or "video/mp4")
    storage.upload_bytes(proc_video_path, video_res.video_bytes, "video/mp4")

    photo_row = Photo(
        original_filename=photo_name,
        mime_type=photo.content_type or "image/jpeg",
        raw_storage_path=raw_photo_path,
        processed_storage_path=target_img_path,
        thumbnail_path=thumb_path,
        width_px=photo_res.width_px,
        height_px=photo_res.height_px,
        aspect_ratio=photo_res.aspect_ratio,
        phash=photo_res.phash,
        feature_score=photo_res.feature_score,
    )
    video_row = Video(
        original_filename=video_name,
        mime_type=video.content_type or "video/mp4",
        raw_storage_path=raw_video_path,
        processed_storage_path=proc_video_path,
        duration_sec=video_res.duration_sec,
        width_px=video_res.width_px,
        height_px=video_res.height_px,
        has_audio=video_res.has_audio,
    )
    db.add(photo_row)
    db.add(video_row)
    db.flush()

    target_row = ARTarget(
        target_code=target_code,
        experience_id=exp.id,
        photo_id=photo_row.id,
        is_compiled=False,
    )
    assoc_row = MediaAssociation(
        experience_id=exp.id,
        photo_id=photo_row.id,
        video_id=video_row.id,
        is_active=True,
    )
    db.add(target_row)
    db.add(assoc_row)
    db.commit()
    db.refresh(exp)

    if publish_immediately:
        rebuild_active_catalogue(db, storage)

    result = _serialize_experience(
        exp, target_row, photo_row, video_row, storage, include_media_urls=True
    )
    result["duplicate_conflicts"] = duplicate_codes
    return result


@router.get("/experiences/{experience_id}")
def get_experience(
    experience_id: UUID,
    _: Admin = Depends(require_admin),
    db: Session = Depends(get_db),
):
    exp = db.get(ARExperience, experience_id)
    if not exp:
        raise HTTPException(status_code=404, detail="Experience not found")

    target = db.scalar(select(ARTarget).where(ARTarget.experience_id == exp.id))
    photo = db.get(Photo, target.photo_id) if target else None
    assoc = db.scalar(
        select(MediaAssociation).where(
            MediaAssociation.experience_id == exp.id,
            MediaAssociation.is_active.is_(True),
        )
    )
    video = db.get(Video, assoc.video_id) if assoc else None
    storage = StorageService()
    return _serialize_experience(exp, target, photo, video, storage, include_media_urls=True)


@router.post("/experiences/{experience_id}/publish")
def publish_experience(
    experience_id: UUID,
    _: Admin = Depends(require_admin),
    db: Session = Depends(get_db),
):
    exp = db.get(ARExperience, experience_id)
    if not exp:
        raise HTTPException(status_code=404, detail="Experience not found")

    exp.status = "active"
    db.commit()
    cat = rebuild_active_catalogue(db)
    return {"status": "active", "catalogue_version": cat.version, "target_count": cat.target_count}


@router.post("/experiences/{experience_id}/deactivate")
def deactivate_experience(
    experience_id: UUID,
    _: Admin = Depends(require_admin),
    db: Session = Depends(get_db),
):
    exp = db.get(ARExperience, experience_id)
    if not exp:
        raise HTTPException(status_code=404, detail="Experience not found")

    exp.status = "inactive"
    db.commit()
    cat = rebuild_active_catalogue(db)
    return {"status": "inactive", "catalogue_version": cat.version, "target_count": cat.target_count}


@router.put("/experiences/{experience_id}/video")
async def replace_video(
    experience_id: UUID,
    video: UploadFile = File(...),
    _: Admin = Depends(require_admin),
    db: Session = Depends(get_db),
):
    exp = db.get(ARExperience, experience_id)
    if not exp:
        raise HTTPException(status_code=404, detail="Experience not found")

    target = db.scalar(select(ARTarget).where(ARTarget.experience_id == exp.id))
    photo = db.get(Photo, target.photo_id) if target else None
    if not target or not photo:
        raise HTTPException(status_code=400, detail="Experience has no registered photo target")

    video_name = video.filename or "replacement.mp4"
    try:
        video_ext = validate_video_extension(video_name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    raw_video_bytes = await video.read()
    if not raw_video_bytes:
        raise HTTPException(status_code=400, detail="Video file must not be empty.")

    video_res = process_video(
        raw_video_bytes,
        video_name,
        target_aspect_ratio=float(photo.aspect_ratio) if photo.aspect_ratio else None,
    )

    storage = StorageService()
    new_video = Video(
        original_filename=video_name,
        mime_type=video.content_type or "video/mp4",
        raw_storage_path="",
        processed_storage_path="",
        duration_sec=video_res.duration_sec,
        width_px=video_res.width_px,
        height_px=video_res.height_px,
        has_audio=video_res.has_audio,
    )
    db.add(new_video)
    db.flush()

    raw_path = f"raw-videos/{exp.id}_{new_video.id}{video_ext}"
    proc_path = f"processed-videos/{exp.id}_{new_video.id}.mp4"
    storage.upload_bytes(raw_path, raw_video_bytes, video.content_type or "video/mp4")
    storage.upload_bytes(proc_path, video_res.video_bytes, "video/mp4")

    new_video.raw_storage_path = raw_path
    new_video.processed_storage_path = proc_path

    # Deactivate old active association for this experience only
    old_assocs = db.scalars(
        select(MediaAssociation).where(
            MediaAssociation.experience_id == exp.id,
            MediaAssociation.is_active.is_(True),
        )
    ).all()
    for old in old_assocs:
        old.is_active = False

    db.add(
        MediaAssociation(
            experience_id=exp.id,
            photo_id=photo.id,
            video_id=new_video.id,
            is_active=True,
        )
    )
    db.commit()

    return {
        "message": "Video replaced successfully",
        "video_url": storage.create_signed_url(proc_path, 900),
    }


@router.delete("/experiences/{experience_id}")
def delete_experience(
    experience_id: UUID,
    _: Admin = Depends(require_admin),
    db: Session = Depends(get_db),
):
    exp = db.get(ARExperience, experience_id)
    if not exp:
        raise HTTPException(status_code=404, detail="Experience not found")

    was_active = exp.status == "active"
    target = db.scalar(select(ARTarget).where(ARTarget.experience_id == exp.id))
    photo = db.get(Photo, target.photo_id) if target else None
    assocs = db.scalars(
        select(MediaAssociation).where(MediaAssociation.experience_id == exp.id)
    ).all()
    video_ids = [a.video_id for a in assocs]

    db.delete(exp)
    db.flush()

    paths_to_delete: list[str] = []
    if photo:
        paths_to_delete.extend(
            [p for p in [photo.raw_storage_path, photo.processed_storage_path, photo.thumbnail_path] if p]
        )
        db.delete(photo)

    for vid_id in video_ids:
        vid = db.get(Video, vid_id)
        if vid:
            paths_to_delete.extend(
                [p for p in [vid.raw_storage_path, vid.processed_storage_path] if p]
            )
            db.delete(vid)

    db.commit()

    storage = StorageService()
    storage.delete_paths(paths_to_delete)

    if was_active:
        rebuild_active_catalogue(db, storage)

    return {"message": "Experience deleted"}

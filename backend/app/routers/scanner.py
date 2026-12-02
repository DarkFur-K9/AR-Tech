from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import (
    ARExperience,
    ARTarget,
    MediaAssociation,
    TargetCatalogue,
    Video,
)
from app.db.session import get_db
from app.services.storage import StorageService

router = APIRouter(prefix="/api/v1/scanner", tags=["public-scanner"])


@router.get("/catalogue")
def get_active_catalogue(db: Session = Depends(get_db)):
    cat = db.scalar(
        select(TargetCatalogue).where(TargetCatalogue.is_current.is_(True))
    )
    if not cat or cat.target_count == 0 or not cat.mind_file_path:
        return {
            "version": cat.version if cat else 0,
            "mindFileUrl": None,
            "targets": [],
        }

    storage = StorageService()
    signed_mind_url = storage.create_signed_url(cat.mind_file_path, expires_in=900)
    return {
        "version": cat.version,
        "mindFileUrl": signed_mind_url,
        "targets": cat.manifest_json,
    }


@router.get("/targets/{target_code}/video")
def get_target_video(target_code: str, db: Session = Depends(get_db)):
    row = db.execute(
        select(ARTarget, ARExperience, Video)
        .join(ARExperience, ARExperience.id == ARTarget.experience_id)
        .join(
            MediaAssociation,
            (MediaAssociation.experience_id == ARExperience.id)
            & (MediaAssociation.is_active.is_(True)),
        )
        .join(Video, Video.id == MediaAssociation.video_id)
        .where(
            ARTarget.target_code == target_code,
            ARExperience.status == "active",
        )
    ).first()

    if not row:
        raise HTTPException(
            status_code=404,
            detail="Active AR experience not found for this target.",
        )

    target, exp, video = row
    video_path = video.processed_storage_path or video.raw_storage_path
    storage = StorageService()
    signed_video_url = storage.create_signed_url(video_path, expires_in=900)

    return {
        "targetCode": target.target_code,
        "experienceName": exp.name,
        "hasAudio": video.has_audio,
        "videoUrl": signed_video_url,
    }

from pathlib import Path
import subprocess
import tempfile
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.config import BACKEND_DIR
from app.db.models import ARExperience, ARTarget, Photo, TargetCatalogue
from app.services.storage import StorageService

COMPILER_SCRIPT = BACKEND_DIR.parent / "compiler" / "compile.js"


def rebuild_active_catalogue(db: Session, storage: StorageService | None = None) -> TargetCatalogue:
    """
    Deterministically compiles all active AR targets into a versioned .mind
    catalogue file and atomically updates target_catalogues.is_current.
    """
    storage = storage or StorageService()

    rows = db.execute(
        select(ARExperience, ARTarget, Photo)
        .join(ARTarget, ARTarget.experience_id == ARExperience.id)
        .join(Photo, Photo.id == ARTarget.photo_id)
        .where(ARExperience.status == "active")
        .order_by(ARTarget.created_at.asc(), ARTarget.id.asc())
    ).all()

    max_ver = db.scalar(select(func.coalesce(func.max(TargetCatalogue.version), 0))) or 0
    next_version = int(max_ver) + 1

    if not rows:
        db.execute(update(TargetCatalogue).where(TargetCatalogue.is_current.is_(True)).values(is_current=False))
        empty_cat = TargetCatalogue(
            mind_file_path="",
            manifest_json=[],
            target_count=0,
            is_current=True,
        )
        db.add(empty_cat)
        db.commit()
        db.refresh(empty_cat)
        return empty_cat

    manifest: list[dict] = []
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        image_paths: list[str] = []

        for idx, (exp, target, photo) in enumerate(rows):
            src_path = photo.processed_storage_path or photo.raw_storage_path
            img_bytes = storage.download_bytes(src_path)
            local_img = tmp_path / f"{idx}_{target.target_code}.jpg"
            local_img.write_bytes(img_bytes)
            image_paths.append(str(local_img))
            manifest.append(
                {
                    "targetIndex": idx,
                    "targetCode": target.target_code,
                    "experienceId": str(exp.id),
                    "aspectRatio": float(photo.aspect_ratio or (4 / 3)),
                }
            )

        local_mind = tmp_path / f"catalogue_v{next_version}.mind"
        cmd = ["node", str(COMPILER_SCRIPT), str(local_mind), *image_paths]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not local_mind.exists():
            raise RuntimeError(
                f"MindAR compilation failed: {proc.stderr or proc.stdout}"
            )

        storage_mind_path = f"catalogues/catalogue_v{next_version}.mind"
        storage.upload_bytes(
            storage_mind_path,
            local_mind.read_bytes(),
            "application/octet-stream",
            upsert=True,
        )

    db.execute(
        update(TargetCatalogue)
        .where(TargetCatalogue.is_current.is_(True))
        .values(is_current=False)
    )
    new_cat = TargetCatalogue(
        mind_file_path=storage_mind_path,
        manifest_json=manifest,
        target_count=len(manifest),
        is_current=True,
    )
    db.add(new_cat)

    for _, target, _ in rows:
        target.is_compiled = True

    db.commit()
    db.refresh(new_cat)
    return new_cat

"""Wards public and administrative management router."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import require_admin
from app.database import get_db
from app.models.user import User
from app.models.ward import Ward
from app.schemas.ward import WardCreate, WardResponse, WardUpdate

router = APIRouter(tags=["Wards"])


@router.get(
    "/api/wards",
    response_model=list[WardResponse],
    summary="List municipal wards",
    description="Returns active municipal wards for the booking form dropdown.",
)
def list_wards(
    db: Session = Depends(get_db),
) -> list[WardResponse]:
    wards = db.query(Ward).filter(Ward.is_active.is_(True)).order_by(Ward.code.asc()).all()
    return [WardResponse.model_validate(w) for w in wards]


@router.get(
    "/api/admin/wards",
    response_model=list[WardResponse],
    summary="Admin list all wards (active and inactive)",
)
def admin_list_wards(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> list[WardResponse]:
    wards = db.query(Ward).order_by(Ward.code.asc()).all()
    return [WardResponse.model_validate(w) for w in wards]


@router.post(
    "/api/admin/wards",
    response_model=WardResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new municipal ward (Admin only)",
)
def create_ward(
    payload: WardCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> WardResponse:
    ward = Ward(**payload.model_dump())
    ward.code = ward.code.strip().upper()
    try:
        db.add(ward)
        db.commit()
        db.refresh(ward)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ward with code '{ward.code}' already exists.",
        )
    return WardResponse.model_validate(ward)


@router.put(
    "/api/admin/wards/{ward_id}",
    response_model=WardResponse,
    summary="Update ward information or activation status (Admin only)",
)
def update_ward(
    ward_id: int,
    payload: WardUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> WardResponse:
    ward = db.query(Ward).filter(Ward.id == ward_id).first()
    if not ward:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Ward with ID {ward_id} not found.",
        )

    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(ward, key, value)

    db.commit()
    db.refresh(ward)
    return WardResponse.model_validate(ward)

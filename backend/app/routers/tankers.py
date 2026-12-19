"""Tankers public listing and administrative CRUD router."""

from typing import Optional, cast
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.security import require_admin
from app.database import get_db
from app.models.tanker import Tanker
from app.models.user import User
from app.models.ward import Ward
from app.schemas.tanker import TankerCreate, TankerResponse, TankerStatus, TankerUpdate

router = APIRouter(tags=["Tankers"])


def _serialize_tanker(tanker: Tanker) -> TankerResponse:
    return TankerResponse(
        id=tanker.id,
        tanker_code=tanker.tanker_code,
        registration_number=tanker.registration_number,
        capacity_litres=tanker.capacity_litres,
        driver_name=tanker.driver_name,
        driver_phone=tanker.driver_phone,
        ward_id=tanker.ward_id,
        ward_name=tanker.ward.name if tanker.ward else None,
        status=cast(TankerStatus, tanker.status),
        is_active=tanker.is_active,
        created_at=tanker.created_at,
        updated_at=tanker.updated_at,
    )


@router.get(
    "/api/tankers",
    response_model=list[TankerResponse],
    summary="List active municipal tankers",
)
def list_public_tankers(
    ward_id: Optional[int] = Query(default=None, gt=0),
    db: Session = Depends(get_db),
) -> list[TankerResponse]:
    query = (
        db.query(Tanker)
        .options(joinedload(Tanker.ward))
        .filter(Tanker.is_active.is_(True))
    )
    if ward_id is not None:
        query = query.filter(Tanker.ward_id == ward_id)
    tankers = query.order_by(Tanker.tanker_code.asc()).all()
    return [_serialize_tanker(t) for t in tankers]


@router.get(
    "/api/admin/tankers",
    response_model=list[TankerResponse],
    summary="List all tankers including inactive/maintenance (Admin only)",
)
def admin_list_tankers(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> list[TankerResponse]:
    tankers = (
        db.query(Tanker)
        .options(joinedload(Tanker.ward))
        .order_by(Tanker.tanker_code.asc())
        .all()
    )
    return [_serialize_tanker(t) for t in tankers]


@router.post(
    "/api/admin/tankers",
    response_model=TankerResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new water tanker (Admin only)",
)
def create_tanker(
    payload: TankerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> TankerResponse:
    ward = db.query(Ward).filter(Ward.id == payload.ward_id).first()
    if not ward:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Ward with ID {payload.ward_id} not found.",
        )

    tanker = Tanker(**payload.model_dump())
    tanker.tanker_code = tanker.tanker_code.strip().upper()
    tanker.registration_number = tanker.registration_number.strip().upper()

    try:
        db.add(tanker)
        db.commit()
        db.refresh(tanker)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A tanker with this tanker_code or registration_number already exists.",
        )

    reloaded = db.query(Tanker).options(joinedload(Tanker.ward)).filter(Tanker.id == tanker.id).first()
    assert reloaded is not None
    return _serialize_tanker(reloaded)


@router.put(
    "/api/admin/tankers/{tanker_id}",
    response_model=TankerResponse,
    summary="Update tanker details, assigned ward, or availability status (Admin only)",
)
def update_tanker(
    tanker_id: int,
    payload: TankerUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
) -> TankerResponse:
    tanker = db.query(Tanker).filter(Tanker.id == tanker_id).first()
    if not tanker:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Tanker with ID {tanker_id} not found.",
        )

    updates = payload.model_dump(exclude_unset=True)
    if "ward_id" in updates:
        ward = db.query(Ward).filter(Ward.id == updates["ward_id"]).first()
        if not ward:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Ward with ID {updates['ward_id']} not found.",
            )

    for key, value in updates.items():
        setattr(tanker, key, value)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Registration number conflicts with an existing tanker.",
        )

    reloaded = db.query(Tanker).options(joinedload(Tanker.ward)).filter(Tanker.id == tanker.id).first()
    assert reloaded is not None
    return _serialize_tanker(reloaded)

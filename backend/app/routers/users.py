from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.entities import User
from app.schemas.dto import UserOut, UserRoleUpdate
from app.utils.security import require_roles

router = APIRouter(prefix="/api/users", tags=["Users & RBAC"])


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _: User = Depends(require_roles("admin", "manager"))):
    return [UserOut.model_validate(u) for u in db.query(User).order_by(User.id).all()]


@router.patch("/{user_id}/role", response_model=UserOut)
def update_role(
    user_id: int,
    payload: UserRoleUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.role = payload.role
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)
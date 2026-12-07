from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database.db import get_db
from app.models.entities import User
from app.schemas.dto import TokenResponse, UserCreate, UserLogin, UserOut
from app.services.auth_service import authenticate_user, register_user
from app.utils.security import get_current_user, require_roles

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    user = register_user(db, payload)
    return UserOut.model_validate(user)


@router.get("/status")
def registration_status(email: str = Query(...), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == email.lower().strip()).first()
    if not user:
        return {"status": "rejected"}
    if user.is_active:
        return {"status": "approved", "role": user.role, "email": user.email}
    return {"status": "pending", "role": user.role, "email": user.email}


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    token, user = authenticate_user(db, payload)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.get("/pending", response_model=list[UserOut])
def list_pending_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    pending = db.query(User).filter(User.is_active == False).order_by(User.id.desc()).all()
    return [UserOut.model_validate(u) for u in pending]


@router.get("/users", response_model=list[UserOut])
def list_active_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    users = db.query(User).filter(User.is_active == True).order_by(User.role.asc(), User.id.asc()).all()
    return [UserOut.model_validate(u) for u in users]


@router.post("/approve/{user_id}", response_model=UserOut)
def approve_user(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.is_active = True
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.delete("/reject/{user_id}")
def reject_user(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    user = db.query(User).filter(User.id == user_id, User.is_active == False).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pending user not found")
    db.delete(user)
    db.commit()
    return {"detail": "User request rejected"}


@router.delete("/users/{user_id}")
def revoke_user_access(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot remove your own admin access.",
        )
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    db.delete(user)
    db.commit()
    return {"detail": f"Access removed for {user.email}"}
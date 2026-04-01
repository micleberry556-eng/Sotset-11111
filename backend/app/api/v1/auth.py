"""Authentication endpoints."""
import uuid
from datetime import datetime, timezone
import pyotp
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.api.deps import get_current_user
from backend.app.core.database import get_db
from backend.app.core.security import create_access_token, create_refresh_token, create_reset_token, decode_token, hash_password, verify_password
from backend.app.models.user import User
from backend.app.schemas.user import PasswordReset, TOTPSetup, TOTPVerify, TokenPair, UserCreate, UserLogin, UserPrivate

router = APIRouter()

@router.post("/register", response_model=UserPrivate, status_code=status.HTTP_201_CREATED)
async def register(body: UserCreate, db: AsyncSession = Depends(get_db)) -> User:
    existing = await db.execute(select(User).where(or_(User.email == body.email, User.username == body.username)))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email or username already taken")
    user = User(email=body.email, username=body.username, hashed_password=hash_password(body.password),
                first_name=body.first_name, last_name=body.last_name)
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return user

@router.post("/login", response_model=TokenPair)
async def login(body: UserLogin, db: AsyncSession = Depends(get_db)) -> dict:
    result = await db.execute(select(User).where(or_(User.email == body.login, User.username == body.login)))
    user = result.scalar_one_or_none()
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    if user.is_banned:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is banned")
    if user.totp_enabled:
        if not body.totp_code:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="2FA code required")
        totp = pyotp.TOTP(user.totp_secret or "")
        if not totp.verify(body.totp_code):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid 2FA code")
    user.last_login = datetime.now(timezone.utc)
    await db.flush()
    return {"access_token": create_access_token(str(user.id)), "refresh_token": create_refresh_token(str(user.id)), "token_type": "bearer"}

@router.post("/refresh", response_model=TokenPair)
async def refresh_token(refresh: str, db: AsyncSession = Depends(get_db)) -> dict:
    try:
        payload = decode_token(refresh, expected_type="refresh")
        user_id = uuid.UUID(payload["sub"])
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token") from exc
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return {"access_token": create_access_token(str(user.id)), "refresh_token": create_refresh_token(str(user.id)), "token_type": "bearer"}

@router.post("/2fa/setup", response_model=TOTPSetup)
async def setup_2fa(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    secret = pyotp.random_base32()
    current_user.totp_secret = secret
    await db.flush()
    totp = pyotp.TOTP(secret)
    uri = totp.provisioning_uri(name=current_user.email, issuer_name="SotSet")
    return {"secret": secret, "qr_uri": uri}

@router.post("/2fa/verify")
async def verify_2fa(body: TOTPVerify, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    if not current_user.totp_secret:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Run 2FA setup first")
    totp = pyotp.TOTP(current_user.totp_secret)
    if not totp.verify(body.code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid code")
    current_user.totp_enabled = True
    await db.flush()
    return {"message": "2FA enabled"}

@router.post("/password-reset")
async def request_password_reset(body: PasswordReset, db: AsyncSession = Depends(get_db)) -> dict:
    result = await db.execute(select(User).where(User.email == body.email))
    user = result.scalar_one_or_none()
    if not user:
        return {"message": "If the email exists, a reset link has been sent"}
    # TODO: send the reset link via email (SMTP) instead of discarding it
    _token = create_reset_token(str(user.id))  # noqa: F841
    return {"message": "If the email exists, a reset link has been sent"}

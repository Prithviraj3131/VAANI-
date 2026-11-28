from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import verify_password, get_password_hash, create_access_token, get_current_user
from app.models.user import User
from app.models.farmer import FarmerProfile
from app.schemas.auth import UserRegister, UserLogin, Token, UserResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=Token)
def register(user_in: UserRegister, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.phone == user_in.phone).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A farmer account with this mobile number already exists."
        )

    new_user = User(
        phone=user_in.phone,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role=user_in.role or "farmer"
    )
    db.add(new_user)
    db.flush()

    # Automatically initialize default farmer profile
    default_profile = FarmerProfile(
        user_id=new_user.id,
        state="Maharashtra",
        district="Nashik",
        taluka="Niphad",
        village="Lasalgaon",
        land_size_acres=3.0,
        soil_type="काळी माती (Black Soil)",
        irrigation_type="ठिबक सिंचन (Drip Irrigation)",
        primary_crops=["Onion (कांदा)", "Soybean (सोयाबीन)"],
        preferred_language="mr"
    )
    db.add(default_profile)
    db.commit()
    db.refresh(new_user)

    access_token = create_access_token(data={"sub": str(new_user.id), "phone": new_user.phone})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": new_user.id,
        "full_name": new_user.full_name,
        "phone": new_user.phone
    }

@router.post("/login", response_model=Token)
def login(login_in: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.phone == login_in.phone).first()
    if not user or not verify_password(login_in.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect mobile number or password."
        )

    access_token = create_access_token(data={"sub": str(user.id), "phone": user.phone})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user.id,
        "full_name": user.full_name,
        "phone": user.phone
    }

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user

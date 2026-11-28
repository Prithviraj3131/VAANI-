from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class UserRegister(BaseModel):
    phone: str = Field(..., description="10-digit mobile number")
    password: str = Field(..., min_length=4)
    full_name: str = Field(..., min_length=2)
    role: Optional[str] = "farmer"

class UserLogin(BaseModel):
    phone: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    full_name: str
    phone: str

class UserResponse(BaseModel):
    id: int
    phone: str
    full_name: str
    role: str
    created_at: datetime

    class Config:
        from_attributes = True

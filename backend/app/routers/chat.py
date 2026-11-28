from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.farmer import FarmerProfile
from app.models.conversation import ConversationSession, ConversationMessage
from app.services.conversational_service import ConversationalService

router = APIRouter(prefix="/chat", tags=["Conversational AI (Phase 6)"])


class ChatAskRequest(BaseModel):
    query: str
    session_id: Optional[int] = None
    language: Optional[str] = None


@router.post("/ask")
def ask_vaani(
    req: ChatAskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)

    return ConversationalService.generate_response(
        db=db,
        farmer_profile=profile,
        farmer_name=current_user.full_name,
        query=req.query,
        session_id=req.session_id,
        language=req.language,
    )


@router.get("/history")
def get_chat_history(
    session_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        return {"session_id": None, "messages": []}

    if session_id:
        session = (
            db.query(ConversationSession)
            .filter(ConversationSession.id == session_id, ConversationSession.farmer_profile_id == profile.id)
            .first()
        )
    else:
        session = (
            db.query(ConversationSession)
            .filter(ConversationSession.farmer_profile_id == profile.id)
            .order_by(ConversationSession.updated_at.desc())
            .first()
        )

    if not session:
        return {"session_id": None, "messages": []}

    messages = (
        db.query(ConversationMessage)
        .filter(ConversationMessage.session_id == session.id)
        .order_by(ConversationMessage.created_at.asc())
        .all()
    )
    return {
        "session_id": session.id,
        "title": session.title,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "intent": m.intent,
                "confidence": m.confidence,
                "ui_action": m.ui_action,
                "created_at": m.created_at.isoformat(),
            }
            for m in messages
        ],
    }

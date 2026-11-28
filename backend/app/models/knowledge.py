from sqlalchemy import Column, Integer, String, DateTime, Text, JSON
from datetime import datetime
from app.core.database import Base


class KnowledgeDocument(Base):
    __tablename__ = "knowledge_documents"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    source_institution = Column(String(150), nullable=False)  # e.g., ICAR-DOGR, MPKV Rahuri, KVK Nashik
    crop = Column(String(100), default="General", index=True)
    region = Column(String(100), default="Maharashtra")
    language = Column(String(20), default="mr")
    topic = Column(String(100), default="Crop Management")
    publication_date = Column(String(30), default="2025")
    content_chunk = Column(Text, nullable=False)
    keywords = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)

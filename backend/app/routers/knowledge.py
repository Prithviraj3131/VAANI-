from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.knowledge import KnowledgeDocument
from app.services.rag_service import RAGService

router = APIRouter(prefix="/knowledge", tags=["Agricultural Knowledge RAG (Phase 9)"])


class RAGQueryRequest(BaseModel):
    query: str
    crop_filter: Optional[str] = None
    top_k: int = 3


class DocumentIngestRequest(BaseModel):
    title: str
    source_institution: str
    content: str
    crop: str = "General"
    region: str = "Maharashtra"
    language: str = "mr"
    topic: str = "Advisory"
    publication_date: str = "2025"


@router.post("/query")
def query_knowledge_base(req: RAGQueryRequest, db: Session = Depends(get_db)):
    return RAGService.retrieve_and_answer(
        db=db,
        query=req.query,
        crop_filter=req.crop_filter,
        top_k=req.top_k,
    )


@router.post("/ingest")
def ingest_knowledge_document(req: DocumentIngestRequest, db: Session = Depends(get_db)):
    chunks = RAGService.ingest_document(
        db=db,
        title=req.title,
        source_institution=req.source_institution,
        content=req.content,
        crop=req.crop,
        region=req.region,
        language=req.language,
        topic=req.topic,
        publication_date=req.publication_date,
    )
    return {
        "message": f"Successfully ingested {len(chunks)} verified knowledge chunk(s).",
        "chunks_created": len(chunks),
        "ids": [c.id for c in chunks],
    }


@router.get("/documents")
def list_knowledge_documents(db: Session = Depends(get_db)):
    RAGService.seed_verified_knowledge(db)
    docs = db.query(KnowledgeDocument).all()
    return [
        {
            "id": d.id,
            "title": d.title,
            "source_institution": d.source_institution,
            "crop": d.crop,
            "region": d.region,
            "language": d.language,
            "topic": d.topic,
            "publication_date": d.publication_date,
            "content_chunk": d.content_chunk,
        }
        for d in docs
    ]

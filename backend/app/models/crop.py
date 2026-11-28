from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime, Text, JSON
from datetime import datetime
from app.core.database import Base


class CropCycle(Base):
    __tablename__ = "crop_cycles"

    id = Column(Integer, primary_key=True, index=True)
    farmer_profile_id = Column(Integer, ForeignKey("farmer_profiles.id", ondelete="CASCADE"), nullable=False)
    crop_name = Column(String(100), default="Onion (कांदा)")
    variety = Column(String(100), default="Bhima Shakti / Red Onion")
    current_stage_index = Column(Integer, default=5)  # 0 to 10 (11 stages)
    sowing_date = Column(String(30), default="2026-10-05")
    expected_harvest_date = Column(String(30), default="2027-02-15")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class FarmingTask(Base):
    __tablename__ = "farming_tasks"

    id = Column(Integer, primary_key=True, index=True)
    farmer_profile_id = Column(Integer, ForeignKey("farmer_profiles.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    category = Column(String(50), default="irrigation")  # irrigation, fertilizer, spray, harvest
    due_date = Column(String(30), nullable=False)
    priority = Column(String(20), default="high")
    completed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class CropHealthAssessment(Base):
    __tablename__ = "crop_health_assessments"

    id = Column(Integer, primary_key=True, index=True)
    farmer_profile_id = Column(Integer, ForeignKey("farmer_profiles.id", ondelete="CASCADE"), nullable=False)
    crop_name = Column(String(100), default="Onion (कांदा)")
    image_filename = Column(String(255), nullable=False)
    possible_condition = Column(String(150), nullable=False)
    confidence = Column(Float, default=0.75)
    expert_referral_recommended = Column(Boolean, default=True)
    symptom_metrics = Column(JSON, default=dict)
    preventive_guidance = Column(Text, nullable=False)
    source_attribution = Column(String(200), default="ICAR-DOGR / KVK Nashik")
    created_at = Column(DateTime, default=datetime.utcnow)

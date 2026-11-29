from fastapi import APIRouter, Depends, UploadFile, File, Form
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.farmer import FarmerProfile
from app.models.crop import CropCycle, FarmingTask
from app.services.crop_health_service import CropHealthService

router = APIRouter(prefix="/crops", tags=["Crop Lifecycle, Health & Map (Phase 10)"])

CROP_STAGES_11 = [
    {"index": 0, "name_en": "Land Preparation", "name_mr": "मशागत व जमीन तयारी", "tip": "Deep ploughing and FYM mixing in black soil."},
    {"index": 1, "name_en": "Seed Selection", "name_mr": "बियाणे निवड", "tip": "Select certified Bhima Shakti / N-53 onion seeds."},
    {"index": 2, "name_en": "Nursery Preparation", "name_mr": "रोपवाटिका तयारी", "tip": "Raise seedlings on 15 cm raised beds with good drainage."},
    {"index": 3, "name_en": "Sowing", "name_mr": "पेरणी", "tip": "Treat seeds with Trichoderma before sowing."},
    {"index": 4, "name_en": "Transplanting", "name_mr": "रोप लागवड", "tip": "Transplant 45-day healthy seedlings at 15x10 cm spacing."},
    {"index": 5, "name_en": "Vegetative Growth", "name_mr": "शाकीय वाढ", "tip": "Maintain light drip irrigation and weed control."},
    {"index": 6, "name_en": "Flowering", "name_mr": "फुलोरा अवस्था", "tip": "Monitor for thrips and avoid water stress."},
    {"index": 7, "name_en": "Bulb Formation", "name_mr": "कांदा पोसण्याची अवस्था", "tip": "Ensure balanced potash; avoid excess nitrogen."},
    {"index": 8, "name_en": "Maturity", "name_mr": "पक्वता अवस्था", "tip": "Stop irrigation 15 days before harvest when 50% necks fall."},
    {"index": 9, "name_en": "Harvest", "name_mr": "काढणी", "tip": "Harvest in dry weather and cure in shade for 3-4 days."},
    {"index": 10, "name_en": "Post-Harvest Storage", "name_mr": "कांदा चाळ साठवणूक", "tip": "Grade bulbs and store in well-ventilated Kanda Chawl."},
]


class TaskCreate(BaseModel):
    title: str
    category: str = "irrigation"
    due_date: str
    priority: str = "high"


def _get_or_create_profile(db: Session, user: User) -> FarmerProfile:
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == user.id).first()
    if not profile:
        profile = FarmerProfile(user_id=user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


@router.get("/lifecycle")
def get_crop_lifecycle(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(db, current_user)
    cycle = db.query(CropCycle).filter(CropCycle.farmer_profile_id == profile.id).first()
    if not cycle:
        cycle = CropCycle(farmer_profile_id=profile.id)
        db.add(cycle)
        db.commit()
        db.refresh(cycle)

    return {
        "id": cycle.id,
        "crop_name": cycle.crop_name,
        "variety": cycle.variety,
        "current_stage_index": cycle.current_stage_index,
        "current_stage": CROP_STAGES_11[min(max(cycle.current_stage_index, 0), 10)],
        "sowing_date": cycle.sowing_date,
        "expected_harvest_date": cycle.expected_harvest_date,
        "stages": CROP_STAGES_11,
    }


@router.put("/lifecycle/{stage_index}")
def update_crop_stage(
    stage_index: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(db, current_user)
    cycle = db.query(CropCycle).filter(CropCycle.farmer_profile_id == profile.id).first()
    if not cycle:
        cycle = CropCycle(farmer_profile_id=profile.id)
        db.add(cycle)

    clamped = min(max(stage_index, 0), 10)
    cycle.current_stage_index = clamped
    db.commit()
    db.refresh(cycle)
    return {"current_stage_index": cycle.current_stage_index, "current_stage": CROP_STAGES_11[clamped]}


@router.get("/calendar")
def get_farming_calendar(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(db, current_user)
    tasks = db.query(FarmingTask).filter(FarmingTask.farmer_profile_id == profile.id).all()
    if not tasks:
        defaults = [
            FarmingTask(farmer_profile_id=profile.id, title="ठिबक सिंचन तपासा (संध्याकाळी पाऊस पाहून बंद ठेवा)", category="irrigation", due_date="Today", priority="high"),
            FarmingTask(farmer_profile_id=profile.id, title="कांदा पिकावर करपा/फुलकिडे पाहणी करा", category="spray", due_date="Tomorrow", priority="medium"),
            FarmingTask(farmer_profile_id=profile.id, title="लासलगाव व पिंपळगाव बाजारभाव तुलना पहा", category="market", due_date="This Week", priority="medium"),
        ]
        db.add_all(defaults)
        db.commit()
        tasks = db.query(FarmingTask).filter(FarmingTask.farmer_profile_id == profile.id).all()

    return [
        {
            "id": t.id,
            "title": t.title,
            "category": t.category,
            "due_date": t.due_date,
            "priority": t.priority,
            "completed": t.completed,
        }
        for t in tasks
    ]


@router.post("/calendar")
def add_farming_task(
    task: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(db, current_user)
    new_t = FarmingTask(
        farmer_profile_id=profile.id,
        title=task.title,
        category=task.category,
        due_date=task.due_date,
        priority=task.priority,
    )
    db.add(new_t)
    db.commit()
    db.refresh(new_t)
    return new_t


@router.post("/health/analyze")
async def analyze_crop_health(
    image: UploadFile = File(...),
    crop_name: str = Form("Onion (कांदा)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(db, current_user)
    return CropHealthService.analyze_crop_image(db, profile, image, crop_name=crop_name)


@router.get("/mandi-map")
def get_mandi_map_locations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from app.services.mandi_service import MandiService
    from app.services.weather_service import DISTRICT_COORDS

    profile = _get_or_create_profile(db, current_user)
    district = profile.district or "Nashik"
    f_lat, f_lng = DISTRICT_COORDS.get(district, (20.1425, 74.2392))

    # Extract primary crop name (e.g. 'Onion (कांदा)' -> 'Onion')
    primary_crop = "Onion"
    if profile.primary_crops and len(profile.primary_crops) > 0:
        primary_crop = profile.primary_crops[0].split("(")[0].strip() or "Onion"

    comp = MandiService.compare_nearby_mandis(
        db,
        commodity=primary_crop,
        quantity_qtl=50.0,
        state=profile.state or "Maharashtra",
        district=district,
    )
    mapped_mandis = []
    for idx, m in enumerate(comp.get("markets", [])[:8]):
        m_dist = m.get("district", "Nashik")
        m_lat, m_lng = DISTRICT_COORDS.get(m_dist, (20.1419 + idx * 0.08, 74.2398 - idx * 0.08))
        # Slight deterministic offset if multiple APMCs share a district center
        offset = (idx % 4) * 0.035
        mapped_mandis.append({
            "name": m["market_name"],
            "district": m_dist,
            "lat": round(m_lat + offset, 4),
            "lng": round(m_lng + offset, 4),
            "modal_price": m["modal_price_rs_qtl"],
            "distance_km": m.get("distance_km", 25),
            "is_live": not m.get("is_sample_data", True),
        })

    return {
        "farmer_location": {"name": f"{profile.village or 'Farm'}, {district}", "lat": f_lat, "lng": f_lng},
        "commodity": primary_crop,
        "is_live": comp.get("is_live", False),
        "mandis": mapped_mandis,
    }

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.services import analytics_service

router = APIRouter(prefix="/api/progress", tags=["Progress & Analytics"])


@router.get("")
async def get_progress(db: Session = Depends(get_db)):
    return analytics_service.get_progress_analytics(db)


@router.get("/analytics")
async def get_analytics(db: Session = Depends(get_db)):
    return analytics_service.get_progress_analytics(db)


@router.get("/recommendations")
async def get_recommendations(db: Session = Depends(get_db)):
    return await analytics_service.generate_recommendations(db)

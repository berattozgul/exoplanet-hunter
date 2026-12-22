from fastapi import APIRouter

from app.api.routes.analyses import router as analyses_router
from app.api.routes.health import router as health_router
from app.api.routes.light_curves import router as light_curves_router
from app.api.routes.ml import router as ml_router
from app.api.routes.targets import router as targets_router
from app.api.routes.transits import router as transits_router

api_router = APIRouter()
api_router.include_router(health_router, tags=["health"])
api_router.include_router(targets_router)
api_router.include_router(light_curves_router)
api_router.include_router(transits_router)
api_router.include_router(ml_router)
api_router.include_router(analyses_router)

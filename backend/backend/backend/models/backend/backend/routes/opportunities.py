from fastapi import APIRouter

router = APIRouter(
    prefix="/opportunities",
    tags=["Opportunities"]
)

@router.get("/")
def get_opportunities():
    return {
        "total": 0,
        "opportunities": [],
        "message": "Opportunity service initialized"
    }

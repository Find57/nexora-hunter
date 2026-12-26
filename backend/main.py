from fastapi import FastAPI

app = FastAPI(
    title="NEXORA HUNTER",
    description="AI-Powered Global Technology Intelligence Platform",
    version="0.1.0"
)

@app.get("/")
def home():
    return {
        "system": "NEXORA HUNTER",
        "status": "operational",
        "message": "Technology Intelligence System"
    }

@app.get("/health")
def health():
    return {
        "status": "healthy"
    }

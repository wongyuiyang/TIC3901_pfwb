import threading
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend import models  # noqa: F401 — ensures all models register with Base before first query
from backend.core.database import SessionLocal
from backend.routers import api_router
from backend.services.reminders import check_bills

BILL_CHECK_EVERY_SECONDS = 6 * 60 * 60


def _bill_check_loop():
    while True:
        db = SessionLocal()
        try:
            check_bills(db)
        except Exception as e:  # keep the loop alive if one run fails
            print(f"[reminders] bill check failed: {e}")
        finally:
            db.close()
        time.sleep(BILL_CHECK_EVERY_SECONDS)


@asynccontextmanager
async def lifespan(app: FastAPI):
    threading.Thread(target=_bill_check_loop, daemon=True).start()
    yield


app = FastAPI(title="iSave Backend", lifespan=lifespan)


@app.get("/")
def root():
    return {"Hello": "World"}


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Total-Count"],
)

app.include_router(api_router)

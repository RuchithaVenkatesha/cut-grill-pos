import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import select

from app.config import CORS_ORIGINS, FRONTEND_DIR, SEED_DEMO_DATA
from app.database import init_db, AsyncSessionLocal, engine
from app.models import User, Role, Category, MenuItem, BrandConfig, MerchantConfig, TrialConfig
from app.auth import hash_password, trial_expired, require_roles
from app.notifications import send_trial_ended_email
from app.routers import auth, menu, orders, kitchen, billing, storefront, organizations
from app.static import SPAStaticFiles

logging.basicConfig(level=logging.INFO)

DEMO_PASSWORD = "counter123"
DEMO_USERS = [
    ("ana.reyes", "Ana Reyes", Role.SERVER),
    ("marcus.hale", "Marcus Hale", Role.MANAGER),
    ("priya.nair", "Priya Nair", Role.KITCHEN),
    ("j.admin", "Jordan Admin", Role.ADMIN),
]


TRIAL_CHECK_INTERVAL_SECONDS = 60  # in production this cadence would live in a scheduler (cron/Celery beat)


async def _trial_expiry_watcher():
    while True:
        try:
            async with AsyncSessionLocal() as db:
                result = await db.execute(select(User).where(
                    User.subscribed == False, User.trial_ended_email_sent == False))
                for user in result.scalars().all():
                    if trial_expired(user) and user.email:
                        await asyncio.to_thread(send_trial_ended_email, user.email, user.full_name)
                        user.trial_ended_email_sent = True
                await db.commit()
        except asyncio.CancelledError:
            raise
        except Exception:
            logging.getLogger("cutgrill.trial_watcher").exception("Trial expiry check failed")
        await asyncio.sleep(TRIAL_CHECK_INTERVAL_SECONDS)


async def seed_data():
    async with AsyncSessionLocal() as db:
        if SEED_DEMO_DATA and not (await db.execute(select(User))).scalars().first():
            for username, full_name, role in DEMO_USERS:
                db.add(User(username=username, full_name=full_name, role=role,
                            password_hash=hash_password(DEMO_PASSWORD), subscribed=True))
        categories = {c.name: c for c in (await db.execute(select(Category))).scalars()}
        for name, order in [("Mains", 1), ("Drinks", 2)]:
            if name not in categories:
                categories[name] = Category(name=name, sort_order=order)
                db.add(categories[name])
        await db.flush()
        if not (await db.execute(select(MenuItem))).scalars().first():
            db.add_all([
                MenuItem(name="Cheeseburger", price=9.50, category_id=categories["Mains"].id, stock_qty=40),
                MenuItem(name="Grilled Chicken Sandwich", price=10.00, category_id=categories["Mains"].id, stock_qty=30),
                MenuItem(name="Fries", price=3.50, category_id=categories["Mains"].id, stock_qty=100),
                MenuItem(name="Iced Tea", price=2.50, category_id=categories["Drinks"].id, stock_qty=200, track_stock=False),
            ])
        for model, fields in [
            (BrandConfig, {"display_name": "CutGrill", "tagline": "Fire-grilled, fast."}),
            (MerchantConfig, {"legal_name": "CutGrill Holdings LLC"}), (TrialConfig, {})]:
            if not (await db.execute(select(model))).scalars().first():
                db.add(model(**fields))
        await db.commit()


@asynccontextmanager
async def lifespan(app):
    await init_db()
    await seed_data()
    watcher = asyncio.create_task(_trial_expiry_watcher())
    try:
        yield
    finally:
        watcher.cancel()
        with suppress(asyncio.CancelledError):
            await watcher
        await engine.dispose()


app = FastAPI(title="CutGrill POS API", lifespan=lifespan,
              docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None)
if CORS_ORIGINS:
    app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS,
                       allow_methods=["*"], allow_headers=["*"])
for router in [auth.router, menu.router, orders.router, kitchen.router, storefront.router, organizations.router]:
    app.include_router(router, prefix="/api")
app.include_router(billing.router, prefix="/api", dependencies=[Depends(require_roles(Role.ADMIN))])


@app.get("/health")
@app.get("/api/health")
async def health():
    return {"status": "ok"}


if FRONTEND_DIR.is_dir() and (FRONTEND_DIR / "index.html").is_file():
    app.mount("/", SPAStaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
else:
    @app.get("/")
    async def frontend_not_built():
        return JSONResponse(status_code=503, content={"detail": "Build cutgrill-frontend with npm run build, then restart the server."})

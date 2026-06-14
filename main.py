from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from routers import auth, products, transactions, dashboard, suppliers

Base.metadata.create_all(bind=engine)

app = FastAPI(title="StokSaral")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(transactions.router)
app.include_router(dashboard.router)
app.include_router(suppliers.router)

@app.get("/")
def login_page(request: Request):
    return templates.TemplateResponse(request=request, name="login.html")
@app.get("/dashboard")
def dashboard_page(request: Request):
    return templates.TemplateResponse(request, "dashboard.html")

@app.get("/products")
def products_page(request: Request):
    return templates.TemplateResponse(request, "products.html")

@app.get("/transactions")
def transactions_page(request: Request):
    return templates.TemplateResponse(request, "transactions.html")

@app.get("/audit")
def audit_page(request: Request):
    return templates.TemplateResponse(request, "audit.html")

@app.get("/alerts")
def alerts_page(request: Request):
    return templates.TemplateResponse(request, "alerts.html")

@app.get("/suppliers")
def suppliers_page(request: Request):
    return templates.TemplateResponse(request, "suppliers.html")
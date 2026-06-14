from database import SessionLocal, engine, Base
from models import User, Category, Product
from auth import hash_password

Base.metadata.create_all(bind=engine)
db = SessionLocal()

# Admin user
if not db.query(User).filter(User.email == "admin@stoksaral.com").first():
    db.add(User(name="Admin", email="admin@stoksaral.com", hashed_password=hash_password("admin123"), role="admin"))

# Categories
cats = ["Electronics", "Grocery", "Stationery", "Hardware"]
cat_objs = {}
for c in cats:
    existing = db.query(Category).filter(Category.name == c).first()
    if not existing:
        obj = Category(name=c)
        db.add(obj)
        db.flush()
        cat_objs[c] = obj
    else:
        cat_objs[c] = existing

db.commit()

# Products
products = [
    ("EL-001", "USB Hub 4-Port", "Electronics", "pcs", 349.0, 25, 5),
    ("EL-002", "Wireless Mouse", "Electronics", "pcs", 599.0, 12, 5),
    ("GR-001", "Basmati Rice 1kg", "Grocery", "kg", 85.0, 150, 20),
    ("GR-002", "Refined Oil 1L", "Grocery", "ltr", 130.0, 60, 15),
    ("ST-001", "A4 Paper Ream", "Stationery", "ream", 250.0, 40, 10),
    ("HW-001", "M6 Bolt Pack", "Hardware", "pack", 45.0, 5, 10),
]

for sku, name, cat, unit, price, qty, reorder in products:
    if not db.query(Product).filter(Product.sku == sku).first():
        db.add(Product(sku=sku, name=name, category_id=cat_objs[cat].id, unit=unit, unit_price=price, quantity=qty, reorder_level=reorder))

db.commit()
db.close()
print("✅ Seed complete — login: admin@stoksaral.com / admin123")
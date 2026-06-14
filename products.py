from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
import models, schemas, auth

router = APIRouter(prefix="/api/products", tags=["products"])

@router.get("", response_model=List[schemas.ProductOut])
def get_products(
    search: Optional[str] = None,
    category: Optional[int] = None,
    low_stock: Optional[bool] = False,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_active_user)
):
    query = db.query(models.Product)
    
    if search:
        query = query.filter(models.Product.name.ilike(f"%{search}%") | models.Product.sku.ilike(f"%{search}%"))
    if category:
        query = query.filter(models.Product.category_id == category)
    if low_stock:
        query = query.filter(models.Product.quantity_on_hand <= models.Product.reorder_level)
        
    products = query.all()
    
    # Optional enhancement: attach category and supplier names for convenience
    for p in products:
        p.category_name = p.category.name if p.category else None
        p.supplier_name = p.supplier.name if p.supplier else None
        
    return products

@router.get("/{id}", response_model=schemas.ProductOut)
def get_product(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_active_user)):
    product = db.query(models.Product).filter(models.Product.id == id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    product.category_name = product.category.name if product.category else None
    product.supplier_name = product.supplier.name if product.supplier else None
    return product

@router.post("", response_model=schemas.ProductOut)
def create_product(
    product: schemas.ProductCreate, 
    db: Session = Depends(get_db), 
    current_user: models.User = Depends(auth.get_current_active_user)
):
    # Check SKU uniqueness
    if db.query(models.Product).filter(models.Product.sku == product.sku).first():
        raise HTTPException(status_code=400, detail="SKU already exists")
        
    db_product = models.Product(**product.dict())
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    return db_product

@router.put("/{id}", response_model=schemas.ProductOut)
def update_product(
    id: int, 
    product_update: schemas.ProductUpdate, 
    db: Session = Depends(get_db), 
    current_user: models.User = Depends(auth.get_current_active_user)
):
    db_product = db.query(models.Product).filter(models.Product.id == id).first()
    if not db_product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    if product_update.sku and product_update.sku != db_product.sku:
        if db.query(models.Product).filter(models.Product.sku == product_update.sku).first():
            raise HTTPException(status_code=400, detail="SKU already exists")

    update_data = product_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_product, key, value)
        
    db.commit()
    db.refresh(db_product)
    
    db_product.category_name = db_product.category.name if db_product.category else None
    db_product.supplier_name = db_product.supplier.name if db_product.supplier else None
    return db_product

@router.delete("/{id}")
def delete_product(id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.require_role(["Admin"]))):
    db_product = db.query(models.Product).filter(models.Product.id == id).first()
    if not db_product:
        raise HTTPException(status_code=404, detail="Product not found")
        
    # Check if product is used in transactions
    if db.query(models.Transaction).filter(models.Transaction.product_id == id).first():
        raise HTTPException(status_code=400, detail="Cannot delete product with existing transactions")
        
    db.delete(db_product)
    db.commit()
    return {"message": "Product deleted successfully"}

from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
import models, schemas, auth

router = APIRouter(prefix="/api/suppliers", tags=["suppliers"])

@router.get("", response_model=List[schemas.SupplierOut])
def get_suppliers(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_active_user)):
    return db.query(models.Supplier).all()

@router.post("", response_model=schemas.SupplierOut)
def create_supplier(
    supplier: schemas.SupplierCreate, 
    db: Session = Depends(get_db), 
    current_user: models.User = Depends(auth.require_role(["Admin", "Manager"]))
):
    db_supplier = models.Supplier(**supplier.dict())
    db.add(db_supplier)
    db.commit()
    db.refresh(db_supplier)
    return db_supplier

@router.put("/{id}", response_model=schemas.SupplierOut)
def update_supplier(
    id: int, 
    supplier_update: schemas.SupplierUpdate, 
    db: Session = Depends(get_db), 
    current_user: models.User = Depends(auth.require_role(["Admin", "Manager"]))
):
    db_supplier = db.query(models.Supplier).filter(models.Supplier.id == id).first()
    if not db_supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    update_data = supplier_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_supplier, key, value)
        
    db.commit()
    db.refresh(db_supplier)
    return db_supplier

from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
import models, schemas, auth

router = APIRouter(prefix="/api/transactions", tags=["transactions"])

@router.get("", response_model=List[schemas.TransactionOut])
def get_transactions(
    product_id: Optional[int] = None,
    type: Optional[str] = None,
    from_date: Optional[str] = Query(None, alias="from"),
    to_date: Optional[str] = Query(None, alias="to"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_active_user)
):
    query = db.query(models.Transaction)
    
    if product_id:
        query = query.filter(models.Transaction.product_id == product_id)
    if type:
        query = query.filter(models.Transaction.transaction_type == type)
    if from_date:
        try:
            start_date = datetime.strptime(from_date, "%Y-%m-%d")
            query = query.filter(models.Transaction.created_at >= start_date)
        except ValueError:
            pass
    if to_date:
        try:
            # include the whole day
            end_date = datetime.strptime(to_date, "%Y-%m-%d").replace(hour=23, minute=59, second=59)
            query = query.filter(models.Transaction.created_at <= end_date)
        except ValueError:
            pass

    transactions = query.order_by(models.Transaction.created_at.desc()).all()
    
    for t in transactions:
        t.product_name = t.product.name if t.product else None
        t.creator_name = t.creator.name if t.creator else None
        
    return transactions

@router.post("", response_model=schemas.TransactionOut)
def create_transaction(
    transaction: schemas.TransactionCreate, 
    db: Session = Depends(get_db), 
    current_user: models.User = Depends(auth.get_current_active_user)
):
    # Get product to update quantity
    db_product = db.query(models.Product).filter(models.Product.id == transaction.product_id).first()
    if not db_product:
        raise HTTPException(status_code=404, detail="Product not found")

    if transaction.transaction_type == "OUT":
        if db_product.quantity_on_hand < transaction.quantity:
            raise HTTPException(status_code=400, detail=f"Insufficient stock. Available: {db_product.quantity_on_hand}")
        db_product.quantity_on_hand -= transaction.quantity
    elif transaction.transaction_type == "IN":
        db_product.quantity_on_hand += transaction.quantity
    elif transaction.transaction_type == "ADJUSTMENT":
        # assuming adjustment REPLACES current quantity for simplicity, or we can treat it as a diff
        # the prompt: "Adjustment: correct stock count" 
        # Actually an adjustment usually means "set to this new quantity", but "quantity" is how much it changes by?
        # Let's say if it's an adjustment, we just set the stock count to `quantity` (since it says correct stock count)
        # Wait, the schema says `quantity: gt=0`. So maybe adjustment is the absolute value and the app sets it? 
        # But if they enter an adjustment, usually it sets `quantity_on_hand` to `quantity`.
        # Let's deduct the difference to record it if needed, or simply make `quantity_on_hand` = `quantity`.
        db_product.quantity_on_hand = transaction.quantity
        
    db_transaction = models.Transaction(
        product_id=transaction.product_id,
        transaction_type=transaction.transaction_type,
        quantity=transaction.quantity,
        reference_number=transaction.reference_number,
        notes=transaction.notes,
        created_by=current_user.id
    )
    
    db.add(db_transaction)
    db.commit()
    db.refresh(db_transaction)
    
    db_transaction.product_name = db_product.name
    db_transaction.creator_name = current_user.name
    
    return db_transaction

from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
import models, schemas, auth

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

@router.get("/summary", response_model=schemas.DashboardSummary)
def get_dashboard_summary(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_active_user)):
    # Total Products
    total_products = db.query(models.Product).count()
    
    # Total Inventory Value (sum of quantity * unit_price)
    # Ensure we handle NULL or emtpy DB
    value_result = db.query(func.sum(models.Product.quantity_on_hand * models.Product.unit_price)).scalar()
    total_inventory_value = value_result if value_result else 0.0

    # Low Stock Items
    low_stock_query = db.query(models.Product).filter(models.Product.quantity_on_hand <= models.Product.reorder_level)
    low_stock_count = low_stock_query.count()
    low_stock_items = low_stock_query.limit(5).all()
    
    # format for response
    low_stock_items_formatted = []
    for item in low_stock_items:
        low_stock_items_formatted.append({
            "id": item.id,
            "name": item.name,
            "sku": item.sku,
            "quantity_on_hand": item.quantity_on_hand,
            "reorder_level": item.reorder_level
        })

    # Today's Transactions
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_transactions = db.query(models.Transaction).filter(models.Transaction.created_at >= today_start).count()

    # Recent Transactions (last 10)
    recent_txs = db.query(models.Transaction).order_by(models.Transaction.created_at.desc()).limit(10).all()
    recent_transactions = []
    for tx in recent_txs:
        recent_transactions.append({
            "id": tx.id,
            "product_name": tx.product.name if tx.product else "Unknown",
            "transaction_type": tx.transaction_type,
            "quantity": tx.quantity,
            "created_at": tx.created_at,
            "creator_name": tx.creator.name if tx.creator else "Unknown"
        })

    return {
        "total_products": total_products,
        "total_inventory_value": total_inventory_value,
        "low_stock_count": low_stock_count,
        "today_transactions": today_transactions,
        "recent_transactions": recent_transactions,
        "low_stock_items": low_stock_items_formatted
    }

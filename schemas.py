from pydantic import BaseModel
from pydantic import ConfigDict
from typing import Optional
from datetime import datetime

class UserCreate(BaseModel):
    name: str
    email: str
    password: str
    role: str = "staff"

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut

class CategoryCreate(BaseModel):
    name: str

class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str

class ProductCreate(BaseModel):
    sku: str
    name: str
    category_id: int
    unit: str = "pcs"
    unit_price: float
    quantity: float = 0
    reorder_level: float = 10

class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    name: str
    unit: str
    unit_price: float
    quantity: float
    reorder_level: float
    category: Optional[CategoryOut]

class TransactionCreate(BaseModel):
    product_id: int
    type: str
    quantity: float
    notes: Optional[str] = None
    reference: Optional[str] = None

class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type: str
    quantity: float
    notes: Optional[str]
    reference: Optional[str]
    created_at: datetime
    product: Optional[ProductOut]

class SupplierCreate(BaseModel):
    name: str
    contact_person: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None

class SupplierOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    contact_person: Optional[str]
    email: Optional[str]
    phone: Optional[str]
    address: Optional[str]
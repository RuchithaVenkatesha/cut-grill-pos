from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models import Role, OrderState, VoidRequestState, TicketStatus


# ---------- Auth ----------

class LoginRequest(BaseModel):
    username: str
    password: str


class OrganizationInquiryRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    business_name: str = Field(min_length=1, max_length=160)
    business_type: Literal["Restaurant", "Cafe / bakery", "Grocery store", "Retail store", "Other"]
    contact_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    phone: str = Field(default="", max_length=40)
    location: str = Field(default="", max_length=160)
    details: str = Field(default="", max_length=1000)


class OrganizationInquiryResponse(BaseModel):
    reference: str
    status: Literal["received"] = "received"
    notification_status: Literal["sent", "not_configured", "failed"]
    contact_email: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Role
    full_name: str
    user_id: str


class TrialInfoOut(BaseModel):
    days_remaining: int
    expired: bool
    subscribed: bool
    message: str


# ---------- Menu ----------

class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    sort_order: int


class MenuItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    price: float
    category_id: str
    stock_qty: int
    track_stock: bool
    active: bool


class MenuItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    price: float = Field(ge=0, allow_inf_nan=False)
    category_id: str
    stock_qty: int = Field(default=0, ge=0)
    track_stock: bool = True


class MenuItemUpdate(BaseModel):
    name: str | None = None
    price: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    stock_qty: int | None = Field(default=None, ge=0)
    track_stock: bool | None = None
    active: bool | None = None


# ---------- Orders ----------

class AddLineRequest(BaseModel):
    menu_item_id: str
    quantity: int = Field(default=1, ge=1, le=1000)
    notes: str | None = None


class OrderLineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    menu_item_id: str
    item_name: str
    unit_price: float
    quantity: int
    notes: str | None
    ticket_status: TicketStatus
    sent_to_kitchen_at: datetime | None


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    server_id: str | None
    state: OrderState
    is_retail: bool
    table_number: str | None
    is_online: bool
    void_request_state: VoidRequestState
    void_reason: str | None
    created_at: datetime
    settled_at: datetime | None
    total: float
    lines: list[OrderLineOut] = []


class CreateOrderRequest(BaseModel):
    is_retail: bool = False
    table_number: str | None = None


class VoidRequest(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


class VoidDecision(BaseModel):
    approve: bool
    note: str | None = None


class TicketStatusUpdate(BaseModel):
    status: TicketStatus

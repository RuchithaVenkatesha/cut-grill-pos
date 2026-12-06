import enum
import uuid
from datetime import datetime

from sqlalchemy import String, Float, Integer, Boolean, DateTime, ForeignKey, Enum as SAEnum, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def gen_id() -> str:
    return str(uuid.uuid4())


def gen_inquiry_id() -> str:
    return f"CG-{uuid.uuid4().hex[:16].upper()}"


class Role(str, enum.Enum):
    SERVER = "server"
    MANAGER = "manager"
    KITCHEN = "kitchen"
    ADMIN = "admin"


class OrderState(str, enum.Enum):
    OPEN = "open"                    # being built, nothing sent to kitchen yet
    SENT_TO_KITCHEN = "sent"         # at least one line sent
    SETTLED = "settled"              # paid, stock decremented
    VOIDED = "voided"


class VoidRequestState(str, enum.Enum):
    NONE = "none"
    PENDING_MANAGER = "pending_manager"
    PENDING_ADMIN = "pending_admin"
    APPROVED = "approved"
    DENIED = "denied"


class TicketStatus(str, enum.Enum):
    NEW = "new"
    IN_PROGRESS = "in_progress"
    READY = "ready"
    SERVED = "served"


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_id)
    username: Mapped[str] = mapped_column(String, unique=True, index=True)  # e.g. ana.reyes
    email: Mapped[str] = mapped_column(String, nullable=True)  # nullable so seeded demo users don't need one
    full_name: Mapped[str] = mapped_column(String)
    role: Mapped[Role] = mapped_column(SAEnum(Role))
    password_hash: Mapped[str] = mapped_column(String)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    subscribed: Mapped[bool] = mapped_column(Boolean, default=False)
    trial_ended_email_sent: Mapped[bool] = mapped_column(Boolean, default=False)


class OrganizationInquiry(Base):
    __tablename__ = "organization_inquiries"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_inquiry_id)
    business_name: Mapped[str] = mapped_column(String(160))
    business_type: Mapped[str] = mapped_column(String(40))
    contact_name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254))
    phone: Mapped[str] = mapped_column(String(40), default="")
    location: Mapped[str] = mapped_column(String(160), default="")
    details: Mapped[str] = mapped_column(Text, default="")
    notification_status: Mapped[str] = mapped_column(String(24), default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_id)
    name: Mapped[str] = mapped_column(String, unique=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class MenuItem(Base):
    __tablename__ = "menu_items"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_id)
    name: Mapped[str] = mapped_column(String)
    price: Mapped[float] = mapped_column(Float)
    category_id: Mapped[str] = mapped_column(String, ForeignKey("categories.id"))
    stock_qty: Mapped[int] = mapped_column(Integer, default=0)  # decremented at settlement
    track_stock: Mapped[bool] = mapped_column(Boolean, default=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)

    category: Mapped["Category"] = relationship()


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_id)
    server_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), nullable=True)
    state: Mapped[OrderState] = mapped_column(SAEnum(OrderState), default=OrderState.OPEN)
    is_retail: Mapped[bool] = mapped_column(Boolean, default=False)  # retail vs restaurant mode
    table_number: Mapped[str] = mapped_column(String, nullable=True)
    is_online: Mapped[bool] = mapped_column(Boolean, default=False)  # placed via public storefront
    void_request_state: Mapped[VoidRequestState] = mapped_column(
        SAEnum(VoidRequestState), default=VoidRequestState.NONE
    )
    void_reason: Mapped[str] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    settled_at: Mapped[datetime] = mapped_column(DateTime, nullable=True)
    total: Mapped[float] = mapped_column(Float, default=0.0)

    lines: Mapped[list["OrderLine"]] = relationship(back_populates="order", cascade="all, delete-orphan")


class OrderLine(Base):
    __tablename__ = "order_lines"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_id)
    order_id: Mapped[str] = mapped_column(String, ForeignKey("orders.id"))
    menu_item_id: Mapped[str] = mapped_column(String, ForeignKey("menu_items.id"))
    item_name: Mapped[str] = mapped_column(String)  # snapshot at time of add
    unit_price: Mapped[float] = mapped_column(Float)
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    notes: Mapped[str] = mapped_column(Text, nullable=True)
    ticket_status: Mapped[TicketStatus] = mapped_column(SAEnum(TicketStatus), default=TicketStatus.NEW)
    sent_to_kitchen_at: Mapped[datetime] = mapped_column(DateTime, nullable=True)

    order: Mapped["Order"] = relationship(back_populates="lines")


class AuditLog(Base):
    """Records void approvals/denials and other sensitive actions for accountability."""
    __tablename__ = "audit_log"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_id)
    order_id: Mapped[str] = mapped_column(String, ForeignKey("orders.id"))
    actor_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String)  # e.g. "void_requested", "void_approved", "void_denied"
    detail: Mapped[str] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class BrandConfig(Base):
    """Receipt-facing identity — what the customer sees. Kept separate from legal/merchant identity."""
    __tablename__ = "brand_config"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_id)
    display_name: Mapped[str] = mapped_column(String, default="CutGrill")
    tagline: Mapped[str] = mapped_column(String, nullable=True)
    receipt_footer: Mapped[str] = mapped_column(String, nullable=True)


class TrialConfig(Base):
    """
    Single-instance free trial clock. Starts the first time the app boots.
    Informational only — the app does not block access when it expires,
    it just reports days remaining so the frontend can show a banner.
    """
    __tablename__ = "trial_config"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_id)
    trial_start: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    trial_length_days: Mapped[int] = mapped_column(Integer, default=7)
    subscribed: Mapped[bool] = mapped_column(Boolean, default=False)


class MerchantConfig(Base):
    """Legal/software identity — tax and business registration details. Never shown on receipts directly."""
    __tablename__ = "merchant_config"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=gen_id)
    legal_name: Mapped[str] = mapped_column(String, nullable=True)
    tax_id: Mapped[str] = mapped_column(String, nullable=True)
    address: Mapped[str] = mapped_column(String, nullable=True)

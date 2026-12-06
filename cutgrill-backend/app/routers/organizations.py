import asyncio

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import OrganizationInquiry
from app.notifications import send_organization_inquiry
from app.schemas import OrganizationInquiryRequest, OrganizationInquiryResponse

router = APIRouter(prefix="/organizations", tags=["organization setup"])


@router.post("/inquiries", status_code=201, response_model=OrganizationInquiryResponse)
async def request_setup(payload: OrganizationInquiryRequest, db: AsyncSession = Depends(get_db)):
    fields = payload.model_dump(mode="json")
    inquiry = OrganizationInquiry(**fields)
    db.add(inquiry)
    # Acceptance into CodeVirt's request system is the customer-facing receipt.
    # Email is a separate operator notification; a mail outage must not discard
    # an accepted request or require the customer to submit it again.
    await db.commit()
    delivery = await asyncio.to_thread(send_organization_inquiry, inquiry.id, fields)
    inquiry.notification_status = delivery
    await db.commit()
    return OrganizationInquiryResponse(
        reference=inquiry.id, notification_status=delivery, contact_email="contact@codevirt.com",
    )

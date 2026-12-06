import os
import smtplib
import logging
from datetime import datetime
from email.mime.text import MIMEText

logger = logging.getLogger("cutgrill.notifications")

# Configure via environment variables — nothing sensitive is hardcoded here.
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
ALERT_FROM_EMAIL = os.getenv("ALERT_FROM_EMAIL", SMTP_USERNAME)

# contact@codevirt.com is the business owner's address — not a secret, safe as a default.
SIGNUP_ALERT_TO_EMAIL = os.getenv("SIGNUP_ALERT_TO_EMAIL", "contact@codevirt.com")


def _send_email(to_email: str, subject: str, body: str) -> None:
    """
    Core send, shared by every alert type. Never raises — a mail server hiccup
    must never break or delay the request that triggered it. Logs a clear
    'would send' line when SMTP isn't configured, so local dev needs no
    real credentials to exercise the code path.
    """
    if not (SMTP_HOST and SMTP_USERNAME and SMTP_PASSWORD and to_email):
        logger.info(
            "SMTP not configured — alert skipped (would send to %s): %s | %s",
            to_email, subject, body.replace("\n", " "),
        )
        return

    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = ALERT_FROM_EMAIL
    msg["To"] = to_email

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(SMTP_USERNAME, SMTP_PASSWORD)
            server.sendmail(ALERT_FROM_EMAIL, [to_email], msg.as_string())
        logger.info("Email sent to %s: %s", to_email, subject)
    except Exception:
        logger.exception("Failed to send email to %s: %s", to_email, subject)


def send_signup_alert(username: str, full_name: str, email: str) -> None:
    """Notifies the business owner (contact@codevirt.com by default) of a new signup."""
    subject = "New CutGrill signup"
    body = f"A new account just signed up.\n\nName: {full_name}\nUsername: {username}\nEmail: {email}"
    _send_email(SIGNUP_ALERT_TO_EMAIL, subject, body)


def send_trial_welcome_email(to_email: str, full_name: str, trial_end: datetime) -> None:
    """Tells the new user their trial end date. Fired once, right after signup."""
    subject = "Your CutGrill free trial has started"
    body = (
        f"Hi {full_name},\n\n"
        f"Your 7-day free trial of CutGrill is now active.\n"
        f"It ends on {trial_end.strftime('%B %d, %Y')}.\n\n"
        f"You'll keep full access until then — subscribe any time to continue past that date."
    )
    _send_email(to_email, subject, body)


def send_trial_ended_email(to_email: str, full_name: str) -> None:
    """
    Fired automatically, server-side, the moment a user's trial actually expires
    (checked by the background loop in main.py) — not tied to any UI action.
    """
    subject = "Your CutGrill free trial has ended"
    body = (
        f"Hi {full_name},\n\n"
        f"Your 7-day free trial of CutGrill has ended. Your account is now restricted "
        f"until you subscribe — log in and hit \"Subscribe\" to restore full access."
    )
    _send_email(to_email, subject, body)

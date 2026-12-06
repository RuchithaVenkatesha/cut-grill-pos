"""Delivery status must never report a skipped or failed email as sent."""
from pathlib import Path
import smtplib
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "cutgrill-backend"))
from app import notifications


class NotificationTests(unittest.TestCase):
    def send(self):
        return notifications._send_email("contact@example.com", "Setup reference", "Test request")

    def test_no_smtp_never_attempts_delivery(self):
        with patch.object(notifications, "SMTP_HOST", ""), patch.object(notifications.smtplib, "SMTP") as smtp:
            self.assertEqual(self.send(), "not_configured")
            smtp.assert_not_called()

    def test_delivery_result(self):
        with patch.multiple(notifications, SMTP_HOST="mail.example.com", SMTP_USERNAME="sender@example.com", SMTP_PASSWORD="test-only"):
            with patch.object(notifications.smtplib, "SMTP") as smtp:
                server = smtp.return_value.__enter__.return_value
                server.sendmail.return_value = {}
                self.assertEqual(self.send(), "sent")
                server.sendmail.return_value = {"contact@example.com": (550, b"Rejected")}
                self.assertEqual(self.send(), "failed")
            with patch.object(notifications.smtplib, "SMTP", side_effect=smtplib.SMTPException("Test outage")):
                with self.assertLogs(notifications.logger, level="ERROR"):
                    self.assertEqual(self.send(), "failed")

    def test_inquiry_notification_includes_all_details(self):
        fields = dict(business_name="Test Store", business_type="Grocery store", contact_name="Test Owner",
                      email="owner@example.com", phone="+1 555 0100", location="Denver, USA", details="Inventory and checkout")
        with patch.object(notifications, "_send_email", return_value="sent") as send:
            self.assertEqual(notifications.send_organization_inquiry("test-reference", fields), "sent")
            recipient, subject, body = send.call_args.args
            self.assertEqual(recipient, notifications.ORGANIZATION_INQUIRY_TO_EMAIL)
            self.assertIn("test-reference", subject)
            for value in fields.values():
                self.assertIn(value, body)


if __name__ == "__main__":
    unittest.main()

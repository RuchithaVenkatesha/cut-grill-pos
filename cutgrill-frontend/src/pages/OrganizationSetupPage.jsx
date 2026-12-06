import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import AuthLayout, { PricingContact } from "../components/AuthLayout";
import "../components/ui.css";

const emptyForm = { business_name: "", business_type: "", contact_name: "", email: "", phone: "", location: "", details: "" };

export default function OrganizationSetupPage() {
  const [form, setForm] = useState(emptyForm);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const resultHeading = useRef(null);
  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    const payload = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
    if (!payload.business_name || !payload.business_type || !payload.contact_name || !payload.email) {
      setError("Please enter your business name, business type, contact name, and email.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const response = await api.requestOrganizationSetup(payload);
      setForm(payload);
      setResult(response);
      requestAnimationFrame(() => resultHeading.current?.focus());
    } catch {
      setError("We couldn't save your request. Your details are still here. Please try again or contact contact@codevirt.com.");
    } finally {
      setLoading(false);
    }
  }

  const emailBody = result ? [
    "Hello CodeVirt,", "", "I'd like to set up Cut Grill for my business.",
    `Reference: ${result.reference}`, `Business: ${form.business_name}`,
    `Business type: ${form.business_type}`, `Contact person: ${form.contact_name}`,
    `Email: ${form.email}`, `Phone: ${form.phone || "Not provided"}`,
    `Location: ${form.location || "Not provided"}`, `Setup needs: ${form.details || "I'd like to discuss my options."}`,
    "", "Please contact me about pricing, customization, and onboarding.",
  ].join("\n") : "";
  const emailLink = result ? `mailto:${result.contact_email}?subject=${encodeURIComponent("Cut Grill organization setup")}&body=${encodeURIComponent(emailBody)}` : "";

  async function copyRequest() {
    try {
      await navigator.clipboard.writeText(`To: ${result.contact_email}\nSubject: Cut Grill organization setup\n\n${emailBody}`);
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <AuthLayout organization>
      {result ? (
        <section className="auth-form setup-result" aria-labelledby="setup-result-title">
          <p className="auth-eyebrow">YOUR BUSINESS. YOUR SETUP.</p>
          <h1 id="setup-result-title" className="auth-title" ref={resultHeading} tabIndex={-1}>
            {result.notification_status === "sent" ? "Thank you for reaching out" : "Request saved. One more step."}
          </h1>
          {result.notification_status === "sent" ? (
            <p className="auth-sub">Your request has been sent to CodeVirt. A team member will reach out at <strong>{form.email}</strong> to discuss your business and the next steps.</p>
          ) : (
            <>
              <p className="auth-sub">Your details have been saved, but CodeVirt has not been notified because automatic email delivery is unavailable. Please send the prepared email so a team member can follow up.</p>
              <a className="btn auth-submit setup-email" href={emailLink}>Open email to CodeVirt <span aria-hidden="true">↗</span></a>
              <p className="setup-help">Your email app opens a draft. Send it to complete your request.</p>
              <button className="setup-copy" type="button" onClick={copyRequest}>{copied ? "Request copied" : "Copy request instead"}</button>
              <p className="setup-help" aria-live="polite">{copyError ? "Copy isn't available. Select the request below and paste it into an email." : copied ? `Paste the copied request into an email to ${result.contact_email} and send it.` : ""}</p>
              <details className="setup-email-details"><summary>View email details</summary><pre>{`To: ${result.contact_email}\n\n${emailBody}`}</pre></details>
            </>
          )}
          <div className="setup-summary">
            <strong>{form.business_name}</strong><span>{form.business_type}{form.location ? ` · ${form.location}` : ""}</span>
            <small>Request reference: {result.reference}</small>
          </div>
          <p className="setup-help">Workspace access will be arranged as part of your business onboarding.</p>
          <p className="auth-account-link"><Link to="/explore/restaurant">Explore Restaurant</Link> · <Link to="/explore/store">Explore Store</Link></p>
          <p className="auth-account-link">Already part of a team? <Link to="/login">Log in</Link></p>
          <PricingContact />
        </section>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <p className="auth-eyebrow">FOR YOUR RESTAURANT OR STORE</p>
          <h1 className="auth-title">Set up your organization</h1>
          <p className="auth-sub">Tell us about your business. Let's discuss pricing, customization, and getting your team started.</p>
          <fieldset className="setup-fields" disabled={loading}>
            <legend className="setup-sr-only">Your business and contact details</legend>
            <div className="field">
              <label htmlFor="setup-business">Business name</label>
              <input id="setup-business" autoComplete="organization" required maxLength={160} value={form.business_name} onChange={update("business_name")} placeholder="Your restaurant or store" />
            </div>
            <div className="setup-field-row">
              <div className="field">
                <label htmlFor="setup-type">Business type</label>
                <select id="setup-type" required value={form.business_type} onChange={update("business_type")}>
                  <option value="" disabled>Select business type</option>
                  {["Restaurant", "Cafe / bakery", "Grocery store", "Retail store", "Other"].map((type) => <option key={type}>{type}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="setup-location">City / country <span>(optional)</span></label>
                <input id="setup-location" maxLength={160} value={form.location} onChange={update("location")} placeholder="Denver, USA" />
              </div>
            </div>
            <div className="field">
              <label htmlFor="setup-contact">Contact person's name</label>
              <input id="setup-contact" autoComplete="name" required maxLength={120} value={form.contact_name} onChange={update("contact_name")} placeholder="Your full name" />
            </div>
            <div className="setup-field-row">
              <div className="field">
                <label htmlFor="setup-email">Email</label>
                <input id="setup-email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={update("email")} placeholder="you@business.com" />
              </div>
              <div className="field">
                <label htmlFor="setup-phone">Phone <span>(optional)</span></label>
                <input id="setup-phone" type="tel" autoComplete="tel" maxLength={40} value={form.phone} onChange={update("phone")} placeholder="Include country code" />
              </div>
            </div>
            <div className="field">
              <label htmlFor="setup-details">What do you need? <span>(optional)</span></label>
              <textarea id="setup-details" maxLength={1000} rows={3} value={form.details} onChange={update("details")} placeholder="Dining tables, bar setup, grocery inventory, multiple locations…" />
            </div>
          </fieldset>
          <p className="setup-help">CodeVirt will use these details to contact you about your setup. This inquiry does not create a staff account.</p>
          {error && <p className="error-text" role="alert">{error}</p>}
          <button className="btn auth-submit" type="submit" disabled={loading}>{loading ? "Saving your request…" : "Request organization setup"}</button>
          <p className="auth-account-link">Already part of a team? <Link to="/login">Log in</Link></p>
          <PricingContact />
        </form>
      )}
    </AuthLayout>
  );
}

import { useState } from "react";
import { Link } from "react-router-dom";
import BusinessIcon from "./BusinessIcon";
import { businessTypes, suitedBusinesses } from "../lib/exploration";
import "./AuthLayout.css";

export function PricingContact() {
  return (
    <p className="auth-pricing">
      For pricing information, contact<br />
      <a href="mailto:contact@codevirt.com">contact@codevirt.com</a>
    </p>
  );
}

function ApplicationExplorer() {
  const [exploring, setExploring] = useState(false);

  return (
    <aside className={"application-explorer" + (exploring ? " is-exploring" : "")} aria-labelledby="explorer-title">
      <div className="explorer-topline">
        <span className="explorer-kicker">ONE POS. YOUR WAY.</span>
        <span className="explorer-indicator" aria-hidden="true" />
      </div>

      <div className="explorer-content">
        <p className="explorer-eyebrow">Made for your everyday</p>
        <h2 id="explorer-title">Your business.<br /><span>One connected counter.</span></h2>
        <p className="explorer-description">Orders, inventory, pricing, and payments. Explore how Cut Grill fits the way you work.</p>

        <button
          type="button"
          className="explore-trigger"
          aria-expanded={exploring}
          aria-controls="business-options"
          onClick={() => setExploring((open) => !open)}
        >
          {exploring ? "Close feature explorer" : "Explore application"}
          <span aria-hidden="true">{exploring ? "−" : "↗"}</span>
        </button>

        {exploring ? (
          <section id="business-options" className="business-options" aria-label="Explore by business type">
            <p className="business-prompt">Choose your business</p>
            <div className="business-choices">
              {Object.entries(businessTypes).map(([key, workflow]) => (
                <Link key={key} to={`/explore/${key}`} className="business-choice">
                  <BusinessIcon type={key} />
                  <strong>{workflow.name}</strong>
                  <span>{key === "restaurant" ? "Dining · Kitchen · Optional bar" : "Products · Stock · Checkout"}</span>
                </Link>
              ))}
            </div>
          </section>
        ) : (
          <section className="explorer-suitability" aria-labelledby="suited-title">
            <h3 id="suited-title">Best suited for</h3>
            <ul>{suitedBusinesses.map((business) => <li key={business}>{business}</li>)}</ul>
            <p>Make it yours with customizable menus, product categories, pricing, and service setup.</p>
          </section>
        )}
      </div>

      <p className="explorer-footer">A smoother day, from opening to closing.</p>
    </aside>
  );
}

export default function AuthLayout({ children, organization = false }) {
  return (
    <main className={"cut-grill-auth" + (organization ? " organization-setup" : "")}>
      <div className="auth-layout">
        <section className="auth-form-panel" aria-label={organization ? "Organization setup inquiry" : "Your Cut Grill workspace"}>
          <img className="auth-logo" src="/brand/cut-grill-cg.png" alt="CG — Cut Grill" width="176" height="176" />
          <p className="auth-product-credit">A product of <strong>CodeVirt</strong></p>
          {children}
        </section>
        <ApplicationExplorer />
      </div>
    </main>
  );
}

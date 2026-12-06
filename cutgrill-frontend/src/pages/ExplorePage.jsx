import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import BusinessIcon from "../components/BusinessIcon";
import { businessTypes } from "../lib/exploration";
import "./ExplorePage.css";

export default function ExplorePage() {
  const { business } = useParams();
  const [includeBar, setIncludeBar] = useState(false);
  const config = businessTypes[business];
  useEffect(() => { window.scrollTo(0, 0); }, [business]);
  if (!config) return <Navigate to="/login" replace />;
  const demoLink = (tab) => `/explore/${business}/demo?tab=${tab}${business === "restaurant" && includeBar ? "&bar=1" : ""}`;

  return (
    <main className="explore-page">
      <header className="explore-header">
        <Link className="explore-brand" to="/login"><img src="/brand/cut-grill-cg.png" width="80" height="80" alt="Cut Grill" /><span>A product of <strong>CodeVirt</strong></span></Link>
        <Link className="explore-back" to="/login">← Back to login</Link>
      </header>
      <div className="explore-body">
        <nav className="explore-modes" aria-label="Business type">
          {Object.entries(businessTypes).map(([key, value]) => <Link key={key} to={`/explore/${key}`} aria-current={business === key ? "page" : undefined}><BusinessIcon type={key} />{value.name}</Link>)}
        </nav>
        <section className="explore-hero" aria-labelledby="feature-title">
          <div>
            <p className="explore-kicker">CUT GRILL FOR {config.name.toUpperCase()}</p>
            <h1 id="feature-title">{config.title}</h1>
            <p className="explore-intro">{config.description}</p>
            <Link className="explore-primary" to={demoLink(business === "restaurant" ? "room" : "orders")}>Try it out <span aria-hidden="true">↗</span></Link>
            <p className="explore-demo-note">Interactive demo · Sample data · No account needed</p>
          </div>
          <aside className="explore-fit">
            <BusinessIcon type={business} />
            <h2>Built around your business</h2>
            <p>{config.suits}.</p>
            <p>Make it your own with your business name, categories, prices, and {business === "restaurant" ? "table setup" : "product catalog"}.</p>
            <p>Inside the demo, choose from five POS themes or create a personal theme.</p>
            {business === "restaurant" && <label className="explore-bar"><input type="checkbox" checked={includeBar} onChange={(event) => setIncludeBar(event.target.checked)} /><span><strong>Add bar to the demo</strong><small>Try drinks and bar inventory alongside food.</small></span></label>}
          </aside>
        </section>
        <section className="explore-features" aria-labelledby="features-heading">
          <div className="explore-section-title"><h2 id="features-heading">Explore the features. Then try them.</h2><p>Choose a workflow to jump straight into the demo.</p></div>
          <div className="explore-feature-grid">
            {config.features.map((feature, index) => <article key={feature.title} className="explore-feature"><span className="explore-feature-number">0{index + 1}</span><h3>{feature.title}</h3><p>{feature.description}</p><Link to={demoLink(feature.tab)}>{feature.action} <span aria-hidden="true">→</span></Link></article>)}
            {business === "restaurant" && includeBar && <article className="explore-feature explore-bar-feature"><span className="explore-feature-number">{String(config.features.length + 1).padStart(2, "0")}</span><h3>Bar & drinks</h3><p>Include a drinks category, set beverage prices, and add drinks to table orders.</p><Link to={demoLink("inventory")}>Try bar inventory <span aria-hidden="true">→</span></Link></article>}
          </div>
        </section>
        <footer className="explore-contact">Let’s tailor Cut Grill to your business. <a href="mailto:contact@codevirt.com">Contact CodeVirt for pricing →</a></footer>
      </div>
    </main>
  );
}

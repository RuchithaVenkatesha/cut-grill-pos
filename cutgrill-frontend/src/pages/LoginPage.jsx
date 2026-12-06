import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import AuthLayout, { PricingContact } from "../components/AuthLayout";
import "../components/ui.css";

// Preview access stays through the public demos until staff onboarding is ready.
const STAFF_LOGIN_ENABLED = false;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!STAFF_LOGIN_ENABLED || loading) return;
    setError("");
    setLoading(true);
    try {
      await login(username, password);
      navigate("/order");
    } catch (err) {
      setError(err.status === 402 ? err.message : "Invalid username or password.");
      if (err.status === 402) navigate("/order"); // let the order screen show the lock state
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={handleSubmit}>
        <p className="auth-eyebrow">FOR EXISTING TEAMS</p>
        <h1 className="auth-title">Log in to your workspace</h1>
        <p className="auth-sub">For owners and staff of a restaurant or store already using Cut Grill.</p>

        <div className="field">
          <label htmlFor="login-username">Username</label>
          <input id="login-username" autoComplete="username" required disabled={!STAFF_LOGIN_ENABLED} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your username" />
        </div>
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <input id="login-password" type="password" autoComplete="current-password" required disabled={!STAFF_LOGIN_ENABLED} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>

        {error && <p className="error-text" role="alert">{error}</p>}

        <button className={"btn auth-submit" + (!STAFF_LOGIN_ENABLED ? " staff-login-disabled" : "")} type="submit" disabled={!STAFF_LOGIN_ENABLED || loading} aria-describedby={!STAFF_LOGIN_ENABLED ? "staff-login-notice" : undefined}>
          {loading ? "Logging in..." : "Log in"}
        </button>
        {!STAFF_LOGIN_ENABLED && (
          <p id="staff-login-notice" className="auth-login-notice">Staff login is temporarily unavailable. You can explore the application or request organization setup.</p>
        )}

        <p className="auth-account-link">
          Bringing your business to Cut Grill?<br />
          <Link to="/setup-organization">Set up your organization <span aria-hidden="true">↗</span></Link>
        </p>
        <PricingContact />
      </form>
    </AuthLayout>
  );
}

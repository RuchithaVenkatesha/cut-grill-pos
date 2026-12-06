import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import AuthLayout, { PricingContact } from "../components/AuthLayout";
import "../components/ui.css";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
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
        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-sub">Log in to your Cut Grill workspace.</p>

        <div className="field">
          <label htmlFor="login-username">Username</label>
          <input id="login-username" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your username" />
        </div>
        <div className="field">
          <label htmlFor="login-password">Password</label>
          <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>

        {error && <p className="error-text" role="alert">{error}</p>}

        <button className="btn auth-submit" type="submit" disabled={loading}>
          {loading ? "Logging in..." : "Log in"}
        </button>

        <p className="auth-account-link">
          New here? <Link to="/signup">Create an account</Link>
        </p>
        <PricingContact />
      </form>
    </AuthLayout>
  );
}

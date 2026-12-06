import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import AuthLayout, { PricingContact } from "../components/AuthLayout";
import "../components/ui.css";

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", email: "", fullName: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.username || !form.email || !form.fullName || !form.password) {
      setError("All fields are required.");
      return;
    }
    setLoading(true);
    try {
      await signup({
        username: form.username,
        email: form.email,
        full_name: form.fullName,
        password: form.password,
      });
      navigate("/order");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={handleSubmit}>
        <h1 className="auth-title">Create your account</h1>
        <p className="auth-sub">Set up your Cut Grill workspace.</p>

        <div className="field">
          <label htmlFor="signup-name">Full name</label>
          <input id="signup-name" autoComplete="name" required value={form.fullName} onChange={update("fullName")} placeholder="Jane Owner" />
        </div>
        <div className="field">
          <label htmlFor="signup-username">Username</label>
          <input id="signup-username" autoComplete="username" required value={form.username} onChange={update("username")} placeholder="jane.owner" />
        </div>
        <div className="field">
          <label htmlFor="signup-email">Email</label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={update("email")}
            placeholder="jane@yourbusiness.com"
          />
        </div>
        <div className="field">
          <label htmlFor="signup-password">Password</label>
          <input id="signup-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={form.password} onChange={update("password")} />
        </div>

        {error && <p className="error-text" role="alert">{error}</p>}

        <button className="btn auth-submit" type="submit" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p className="auth-account-link">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
        <PricingContact />
      </form>
    </AuthLayout>
  );
}

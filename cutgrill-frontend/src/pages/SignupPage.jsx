import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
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
    <div className="auth-screen">
      <form className="card auth-card" onSubmit={handleSubmit}>
        <h1 className="auth-title">Start your free trial</h1>
        <p className="auth-sub">7 days, full access. No card needed.</p>

        <div className="field">
          <label>Full name</label>
          <input value={form.fullName} onChange={update("fullName")} placeholder="Jane Owner" />
        </div>
        <div className="field">
          <label>Username</label>
          <input value={form.username} onChange={update("username")} placeholder="jane.owner" />
        </div>
        <div className="field">
          <label>Email</label>
          <input
            type="email"
            value={form.email}
            onChange={update("email")}
            placeholder="jane@yourrestaurant.com"
          />
        </div>
        <div className="field">
          <label>Password</label>
          <input type="password" minLength={8} maxLength={72} required value={form.password} onChange={update("password")} />
        </div>

        {error && <p className="error-text">{error}</p>}

        <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: "100%" }}>
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p className="muted" style={{ marginTop: 16, fontSize: 13 }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}

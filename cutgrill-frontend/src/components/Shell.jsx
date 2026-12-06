import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import "./Shell.css";

const NAV_BY_ROLE = {
  admin: [
    { to: "/order", label: "Take order" },
    { to: "/kitchen", label: "Kitchen" },
    { to: "/admin", label: "Menu & inventory" },
  ],
  manager: [
    { to: "/order", label: "Take order" },
    { to: "/kitchen", label: "Kitchen" },
    { to: "/admin", label: "Menu & inventory" },
  ],
  server: [
    { to: "/order", label: "Take order" },
    { to: "/kitchen", label: "Kitchen" },
  ],
  kitchen: [{ to: "/kitchen", label: "Kitchen" }],
};

export default function Shell({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const links = NAV_BY_ROLE[user?.role] || [];

  return (
    <div className="shell">
      <header className="shell-top">
        <div className="shell-brand">
          <span className="brand-mark">CutGrill</span>
          <span className="brand-role">{user?.role}</span>
        </div>
        <nav className="shell-nav">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) => "shell-link" + (isActive ? " active" : "")}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="shell-user">
          <span>{user?.fullName}</span>
          <button
            className="btn-ghost"
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Log out
          </button>
        </div>
      </header>
      <main className="shell-body">{children}</main>
    </div>
  );
}

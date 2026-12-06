import { createContext, useContext, useState, useCallback, useEffect } from "react";
import { api, accessToken, setAccessToken } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("cutgrill_user") || "null");
      return raw?.userId && raw?.role && accessToken() ? raw : null;
    } catch { return null; }
  });

  const persist = useCallback((token, userInfo) => {
    setAccessToken(token);
    try { localStorage.setItem("cutgrill_user", JSON.stringify(userInfo)); } catch { /* Session remains in memory. */ }
    setUser(userInfo);
  }, []);

  const login = useCallback(
    async (username, password) => {
      const res = await api.login({ username, password });
      const userInfo = { userId: res.user_id, fullName: res.full_name, role: res.role };
      persist(res.access_token, userInfo);
      return userInfo;
    },
    [persist]
  );

  const signup = useCallback(
    async (payload) => {
      const res = await api.signup(payload);
      const userInfo = { userId: res.user_id, fullName: res.full_name, role: res.role };
      persist(res.access_token, userInfo);
      return userInfo;
    },
    [persist]
  );

  const logout = useCallback(() => {
    setAccessToken(null);
    try { localStorage.removeItem("cutgrill_user"); } catch { /* Storage may be restricted. */ }
    setUser(null);
  }, []);

  useEffect(() => {
    window.addEventListener("cutgrill:logout", logout);
    return () => window.removeEventListener("cutgrill:logout", logout);
  }, [logout]);

  return (
    <AuthContext.Provider value={{ user, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import LoginPage from "./pages/LoginPage";
import OrganizationSetupPage from "./pages/OrganizationSetupPage";
import OrderScreen from "./pages/OrderScreen";
import KitchenDisplay from "./pages/KitchenDisplay";
import AdminDashboard from "./pages/AdminDashboard";
import Storefront from "./pages/Storefront";
import ExplorePage from "./pages/ExplorePage";
import DemoPage from "./pages/DemoPage";

function Protected({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/order" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/shop" element={<Storefront />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/setup-organization" element={<OrganizationSetupPage />} />
      <Route path="/signup" element={<Navigate to="/setup-organization" replace />} />
      <Route path="/explore/:business" element={<ExplorePage />} />
      <Route path="/explore/:business/demo" element={<DemoPage />} />
      <Route
        path="/order"
        element={
          <Protected>
            <OrderScreen />
          </Protected>
        }
      />
      <Route
        path="/kitchen"
        element={
          <Protected>
            <KitchenDisplay />
          </Protected>
        }
      />
      <Route
        path="/admin"
        element={
          <Protected roles={["admin", "manager"]}>
            <AdminDashboard />
          </Protected>
        }
      />
      <Route path="*" element={<Navigate to="/order" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

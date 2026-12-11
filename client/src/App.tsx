import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireRole } from "./auth/RequireRole";
import { CataloguePage } from "./pages/CataloguePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { QuotationPage } from "./pages/QuotationPage";
import { ScanPage } from "./pages/ScanPage";
import { AdminLoginPage } from "./pages/admin/AdminLoginPage";
import { AdminProductsPage } from "./pages/admin/AdminProductsPage";
import { AdminQuotationsPage } from "./pages/admin/AdminQuotationsPage";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <header className="sticky top-0 z-10 border-b border-neutral-200 bg-white">
          <nav className="mx-auto flex max-w-6xl items-center justify-between p-4">
            <Link to="/" className="text-lg font-bold tracking-tight">
              reelkix
            </Link>
            <Link
              to="/scan"
              className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white"
            >
              Scan Item
            </Link>
          </nav>
        </header>
        <main className="min-h-screen">
          <Routes>
            <Route path="/" element={<CataloguePage />} />
            <Route path="/scan" element={<ScanPage />} />
            <Route path="/products/:id" element={<ProductDetailPage />} />
            <Route path="/q/:code" element={<QuotationPage />} />

            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin"
              element={
                <RequireRole roles={["admin", "super_admin"]}>
                  <Navigate to="/admin/quotations" replace />
                </RequireRole>
              }
            />
            <Route
              path="/admin/quotations"
              element={
                <RequireRole roles={["admin", "super_admin"]}>
                  <AdminQuotationsPage />
                </RequireRole>
              }
            />
            <Route
              path="/admin/products"
              element={
                <RequireRole roles={["admin", "super_admin"]}>
                  <AdminProductsPage />
                </RequireRole>
              }
            />
            <Route
              path="/admin/users"
              element={
                <RequireRole roles={["super_admin"]}>
                  <AdminUsersPage />
                </RequireRole>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </AuthProvider>
    </BrowserRouter>
  );
}

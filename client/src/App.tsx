import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireRole } from "./auth/RequireRole";
import { PublicFooter } from "./components/PublicFooter";
import { SocialIcon } from "./components/SocialIcon";
import { SOCIAL_LINKS } from "./lib/social";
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
          <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 p-4">
            <Link
              to="/"
              className="inline-flex items-baseline text-2xl font-bold tracking-tight text-neutral-900"
              aria-label="reelkix home"
            >
              <span>reelkix</span>
              <span
                aria-hidden="true"
                className="ml-1 inline-block h-2.5 w-2.5 -translate-y-3 rounded-full bg-red-600"
              />
            </Link>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-neutral-600 sm:gap-2">
                {SOCIAL_LINKS.map((social) => (
                  <a
                    key={social.id}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className="rounded-lg p-1.5 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
                  >
                    <SocialIcon id={social.id} className="h-5 w-5" />
                  </a>
                ))}
              </div>
              <Link
                to="/scan"
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M14.5 4h-5L8 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-4l-1.5-2z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
                Scan Item
              </Link>
            </div>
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
        <PublicFooter />
      </AuthProvider>
    </BrowserRouter>
  );
}

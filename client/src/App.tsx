import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { CataloguePage } from "./pages/CataloguePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { QuotationPage } from "./pages/QuotationPage";
import { ScanPage } from "./pages/ScanPage";

export function App() {
  return (
    <BrowserRouter>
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
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

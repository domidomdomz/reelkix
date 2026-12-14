import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PublicFooter } from "./PublicFooter";

function renderAt(path: string) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <PublicFooter />
    </MemoryRouter>,
  );
}

describe("PublicFooter", () => {
  it("renders links to About, Contact, Privacy, and Developers on public routes", () => {
    const html = renderAt("/");
    expect(html).toContain("<footer");
    expect(html).toContain('href="/about"');
    expect(html).toContain('href="/contact"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/developers"');
  });

  it("renders on non-admin public routes such as /scan and /q/:code", () => {
    expect(renderAt("/scan")).toContain("<footer");
    expect(renderAt("/q/RKX-20261214-ABCD")).toContain("<footer");
  });

  it("hides the footer on /admin and /admin/* routes", () => {
    expect(renderAt("/admin")).toBe("");
    expect(renderAt("/admin/login")).toBe("");
    expect(renderAt("/admin/quotations")).toBe("");
    expect(renderAt("/admin/products")).toBe("");
  });
});

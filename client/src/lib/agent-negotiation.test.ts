import { describe, expect, it } from "vitest";
import {
  isKnownAppRoute,
  negotiateContentType,
  renderHomepageMarkdown,
  renderNotFoundHtml,
  renderNotFoundMarkdown,
} from "./agent-negotiation";

describe("negotiateContentType", () => {
  it("defaults to text/html when Accept header is missing or blank", () => {
    expect(negotiateContentType(undefined)).toBe("text/html");
    expect(negotiateContentType(null)).toBe("text/html");
    expect(negotiateContentType("")).toBe("text/html");
    expect(negotiateContentType("   ")).toBe("text/html");
  });

  it("selects text/markdown when explicitly requested", () => {
    expect(negotiateContentType("text/markdown")).toBe("text/markdown");
    expect(negotiateContentType("text/markdown; charset=utf-8")).toBe(
      "text/markdown",
    );
  });

  it("selects text/html for standard browser Accept headers", () => {
    expect(
      negotiateContentType(
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      ),
    ).toBe("text/html");
  });

  it("respects q-values when choosing between markdown and html", () => {
    expect(
      negotiateContentType("text/html;q=0.8, text/markdown;q=0.9"),
    ).toBe("text/markdown");
    expect(
      negotiateContentType("text/markdown;q=0.5, text/html;q=0.9"),
    ).toBe("text/html");
  });

  it("excludes media types with q=0", () => {
    expect(negotiateContentType("text/markdown;q=0, text/html;q=1")).toBe(
      "text/html",
    );
    expect(negotiateContentType("text/html;q=0, text/markdown;q=1")).toBe(
      "text/markdown",
    );
    expect(negotiateContentType("text/html;q=0, text/markdown;q=0")).toBeNull();
  });

  it("prefers text/markdown on equal q=1 exact ties", () => {
    expect(negotiateContentType("text/html, text/markdown")).toBe(
      "text/markdown",
    );
    expect(negotiateContentType("text/markdown, text/html")).toBe(
      "text/markdown",
    );
  });

  it("breaks non-1 equal q-value exact ties by header order", () => {
    expect(
      negotiateContentType("text/html;q=0.8, text/markdown;q=0.8"),
    ).toBe("text/html");
    expect(
      negotiateContentType("text/markdown;q=0.8, text/html;q=0.8"),
    ).toBe("text/markdown");
  });

  it("defaults to text/html when only wildcards match", () => {
    expect(negotiateContentType("*/*")).toBe("text/html");
    expect(negotiateContentType("text/*")).toBe("text/html");
  });

  it("prefers exact match over wildcard at equal q-value", () => {
    expect(negotiateContentType("text/markdown, */*")).toBe("text/markdown");
    expect(negotiateContentType("*/*, text/markdown")).toBe("text/markdown");
  });

  it("returns null (406 Not Acceptable) when no supported type is acceptable", () => {
    expect(negotiateContentType("application/json")).toBeNull();
    expect(negotiateContentType("image/png, application/pdf")).toBeNull();
    expect(negotiateContentType("invalid-header")).toBeNull();
  });
});

describe("isKnownAppRoute", () => {
  it("allows known static SPA and discovery routes", () => {
    expect(isKnownAppRoute("/")).toBe(true);
    expect(isKnownAppRoute("/scan")).toBe(true);
    expect(isKnownAppRoute("/scan/")).toBe(true);
    expect(isKnownAppRoute("/admin")).toBe(true);
    expect(isKnownAppRoute("/admin/login")).toBe(true);
    expect(isKnownAppRoute("/admin/quotations")).toBe(true);
    expect(isKnownAppRoute("/admin/products")).toBe(true);
    expect(isKnownAppRoute("/admin/users")).toBe(true);
    expect(isKnownAppRoute("/openapi.json")).toBe(true);
    expect(isKnownAppRoute("/llms.txt")).toBe(true);
  });

  it("allows dynamic product and quotation routes", () => {
    expect(isKnownAppRoute("/products/abc-123")).toBe(true);
    expect(isKnownAppRoute("/q/RKX-20260101-ABCD")).toBe(true);
    expect(isKnownAppRoute("/q/RKX-20260101-ABCD?ref=ig")).toBe(true);
  });

  it("allows API, assets, developers, trust pages, and .well-known prefixes", () => {
    expect(isKnownAppRoute("/developers")).toBe(true);
    expect(isKnownAppRoute("/developers/")).toBe(true);
    expect(isKnownAppRoute("/about")).toBe(true);
    expect(isKnownAppRoute("/contact")).toBe(true);
    expect(isKnownAppRoute("/privacy")).toBe(true);
    expect(isKnownAppRoute("/api/health")).toBe(true);
    expect(isKnownAppRoute("/assets/index-123.js")).toBe(true);
    expect(isKnownAppRoute("/.well-known/api-catalog")).toBe(true);
  });

  it("rejects unknown paths", () => {
    expect(isKnownAppRoute("/does-not-exist")).toBe(false);
    expect(isKnownAppRoute("/products/abc/extra")).toBe(false);
    expect(isKnownAppRoute("/q/")).toBe(false);
    expect(isKnownAppRoute("/admin/unknown")).toBe(false);
  });
});

describe("markdown and 404 renderers", () => {
  it("renders informative homepage markdown with discovery links", () => {
    const md = renderHomepageMarkdown();
    expect(md).toContain("# reelkix");
    expect(md).toContain("/openapi.json");
    expect(md).toContain("/llms.txt");
    expect(md).toContain("/scan");
  });

  it("renders informative 404 markdown with >=20 chars and discovery links", () => {
    const md = renderNotFoundMarkdown("/does-not-exist");
    expect(md.length).toBeGreaterThanOrEqual(20);
    expect(md).toContain("/does-not-exist");
    expect(md).toContain("/llms.txt");
    expect(md).toContain("/openapi.json");
  });

  it("escapes HTML in 404 HTML output", () => {
    const html = renderNotFoundHtml('/<script>alert("x")</script>');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

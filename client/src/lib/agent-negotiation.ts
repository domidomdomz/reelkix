export type SupportedContentType = "text/markdown" | "text/html";

interface ParsedRange {
  type: string;
  subtype: string;
  q: number;
  order: number;
}

const SUPPORTED_TYPES: readonly SupportedContentType[] = [
  "text/markdown",
  "text/html",
];

function parseAcceptHeader(acceptHeader: string): ParsedRange[] {
  const ranges: ParsedRange[] = [];
  const parts = acceptHeader.split(",");

  for (let i = 0; i < parts.length; i++) {
    const rawPart = parts[i]?.trim();
    if (!rawPart) continue;

    const segments = rawPart.split(";").map((s) => s.trim());
    const mediaType = segments[0]?.toLowerCase();
    if (!mediaType) continue;

    const slashIndex = mediaType.indexOf("/");
    if (slashIndex <= 0 || slashIndex === mediaType.length - 1) continue;

    const type = mediaType.slice(0, slashIndex).trim();
    const subtype = mediaType.slice(slashIndex + 1).trim();
    if (!type || !subtype) continue;

    let q = 1;
    let validQ = true;
    for (let j = 1; j < segments.length; j++) {
      const param = segments[j];
      if (!param) continue;
      const eqIndex = param.indexOf("=");
      if (eqIndex <= 0) continue;
      const key = param.slice(0, eqIndex).trim().toLowerCase();
      if (key === "q") {
        const valStr = param.slice(eqIndex + 1).trim();
        const parsed = Number(valStr);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
          validQ = false;
        } else {
          q = parsed;
        }
        break;
      }
    }

    if (!validQ) continue;

    ranges.push({ type, subtype, q, order: i });
  }

  return ranges;
}

function getSpecificity(
  range: ParsedRange,
  targetType: string,
  targetSubtype: string,
): number {
  if (range.type === targetType && range.subtype === targetSubtype) return 3;
  if (range.type === targetType && range.subtype === "*") return 2;
  if (range.type === "*" && range.subtype === "*") return 1;
  return 0;
}

interface MatchResult {
  contentType: SupportedContentType;
  q: number;
  specificity: number;
  order: number;
}

/**
 * Negotiates between `text/markdown` and `text/html` based on the HTTP `Accept` header.
 * Returns `null` when neither supported type is acceptable (caller should respond 406).
 */
export function negotiateContentType(
  acceptHeader: string | null | undefined,
): SupportedContentType | null {
  if (!acceptHeader || !acceptHeader.trim()) {
    return "text/html";
  }

  const ranges = parseAcceptHeader(acceptHeader);
  if (ranges.length === 0) {
    return null;
  }

  const matches: MatchResult[] = [];

  for (const contentType of SUPPORTED_TYPES) {
    const [targetType, targetSubtype] = contentType.split("/") as [
      string,
      string,
    ];
    let bestRange: ParsedRange | null = null;
    let bestSpecificity = 0;

    for (const range of ranges) {
      const specificity = getSpecificity(range, targetType, targetSubtype);
      if (specificity === 0) continue;

      if (
        specificity > bestSpecificity ||
        (specificity === bestSpecificity &&
          bestRange !== null &&
          range.q > bestRange.q)
      ) {
        bestSpecificity = specificity;
        bestRange = range;
      }
    }

    if (bestRange && bestRange.q > 0) {
      matches.push({
        contentType,
        q: bestRange.q,
        specificity: bestSpecificity,
        order: bestRange.order,
      });
    }
  }

  if (matches.length === 0) {
    return null;
  }

  if (matches.length === 1) {
    return matches[0]!.contentType;
  }

  const [md, html] =
    matches[0]!.contentType === "text/markdown"
      ? [matches[0]!, matches[1]!]
      : [matches[1]!, matches[0]!];

  // Higher q-value always wins
  if (md.q !== html.q) {
    return md.q > html.q ? "text/markdown" : "text/html";
  }

  // Higher specificity wins (e.g. text/markdown vs */*)
  if (md.specificity !== html.specificity) {
    return md.specificity > html.specificity ? "text/markdown" : "text/html";
  }

  // Both matched the same wildcard (e.g. */* or text/*) -> default to text/html
  if (md.specificity < 3) {
    return "text/html";
  }

  // Equal q=1 exact ties prefer text/markdown per acceptmarkdown.com
  if (md.q === 1) {
    return "text/markdown";
  }

  // Otherwise break ties by header order
  return md.order <= html.order ? "text/markdown" : "text/html";
}

const EXACT_APP_ROUTES = new Set<string>([
  "/",
  "/scan",
  "/developers",
  "/about",
  "/contact",
  "/privacy",
  "/admin",
  "/admin/login",
  "/admin/quotations",
  "/admin/products",
  "/admin/users",
  "/openapi.json",
  "/llms.txt",
  "/robots.txt",
  "/sitemap.xml",
  "/favicon.ico",
  "/favicon.svg",
  "/favicon.png",
  "/manifest.webmanifest",
]);

const KNOWN_PREFIXES = ["/api/", "/assets/", "/.well-known/"];

const DYNAMIC_ROUTE_PATTERNS = [/^\/products\/[^/]+$/, /^\/q\/[^/]+$/];

/**
 * Returns true if `pathname` is a known SPA route, API route, or static asset path.
 * Unknown paths should return a real HTTP 404.
 */
export function isKnownAppRoute(pathname: string): boolean {
  const cleanPath = pathname.split(/[?#]/, 1)[0] ?? "";
  if (!cleanPath.startsWith("/")) return false;

  if (cleanPath === "/api") return true;

  for (const prefix of KNOWN_PREFIXES) {
    if (cleanPath.startsWith(prefix)) return true;
  }

  const normalized =
    cleanPath.length > 1 && cleanPath.endsWith("/")
      ? cleanPath.slice(0, -1)
      : cleanPath;

  if (EXACT_APP_ROUTES.has(normalized)) return true;

  return DYNAMIC_ROUTE_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function renderHomepageMarkdown(): string {
  return `# reelkix — Sneaker & Apparel Catalogue and AI Vision Quotations

reelkix is a mobile-friendly sneaker and apparel shop web application. Customers can browse the public catalogue or upload a photo of an item to identify it via AI Vision and receive a shareable quotation with a unique \`RKX-\` code and QR code.

## Key Features

- **Browse Catalogue** (\`/\`): Search and filter sneakers and apparel by category, subcategory, condition, brand, and price.
- **AI Vision Scan** (\`/scan\`): Upload or capture a photo to match against the reelkix catalogue and generate an instant quotation.
- **Shareable Quotations** (\`/q/:code\`): View any quotation by its unique \`RKX-\` code and QR code, or request a manual quote for unmatched items.

## Public API & Discovery

- OpenAPI 3.1 Specification: [\`/openapi.json\`](/openapi.json)
- LLM Summary: [\`/llms.txt\`](/llms.txt)
- API Catalog: [\`/.well-known/api-catalog\`](/.well-known/api-catalog)
- Health Check: \`GET /api/health\`
- Products Catalogue: \`GET /api/products\`
`;
}

export function renderNotFoundMarkdown(pathname: string): string {
  return `# 404 Not Found

The requested path \`${pathname}\` does not exist on reelkix.

## Useful Links

- Homepage & Catalogue: [\`/\`](/)
- AI Vision Scan: [\`/scan\`](/scan)
- LLM Summary: [\`/llms.txt\`](/llms.txt)
- OpenAPI Specification: [\`/openapi.json\`](/openapi.json)
`;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderNotFoundHtml(pathname: string): string {
  const safePath = escapeHtml(pathname);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>404 Not Found — reelkix</title>
  </head>
  <body>
    <main>
      <h1>404 Not Found</h1>
      <p>The requested path <code>${safePath}</code> does not exist on reelkix.</p>
      <ul>
        <li><a href="/">Browse Catalogue</a></li>
        <li><a href="/scan">AI Vision Scan</a></li>
        <li><a href="/llms.txt">llms.txt</a></li>
        <li><a href="/openapi.json">OpenAPI Specification</a></li>
      </ul>
    </main>
  </body>
</html>
`;
}

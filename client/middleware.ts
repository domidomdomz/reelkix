import {
  isKnownAppRoute,
  negotiateContentType,
  renderHomepageMarkdown,
  renderNotFoundHtml,
  renderNotFoundMarkdown,
} from "./src/lib/agent-negotiation.js";

function handleRequest(request: Request): Response | undefined {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return undefined;
  }

  const url = new URL(request.url);
  const { pathname } = url;
  const acceptHeader = request.headers.get("accept");

  if (pathname === "/") {
    const negotiated = negotiateContentType(acceptHeader);

    if (negotiated === null) {
      return new Response(
        "Not Acceptable. Supported media types: text/markdown, text/html.\n",
        {
          status: 406,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            Vary: "Accept",
          },
        },
      );
    }

    if (negotiated === "text/markdown") {
      return new Response(
        request.method === "HEAD" ? null : renderHomepageMarkdown(),
        {
          status: 200,
          headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            Vary: "Accept",
          },
        },
      );
    }

    return undefined;
  }

  if (!isKnownAppRoute(pathname)) {
    const negotiated = negotiateContentType(acceptHeader);

    if (negotiated === "text/markdown") {
      return new Response(
        request.method === "HEAD" ? null : renderNotFoundMarkdown(pathname),
        {
          status: 404,
          headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            Vary: "Accept",
          },
        },
      );
    }

    return new Response(
      request.method === "HEAD" ? null : renderNotFoundHtml(pathname),
      {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          Vary: "Accept",
        },
      },
    );
  }

  return undefined;
}

/**
 * Routing Middleware entry point. Fails open: if negotiation logic throws for
 * any reason, the request falls through to the SPA rewrite instead of surfacing
 * a MIDDLEWARE_INVOCATION_FAILED 500 to visitors.
 */
export default function middleware(request: Request): Response | undefined {
  try {
    return handleRequest(request);
  } catch (error) {
    console.error("client middleware failed; passing request through", error);
    return undefined;
  }
}

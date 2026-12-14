import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const STATIC_HTML_PAGES = new Set(["/about", "/contact", "/privacy", "/developers"]);

function staticHtmlPagesPlugin(): Plugin {
  return {
    name: "reelkix-static-html-pages",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url ?? "";
        const [pathname, query] = url.split("?", 2);
        const normalized =
          pathname && pathname.length > 1 && pathname.endsWith("/")
            ? pathname.slice(0, -1)
            : pathname;
        if (normalized && STATIC_HTML_PAGES.has(normalized)) {
          req.url = `${normalized}/index.html${query ? `?${query}` : ""}`;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), staticHtmlPagesPlugin()],
  server: {
    proxy: {
      "/api": "http://localhost:3000",
      "/uploads": "http://localhost:3000",
    },
  },
});

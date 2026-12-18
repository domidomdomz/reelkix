import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScanOverlay } from "./ScanOverlay";

describe("ScanOverlay", () => {
  it("renders brackets, beam, ring, mark, and status region hooks", () => {
    const html = renderToStaticMarkup(
      <ScanOverlay progress={0.45} reducedMotion={false} />,
    );
    expect(html).toContain('data-testid="scan-overlay"');
    expect(html).toContain('data-testid="scan-bracket"');
    expect(html).toContain('data-testid="scan-beam"');
    expect(html).toContain('data-testid="scan-ring"');
    expect(html).toMatch(/src="[^"]*reelkix-mark[^"]*"/);
    expect(html).toContain('aria-hidden="true"');
  });

  it("exposes progress on the ring for assistive tech when animated", () => {
    const html = renderToStaticMarkup(
      <ScanOverlay progress={0.9} reducedMotion={false} />,
    );
    expect(html).toContain('aria-valuenow="90"');
    expect(html).toContain('role="progressbar"');
  });

  it("hides the moving beam under reduced motion", () => {
    const html = renderToStaticMarkup(<ScanOverlay progress={0.5} reducedMotion />);
    expect(html).toContain('data-reduced-motion="true"');
    expect(html).not.toContain('data-testid="scan-beam"');
    expect(html).not.toContain("scan-beam-animate");
    expect(html).not.toContain("scan-mark-radiate");
  });
});

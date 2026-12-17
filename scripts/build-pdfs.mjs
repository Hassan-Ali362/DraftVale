// Renders the submission notes (Markdown) to PDF with the project's own tools:
// `marked` for Markdown → HTML and Playwright's Chromium for HTML → PDF.
// Usage: npm run docs:pdf
import { readFile } from "node:fs/promises";
import path from "node:path";
import { marked } from "marked";
import { chromium } from "@playwright/test";

const DOCS = [
  { src: "ARCHITECTURE.md", out: "ARCHITECTURE.pdf" },
  { src: "AI_WORKFLOW.md", out: "AI_WORKFLOW.pdf" },
];

const css = `
  @page { size: A4; margin: 18mm 17mm 20mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif; color: #151e32; font-size: 10.5pt; line-height: 1.55; }
  h1 { font-size: 22pt; letter-spacing: -0.02em; margin: 0 0 4pt; }
  h2 { font-size: 14pt; margin: 18pt 0 6pt; padding-top: 8pt; border-top: 1px solid #e2e6ed; break-after: avoid; }
  h3 { font-size: 11.5pt; margin: 12pt 0 4pt; break-after: avoid; }
  p, li { color: #313c52; }
  p { margin: 0 0 7pt; }
  ul, ol { margin: 0 0 8pt; padding-left: 16pt; }
  li { margin: 2pt 0; }
  a { color: #3157df; text-decoration: none; }
  strong { color: #151e32; }
  code { font-family: Consolas, "Cascadia Mono", monospace; font-size: 9pt; background: #f1f4f9; border-radius: 3px; padding: 0.5pt 3pt; }
  pre { background: #f6f8fb; border: 1px solid #e2e6ed; border-radius: 6px; padding: 8pt 10pt; overflow: hidden; white-space: pre-wrap; break-inside: avoid; }
  pre code { background: none; padding: 0; font-size: 8.5pt; line-height: 1.45; }
  table { width: 100%; border-collapse: collapse; margin: 4pt 0 10pt; font-size: 9.5pt; break-inside: auto; }
  tr { break-inside: avoid; }
  th, td { border: 1px solid #e2e6ed; padding: 4pt 6pt; text-align: left; vertical-align: top; }
  th { background: #f6f8fb; color: #151e32; font-weight: 600; }
  blockquote { margin: 0 0 8pt; padding-left: 10pt; border-left: 3px solid #eaf0ff; color: #59657a; }
  hr { border: none; border-top: 1px solid #e2e6ed; margin: 12pt 0; }
  .meta { color: #59657a; font-size: 9pt; margin-bottom: 14pt; }
`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const { src, out } of DOCS) {
    const md = await readFile(path.resolve(src), "utf8");
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head>
      <body><div class="meta">DraftVale — submission note (${src})</div>${await marked.parse(md)}</body></html>`;
    await page.setContent(html, { waitUntil: "load" });
    await page.pdf({
      path: path.resolve(out),
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate:
        '<div style="width:100%;font-size:8px;color:#8a94a6;text-align:center;font-family:Segoe UI,Arial,sans-serif">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
      margin: { top: "18mm", bottom: "20mm", left: "17mm", right: "17mm" },
    });
    console.log(`wrote ${out}`);
  }
} finally {
  await browser.close();
}

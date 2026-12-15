import { test, expect, type Browser } from "@playwright/test";
import path from "node:path";
import { createTestUser, deleteTestUser, signIn, sweepStaleTestUsers, waitForSaved, type TestUser } from "./helpers";

const shots = (name: string) => path.join("docs", "screenshots", `${name}.png`);

let owner: TestUser;
let collaborator: TestUser;

test.beforeAll(async () => {
  await sweepStaleTestUsers();
  owner = await createTestUser("Owner");
  collaborator = await createTestUser("Collab");
});

test.afterAll(async () => {
  await deleteTestUser(owner);
  await deleteTestUser(collaborator);
});

async function newPage(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  return context.newPage();
}

test("signed-out users are redirected and the API rejects them", async ({ page, request }) => {
  await page.goto("/documents");
  await expect(page).toHaveURL(/\/login\?next=%2Fdocuments/);
  await page.screenshot({ path: shots("01-login"), animations: "disabled" });
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.screenshot({ path: shots("01b-signup"), animations: "disabled" });

  const res = await request.get("/api/documents");
  expect(res.status()).toBe(401);
});

test("create, rename, format, persist, share, permissions and revoke", async ({ browser }) => {
  test.setTimeout(240_000);
  // 1. User A logs in
  const a = await newPage(browser);
  await signIn(a, owner);

  // 2. A creates a document
  await a.getByRole("button", { name: "New document" }).first().click();
  await expect(a).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
  const docUrl = a.url();
  const docId = docUrl.split("/").pop()!;

  // 3. A renames it
  const title = a.getByLabel("Document title");
  await title.fill("Quarterly planning notes");
  await waitForSaved(a);

  // 4. A formats the content: heading, bold, list
  const body = a.locator(".dv-prose");
  await body.click();
  await a.getByRole("button", { name: /Text style/ }).click();
  await a.getByRole("menuitemradio", { name: /Heading 1/ }).click();
  await a.keyboard.type("Goals for Q3");
  await a.keyboard.press("Enter");
  await a.keyboard.type("We will ship ");
  await a.getByRole("button", { name: "Bold" }).click();
  await a.keyboard.type("three features");
  await a.getByRole("button", { name: "Bold" }).click();
  await a.keyboard.type(" this quarter.");
  await a.keyboard.press("Enter");
  await a.getByRole("button", { name: "Bulleted list" }).click();
  await a.keyboard.type("Sharing");
  await a.keyboard.press("Enter");
  await a.keyboard.type("Import");
  await a.getByRole("button", { name: "Underline" }).click();
  await a.keyboard.type(" (md + txt)");
  await waitForSaved(a);
  await a.screenshot({ path: shots("03-editor"), animations: "disabled" });

  // 5–6. Refresh: formatting and content survive
  await a.reload();
  await expect(a.getByLabel("Document title")).toHaveValue("Quarterly planning notes");
  await expect(a.locator(".dv-prose h1")).toHaveText("Goals for Q3");
  await expect(a.locator(".dv-prose strong")).toHaveText("three features");
  await expect(a.locator(".dv-prose ul li")).toHaveCount(2);
  await expect(a.locator(".dv-prose u")).toHaveText(" (md + txt)");

  // 7. A shares with B as a viewer
  await a.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = a.getByRole("dialog");
  await dialog.getByLabel("Email address").fill(collaborator.email);
  await dialog.getByLabel("Permission for new person").click();
  await a.getByRole("option", { name: "Can view" }).click();
  await dialog.getByRole("button", { name: "Invite" }).click();
  await expect(dialog.getByText(collaborator.email)).toBeVisible();
  await a.screenshot({ path: shots("04-share-dialog"), animations: "disabled" });
  await a.keyboard.press("Escape");

  // Sharing with an unknown email is rejected with a clear message
  await a.getByRole("button", { name: "Share", exact: true }).click();
  await dialog.getByLabel("Email address").fill("nobody-here@example.com");
  await dialog.getByRole("button", { name: "Invite" }).click();
  await expect(dialog.getByRole("alert")).toContainText("No DraftVale account");
  await a.keyboard.press("Escape");

  // 8–10. B logs in, sees it under Shared with me, and can only read it
  const b = await newPage(browser);
  await signIn(b, collaborator);
  await b.goto("/documents?view=shared");
  const sharedList = b.getByRole("region", { name: "Shared with me" });
  const sharedLink = sharedList.getByRole("link", { name: "Quarterly planning notes" });
  await expect(sharedLink).toBeVisible();
  // `has` is evaluated inside each list item, so it names the link alone.
  const sharedRow = sharedList
    .getByRole("listitem")
    .filter({ has: b.getByRole("link", { name: "Quarterly planning notes" }) });
  await expect(sharedRow.getByText("Can view", { exact: true })).toBeVisible();
  await b.screenshot({ path: shots("05-shared-with-me"), animations: "disabled" });
  await sharedLink.click();
  await expect(b.locator(".dv-prose h1")).toHaveText("Goals for Q3");
  await expect(b.locator(".dv-prose")).toHaveAttribute("contenteditable", "false");
  await expect(b.getByText(/View only/)).toBeVisible();
  await expect(b.getByLabel("Document title")).toHaveCount(0);
  await expect(b.getByRole("button", { name: "Share", exact: true })).toHaveCount(0);
  await b.screenshot({ path: shots("06-viewer"), animations: "disabled" });
  // Interacting with a read-only document never triggers a save attempt.
  await b.locator(".dv-prose h1").click();
  await b.keyboard.type("x");
  await b.waitForTimeout(1500);
  await expect(b.getByText(/no longer have permission|Not saved/)).toHaveCount(0);

  // Viewer write attempts are rejected by the server, regardless of the UI
  const viewerPatch = await b.evaluate(async (id) => {
    const r = await fetch(`/api/documents/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "hijacked", baseVersion: 1 }),
    });
    return r.status;
  }, docId);
  expect(viewerPatch).toBe(403);
  const viewerShare = await b.evaluate(async (id) => {
    const r = await fetch(`/api/documents/${id}/shares`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "someone@example.com", permission: "editor" }),
    });
    return r.status;
  }, docId);
  expect(viewerShare).toBe(403);

  // 11. A upgrades B to editor; B edits
  await a.getByRole("button", { name: "Share", exact: true }).click();
  await dialog.getByLabel(`Permission for ${collaborator.name}`).click();
  await a.getByRole("option", { name: "Can edit" }).click();
  await expect(dialog.getByLabel(`Permission for ${collaborator.name}`)).toContainText("Can edit");
  await a.keyboard.press("Escape");

  await b.reload();
  await expect(b.locator(".dv-prose")).toHaveAttribute("contenteditable", "true");
  await b.locator(".dv-prose p").last().click();
  await b.keyboard.press("End");
  await b.keyboard.press("Enter");
  await b.keyboard.type("Added by the collaborator.");
  await waitForSaved(b);
  // Editors still cannot manage sharing
  await expect(b.getByRole("button", { name: "Share", exact: true })).toHaveCount(0);

  await a.reload();
  await expect(a.locator(".dv-prose")).toContainText("Added by the collaborator.");

  // 12–13. A revokes access; B can no longer open it or call the API
  await a.getByRole("button", { name: "Share", exact: true }).click();
  await dialog.getByRole("button", { name: `Remove access for ${collaborator.name}` }).click();
  await expect(dialog.getByText("Only you can see this document.")).toBeVisible();
  await a.keyboard.press("Escape");

  await b.goto(docUrl);
  await expect(b.getByRole("heading", { name: "This document isn't available" })).toBeVisible();
  const afterRevoke = await b.evaluate(async (id) => (await fetch(`/api/documents/${id}`)).status, docId);
  expect(afterRevoke).toBe(404);
  await b.goto("/documents?view=shared");
  await expect(b.getByText("Nothing has been shared with you yet")).toBeVisible();

  // Dashboard distinguishes owned documents
  await a.goto("/documents");
  await expect(a.getByRole("link", { name: "Quarterly planning notes" }).first()).toBeVisible();
  await a.screenshot({ path: shots("02-dashboard"), animations: "disabled" });
});

test("import a markdown file and reject unsupported files", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(m.text());
  });
  await signIn(page, owner);
  await page.getByRole("button", { name: "Import", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Markdown (.md) or plain text (.txt), up to 1 MB")).toBeVisible();
  await page.screenshot({ path: shots("07-import-dialog"), animations: "disabled" });

  const input = dialog.locator('input[type="file"]');
  await input.setInputFiles({ name: "slides.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
  await expect(dialog.getByRole("alert")).toContainText("isn't supported");

  await input.setInputFiles({
    name: "launch_brief.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("# Launch brief\n\nThe **beta** ships *Monday*.\n\n1. Draft\n2. Review\n"),
  });
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
  await expect(page.getByLabel("Document title")).toHaveValue("launch brief");
  await expect(page.locator(".dv-prose h1")).toHaveText("Launch brief");
  await expect(page.locator(".dv-prose strong")).toHaveText("beta");
  await expect(page.locator(".dv-prose ol li")).toHaveCount(2);

  // Imported content is editable and persists
  await page.locator(".dv-prose ol li").last().click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Ship");
  await waitForSaved(page);
  await page.reload();
  await expect(page.locator(".dv-prose ol li")).toHaveCount(3);
  await page.screenshot({ path: shots("08-imported"), animations: "disabled" });
  expect(errors, "no console or runtime errors").toEqual([]);
});

test("responsive layouts", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await signIn(page, owner);
  await expect(page.getByRole("heading", { name: "Documents" })).toBeVisible();
  await page.screenshot({ path: shots("09-mobile-dashboard"), animations: "disabled" });

  // Search opens under the header on phones and filters the list
  await page.getByRole("button", { name: "Search documents" }).click();
  const search = page.getByRole("searchbox", { name: "Search documents" });
  await expect(search).toBeVisible();
  await search.fill("launch");
  const list = page.getByRole("region", { name: "All documents" });
  await expect(list.getByRole("link", { name: "launch brief" })).toBeVisible();
  await expect(list.getByRole("link", { name: "Quarterly planning notes" })).toHaveCount(0);
  await page.screenshot({ path: shots("10-mobile-search"), animations: "disabled" });

  await list.getByRole("link", { name: "launch brief" }).click();
  await expect(page.locator(".dv-prose h1")).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: shots("11-mobile-editor"), animations: "disabled" });
  await context.close();

  // Every target width: no horizontal overflow on the dashboard or in the editor
  const wide = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors: string[] = [];
  wide.on("pageerror", (e) => errors.push(e.message));
  wide.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(m.text());
  });
  await signIn(wide, owner);
  const docHref = await wide
    .getByRole("region", { name: "All documents" })
    .getByRole("link", { name: "launch brief" })
    .getAttribute("href");
  for (const width of [1440, 1280, 1024, 768, 390, 375]) {
    await wide.setViewportSize({ width, height: width < 600 ? 812 : 900 });
    for (const url of ["/documents", docHref!]) {
      await wide.goto(url);
      await expect(wide.locator(url === "/documents" ? "h1" : ".dv-prose"), `${url} at ${width}px`).toBeVisible();
      const extra = await wide.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(extra, `horizontal overflow at ${width}px on ${url}`).toBeLessThanOrEqual(1);
      if (url === "/documents") {
        // Titles must stay readable, not squeezed out by the other columns.
        const titleLink = wide.getByRole("region", { name: "All documents" }).getByRole("link", { name: "launch brief" });
        const box = await titleLink.boundingBox();
        expect(box?.width ?? 0, `title width at ${width}px`).toBeGreaterThan(60);
      }
    }
    if (width === 1440) {
      await wide.goto("/documents");
      await wide.getByRole("button", { name: "Grid view" }).click();
      await expect(wide.getByRole("region", { name: "All documents" }).getByText("Owner", { exact: true }).first()).toBeVisible();
    }
    if (width === 768) {
      await wide.goto("/documents");
      await expect(wide.getByRole("heading", { name: "Documents" })).toBeVisible();
      await wide.screenshot({ path: shots("12-tablet-dashboard"), animations: "disabled" });
    }
  }
  expect(errors, "no console or runtime errors").toEqual([]);
});

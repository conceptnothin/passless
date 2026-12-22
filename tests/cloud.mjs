import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { build } from "esbuild";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const host = "https://work.example",
  site = "https://studio.example";
const admin = randomUUID(),
  key = "re_" + randomUUID();
const compiled = await build({
  entryPoints: ["cloud/worker.js"],
  bundle: true,
  format: "esm",
  platform: "node",
  external: ["cloudflare:workers"],
  loader: { ".txt": "text", ".html": "text" },
  write: false,
});
const sent = [];
const mf = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    script: compiled.outputFiles[0].text,
    compatibilityDate: "2026-06-01",
    compatibilityFlags: ["nodejs_compat"],
    durableObjects: { PORTFOLIO: { className: "Portfolio", useSQLite: true } },
    bindings: { PASSLESS_ADMIN: admin, RESEND_API_KEY: key },
    outboundService: async (req) => {
      assert.equal(req.url, "https://api.resend.com/emails");
      assert.equal(req.headers.get("authorization"), "Bearer " + key);
      sent.push(await req.json());
      return Response.json({ id: "mock" });
    },
  }),
);
let browser;
try {
  await mf.ready;
  const denied = await mf.dispatchFetch(host + "/settings", {
    method: "POST",
    headers: { origin: host },
    body: "{}",
  });
  assert.equal(denied.status, 403);
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => console.error(e.message));
  await page.route(host + "/**", async (route) => {
    const req = route.request(),
      headers = await req.allHeaders();
    const body = req.postDataBuffer();
    const r = await mf.dispatchFetch(req.url(), {
      method: req.method(),
      headers,
      body: body ?? undefined,
      redirect: "manual",
    });

    await route.fulfill({
      status: r.status,
      body: Buffer.from(await r.arrayBuffer()),
      headers: Object.fromEntries(r.headers),
    });
  });
  await page.goto(host + "/setup");
  await page.getByLabel("Setup password").fill(admin);
  await page.getByText("Open setup").click();
  await page.getByLabel("Published website").fill(site);
  await page.getByLabel("Name in the email").fill("Design Studio");
  await page.getByLabel("Verified Resend sender").fill("design@studio.example");
  await page.getByLabel("Title").fill("Atlas");
  await page
    .getByLabel("Private story")
    .fill("Private material, only for the reader.");
  await page.getByText("Save and get snippet").click();
  await page.locator("#snippet").waitFor();
  if (process.env.SCREENSHOT) {
    await page.locator("#feedback").waitFor({ state: "hidden", timeout: 7500 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: "docs/setup.png", fullPage: true });
  }
  const snippet = await page.locator("#snippet").inputValue();
  assert.equal(
    snippet,
    '<script defer src="' + host + '/passless.js"></script>',
  );
  const link = await page.locator("#links input").inputValue();
  await page.route(site + "/**", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<a href="' + link + '">Read Atlas</a>' + snippet,
    }),
  );
  await page.goto(site);
  await page.getByText("Read Atlas").click();
  await page.getByLabel("Work email").fill("reader@studio.example");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Unlock Case Studies" }).click();
  await page.getByLabel("Four-digit code").waitFor();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].from, "design@studio.example");
  assert.equal(sent[0].to[0], "reader@studio.example");
  assert.ok(!(await page.content()).includes("Private material"));
  const direct = await (await mf.dispatchFetch(link)).text();
  assert.ok(
    !direct.includes("Private material") &&
      !direct.includes(admin) &&
      !direct.includes(key),
  );
  await page.getByLabel("Four-digit code").fill(sent[0].subject.slice(0, 4));
  await page.getByText("Private material, only for the reader.").waitFor();
  await page.getByText("Lock portfolio").click();
  await page.getByText("Atlas", { exact: true }).waitFor();
  assert.ok(!(await page.content()).includes("Private material"));
  console.log(
    "Passed Cloudflare setup, one-script installation, mocked Resend delivery and protected story.",
  );
} finally {
  await browser?.close();
  await mf.dispose();
}

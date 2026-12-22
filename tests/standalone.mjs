import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";
import assert from "node:assert/strict";

const reader = "http://127.0.0.1:4311";
const site = "http://localhost:4321";
const landing = createServer((_, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(
    '<!doctype html><a data-passless="atlas" href="' +
      reader +
      '/work/atlas">Show story</a><script defer src="' +
      reader +
      '/passless.js"></script>',
  );
});
const server = spawn(
  process.execPath,
  ["standalone/dist/server.mjs", "--demo"],
  {
    env: { ...process.env, PORT: "4311", PASSLESS_SITES: site },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
let browser;
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Reader failed to start");
    }),
  ]);
  await new Promise((resolve) => landing.listen(4321, "localhost", resolve));
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
  const page = await browser.newPage({ viewport: { width: 390, height: 820 } });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text());
  });
  assert.equal((await fetch(reader + "/stories/atlas.html")).status, 404);
  assert.equal(
    (
      await fetch(reader + "/api/passless", {
        method: "POST",
        headers: {
          Origin: "https://other.example",
          "content-type": "application/json",
        },
        body: "{}",
      })
    ).status,
    403,
  );
  await page.goto(reader + "/work/atlas");
  assert.ok(!(await page.content()).includes("Start with the platform"));
  await page.goto(site);
  await page.getByText("Show story").click();
  await page.getByLabel("Work email").fill("test@agency.example");
  assert.equal(page.url(), site + "/");
  const unlock = page.getByRole("button", {
    name: "Unlock Case Studies",
    exact: true,
  });
  await unlock.click();
  await page.getByRole("alert").waitFor();
  await page.getByRole("checkbox").check();
  await unlock.click();
  const digits = await page.locator(".pl-step strong").innerText();
  const handoff = page.waitForRequest((req) => req.url() === reader + "/open");
  await page.getByLabel("Four-digit code").fill(digits);
  await page.getByText("Start with the platform.").waitFor();
  assert.equal(page.url(), reader + "/work/atlas");
  const replay = await fetch(reader + "/open", {
    method: "POST",
    headers: {
      Origin: site,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: (await handoff).postData(),
    redirect: "manual",
  });
  assert.equal(replay.status, 403);
  await page.reload();
  await page.getByText("Lock portfolio").click();
  await page.getByText("Atlas transit redesign").waitFor();
  assert.ok(!(await page.content()).includes("Start with the platform"));
  console.log(
    "Passed cross-site HTML popup, protected story, one-use handoff and lock",
  );
} finally {
  server.kill();
  landing.close();
  await browser?.close();
}

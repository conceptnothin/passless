import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
// Button hover and focus transitions can be interrupted when the dialog resizes.
async function expectBackground(button, expected) {
  await button
    .page()
    .waitForFunction(
      ({ element, color }) =>
        getComputedStyle(element).backgroundColor === color,
      { element: await button.elementHandle(), color: expected },
      { timeout: 1500 },
    );
}
const origin = process.env.DEMO_URL ?? "http://127.0.0.1:3000";
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(8000);
    page.on("pageerror", (error) => console.error(error.message));
    const response = await page.goto(origin);
    assert.equal(response.status(), 200);
    assert.ok(!(await response.text()).includes("Inside Passless"));
    assert.equal(await page.getByLabel("Work email").isVisible(), false);
    {
      const open = page.getByRole("button", { name: "Try the demo" });
      await open.click();
      await page.getByRole("button", { name: "Close" }).click();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      await open.click();
    }
    const field = page.getByLabel("Work email");
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await dialog.evaluate((el) =>
      Promise.all(el.getAnimations().map((animation) => animation.finished)),
    );
    if (process.env.SCREENSHOT) {
      await page.screenshot({
        path: width === 1280 ? process.env.SCREENSHOT : "docs/mobile.png",
      });
    }
    const box = await page.getByRole("dialog").boundingBox();
    if (width < 640) assert.ok(Math.abs(box.y + box.height - 800) < 2);
    else assert.ok(Math.abs(box.y + box.height / 2 - 400) < 2);
    await field.fill("demo" + Date.now() + "@studio.example");
    await page.getByText("Unlock Case Studies").click();
    assert.ok(
      await page.getByRole("checkbox").evaluate((el) => !el.validity.valid),
    );
    await page.getByText("Please check the box to continue.").waitFor();
    await page.getByLabel("I’ll keep the work private.").check();
    await page
      .getByText("Please check the box to continue.")
      .waitFor({ state: "hidden" });
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
    );

    await page.getByText("Unlock Case Studies").click();
    const digits = await page.locator(".pl-step strong").innerText();
    assert.equal(
      await page.getByLabel("Four-digit code").getAttribute("autocomplete"),
      "one-time-code",
    );
    const input = page.getByLabel("Four-digit code");
    await input.fill("12");
    await input.press("ArrowLeft");
    await page
      .locator('.pl-digits span:nth-of-type(2)[data-active="true"]')
      .waitFor();
    await input.fill(digits === "0000" ? "0001" : "0000");
    await page.getByText(/Incorrect or expired/).waitFor();
    const retry = page.getByRole("button", { name: "Try again" });
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    await expectBackground(retry, "rgb(180, 35, 24)");
    if (width === 1280) {
      await retry.click();
      await page.getByRole("button", { name: "Verify code" }).waitFor();
      assert.ok(await input.evaluate((el) => document.activeElement === el));
      assert.equal(await input.getAttribute("aria-invalid"), "false");
    }
    if (width === 375) await page.emulateMedia({ reducedMotion: "reduce" });
    await input.fill(digits);
    const success = page.getByRole("button", { name: "Unlocked" });
    await success.locator(".pl-tick").waitFor();
    assert.ok(await success.isDisabled());
    await expectBackground(success, "rgb(8, 118, 75)");
    const tick = success.locator(".pl-tick");
    assert.equal(
      await tick.evaluate((el) => getComputedStyle(el).animationName),
      width === 375 ? "none" : "pl-tick",
    );

    await page.getByText("Inside Passless").waitFor();
    await page.reload();
    await page.getByText("Replay demo").click();
    await page.getByRole("button", { name: "Try the demo" }).waitFor();
    assert.equal(await field.isVisible(), false);
    console.log("Passed at " + width + "px");
    await page.close();
  }
} finally {
  await browser.close();
}

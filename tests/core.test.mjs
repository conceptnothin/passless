import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { engine } from "../packages/passless/dist/core.js";
import { local, redis } from "../packages/passless/dist/store.js";

const secret = randomUUID();
const site = "https://portfolio.example";
const options = {
  projects: { one: "First", two: "Second" },
  confidentiality: true,
};
const app = engine(options, secret, site);
function reader() {
  const email = randomUUID() + "@studio.example";
  const input = { project: "one", email, accepted: true };
  let code;
  async function submit(data, instance = app) {
    return instance.submit(
      { ...input, ...data },
      local,
      async (_to, digits) => {
        code = digits;
      },
    );
  }
  async function challenge(instance) {
    const { id } = await submit({ action: "send" }, instance);
    assert.match(code, /^\d{4}$/);
    return { action: "verify", id, code };
  }
  return { submit, challenge };
}

test("require acknowledgment before sending and verifying", async () => {
  const { submit, challenge } = reader();
  assert.ok((await submit({ action: "send", accepted: false })).error);
  const verify = await challenge();
  assert.ok((await submit({ ...verify, accepted: "true" })).error);
  const { token } = await submit(verify);
  assert.ok(app.allowed(token));
  assert.ok(!app.allowed(token + "x"));
  assert.ok(
    !engine(
      { ...options, confidentiality: "New wording" },
      secret,
      site,
    ).allowed(token),
  );
  assert.ok(!engine(options, secret, "https://other.example").allowed(token));
  assert.ok(!engine(options, randomUUID(), site).allowed(token));
  assert.ok((await submit(verify)).error);
});
test("checkbox can be disabled", async () => {
  const other = engine({ ...options, confidentiality: false }, secret, site);
  const { submit } = reader();
  assert.ok((await submit({ action: "send", accepted: false }, other)).id);
});
test("reject invalid email, personal domains and unregistered projects", async () => {
  for (const override of [
    { email: "me@gmail.com" },
    { email: "@studio.example" },
    { project: "toString" },
  ]) {
    assert.ok((await reader().submit({ action: "send", ...override })).error);
  }
});
test("cooldown and attempt limit", async () => {
  const { challenge, submit } = reader();
  const verify = await challenge();
  assert.ok((await submit({ action: "send" })).retry > 0);
  for (let i = 0; i < 5; i++)
    assert.ok(
      (
        await submit({
          ...verify,
          code: verify.code === "0000" ? "0001" : "0000",
        })
      ).error,
    );
  assert.ok((await submit(verify)).error);
});
test("a challenge cannot be moved to a different project", async () => {
  const { challenge, submit } = reader();
  const verify = await challenge();
  assert.ok((await submit({ ...verify, project: "two" })).error);
  assert.ok((await submit(verify)).token);
});
test("session expires and display copy does not reset it", async (t) => {
  const { challenge, submit } = reader();
  const { token } = await submit(await challenge());
  assert.ok(
    engine({ ...options, copy: { title: "Hello" } }, secret, site).allowed(
      token,
    ),
  );
  t.mock.method(Date, "now", () => Number(token.split(".")[0]));
  assert.equal(app.allowed(token), false);
});
test("Redis transport fails closed on errors and accepts numeric results", async (t) => {
  const responses = [{ error: "ERR" }, { result: 1 }];
  t.mock.method(globalThis, "fetch", async (_, init) => {
    assert.deepEqual(JSON.parse(init.body), [
      "EVAL",
      "script",
      "1",
      "passless:{test}:key",
      "arg",
    ]);
    return Response.json(responses.shift());
  });
  const run = redis("https://example.org", "test", "test");
  await assert.rejects(run("script", ["key"], ["arg"]));
  assert.equal(await run("script", ["key"], ["arg"]), 1);
});

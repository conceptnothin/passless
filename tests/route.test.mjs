import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createPassless } from "@conceptnothin/passless";
import {
  local,
  issue,
  reserve,
  redeem,
} from "../packages/passless/dist/store.js";

const origin = "https://portfolio.example";
Object.assign(process.env, {
  NODE_ENV: "production",
  PASSLESS_ORIGIN: origin,
  PASSLESS_SECRET: randomUUID(),
  RESEND_API_KEY: "test",
  PASSLESS_FROM: "studio@example.org",
  UPSTASH_REDIS_REST_URL: "https://store.example",
  UPSTASH_REDIS_REST_TOKEN: "test",
});
const { POST } = createPassless({
  projects: { atlas: "Atlas" },
  demo: true,
  confidentiality: true,
});
function request(payload, source = origin) {
  const body = JSON.stringify(payload);
  return POST(
    new Request(origin + "/api/passless", {
      method: "POST",
      body,
      headers: {
        Origin: source,
        "Content-Type": "application/json",
        "Content-Length": String(Buffer.byteLength(body)),
      },
    }),
  );
}
test("production never discloses demo code and only grants access after verification", async (t) => {
  let code;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const body = JSON.parse(init.body);
    if (url === "https://api.resend.com/emails") {
      code = body.text.match(/\d{4}/)[0];
      return Response.json({ id: "mail-1" });
    }
    assert.equal(url, "https://store.example");
    const [, script, count, ...args] = body;
    assert.ok([issue, reserve, redeem].includes(script));
    // CI exercises the exact Lua scripts against a disposable Redis instance.
    const result =
      process.env.TEST_REDIS === "1"
        ? Number(
            execFileSync("redis-cli", ["--raw", ...body], { encoding: "utf8" }),
          )
        : await local(
            script,
            args.slice(0, Number(count)),
            args.slice(Number(count)),
          );
    return Response.json({ result });
  });
  const data = {
    email: "reader@studio.example",
    action: "send",
    project: "atlas",
    accepted: true,
  };
  assert.equal((await request(data, "https://other.example")).status, 403);
  assert.equal((await request({ ...data, accepted: false })).status, 400);
  const first = await request(data);
  assert.equal(first.status, 200);
  const challenge = await first.json();
  assert.deepEqual(Object.keys(challenge), ["id"]);
  assert.equal((await request(data)).status, 429);
  const verify = { ...data, ...challenge, action: "verify", code };
  const verified = await request(verify);
  assert.equal(verified.status, 200);
  const cookie = verified.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.ok(!cookie.includes("reader"));
  assert.equal((await request(verify)).status, 400);
  assert.match(
    (await request({ action: "lock" })).headers.get("set-cookie"),
    /1970/,
  );
});

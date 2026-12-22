import { DurableObject } from "cloudflare:workers";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { engine, policy, validEmail } from "../packages/passless/src/core.ts";
import { reserve, issue, redeem } from "../packages/passless/src/store.ts";
import script from "./widget.txt";
import setup from "./setup.html";

const digest = (value) => createHash("sha256").update(value).digest();
const html = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers });
const reject = () => json({ error: "Access denied." }, 403);
const serve = (body, type = "text/html") =>
  new Response(body, { headers: { "Content-Type": type + "; charset=utf-8" } });
const session = (token, ttl, slug) =>
  new Response(null, {
    status: 303,
    headers: {
      Location: slug ? "/work/" + slug : "/",
      "Set-Cookie":
        "__Host-passless=" +
        token +
        "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
        ttl,
    },
  });

function validate(data) {
  if (
    !data ||
    typeof data.site !== "string" ||
    !validEmail(data.from) ||
    !/^#[a-f0-9]{6}$/i.test(data.accent)
  )
    return false;
  try {
    const site = new URL(data.site);
    if (site.origin !== data.site || site.protocol !== "https:") return false;
  } catch {
    return false;
  }
  const text = (s, n) => typeof s === "string" && s.trim() && s.length <= n;
  if (
    !text(data.name, 70) ||
    /[\r\n]/.test(data.name) ||
    typeof data.statement !== "string" ||
    data.statement.length > 240 ||
    typeof data.work !== "boolean" ||
    (data.notify && !validEmail(data.notify))
  )
    return false;
  if (
    !Array.isArray(data.stories) ||
    !data.stories.length ||
    data.stories.length > 10
  )
    return false;
  const seen = new Set();
  for (const story of data.stories) {
    if (
      typeof story?.slug !== "string" ||
      !/^[a-z0-9][a-z0-9-]{0,57}$/.test(story.slug) ||
      seen.has(story.slug) ||
      !text(story.title, 120) ||
      !text(story.body, 50000)
    )
      return false;
    seen.add(story.slug);
  }
  return true;
}

async function deliver(env, from, to, subject, text) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    redirect: "manual",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
  if (!res.ok || !(await res.json()).id) throw Error("Delivery failed");
}

export class Portfolio extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS items (k TEXT PRIMARY KEY, value TEXT NOT NULL, expires INTEGER NOT NULL)",
    );
    this.sql.exec("CREATE INDEX IF NOT EXISTS expiry ON items(expires)");
  }
  get(key) {
    const row = this.sql
      .exec(
        "SELECT value,expires FROM items WHERE k=? AND expires>?",
        key,
        Date.now(),
      )
      .toArray()[0];
    if (row) return { ...JSON.parse(row.value), expires: row.expires };
  }
  put(key, data, expires) {
    this.sql.exec(
      "INSERT OR REPLACE INTO items VALUES(?,?,?)",
      key,
      JSON.stringify(data),
      expires,
    );
  }
  drop(key) {
    this.sql.exec("DELETE FROM items WHERE k=?", key);
  }
  async alarm() {
    this.sql.exec("DELETE FROM items WHERE expires<=?", Date.now());
    const next = this.sql.exec("SELECT MIN(expires) AS t FROM items").one().t;
    if (next)
      await this.ctx.storage.setAlarm(Math.max(Date.now() + 60000, next));
  }
  // One synchronous transaction covers each reservation, replacement or redemption.
  async run(command, keys, args) {
    if (!(await this.ctx.storage.getAlarm()))
      await this.ctx.storage.setAlarm(Date.now() + 60000);
    return this.ctx.storage.transactionSync(() => {
      const now = Date.now(),
        first = this.get(keys[0]);
      if (command === reserve) {
        const buckets = keys
          .slice(1)
          .map((k) => this.get(k) || { count: 0, expires: now + 3600000 });
        let until = first?.expires || 0;
        for (const [i, bucket] of buckets.entries())
          if (bucket.count >= Number(args[i + 1]))
            until = Math.max(until, bucket.expires);
        if (until > now) return Math.ceil((until - now) / 1000);
        buckets.forEach((bucket, i) =>
          this.put(keys[i + 1], { count: bucket.count + 1 }, bucket.expires),
        );
        this.put(keys[0], { id: args[0] }, now + 60000);
        return 0;
      }
      if (first?.id !== args[0]) return 0;
      if (command === issue) {
        this.put(
          keys[1],
          { id: args[0], digest: args[1], remaining: 5 },
          now + 600000,
        );
        return 1;
      }
      if (command !== redeem) return 0;
      const ok = first.digest === args[1];
      if (ok || --first.remaining === 0) this.drop(keys[0]);
      else this.put(keys[0], first, first.expires);
      return ok ? 1 : 0;
    });
  }
  async fetch(request) {
    const { origin, pathname: path } = new URL(request.url);
    const site = request.headers.get("origin");
    const admin = this.env.PASSLESS_ADMIN;
    if (!admin || admin.length < 20 || !this.env.RESEND_API_KEY)
      return json(
        {
          error:
            "Set both Cloudflare secrets. The admin password must be at least 20 characters.",
        },
        503,
      );
    if (path === "/settings") {
      if (
        request.method !== "POST" ||
        site !== origin ||
        !timingSafeEqual(
          digest(request.headers.get("authorization") || ""),
          digest("Bearer " + encodeURIComponent(admin)),
        )
      )
        return reject();
      if (
        !Number(request.headers.get("content-length")) ||
        Number(request.headers.get("content-length")) > 95000
      )
        return json({ error: "Keep all stories together under 90 KB." }, 413);
      const payload = await request.json().catch(() => null);
      if (payload?.action === "save") {
        if (!validate(payload.config))
          return json(
            {
              error:
                "Check the site, sender, titles, story text and unique link names.",
            },
            400,
          );
        await this.ctx.storage.put("config", payload.config);
      } else if (payload?.action !== "load") return reject();
      return json({ config: (await this.ctx.storage.get("config")) || null });
    }
    const config = await this.ctx.storage.get("config");
    if (!config)
      return json({ error: "Open /setup to configure your portfolio." }, 503);
    const options = {
      name: config.name,
      workEmailOnly: config.work,
      confidentiality: config.statement || false,
      notify: !!config.notify,
      theme: { accent: config.accent },
      projects: Object.fromEntries(
        config.stories.map((s) => [s.slug, s.title]),
      ),
    };
    const rules = policy(options);
    let secret = await this.ctx.storage.get("secret");
    if (!secret) {
      secret = await this.ctx.storage.transaction(async (txn) => {
        let v = await txn.get("secret");
        if (!v) {
          v = randomBytes(32).toString("hex");
          await txn.put("secret", v);
        }
        return v;
      });
    }
    const app = engine(options, secret, origin + "|" + config.site);
    const allowed = app.allowed(
      request.headers
        .get("cookie")
        ?.match(/(?:^|;\s*)__Host-passless=([^;]+)/)?.[1],
    );
    if (request.method === "GET") {
      const slug = path.match(/^\/work\/([a-z0-9-]+)$/)?.[1];
      const story = config.stories.find((s) => s.slug === slug);
      if (!story && path !== "/")
        return new Response("Not found", { status: 404 });
      const body =
        story && allowed
          ? "<h1>" +
            html(story.title) +
            "</h1><article>" +
            html(story.body) +
            '</article><form method="post" action="/lock"><button>Lock portfolio</button></form>'
          : "<h1>" +
            html(config.name) +
            "</h1>" +
            (story ? [story] : config.stories)
              .map(
                (s) =>
                  '<p><a href="/work/' +
                  s.slug +
                  '" data-passless="' +
                  s.slug +
                  '">' +
                  html(s.title) +
                  "</a></p>",
              )
              .join("");
      return serve(
        '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
          html(config.name) +
          "</title><style>body{max-width:680px;margin:10vh auto;padding:0 24px;color:#222222;font:18px/1.7 system-ui}h1{letter-spacing:-.04em;line-height:1.1}article{white-space:pre-wrap;overflow-wrap:anywhere}a,button{color:inherit}button{font:inherit;margin:32px 0;cursor:pointer}</style><main>" +
          body +
          '</main><script defer src="/passless.js"></script></html>',
      );
    }
    if (site !== origin && site !== config.site) return reject();
    const cors = {
      "Access-Control-Allow-Origin": site,
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    };
    if (request.method === "OPTIONS" && path === "/api/passless")
      return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return reject();
    if (path === "/lock" && site === origin) return session("", 0);
    const length = Number(request.headers.get("content-length"));
    if (!length || length > 4096) return reject();
    if (path === "/open") {
      const data = new URLSearchParams(await request.text());
      const key = "ticket:" + data.get("ticket");
      const saved = this.get(key);
      if (
        !saved ||
        saved.site !== site ||
        saved.slug !== data.get("project") ||
        !app.allowed(saved.token)
      )
        return reject();
      this.drop(key);
      return session(saved.token, app.maxAge, saved.slug);
    }
    if (
      path !== "/api/passless" ||
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      return reject();
    const data = await request.json().catch(() => null);
    if (
      !data ||
      typeof data.project !== "string" ||
      !Object.hasOwn(options.projects, data.project)
    )
      return reject();
    if (data.action === "status")
      return json(
        { allowed, settings: { ...rules, theme: options.theme, demo: false } },
        200,
        cors,
      );
    try {
      const result = await app.submit(
        data,
        this.run.bind(this),
        async (email, code) => {
          await deliver(
            this.env,
            config.from,
            email,
            code + " is your verification code for " + config.name,
            "Your verification code is " +
              code +
              ". It expires in 10 minutes. Ignore this email if you did not request it.",
          );
        },
        request.headers.get("CF-Connecting-IP") || undefined,
      );
      if (result.error)
        return json(
          { error: result.error, retry: result.retry },
          result.retry ? 429 : 400,
          cors,
        );
      if (!result.token) return json({ id: result.id }, 200, cors);
      const ticket = randomBytes(32).toString("hex");
      this.put(
        "ticket:" + ticket,
        { token: result.token, site, slug: data.project },
        Date.now() + 60000,
      );
      if (config.notify)
        this.ctx.waitUntil(
          deliver(
            this.env,
            config.from,
            config.notify,
            "Case study unlocked",
            [
              result.email + " unlocked " + result.title,
              new Date().toISOString(),
              rules.statement,
            ]
              .filter(Boolean)
              .join("\n\n"),
          ).catch(() => {}),
        );
      return json({ ok: true, ticket }, 200, cors);
    } catch {
      return json(
        {
          error:
            "Could not verify access. Check the sender and try again later.",
        },
        503,
        cors,
      );
    }
  }
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    let result;
    if (pathname === "/passless.js") result = serve(script, "text/javascript");
    else if (pathname === "/setup") result = serve(setup);
    else
      result = await env.PORTFOLIO.get(
        env.PORTFOLIO.idFromName("portfolio"),
      ).fetch(req);
    const response = new Response(result.body, result);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    );
    return response;
  },
};

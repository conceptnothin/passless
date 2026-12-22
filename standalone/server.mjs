import { createServer } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { engine, policy, validEmail } from "./core.js";
import { local, redis } from "./store.js";
import { mail, sendCode } from "./mail.js";
import options from "./config.mjs";

const env = process.env;
const port = Number(env.PORT || 4310);
const demo = process.argv.includes("--demo") && env.NODE_ENV !== "production";
const origin = demo
  ? "http://127.0.0.1:" + port
  : new URL(env.PASSLESS_ORIGIN).origin;
const permitted = new Set([
  origin,
  ...(env.PASSLESS_SITES || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
]);
for (const site of permitted) {
  if (
    new URL(site).origin !== site ||
    (!site.startsWith("https://") &&
      !(demo && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(site)))
  )
    throw Error("Configure exact HTTPS origins in PASSLESS_SITES");
}
const rules = policy(options);
for (const slug of Object.keys(options.projects))
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug))
    throw Error("Use lowercase letters, numbers and hyphens for slugs");
const app = engine(
  options,
  demo ? randomBytes(32).toString("hex") : env.PASSLESS_SECRET || "",
  origin,
);
const run = demo
  ? local
  : redis(
      env.UPSTASH_REDIS_REST_URL,
      env.UPSTASH_REDIS_REST_TOKEN,
      app.namespace,
    );
if (
  !demo &&
  (!env.PASSLESS_FROM ||
    !env.RESEND_API_KEY ||
    (rules.notify && !validEmail(env.PASSLESS_NOTIFY_TO)))
)
  throw Error("Configure email delivery");
const script = await readFile(new URL("./passless.js", import.meta.url));
// A short-lived one-use ticket keeps the signed reader cookie out of third-party JavaScript.
const tickets = new Map();
function ticketKey(site, project, ticket) {
  return (
    "handoff:" +
    createHash("sha256")
      .update(JSON.stringify([site, project, ticket]))
      .digest("hex")
  );
}
async function save(site, project, token) {
  const ticket = randomBytes(32).toString("hex");
  const key = ticketKey(site, project, ticket);
  if (demo) {
    tickets.set(key, token);
    setTimeout(() => tickets.delete(key), 60000).unref();
  } else {
    const ok = await run(
      "redis.call('SET',KEYS[1],ARGV[1],'EX',60) return 1",
      [key],
      [token],
    );
    if (ok !== 1) throw Error("Could not issue ticket");
  }
  return ticket;
}
async function exchange(site, project, ticket) {
  if (!/^[a-f0-9]{64}$/.test(ticket)) return;
  const key = ticketKey(site, project, ticket);
  if (demo) {
    const token = tickets.get(key);
    tickets.delete(key);
    return token;
  }
  return run(
    "local v=redis.call('GET',KEYS[1]) if v then redis.call('DEL',KEYS[1]) return v end return 0",
    [key],
    [],
    true,
  );
}
const html = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const page = (content) =>
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
  html(options.name) +
  "</title><style>body{margin:10vh auto;max-width:680px;padding:0 24px;font:18px/1.65 system-ui;background:#f9faf7;color:#17251e}h1{line-height:1.15;letter-spacing:-.04em}a{color:inherit}button{font:inherit;padding:10px 20px;border:none;background:#173e2c;color:white;border-radius:12px;cursor:pointer}</style><main>" +
  content +
  '</main><script defer src="/passless.js"></script></html>';
const entry = (slug) =>
  '<p><a data-passless="' +
  slug +
  '" href="/work/' +
  slug +
  '">' +
  html(options.projects[slug]) +
  "</a></p>";
const cookie = (token, age) =>
  "passless_reader=" +
  token +
  "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
  age +
  (demo ? "" : "; Secure");
async function handle(req, res) {
  const path = req.url.split("?")[0],
    site = req.headers.origin;
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  );
  const send = (status, body, type = "application/json") => {
    res.writeHead(status, { "Content-Type": type + "; charset=utf-8" });
    res.end(type === "application/json" ? JSON.stringify(body) : body);
  };
  const deny = () => send(403, { error: "Access denied." });
  const redirect = (target) => {
    res.writeHead(303, { Location: target });
    res.end();
  };
  const allowed = app.allowed(
    req.headers.cookie?.match(/(?:^|;\s*)passless_reader=([^;]+)/)?.[1],
  );
  if (req.method === "GET") {
    if (path === "/favicon.ico") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (path === "/passless.js") return send(200, script, "text/javascript");
    if (path === "/")
      return send(
        200,
        page(
          "<h1>" +
            html(options.name) +
            "</h1>" +
            Object.keys(options.projects).map(entry).join(""),
        ),
        "text/html",
      );
    const slug = path.match(/^\/work\/([a-z0-9-]+)$/)?.[1];
    if (!slug || !Object.hasOwn(options.projects, slug))
      return send(404, { error: "Unknown story." });
    const body = allowed
      ? (await readFile(
          new URL("./stories/" + slug + ".html", import.meta.url),
          "utf8",
        )) +
        '<form action="/lock" method="post"><button>Lock portfolio</button></form>'
      : entry(slug);
    return send(200, page(body), "text/html");
  }
  if (!permitted.has(site)) return deny();
  if (path === "/api/passless") {
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Origin", site);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "POST");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
  }
  if (req.method !== "POST") return deny();
  if (path === "/lock" && site === origin) {
    res.setHeader("Set-Cookie", cookie("", 0));
    return redirect("/");
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 4096) return send(413, { error: "Request too large." });
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  const type = req.headers["content-type"]?.split(";")[0];
  if (path === "/open" && type === "application/x-www-form-urlencoded") {
    const { ticket, project } = Object.fromEntries(new URLSearchParams(raw));
    if (!project || !Object.hasOwn(options.projects, project)) return deny();
    const token = await exchange(site, project, ticket);
    if (!app.allowed(token)) return deny();
    res.setHeader("Set-Cookie", cookie(token, app.maxAge));
    return redirect("/work/" + project);
  }
  if (path !== "/api/passless" || type !== "application/json") return deny();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return deny();
  }
  if (
    typeof data?.project !== "string" ||
    !Object.hasOwn(options.projects, data.project)
  )
    return deny();
  if (data.action === "status")
    return send(200, {
      allowed,
      settings: { ...rules, copy: options.copy, theme: options.theme, demo },
    });
  let preview;
  const result = await app.submit(data, run, async (email, code) => {
    if (demo) {
      preview = code;
      return;
    }
    await sendCode(email, code, rules.name);
  });
  if (result.error)
    return send(result.retry ? 429 : 400, {
      error: result.error,
      retry: result.retry,
    });
  if (!result.token) return send(200, { id: result.id, preview });
  const ticket = await save(site, data.project, result.token);
  send(200, { ok: true, ticket });
  if (!demo && rules.notify)
    await mail(
      env.PASSLESS_NOTIFY_TO,
      "Case study unlocked",
      [
        result.email + " unlocked " + result.title,
        new Date().toISOString(),
        rules.statement ? "Acknowledged: " + rules.statement : "",
      ].join("\n\n"),
    ).catch(() => console.error("Owner notification failed"));
}
createServer((req, res) =>
  handle(req, res).catch(() => {
    if (!res.headersSent) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error: "Unable to open this study. Please try again.",
        }),
      );
    }
  }),
).listen(port, demo ? "127.0.0.1" : "0.0.0.0", () =>
  console.log("Passless reader at " + origin),
);

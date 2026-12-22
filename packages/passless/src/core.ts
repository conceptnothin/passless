import {
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { issue, redeem, reserve, type Run } from "./store.js";

import { defaults, type Copy, type Theme } from "./copy.js";
export interface Options {
  copy?: Copy;
  theme?: Theme;
  /** Map public slugs to trusted titles used in notifications. */
  projects: Record<string, string>;
  name?: string;
  workEmailOnly?: boolean;
  /** true uses the built-in courtesy statement. A string supplies your own. */
  confidentiality?: boolean | string;
  rememberDays?: number;
  /** Enable email alerts with PASSLESS_NOTIFY_TO in the server environment. */
  notify?: boolean;
  /** Only for local Next.js development. Never enabled in production. */
  demo?: boolean;
}

export function policy(options: Options) {
  const days = options.rememberDays ?? 30;
  if (!Number.isInteger(days) || days < 1 || days > 365)
    throw Error("rememberDays must be 1–365");
  const statement =
    options.confidentiality === true
      ? "I’ll keep this work private and ask before sharing it."
      : options.confidentiality || "";
  if (typeof options.confidentiality === "string" && !statement.trim())
    throw Error("Enter a confidentiality statement or use false");
  if (!Object.keys(options.projects).length)
    throw Error("Register at least one project");
  return {
    statement,
    days,
    work: options.workEmailOnly ?? true,
    notify: options.notify ?? false,
    name: options.name ?? "My portfolio",
  };
}

const personal = new Set(
  "gmail.com googlemail.com yahoo.com yahoo.co.uk hotmail.com outlook.com live.com msn.com me.com mac.com icloud.com aol.com proton.me protonmail.com pm.me fastmail.com gmx.com mail.com hey.com ymail.com".split(
    " ",
  ),
);
export function validEmail(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    /^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
      value,
    )
  );
}

export function engine(options: Options, secret: string, origin: string) {
  const rules = policy(options);
  const copy = { ...defaults, ...options.copy };
  if (secret.length < 32)
    throw Error(
      "Set PASSLESS_SECRET to a random secret of at least 32 characters",
    );
  const sign = (...parts: unknown[]) =>
    createHmac("sha256", secret)
      .update(JSON.stringify(["v1", origin, rules, ...parts]))
      .digest("hex");
  const maxAge = rules.days * 86400;
  const namespace = sign("store").slice(0, 24);
  function allowed(token?: string) {
    if (!token || !/^\d{13}\.[a-f0-9]{64}$/.test(token)) return false;
    const [expires, signature] = token.split(".");
    return (
      Number(expires) > Date.now() &&
      timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(sign("session", expires)),
      )
    );
  }
  async function submit(
    input: Record<string, unknown>,
    run: Run,
    deliver: (email: string, code: string) => Promise<void>,
    ip?: string,
  ) {
    const { action, project, accepted, code, id } = input;
    const email =
      typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    if (
      typeof project !== "string" ||
      !Object.hasOwn(options.projects, project)
    )
      return { error: "Unknown project." };
    if (!validEmail(email)) return { error: copy.emailError };
    if (rules.work && personal.has(email.split("@")[1]))
      return { error: copy.workError };
    if (rules.statement && accepted !== true)
      return { error: copy.acknowledgmentError };
    const reader = sign("reader", email);
    const pending = "code:" + reader;
    const cooldown = "wait:" + reader;
    if (action === "send") {
      const nonce = randomBytes(24).toString("hex");
      const keys = [cooldown, "hour:" + reader, "total"];
      const args = [nonce, "5", "100"];
      if (ip) {
        keys.push("ip:" + sign("ip", ip));
        args.push("15");
      }
      const retry = await run(reserve, keys, args);
      if (retry > 0)
        return {
          error: copy.waitError.replace("{seconds}", String(retry)),
          retry,
        };
      const digits = String(randomInt(10000)).padStart(4, "0");
      await deliver(email, digits);
      if (
        (await run(
          issue,
          [cooldown, pending],
          [nonce, sign("code", email, project, nonce, digits)],
        )) !== 1
      )
        throw Error("Code superseded");
      return { id: nonce };
    }
    if (
      action !== "verify" ||
      typeof id !== "string" ||
      !/^[a-f0-9]{48}$/.test(id) ||
      typeof code !== "string" ||
      !/^\d{4}$/.test(code)
    )
      return { error: "Enter all four digits." };
    if (
      (await run(
        redeem,
        [pending],
        [id, sign("code", email, project, id, code)],
      )) !== 1
    )
      return { error: copy.codeError };
    const expires = String(Date.now() + maxAge * 1000);
    return {
      token: expires + "." + sign("session", expires),
      email,
      title: options.projects[project],
    };
  }
  return { allowed, submit, maxAge, namespace };
}

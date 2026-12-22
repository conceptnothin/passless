import { cookies } from "next/headers.js";
import { after, NextResponse } from "next/server.js";
import type { ReactNode } from "react";
import { engine, policy, validEmail, type Options } from "./core.js";
import { local, redis } from "./store.js";
import { Form } from "./form.js";

import { defaults } from "./copy.js";
export type { Copy, Theme } from "./copy.js";
export type { Options };
export { LockButton } from "./form.js";

// Demo routes and server components may run in different Next.js workers.
const devSecret = "local-development-preview-only-do-not-use-in-production";
const cookie = "passless";
function settings(options: Options) {
  const demo = options.demo === true && process.env.NODE_ENV === "development";
  const origin = demo
    ? "local-demo"
    : new URL(process.env.PASSLESS_ORIGIN ?? "").origin;
  if (
    !demo &&
    !origin.startsWith("https://") &&
    !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  )
    throw Error("Use HTTPS for PASSLESS_ORIGIN");
  return {
    demo,
    origin,
    ...engine(
      options,
      demo ? devSecret : (process.env.PASSLESS_SECRET ?? ""),
      origin,
    ),
  };
}

async function mail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.PASSLESS_FROM;
  if (!key || !from) throw Error("Configure Resend");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
  if (!response.ok || !(await response.json()).id)
    throw Error("Email delivery failed");
}

function reply(data: object, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export function createPassless(options: Options) {
  const rules = policy(options);
  async function hasAccess() {
    const jar = await cookies();
    return settings(options).allowed(jar.get(cookie)?.value);
  }
  async function Gate({
    project,
    children,
  }: {
    project: string;
    children: ReactNode;
  }) {
    if (!Object.hasOwn(options.projects, project))
      throw Error("Register this project in your Passless settings");
    if (await hasAccess()) return <>{children}</>;
    return (
      <Form
        copy={options.copy}
        theme={options.theme}
        project={project}
        {...rules}
        demo={settings(options).demo}
      />
    );
  }
  async function POST(request: Request) {
    try {
      const config = settings(options);
      const origin = request.headers.get("origin") ?? "";
      const valid = config.demo
        ? /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) &&
          new URL(origin).host === request.headers.get("host")
        : origin === config.origin;
      if (
        !valid ||
        request.headers.get("content-type")?.split(";")[0] !==
          "application/json"
      )
        return reply(
          { error: "Open the portfolio on its original domain." },
          403,
        );
      const length = Number(request.headers.get("content-length"));
      if (!length || length > 4096)
        return reply({ error: "Invalid request size." }, 413);
      const data = await request.json().catch(() => null);
      if (!data || typeof data !== "object" || Array.isArray(data))
        return reply({ error: "Invalid request." }, 400);
      if (data.action === "lock") {
        const response = reply({ ok: true });
        response.cookies.delete(cookie);
        return response;
      }
      const to = process.env.PASSLESS_NOTIFY_TO;
      if (!config.demo && rules.notify && !validEmail(to))
        throw Error("Configure PASSLESS_NOTIFY_TO");
      const run = config.demo
        ? local
        : redis(
            process.env.UPSTASH_REDIS_REST_URL ?? "",
            process.env.UPSTASH_REDIS_REST_TOKEN ?? "",
            config.namespace,
          );
      let preview: string | undefined;
      const result = await config.submit(
        data,
        run,
        async (email, code) => {
          if (config.demo) {
            preview = code;
            return;
          }
          await mail(
            email,
            "Your code for " + rules.name,
            "Your code is " +
              code +
              ". Enter it in the same browser within 10 minutes. If you did not request access, ignore this email.",
          );
        },
        process.env.VERCEL === "1"
          ? (request.headers.get("x-vercel-forwarded-for") ?? undefined)
          : undefined,
      );
      if (result.error) {
        const response = reply(
          { error: result.error, retry: result.retry },
          result.retry ? 429 : 400,
        );
        if (result.retry)
          response.headers.set("Retry-After", String(result.retry));
        return response;
      }
      if (!result.token) return reply({ id: result.id, preview });
      const response = reply({ ok: true });
      response.cookies.set(cookie, result.token, {
        httpOnly: true,
        sameSite: "lax",
        secure: origin.startsWith("https:"),
        path: "/",
        maxAge: config.maxAge,
      });
      if (!config.demo && rules.notify && to) {
        const body = [
          result.email + " unlocked " + result.title,
          new Date().toISOString(),
          rules.statement ? "Acknowledged: " + rules.statement : "",
        ]
          .filter(Boolean)
          .join("\n\n");
        after(async () => {
          try {
            await mail(to, "Case study unlocked", body);
          } catch {
            console.error("Passless could not deliver an owner notification.");
          }
        });
      }
      return response;
    } catch {
      console.error(
        "Passless failed. Check the server configuration and provider status.",
      );
      return reply(
        { error: options.copy?.serverError ?? defaults.serverError },
        503,
      );
    }
  }
  return { Gate, POST, hasAccess };
}

import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Form } from "../packages/passless/src/form";
import css from "../packages/passless/styles.css";

const script = document.currentScript as HTMLScriptElement;
const host = new URL(script.src).origin;
// Optional mapping keeps Framer and Webflow buttons, links and interactions intact.
const target = script.dataset.passlessLink;
const mapped = script.dataset.passlessStory;
function projectFor(link: HTMLElement) {
  const direct = link.dataset.passless;
  if (direct) return direct;
  const href = link.getAttribute("href");
  if (!href) return;
  const url = new URL(href, location.href);
  if (target && mapped) {
    const configured = new URL(target, location.href);
    if (
      configured.href === url.href ||
      (target.startsWith("#") &&
        target === url.hash &&
        url.origin === location.origin)
    )
      return mapped;
  }
  if (url.origin === host)
    return url.pathname.match(/^\/work\/([a-z0-9-]+)\/?$/)?.[1];
}

async function transport(body: object) {
  const res = await fetch(host + "/api/passless", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok && !data.error) throw Error();
  return data;
}

// A top-level POST lets the reader set its own cookie even when third-party cookies are disabled.
function openStory(project: string, ticket: string) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = host + "/open";
  for (const [name, value] of Object.entries({ project, ticket })) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}
const instances = new Map<string, ShadowRoot>();
async function show(project: string) {
  const data = await transport({ action: "status", project });
  if (data.error) throw Error(data.error);
  if (data.allowed) {
    location.assign(host + "/work/" + project);
    return;
  }
  let shadow = instances.get(project);
  if (!shadow) {
    const container = document.createElement("div");
    document.body.append(container);
    shadow = container.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = css + " .pl-root>.pl-primary{display:none}";
    const mount = document.createElement("div");
    shadow.append(style, mount);
    const root = createRoot(mount);
    flushSync(() =>
      root.render(
        <Form
          {...data.settings}
          project={project}
          transport={transport}
          onVerified={({ ticket }) => openStory(project, ticket)}
        />,
      ),
    );
    instances.set(project, shadow);
  }
  const popup = shadow.querySelector<HTMLDialogElement>("dialog")!;
  const previous = document.documentElement.style.overflow;
  popup.addEventListener(
    "close",
    () => {
      document.documentElement.style.overflow = previous;
    },
    { once: true },
  );
  document.documentElement.style.overflow = "hidden";
  shadow.querySelector<HTMLButtonElement>(".pl-root>.pl-primary")!.click();
}
document.addEventListener(
  "click",
  (event) => {
    const link =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-passless],a[href]")
        : null;
    const project = link && projectFor(link);
    if (
      !link ||
      !project ||
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    if (link.getAttribute("aria-busy") === "true") return;
    link.setAttribute("aria-busy", "true");
    show(project)
      .catch(() => {
        if (location.origin !== host)
          location.assign(host + "/work/" + encodeURIComponent(project));
        else window.alert("Unable to open this study. Please try again.");
      })
      .finally(() => link.removeAttribute("aria-busy"));
  },
  true,
);

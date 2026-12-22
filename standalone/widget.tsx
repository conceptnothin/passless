import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Form } from "../packages/passless/src/form";
import css from "../packages/passless/styles.css";

const host = new URL((document.currentScript as HTMLScriptElement).src).origin;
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
document.addEventListener("click", (event) => {
  const link =
    event.target instanceof Element
      ? event.target.closest<HTMLElement>("[data-passless]")
      : null;
  const project = link?.dataset.passless;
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
  if (link.getAttribute("aria-busy") === "true") return;
  link.setAttribute("aria-busy", "true");
  show(project)
    .catch(() => {
      if (location.origin !== host)
        location.assign(host + "/work/" + encodeURIComponent(project));
      else window.alert("Unable to open this study. Please try again.");
    })
    .finally(() => link.removeAttribute("aria-busy"));
});

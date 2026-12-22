import { createPassless } from "@conceptnothin/passless";

export const { Gate, POST, hasAccess } = createPassless({
  name: "Rowan Studio",
  projects: { atlas: "Atlas transit redesign" },
  confidentiality: "I’ll keep the work private.",
  workEmailOnly: true,
  rememberDays: 30,
  notify: false,
  theme: { accent: "#111111", fg: "#1f1f1f", muted: "#5e5e5e" },
  demo: process.env.PASSLESS_DEMO !== "false",
});

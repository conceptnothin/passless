import { createPassless } from "@conceptnothin/passless";

export const { Gate, POST, hasAccess } = createPassless({
  name: "Rowan Studio",
  projects: { atlas: "Atlas transit redesign" },
  confidentiality: "I’ll keep this work private and ask before sharing it.",
  workEmailOnly: true,
  rememberDays: 30,
  notify: false,
  theme: { accent: "#153b2b", fg: "#18271f", muted: "#58665d" },
  demo: process.env.PASSLESS_DEMO !== "false",
});

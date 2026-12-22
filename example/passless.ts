import { createPassless } from "@conceptnothin/passless";

export const { Gate, POST, hasAccess } = createPassless({
  name: "Passless",
  projects: { passless: "Inside Passless" },
  confidentiality: "I’ll keep the work private.",
  workEmailOnly: true,
  rememberDays: 30,
  notify: false,
  copy: {
    open: "Try the demo",
    demoCode: "Demo code",
    demoIntro: "Enter a sample work email to try the four-digit code.",
  },
  theme: { accent: "#111111", fg: "#1f1f1f", muted: "#5e5e5e" },
  demo: process.env.PASSLESS_DEMO !== "false",
});

export const defaults = {
  open: "Read case study",
  close: "Close",
  title: "Unlock case studies",
  codeTitle: "Check your inbox",
  intro: "One code opens all case studies in this browser for {duration}.",
  duration: "{days} days",
  oneDay: "1 day",
  email: "Email",
  workEmail: "Work email",
  placeholder: "you@studio.com",
  send: "Send code",
  sending: "Sending…",
  verify: "Unlock case studies",
  verifying: "Checking…",
  success: "Access granted",
  instructions: "Enter the code sent to {email}. It expires in 10 minutes.",
  code: "Four-digit code",
  resend: "Resend code",
  cooldown: "Resend in {seconds}s",
  change: "Change email",
  privateNote:
    "Your email is used to deliver the code. No owner alert is sent.",
  alertNote: "The owner receives your email, project and unlock time.",
  acknowledgmentNote:
    "The owner receives your email, project, unlock time and acknowledgment.",
  demoNote: "Local demo. Use a made-up address. No email will be sent.",
  demoSend: "Get demo code",
  demoTitle: "Enter your code",
  demoCode: "Local demo code",
  networkError: "Couldn’t connect. Please try again.",
  serverError: "Could not process your request. Please try again later.",
  emailError: "Enter a valid email address.",
  workError: "Please use your work email address.",
  codeError: "Incorrect or expired code. Try again or request a new one.",
  waitError: "Please wait {seconds} seconds before requesting another code.",
  acknowledgmentError: "Please acknowledge the confidentiality request.",
};
export type Copy = Partial<typeof defaults>;
export type Theme = Partial<
  Record<
    | "font"
    | "headingFont"
    | "bg"
    | "fg"
    | "muted"
    | "border"
    | "accent"
    | "onAccent"
    | "error"
    | "radius"
    | "controlRadius"
    | "shadow"
    | "backdrop",
    string
  >
>;

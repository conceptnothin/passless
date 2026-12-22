export const defaults = {
  open: "Read case study",
  close: "Close",
  title: "Private case studies",
  codeTitle: "Check your inbox",
  intro:
    "We’ll email you a four-digit code. Access lasts {duration} in this browser.",
  duration: "{days} days",
  oneDay: "1 day",
  email: "Email",
  workEmail: "Work email",
  placeholder: "you@studio.com",
  send: "Unlock Case Studies",
  sending: "Sending…",
  verify: "Verify code",
  verifying: "Checking…",
  success: "Unlocked",
  retry: "Try again",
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
  demoNote: "Demo mode · Use a sample email. No email is sent.",
  demoIntro:
    "Try a four-digit code to access every story for {duration} in this browser.",
  demoSend: "Unlock Case Studies",
  demoTitle: "Enter your code",
  demoCode: "Local demo code",
  networkError: "Couldn’t connect. Please try again.",
  serverError: "Could not process your request. Please try again later.",
  emailError: "Enter a valid email address.",
  workError: "Please use your work email address.",
  codeError: "Incorrect or expired code. Try again or request a new one.",
  waitError: "Please wait {seconds} seconds before requesting another code.",
  acknowledgmentError: "Please check the box to continue.",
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
    | "success"
    | "onSuccess"
    | "error"
    | "onError"
    | "radius"
    | "controlRadius"
    | "shadow"
    | "backdrop",
    string
  >
>;

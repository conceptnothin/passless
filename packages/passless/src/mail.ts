export async function mail(to: string, subject: string, text: string) {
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

export function sendCode(email: string, code: string, name: string) {
  return mail(
    email,
    code + " is your verification code for " + name,
    "Your verification code is " +
      code +
      ".\n\nEnter it in the same browser within 10 minutes. If you didn’t request this code, you can ignore this email.",
  );
}

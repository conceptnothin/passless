"use client";
import { useEffect, useId, useState } from "react";
import type { policy } from "./core.js";

import { useRef, useLayoutEffect, type CSSProperties } from "react";
import { defaults, type Copy, type Theme } from "./copy.js";
import { Sheet } from "./sheet.js";

async function post(body: object) {
  const response = await fetch("/api/passless", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok && !result.error) throw Error();
  return result;
}

export function LockButton({ label = "Lock portfolio" }: { label?: string }) {
  const [error, setError] = useState(false);
  return (
    <>
      <button
        className="pl-lock"
        type="button"
        onClick={async () => {
          try {
            if (!(await post({ action: "lock" })).ok) throw Error();
            window.location.reload();
          } catch {
            setError(true);
          }
        }}
      >
        {label}
      </button>
      {error && <span role="alert">Couldn’t lock. Please try again.</span>}
    </>
  );
}

export function Form({
  project,
  work,
  statement,
  days,
  notify,
  demo,
  copy,
  theme,
  transport,
  onVerified,
}: ReturnType<typeof policy> & {
  project: string;
  demo: boolean;
  copy?: Copy;
  theme?: Theme;
  transport?: typeof post;
  onVerified?: (data: { ticket: string }) => void;
}) {
  const t = { ...defaults, ...copy };
  const style = Object.fromEntries(
    Object.entries(theme ?? {}).map(([key, value]) => [
      "--pl-" + key.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()),
      value,
    ]),
  ) as CSSProperties;
  const [email, setEmail] = useState("");
  const [cursor, setCursor] = useState(0);
  const [code, setCode] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState("");
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState<{
    id: string;
    preview?: string;
  }>();
  const [wait, setWait] = useState(0);
  const digits = useRef<HTMLInputElement>(null);
  const note = useId();
  const checkNote = useId();
  const errorNote = useId();
  const [missing, setMissing] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const before = useRef(0);
  useLayoutEffect(() => {
    const el = form.current;
    if (
      el &&
      before.current &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      el.animate(
        [
          { height: before.current + "px", overflow: "hidden" },
          { height: el.offsetHeight + "px", overflow: "hidden" },
        ],
        { duration: 310, easing: "cubic-bezier(.22,1,.36,1)" },
      );
    }
    before.current = 0;
  }, [challenge]);
  function switchStep(next?: { id: string; preview?: string }) {
    before.current = form.current?.offsetHeight ?? 0;
    setChallenge(next);
  }
  function positionDigit(event: React.PointerEvent<HTMLInputElement>) {
    const field = event.currentTarget;
    const slots = field.parentElement!.querySelectorAll("span");
    const index = Array.from(slots).findIndex(
      (slot) => event.clientX < slot.getBoundingClientRect().right + 6,
    );
    const position = Math.min(index < 0 ? 3 : index, field.value.length);
    field.setSelectionRange(position, position + 1);
    setCursor(position);
  }
  const title = challenge ? (demo ? t.demoTitle : t.codeTitle) : t.title;
  useEffect(() => {
    if (wait > 0) {
      const timer = setTimeout(() => setWait(wait - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [wait]);
  async function submit(action: "send" | "verify", value = code) {
    if (pending || success) return;
    setPending(action);
    setError("");
    try {
      const data = await (transport ?? post)({
        project,
        email,
        accepted,
        action,
        id: challenge?.id,
        code: value,
      });
      if (data.error) {
        if (data.retry) setWait(data.retry);
        setError(data.error);
        if (action === "verify") {
          setCode("");
          setCursor(0);
          digits.current?.focus();
        }
      } else if (data.ok) {
        setSuccess(true);
        setTimeout(
          () => (onVerified ? onVerified(data) : window.location.reload()),
          matchMedia("(prefers-reduced-motion: reduce)").matches ? 600 : 1200,
        );
      } else if (data.id) {
        switchStep(data);
        setCode("");
        setCursor(0);
        setWait(60);
      } else throw Error();
    } catch {
      setError(t.networkError);
    }
    setPending("");
  }
  const retry = !!challenge && !!error;
  const restartEntry = retry && code.length < 4;
  const button = success
    ? t.success
    : retry
      ? t.retry
      : pending === "verify"
        ? t.verifying
        : pending
          ? t.sending
          : challenge
            ? t.verify
            : demo
              ? t.demoSend
              : t.send;
  return (
    <Sheet style={style} title={title} openLabel={t.open} closeLabel={t.close}>
      <form
        ref={form}
        className="pl"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(challenge ? "verify" : "send");
        }}
        aria-busy={!!pending}
        data-status={success ? "success" : error ? "error" : undefined}
      >
        <div className="pl-icon" aria-hidden="true">
          <svg
            key={success ? "success" : challenge ? "code" : "email"}
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {success ? (
              <>
                <rect x="4.5" y="10" width="15" height="11" rx="3" />
                <path d="M8 10V7a4 4 0 0 1 8 0m-4 8v2" />
              </>
            ) : challenge ? (
              <>
                <rect x="2" y="5" width="20" height="14" rx="3" />
                <path d="m3 7 9 6 9-6" />
              </>
            ) : (
              <>
                <rect x="4.5" y="10" width="15" height="11" rx="3" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
              </>
            )}
          </svg>
        </div>
        <div key={challenge?.id ?? "start"} className="pl-step">
          <h2>{title}</h2>
          <p>
            {challenge ? (
              demo ? (
                <>
                  {t.demoCode} <strong>{challenge.preview}</strong>
                </>
              ) : (
                t.instructions.replace("{email}", email)
              )
            ) : (
              (demo ? t.demoIntro : t.intro).replace(
                "{duration}",
                days === 1
                  ? t.oneDay
                  : t.duration.replace("{days}", String(days)),
              )
            )}
          </p>
          {challenge ? (
            <div
              className="pl-digits"
              data-error={!!error}
              data-ready={success}
            >
              <input
                ref={digits}
                onPointerUp={positionDigit}
                onSelect={(event) =>
                  setCursor(event.currentTarget.selectionStart ?? 0)
                }
                name="one-time-code"
                enterKeyHint="done"
                autoFocus
                aria-label={t.code}
                aria-invalid={!!error}
                aria-describedby={error ? errorNote : undefined}
                type="text"
                required
                inputMode="numeric"
                pattern="[0-9]{4}"
                autoComplete="one-time-code"
                maxLength={4}
                value={code}
                readOnly={!!pending || success}
                onChange={(e) => {
                  const next = e.target.value.replace(/\D/g, "");
                  setCode(next);
                  setCursor(e.currentTarget.selectionStart ?? next.length);
                  setError("");
                  if (next.length === 4) void submit("verify", next);
                }}
              />
              {[0, 1, 2, 3].map((i) => (
                <span
                  aria-hidden="true"
                  data-active={i === cursor && !pending && !success}
                  key={i}
                >
                  <b key={code[i]}>{code[i]}</b>
                </span>
              ))}
            </div>
          ) : (
            <>
              <label>
                {work ? t.workEmail : t.email}
                <input
                  type="email"
                  required
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={t.placeholder}
                  maxLength={254}
                  value={email}
                  readOnly={!!pending}
                  aria-invalid={!!error}
                  aria-describedby={error ? errorNote : note}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError("");
                  }}
                />
              </label>
              {statement && (
                <label className="pl-check">
                  <input
                    type="checkbox"
                    required
                    aria-invalid={missing}
                    aria-describedby={missing ? checkNote : undefined}
                    onInvalid={(e) => {
                      e.preventDefault();
                      setMissing(true);
                      setError("");
                      e.currentTarget.focus();
                    }}
                    checked={accepted}
                    disabled={!!pending}
                    onChange={(e) => {
                      setAccepted(e.target.checked);
                      setMissing(false);
                    }}
                  />
                  <span>{statement}</span>
                </label>
              )}
            </>
          )}
        </div>
        {missing && (
          <div role="alert" id={checkNote}>
            {t.acknowledgmentError}
          </div>
        )}
        {error && (
          <div id={errorNote} role="alert">
            {error}
          </div>
        )}
        <button
          className="pl-primary"
          disabled={!!pending || success}
          data-success={success}
          type={restartEntry ? "button" : "submit"}
          onClick={
            restartEntry
              ? (event) => {
                  event.preventDefault();
                  setError("");
                  digits.current?.focus();
                }
              : undefined
          }
        >
          <span aria-live="polite" aria-atomic="true">
            <span key={button}>
              {pending && <i aria-hidden="true" />}
              {(success || retry) && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  {retry ? (
                    <path d="m8.5 8.5 7 7m0-7-7 7" />
                  ) : (
                    <path
                      className="pl-tick"
                      pathLength="1"
                      d="m7.6 12.2 3 3 5.9-6.3"
                    />
                  )}
                </svg>
              )}
              {button}
            </span>
          </span>
        </button>
        {challenge ? (
          <div className="pl-actions">
            <button
              type="button"
              disabled={!!pending || wait > 0 || success}
              onClick={() => submit("send")}
            >
              {wait ? t.cooldown.replace("{seconds}", String(wait)) : t.resend}
            </button>
            <button
              type="button"
              disabled={!!pending || success}
              onClick={() => {
                switchStep();
                setAccepted(false);
                setError("");
                setCode("");
                setCursor(0);
              }}
            >
              {t.change}
            </button>
          </div>
        ) : (
          <small id={note}>
            {demo
              ? t.demoNote
              : notify
                ? statement
                  ? t.acknowledgmentNote
                  : t.alertNote
                : t.privateNote}
          </small>
        )}
      </form>
    </Sheet>
  );
}

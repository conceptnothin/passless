import { Gate, hasAccess } from "../passless";
import { LockButton } from "@conceptnothin/passless";

function Mark() {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M1 16A15 15 0 1 0 31 16 15 15 0 1 0 1 16m8-5.5a2.5 2.5 0 0 1 2.5-2.5h9a2.5 2.5 0 0 1 2.5 2.5v3a2.5 2.5 0 0 0 0 5v3a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 9 21.5v-3a2.5 2.5 0 0 0 0-5z"
      />
      <path d="M14 14a2 2 0 1 1 3.15 1.64L18 20h-4l.85-4.36A2 2 0 0 1 14 14" />
    </svg>
  );
}

function AccessPass({ open = false }: { open?: boolean }) {
  return (
    <div className="deck" aria-hidden="true">
      <div className="leaf silver" />
      <div className="leaf pearl" />
      <div className="leaf pass">
        <div className="foil" />
        <svg
          className="engraving"
          viewBox="0 0 340 208"
          fill="none"
          stroke="url(#ink)"
          strokeWidth=".72"
        >
          <defs>
            <linearGradient id="ink" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop stopColor="#777" />
              <stop offset=".46" stopColor="white" />
              <stop offset=".7" stopColor="#999" />
              <stop offset="1" stopColor="white" />
            </linearGradient>
          </defs>
          {Array.from({ length: 56 }, (_, i) => (
            <path
              key={i}
              d={`M${-24 + i * 2} 241 C ${-58 + i * 4} ${-115 + i * 6.5}, ${173 + i * 2} ${340 - i * 5}, ${225 + i * 4} -32`}
            />
          ))}
        </svg>
        <div className="pass-brand">
          <Mark />
          Passless
        </div>
        <div className="serial">
          {open ? "ACCESS GRANTED" : "PRIVATE ACCESS"}
        </div>
        <svg
          className="seal"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        >
          <rect x="5" y="10" width="14" height="11" rx="3" />
          <path
            d={open ? "M8 10V7a4 4 0 0 1 8 0" : "M8 10V7a4 4 0 0 1 8 0v3"}
          />
          <path d="M12 15v1" />
        </svg>
      </div>
    </div>
  );
}

export default async function Page() {
  const unlocked = await hasAccess();
  return (
    <>
      <header className="mast">
        <strong>
          <Mark />
          Passless
        </strong>
        <a href="https://github.com/conceptnothin/passless">
          View on GitHub <span aria-hidden="true">↗</span>
        </a>
      </header>
      <main>
        {!unlocked && (
          <div className="intro">
            <AccessPass />
            <h1>
              Private work. <span>No passwords.</span>
            </h1>
            <p>One four-digit email code unlocks your portfolio.</p>
          </div>
        )}
        <Gate project="passless">
          <article className="story">
            <div className="story-head">
              <span>Case study &nbsp; / &nbsp; 01</span>
              <LockButton label="Replay demo" />
            </div>
            <h1>Inside Passless</h1>
            <p>
              When a recruiter opens a portfolio, the work is one click away.
              Unless they have to go hunting for a password.
            </p>
            <div className="exhibit">
              <AccessPass open />
            </div>
            <h2>Keep the reader on the page.</h2>
            <p>
              We kept the designer’s own project link. Selecting it opens a
              small dialog on desktop or a sheet within thumb’s reach on mobile.
              Closing it leaves the reader exactly where they started.
            </p>
            <h2>Four digits, one field.</h2>
            <p>
              Four boxes make a short code easy to scan. Underneath, a single
              input lets the reader type, paste or accept an autofill
              suggestion. The fourth digit submits the code.
            </p>
            <h2>Once is enough.</h2>
            <p>
              The checkmark appears after the server verifies the code. That
              same browser can then open every story in the portfolio for the
              access period the designer chose.
            </p>
            <a href="https://github.com/conceptnothin/passless#install-with-ai">
              Add Passless to your portfolio ↗
            </a>
          </article>
        </Gate>
      </main>
    </>
  );
}

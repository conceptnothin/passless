import { Gate } from "../passless";
import { LockButton } from "@conceptnothin/passless";

export default function Page() {
  return (
    <>
      <header>
        <strong>Rowan Studio</strong>
        <span>Product design</span>
      </header>
      <main>
        <div className="art" aria-hidden="true">
          <svg viewBox="0 0 480 300" fill="none" strokeWidth="20">
            <path
              stroke="#bababa"
              d="M-30 48H90Q120 48 146 74L290 218Q310 238 340 238H520"
            />
            <path
              stroke="#eeeeee"
              d="M-30 235H105Q135 235 155 215L300 70Q320 50 350 50H510"
            />
            <path
              stroke="#828282"
              d="M-20 266H120Q150 266 170 246L315 101Q335 81 365 81H510"
            />
            <g stroke="#111111" strokeWidth="6" fill="#ffffff">
              <circle cx="85" cy="48" r="12" />
              <circle cx="365" cy="50" r="12" />
              <circle cx="85" cy="266" r="12" />
              <circle cx="365" cy="238" r="12" />
              <rect
                x="207"
                y="129"
                width="24"
                height="58"
                rx="12"
                transform="rotate(-45 219 158)"
              />
            </g>
          </svg>
        </div>
        <section>
          <small>Transit design / 01</small>
          <h1>Atlas</h1>
          <p>Helping commuters find their next connection at a glance.</p>

          <Gate project="atlas">
            <article>
              <small>FIELD NOTES / 01</small>
              <h2>Start with the platform.</h2>
              <p>
                We watched riders pause at the bottom of the stairs. The
                departure board sorted trains by time, but the first decision
                was which staircase to take.
              </p>
              <p>
                We grouped departures by platform and tested the new signs at
                walking speed. Riders could choose a direction before they
                reached the stairs.
              </p>
              <LockButton />
            </article>
          </Gate>
        </section>
      </main>
      <footer>
        Example portfolio{" "}
        <a href="https://github.com/conceptnothin/passless">
          Passless on GitHub ↗
        </a>
      </footer>
    </>
  );
}

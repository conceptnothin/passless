# Passless

Share portfolio case studies without handing out a password. A reader clicks **Read case study**, enters their email, and types or pastes a four-digit code. The fourth digit triggers verification. One code opens all your gated stories in that browser.

The form opens in a **centered dialog on desktop** and a **bottom sheet on phones**. Only the trigger appears on the page. Readers can close it, press Escape, or swipe down from the handle. Motion respects reduced-motion preferences.

[Install with AI](#install-with-ai) · [Watch the demo](https://github.com/conceptnothin/passless/releases/download/v0.4.1/Passless-demo.mp4) · [Try it locally](#try-the-demo)

<p>
  <a href="https://github.com/conceptnothin/passless/releases/download/v0.4.1/Passless-demo.mp4"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/demo.png"><img src="docs/passless.gif" alt="Passless demo from the launch button through email, confidentiality, four digits and the Unlocked checkmark" width="62%"></picture></a>
  <img src="docs/mobile.png" alt="Mobile bottom sheet over the Passless demo" width="29%">
</p>

[Framer and Webflow](#connect-framer-or-webflow) · [Other options](#use-any-site) · [Next.js](#install-in-an-existing-portfolio) · [Customize](#make-it-yours) · [Go live](#go-live) · [Privacy](#privacy-and-limits)

## Install with AI

Copy this into Claude, ChatGPT, or your coding assistant. If it can’t open GitHub, attach this README and the guide for your platform. Keep API keys and private case studies out of chat.

```text
Add Passless to my portfolio using the current setup guides at
https://github.com/conceptnothin/passless
If you can’t open the repo, ask me for the README. Ask what platform I
use and which projects to protect if that isn’t clear.

Keep my design and use my existing links to open the work email popup
or mobile bottom sheet. Use a four-digit code. Ask if I want the
“I’ll keep the work private.” checkbox or owner notifications.

For Framer or Webflow, walk me through Cloudflare and Resend in my own
accounts and show me where to paste the script and links from /setup.
For Next.js App Router, use the released package. For other sites, pick
the simplest supported setup from the README.

Edit the project if you can, or give me exact steps and snippets.
Keep private content off public pages and assets. Show me where to save
keys privately. Never ask for secrets in chat. Test with sample content,
a wrong code and a successful unlock. Ask before publishing, sending
real email or enabling paid services.
```

## Connect Framer or Webflow

**[Deploy to your Cloudflare account](https://deploy.workers.cloudflare.com/?url=https://github.com/conceptnothin/passless)** · [Setup guide and screenshots](cloud/README.md)

Use your own Resend sender and Cloudflare account. No Node.js server or separate database setup is needed. Configure your Resend key and a private setup password in Cloudflare. Open `/setup` on your Worker to paste your stories and choose the confidentiality settings.

Point each existing button to its generated link and paste one script into your site. Or select **Copy AI prompt** and give your site builder the generated instructions. Readers see the popup on your portfolio. Verified readers open the private text on your Worker.

## Use any site

**You can keep your portfolio on its current platform.** Choose the setup your site supports.

| Your website | How to connect |
| --- | --- |
| HTML, WordPress or another site with page-level scripts and your own Node host | Add the link and script below. The popup appears over your existing page. |
| A site that only accepts links | Link to a story on your reader. Readers verify there. |
| Next.js App Router | Use [the package](#install-in-an-existing-portfolio) to unlock stories in place. |

[Download the standalone reader](https://github.com/conceptnothin/passless/releases/download/v0.4.1/passless-standalone-0.4.1.zip) · [Setup and hosting guide](standalone/README.md)

With the ZIP extracted, run `node server.mjs --demo` and visit [127.0.0.1:4310](http://127.0.0.1:4310). The standalone reader uses Node.js 22+ and has no install step. For a live site, host the reader on your own domain, add your private HTML stories and allow your portfolio origin. Then paste this into your public site, using your own reader URL.

```html
<a data-passless="atlas" href="https://work.example.com/work/atlas">Read case study</a>
<script defer src="https://work.example.com/passless.js"></script>
```

After verification, the standalone reader opens the story on its own domain. Keep private content off public pages. The popup cannot make already published HTML private.

## Try the demo

For the Next.js example, follow the steps below.

Use Node.js 24 and npm for local development. You can also fork this repo and edit [the example](example/app/page.tsx) as a starting point.

```sh
git clone https://github.com/conceptnothin/passless.git
cd passless
npm ci
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Click **Try the demo**, use `alex@studio.example`, check the box and choose **Unlock Case Studies**. Enter the four digits shown in the popup. The button changes to **Unlocked**, then the case study opens. **Replay demo** resets access.

The video shows the inbox instructions a reader sees on a live site. The local demo displays the code in the popup so you can test without sending email. It uses temporary memory. Use only sample content. You can change the checkbox, copy and theme in [example/passless.ts](example/passless.ts). The demo option only runs in development. Production requires the credentials below.

## Install in an existing portfolio

Using a site builder? Follow [the no-server setup](cloud/README.md). The rest of this section is for Next.js.

The optional Next.js package targets Next.js 16 App Router, React 19 and the Node.js runtime. The site needs a server and JavaScript. Static export, Pages Router and sites hosted under a base path are outside the scope of this release.

**1. Install the versioned package from GitHub Releases.** No fork, registry account or GitHub token is needed.

```sh
npm install https://github.com/conceptnothin/passless/releases/download/v0.4.1/conceptnothin-passless-0.4.1.tgz
```

**2. Create `passless.ts` next to the `app` folder.** If you use `src/app`, put this in `src/passless.ts`. Keep this file server-side.

```ts
import { createPassless } from '@conceptnothin/passless'

export const { Gate, POST, hasAccess } = createPassless({
  name: 'Your Portfolio',
  projects: { atlas: 'Atlas transit redesign' },
  workEmailOnly: true,
  confidentiality: 'I’ll keep the work private.',
  rememberDays: 30,
  demo: process.env.PASSLESS_DEMO === 'true',
})
```

**3. Create `app/api/passless/route.ts`** and import the stylesheet once in your root layout.

```ts
// app/api/passless/route.ts
export { POST } from '../../../passless'
```

```tsx
// app/layout.tsx
import '@conceptnothin/passless/styles.css'
```

**4. Wrap the private part of a server-rendered page.** Leave the public preview outside the gate.

```tsx
// app/atlas/page.tsx
import { Gate } from '../../passless'
import { LockButton } from '@conceptnothin/passless'

export default function Atlas() {
  return (
    <main>
      <h1>Atlas</h1>
      <p>A new way to find your next train.</p>
      <Gate project="atlas">
        <article>
          <h2>Behind the scenes</h2>
          <p>Replace this paragraph with your private story.</p>
          <LockButton label="Lock portfolio" />
        </article>
      </Gate>
    </main>
  )
}
```

Set `PASSLESS_DEMO=true` in `.env.local`, restart `npm run dev` and visit `http://localhost:3000/atlas`. Add each additional slug and title to `projects`, then use the matching slug on its gate. All projects share one access policy.

## Make it yours

After an incorrect or expired code, the reader can type again immediately or select **Try again**. The checkmark and **Unlocked** appear only after verification succeeds. Use `theme.error` and `theme.success` to change the colors, and `copy.retry` and `copy.success` to change the labels.

<p>
  <img src="docs/retry.png" alt="Invalid code with a red Try again button" width="48%">
  <img src="docs/unlocked.png" alt="Successful verification with a green Unlocked button" width="48%">
</p>

Add these options inside `createPassless({ ... })`. The form inherits your site's font by default. Load your fonts in your layout before referencing them.

```ts
copy: {
  open: 'View private work',
  title: 'Take a closer look',
  intro: 'One code gives you access for {duration}.',
  placeholder: 'name@company.com',
  send: 'Email my code',
  codeTitle: 'Check your email',
  instructions: 'We sent four digits to {email}.',
  success: 'You’re in',
  retry: 'Try again',
},
theme: {
  font: 'var(--font-sans, system-ui)',
  headingFont: 'Georgia, serif',
  bg: '#ffffff',
  fg: '#222222',
  accent: '#111111',
  onAccent: '#ffffff',
  success: '#08764b',
  onSuccess: '#ffffff',
  error: '#b42318',
  onError: '#ffffff',
  radius: '24px',
  controlRadius: '12px',
  backdrop: 'rgb(0 0 0 / 40%)',
},
```

See [all copy keys and theme tokens](packages/passless/src/copy.ts) and [the stylesheet](packages/passless/styles.css). Override `.pl-root > .pl-primary` to style the launch button separately. Demo mode uses `demoSend` and `demoTitle`. Keep notification disclosures accurate if you rewrite them.

| Option | Default | What it controls |
| --- | --- | --- |
| `confidentiality` | `false` | Omit to hide the checkbox, use `true` for the built-in courtesy statement, or pass a custom sentence. When shown, it’s required. |
| `workEmailOnly` | `true` | Filters common personal email domains. Set to `false` to welcome personal addresses. |
| `rememberDays` | `30` | Browser access for 1 to 365 days. |
| `notify` | `false` | Send the owner an email for each successful verification. |
| `name` | My portfolio | Appears in the reader's email subject. |
| `demo` | `false` | Local preview only. The included example opts in by default in development. |

## Go live

For Framer and Webflow use the [Cloudflare setup](cloud/README.md). For standalone sites use the [reader deployment guide](standalone/README.md). For the Next.js package follow these steps.

1. Verify a sending domain in [Resend](https://resend.com/domains) and [create an API key](https://resend.com/api-keys). Use a sender on that domain.
2. Create a database in [Upstash Redis](https://console.upstash.com/redis). Copy its REST URL and read/write REST token. The store must allow Redis scripts.
3. Generate a unique server secret with `openssl rand -hex 32`. Keep it stable between deployments.
4. Copy [the environment template](example/.env.example) into your app's `.env.local` for local testing with real delivery. In the forked demo this file lives in `example/`. Add the same variables to your deployment's server settings, with the public HTTPS origin. Never use a `NEXT_PUBLIC_` prefix or commit credentials.

```dotenv
PASSLESS_DEMO=false
PASSLESS_ORIGIN=https://portfolio.example
PASSLESS_SECRET=replace-with-your-generated-secret
PASSLESS_FROM="Your Portfolio <access@portfolio.example>"
RESEND_API_KEY=replace-me
UPSTASH_REDIS_REST_URL=https://your-database.upstash.io
UPSTASH_REDIS_REST_TOKEN=replace-me
# Only required with notify: true
PASSLESS_NOTIFY_TO=owner@portfolio.example
```

5. Deploy your app with its normal Next.js server build. For the forked workspace use `npm ci` and `npm run build` at the repository root, then `npm run start -w example`. For a local production build use the exact local origin, including port. Use one canonical host in production and redirect aliases to it.
6. Test with a fresh browser and an inbox you control. Confirm that the locked response excludes the story, a code arrives, opening a second study requires no new code and clicking **Lock portfolio** hides the private content again. Check owner alerts separately if enabled.

## Email code autofill

Passless uses a single `autocomplete="one-time-code"` input, visually split into four digits. Typing, pasting or accepting a suggested code submits it automatically. On supported Apple devices, [Mail can suggest email codes in Safari](https://www.apple.com/ios/ios-17/pdf/iOS_All_New_Features.pdf). [Connect Gmail to Apple Mail](https://support.apple.com/en-sg/102619) to use that route. Detection depends on the device and mail setup. A Gmail-only app setup may require copy and paste. Personal Gmail addresses require `workEmailOnly: false`. Company addresses hosted by Google Workspace can use the default setting.

## Privacy and limits

- Passless verifies access to an inbox. A domain filter cannot confirm employment. The optional statement asks readers to respect your work. Only share material you have permission to disclose.
- The server checks the checkbox at both steps. Changing the statement invalidates earlier sessions. Alerts include the verified address, requested project, time and any accepted wording. This records a verification event, which does not establish that someone read the story. Alerts are best effort.
- With alerts off, there is no reader directory. Redis stores short-lived keyed digests and counters. Resend processes delivery addresses and message content. Review provider retention and your own inbox practices. The signed, HTTP-only cookie contains an expiry and signature. **Lock portfolio** clears this browser's cookie. Rotate the secret to invalidate all sessions.
- Codes expire after 10 minutes or five wrong guesses. Resends have a 60-second cooldown. Production caps sends at five per address and 100 per site per hour, plus 15 per IP when the Vercel forwarding header is available.
- The gate controls server-rendered content. Public files, client bundles, metadata and independent endpoints stay public unless you protect them too. Keep private text in Server Components. Use `await hasAccess()` before serving sensitive files, data or server actions, and return private, uncached responses. Avoid placing private assets in `public/`. See [Next.js authorization guidance](https://nextjs.org/docs/app/guides/authentication).

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Origin error | Match `PASSLESS_ORIGIN` to the address bar including scheme and local port. |
| No code | Verify Resend sender, spam folder, API key and Upstash REST credentials. Use a fresh code after restarting the local demo. |
| The form shows a demo code | Set `PASSLESS_DEMO=false` and restart the development server. |
| The popup looks unstyled | Import the package CSS in the root layout. Check global button, input and dialog rules. |
| Access resets | Check cookies, consistent secret, policy settings and host. |

## Interaction design

[Transitions.dev](https://transitions.dev/) is the single motion reference. The [button press](https://transitions.dev/transitions/button-press-and-hover/), [loading state](https://transitions.dev/transitions/button-loading/) and [success check](https://transitions.dev/transitions/success-check/) are adapted to native dialogs, CSS, SVG and the Web Animations API. No motion library is required. Change `copy.success` to customize “Unlocked”. Reduced motion keeps the confirmation visible without animating it.

## Contributing

Run `npm test` for policy and request tests, `npm run build` for the example production build and `npm run pack:passless` to build a release archive. Run `npm run test:standalone` for the cross-site plain HTML integration after installing Chromium. For browser tests, run `npx playwright install chromium` and `npm run dev`, then `npm run test:browser` in another terminal. Run `npm run build:package` after editing package source. CI runs the production scripts against a disposable Redis service with mocked email delivery.

[MIT license](LICENSE)

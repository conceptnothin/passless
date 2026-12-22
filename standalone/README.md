# Passless for any website

Keep your existing portfolio. A link and a script open the Passless dialog on your page. After verification the browser navigates to the private story on a small Node.js server you control. This server is called the reader. You can give it a subdomain like `work.example.com`.

## Preview

[Download the standalone ZIP](https://github.com/conceptnothin/passless/releases/download/v0.4.0/passless-standalone-0.4.0.zip), unzip it, and open a terminal in the extracted folder. With Node.js 22 or newer run

```sh
node server.mjs --demo
```

Visit [127.0.0.1:4310](http://127.0.0.1:4310). Click the Atlas link and enter `alex@studio.example`. The demo displays the code in the popup without sending an email. It binds to the local machine. No npm install, Next.js, database or email credentials are needed to try the ZIP.

Working from the source repository instead? Use `npm ci` and `npm run demo:standalone` from the repository root. `npm run build:standalone` creates the same reader in `standalone/dist`.

## Connect your site

1. Edit `config.mjs`. Give each story a short slug and a public title. Use lowercase letters, numbers and hyphens for slugs. Set `confidentiality` to `true`, `false` or your own wording. Set `workEmailOnly: false` if you want to allow personal Gmail addresses. See the [customization guide](https://github.com/conceptnothin/passless#make-it-yours).
2. Put a trusted HTML fragment for each story in `stories/<slug>.html`. Replace the sample `stories/atlas.html`. The reader supplies the document shell and lock button. Keep these files on the server. Avoid adding sensitive stories to a public fork, static hosting folder, public CMS endpoint or site search. Anyone can download files that are already public. This release serves text and HTML, with no protected file hosting for separate images or video.
3. Deploy the extracted folder to a Node.js host with HTTPS. Start it with `node server.mjs`. The server listens on the host's `PORT` or 4310. Set the server variables below. Restart after changing the configuration.
4. Replace the domains in this snippet, put the link on your public page and load the script once. Style the link however you like. You can also add `data-passless="atlas"` to an existing button.

```html
<a href="https://work.example.com/work/atlas" data-passless="atlas">
  Read case study
</a>
<script defer src="https://work.example.com/passless.js"></script>
```

The script needs to run on the top-level page. Use your builder’s page-level custom code feature. Sandboxed HTML blocks can limit the popup to a small frame. If the builder only allows links, link directly to `https://work.example.com/work/atlas`. The popup will open on the reader when the visitor selects the story. The reader requires JavaScript.

### Server environment

```dotenv
PASSLESS_ORIGIN=https://work.example.com
PASSLESS_SITES=https://www.example.com,https://example.com
PASSLESS_SECRET=replace-with-a-unique-random-secret
PASSLESS_FROM="Studio <access@example.com>"
RESEND_API_KEY=replace-me
UPSTASH_REDIS_REST_URL=https://your-database.upstash.io
UPSTASH_REDIS_REST_TOKEN=replace-me
# Only if notify is true
PASSLESS_NOTIFY_TO=owner@example.com
```

- `PASSLESS_ORIGIN` is the reader itself. `PASSLESS_SITES` lists trusted public portfolio origins that can start verification. Include scheme and host, with no path, wildcard or trailing slash. Use a subdomain of your portfolio for the reader when possible.
- Generate the secret with `openssl rand -hex 32`. Verify a sender and create an API key in [Resend](https://resend.com/domains). Copy the read/write REST URL and token from [Upstash Redis](https://console.upstash.com/redis). Set them only on the server.
- If your site sets a Content Security Policy, allow the reader origin for `script-src`, `connect-src` and `form-action`. The popup uses a style element in its shadow root. If your policy disallows it, use a direct reader link.
- The popup uses a short-lived ticket for a one-time POST. The reader then sets its own HTTP-only cookie. On unrelated domains browser cookie restrictions may ask returning readers to verify again in the popup. Visiting the reader directly still permits an existing session.
- Use a fresh browser to verify that the private story only appears after verification, the back button returns to your portfolio and **Lock portfolio** hides the story again. Verify real delivery before sharing the link.

### Test a plain HTML site locally

Run `PASSLESS_SITES=http://127.0.0.1:8080 node server.mjs --demo` in the extracted reader folder. In a **separate public test folder** create `index.html` with the snippet above, replacing both occurrences of `https://work.example.com` with `http://127.0.0.1:4310`. Serve that folder with `python3 -m http.server 8080 --bind 127.0.0.1`, then visit [the test page](http://127.0.0.1:8080). Never point the static file server at your reader folder.

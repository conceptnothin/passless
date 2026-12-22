# Connect Framer or Webflow

Your website keeps its existing design. Passless opens a popup over it, sends a four-digit code through your Resend account and opens the private text on your own Cloudflare Worker. Cloudflare runs the code and provides storage. You don't need a terminal, Node server, Google account, or Redis for this option.

## 1. Connect your accounts

1. [Verify a domain in Resend](https://resend.com/domains). Use a sender on that domain, such as `work@yourdomain.com`. Create a [sending-only key](https://resend.com/api-keys), preferably scoped to that domain.
2. [Deploy Passless to your own Cloudflare account](https://deploy.workers.cloudflare.com/?url=https://github.com/conceptnothin/passless). Sign in and connect your Git provider when asked. Use the repository root, the default Worker configuration and the included storage binding. The Worker build uses `node cloud/build.mjs` automatically through Wrangler. If prompted for commands, leave the separate build field blank and use `npm run deploy` for deployment.
3. Configure two **secret** values. If they aren't requested during deployment, open your Worker’s Settings → Variables and Secrets, add both as secrets, then deploy the changes.

| Secret | Value |
| --- | --- |
| `RESEND_API_KEY` | Your sending-only key. |
| `PASSLESS_ADMIN` | A new random password of at least 20 characters. Save it in your password manager. |

Never put either value into an AI prompt, site snippet, Git repository or public environment variable. Only the designer controls these accounts. Check your [Resend](https://resend.com/pricing) and [Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/) limits. Requests and messages use your quotas, including unsuccessful verification attempts that sent mail.

## 2. Add your work

Open the deployed Worker address with `/setup` at the end. For example, `https://passless.your-account.workers.dev/setup`. Sign in with the setup password.

- Enter the published HTTPS site, including `www` if used. The exact origin matters. Only one portfolio origin is active at a time.
- Add your sender address and optional alert address. Alerts include the reader's email, title, time and acknowledgment if enabled.
- Add up to ten private stories as plain text. Stay under 90 KB combined. Titles are public. Body text is stored in the Worker’s Durable Object and displayed after verification.
- Choose whether to require a work email and the confidentiality checkbox. The button defaults to black. Use a dark custom color for white text.
- Select **Save and get snippet**. Each story has a stable link. Use **Copy link** on the relevant story.

![Passless setup screen with the portfolio form and generated installation snippet](../docs/setup.png)

## 3. Connect the link and paste once

Point your existing project card or button at its copied link. Leave it as a normal same-tab link. Then select your site builder and copy the snippet. One script covers all story links on that site.

- **Framer** — In [Project Settings → Custom Code](https://www.framer.com/help/articles/how-to-add-custom-code/), add the script at the end of the body, set it to run once, and publish.
- **Webflow** — In [Site settings → Custom code](https://help.webflow.com/hc/en-us/articles/33961357265299-Custom-code-in-head-and-body-tags), paste it in Footer code. Save and publish. Your plan must support custom code.
- **AI builder** — Use **Copy AI prompt** in setup and give that text to your site builder. It contains the public script and link mapping. It leaves out private stories and credentials.
- **Links only** — Skip the script. The link takes readers to the Worker where they can open the verification popup.

Avoid embedding the script in an iframe. Remove any public copy of the private work, including CMS pages and separately accessible files. Changing a link does not secure an existing public page.

## Check before sharing

Test on the published site in a private browser window. Check that the dialog opens, the email arrives and the story appears only after verification. Test **Lock portfolio**. If a preview domain fails, check your configured site origin. If email fails, verify your sender, API key, quota and spam folder.

The API limits code requests per address, per IP when available and across the Worker. This doesn't eliminate abuse. The endpoint is public and a domain setting alone cannot prevent automated requests. Monitor usage and revoke your sender key if necessary. A successful code unlocks the whole portfolio for 30 days in the reader browser. Cross-site cookie restrictions can cause the popup to request verification again. To reset the setup password, replace `PASSLESS_ADMIN` in your Worker secrets. Changing the password does not revoke existing reader access.

## For contributors

Run `npm ci` and `npx playwright install chromium`. Run `npm run test:cloud` for the setup and browser flow in Miniflare with mocked Resend. Check deployment packaging with `npx wrangler deploy --dry-run`. [Cloudflare deployment button documentation](https://developers.cloudflare.com/workers/platform/deploy-buttons/) explains how provisioning works.

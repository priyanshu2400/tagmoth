# Tagmoth

**Implementation status** — The [live editor](https://tagmoth-app.pages.dev/) and viewer run on Cloudflare Workers with D1. Terraform provisioned the three resources. The public smoke test verified publishing, concurrent edits, rollback and deletion. See [setup instructions](README.md).

**Goal** — A visitor can paste HTML or upload one file, preview it, publish it and open the resulting link on another device. The link works while the publisher's laptop is off. The publisher can remove the page before it expires.

**Budget** — Target ₹0 per month on free plans. Use separate `pages.dev` addresses for the editor and public viewer. Keep the original Worker addresses for compatibility.

**Public sharing** — The viewer supports custom addresses, per-version titles and descriptions, a full-screen layout and a small options menu. The shared D1 database reserves names through 30 days after expiry.

| Milestone | Deliverable | Estimated effort |
| --- | --- | --- |
| 1. Hosted product | A working public link, isolated preview, expiry and owner deletion | 12–18 hours |
| 2. Infrastructure and releases | Reviewed Terraform plans, automated deployments, version history and tested rollback | 8–12 hours |

## Milestone 1 — Publish the first page

### First working session · 2–3 hours

- [x] Create a standalone project in this directory with React, TypeScript, Vite and Wrangler. Keep the application and the page viewer in the same repository.
- [x] Build one editor with **Upload HTML**, **Paste HTML**, and **Try an example**. All three populate the same source field. Use a small, self-contained event invitation as the example.
- [x] Add a sandboxed preview and a file size indicator. Show which features the preview blocks. Verify the example on a narrow screen and a desktop.

**First checkpoint** — Paste the example, edit its title, then upload the equivalent file. Both paths show the same preview, and pasted scripts cannot modify the editor.

### Publish and share · 4–6 hours

- [x] Run the app and viewer as separate Workers on two local origins using one D1 database. Use separate hostnames when deploying.
- [x] Allow 1 MiB of UTF-8 HTML per version, measured on the server. Support embedded CSS and inline images. Start with static HTML. Explain the limits on scripts, forms, remote assets and navigation before publishing.
- [x] Apply the same static rendering policy to the local preview and the public page. Use a maintained HTML sanitizer with an explicit allowlist, a scriptless sandbox and a restrictive Content Security Policy. Block scripts, forms, redirects, pop-ups and network loads. Render user content only inside the frame. Keep the viewer's report link and user-content label outside it.
- [x] Validate HTTPS, email and phone links in the trusted shell and open them on visitor activation. Protect unsaved editor drafts with a confirmation in previews.
- [x] Offer optional inline JavaScript per version. Start published interactive pages automatically, require Run preview in the editor, isolate the document in a sandbox with an opaque origin, and keep Stop and Report in the trusted shell. Test both modes in Chromium.
- [x] Offer expiry after 1 hour, 24 hours (default) or 7 days. Generate a random public ID and a separate high-entropy owner token. Store only the token hash. Return the token once and offer to save it privately. **Copy public link** must copy only the viewer URL.
- [x] Add server-side upload throttling, a way to report a page by ID and an operator takedown procedure before opening anonymous uploads. Keep file contents and owner tokens out of logs.

| Request | Expected behavior |
| --- | --- |
| `POST /api/pages` on the app | Validate HTML and lifetime. Return `201` with the public URL, expiry and private owner token. Return `413` for oversized uploads. |
| `GET /p/{id}` on the viewer | Render an active page. Return `404` for an unknown, deleted or expired ID. Send `Cache-Control: no-store` for page responses. |
| `DELETE /api/pages/{id}` on the app | Require the owner token in the authorization header. Delete the page and return `204`. An invalid token leaves the page intact. |

### Expiration and deployment · 3–4 hours

- [x] Store public IDs, hashed keys, expiry and the active revision on pages. Store HTML and creation times on revisions. Index expiry and check it on every read.
- [x] Run hourly cleanup in bounded batches using a Cron Trigger. Reject new uploads before storage is full and keep reads and deletes available. Track stored bytes, including revisions once introduced.
- [x] Provision the live database and Worker identities with Terraform. Run Wrangler migrations, deploy both Workers and verify their public URLs.

### Public demo acceptance test · 3–5 hours

- [ ] On a phone or in a signed-out browser, open the live editor, try the example, publish it and open the copied URL. Repeat with a file and with pasted HTML.
- [x] Confirm that the public URL and viewer response contain no deletion credential. Verify unauthorized deletion fails and authorized deletion makes the next request return `404`.
- [x] Test access to an expired local record before cleanup. Invoke the scheduled handler and verify that it removes expired content and preserves an active page.
- [ ] Verify blocked features in the browser, including attempts to navigate the parent window. Check that a large file is rejected before storage and a failed publish preserves the draft.

## Milestone 2 — Automate releases and prove rollback

### Terraform adoption · 3–4 hours

- [ ] Create `infra/` with a pinned Cloudflare provider, committed dependency lock file and remote state with locking in HCP Terraform Free. Keep state files, plans and credentials out of Git.
- [x] Review the plan to create all three resources. Terraform owns infrastructure and Wrangler manages releases.
- [x] Verify a follow-up plan shows zero changes after publishing.
- [ ] Verify the database ID and an existing page survive the next deployment.

### GitHub Actions · 2–3 hours

- [ ] **Pull requests** — Run type checks, tests, builds, Terraform formatting and validation. Run a read-only plan for trusted infrastructure changes. Use a reviewed trusted workflow for contributions from forks. Publish a short change summary and keep sensitive plan files private.
- [ ] **Merge to main** — Serialize production releases. Generate a fresh plan for the merged commit, review any infrastructure changes, then apply that exact plan. Run backward-compatible migrations, deploy the viewer and app, and run a publish → read → delete smoke test. Record the commit SHA and both Worker version IDs.
- [ ] **Failed release** — Stop the pipeline at the first failed stage. Restore any updated Worker to its previous known-good version, then verify the previous public link and a fresh upload. Worker rollback leaves D1 data and schema in place, so defer destructive schema changes until older code is retired.

### Page history and rollback · 3–5 hours

- [x] Save new HTML in revision 1 from the first migration. Keep the public ID, token hash and original expiry on the page. Store immutable revisions keyed by page ID and revision number.
- [x] Let an owner publish an update and switch the active revision back to an older one under the same public URL. Propose a limit of five revisions per page. Count every revision toward storage and reject stale concurrent updates. Delete all revisions on deletion or expiry.
- [ ] Demonstrate two independent recoveries. Publish page A, update it to B, then restore A at the original URL. Deploy a new app version, roll the Worker back and verify the same page is still readable and deletable.

## Free-tier constraints

Workers Free allows 100,000 dynamic requests per day with a 10 ms CPU budget per invocation. D1 Free allows 500 MB per database, 5 GB across the account, 5 million rows read and 100,000 rows written per day. These are shared usage limits. The application reserves 350 MiB for HTML across all revisions. Monitor physical database size separately because indexes, metadata and space needed for table rebuilds consume additional storage. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

Use a standalone repository containing only Tagmoth source for the public portfolio. Standard GitHub-hosted runners are free for public repositories. HCP Terraform Free supports up to 500 managed resources. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [HCP Terraform plans](https://developer.hashicorp.com/terraform/cloud-docs/overview)

## Implementation references

- [Cloudflare D1 setup](https://developers.cloudflare.com/d1/get-started/) · [Public Worker URLs](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) · [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- [Browser sandbox policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/sandbox) · [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/default-src)
- [Cloudflare infrastructure as code](https://developers.cloudflare.com/workers/platform/infrastructure-as-code/) · [Worker rollback behavior](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

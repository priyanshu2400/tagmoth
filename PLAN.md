# Tagmoth

**Goal** — A visitor can paste HTML or upload one file, preview it, publish it and open the resulting link on another device. The link works while the publisher's laptop is off. The publisher can remove the page before it expires.

**Budget** — Target ₹0 per month on free plans. Use the included `workers.dev` addresses. Keep the app small enough to finish in two milestones. Estimates assume one developer familiar with TypeScript and include testing time.

| Milestone | Deliverable | Estimated effort |
| --- | --- | --- |
| 1. Hosted product | A working public link, isolated preview, expiry and owner deletion | 12–18 hours |
| 2. Infrastructure and releases | Reviewed Terraform plans, automated deployments, version history and tested rollback | 8–12 hours |

## Milestone 1 — Publish the first page

### First working session · 2–3 hours

- [ ] Create a standalone project in this directory with React, TypeScript, Vite and Wrangler. Keep the application and the page viewer in the same repository.
- [ ] Build one editor with **Upload HTML**, **Paste HTML**, and **Try an example**. All three populate the same source field. Use a small, self-contained event invitation as the example.
- [ ] Add a sandboxed preview and a file size indicator. Show which features the preview blocks. Verify the example on a narrow screen and a desktop.

**First checkpoint** — Paste the example, edit its title, then upload the equivalent file. Both paths show the same preview, and pasted scripts cannot modify the editor.

### Publish and share · 4–6 hours

- [ ] Set up two Workers on separate hostnames. The app Worker serves the editor and API. The viewer Worker serves shared pages. Store the HTML in one D1 database. A publish creates a database record, so each page can go live without a new Worker deployment.
- [ ] Use a proposed limit of 128 KiB of UTF-8 HTML per page, measured on the server. Support embedded CSS and inline images. Start with static HTML. Explain the limits on scripts, forms, remote assets and navigation before publishing.
- [ ] Apply the same rendering policy to the local preview and the public page. Use a maintained HTML sanitizer with an explicit allowlist, an iframe with an empty sandbox attribute, and a restrictive Content Security Policy. Block scripts, forms, redirects, pop-ups and network loads. Render user content only inside the frame. Keep the viewer's report link and user-content label outside it.
- [ ] Offer expiry after 1 hour, 24 hours (default) or 7 days. Generate a random public ID and a separate high-entropy owner token. Store only the token hash. Return the token once and offer to save it privately. **Copy public link** must copy only the viewer URL.
- [ ] Add server-side upload throttling, a way to report a page by ID and an operator takedown procedure before opening anonymous uploads. Keep file contents and owner tokens out of logs.

| Request | Expected behavior |
| --- | --- |
| `POST /api/pages` on the app | Validate HTML and lifetime. Return `201` with the public URL, expiry and private owner token. Return `413` for oversized uploads. |
| `GET /p/{id}` on the viewer | Render an active page. Return `404` for an unknown, deleted or expired ID. Send `Cache-Control: no-store` for page responses. |
| `DELETE /api/pages/{id}` on the app | Require the owner token in the authorization header. Delete the page and return `204`. An invalid token leaves the page intact. |

### Expiration and deployment · 3–4 hours

- [ ] Start with `pages(id, html, owner_token_hash, created_at, expires_at)`. Use a primary key on `id` and an index on `expires_at`. Store times in UTC. Check expiry on every read so a delayed cleanup cannot extend a link's lifetime.
- [ ] Run hourly cleanup in bounded batches using a Cron Trigger. Reject new uploads before storage is full and keep reads and deletes available. Track stored bytes, including revisions once introduced.
- [ ] Deploy the database migration and both Workers with Wrangler to the owner's Cloudflare Free account. Record the two live URLs and resource IDs for Terraform import. Use the **editor URL** on the résumé so the demo link itself stays usable as individual pages expire.

### Public demo acceptance test · 3–5 hours

- [ ] On a phone or in a signed-out browser, open the live editor, try the example, publish it and open the copied URL. Repeat with a file and with pasted HTML.
- [ ] Confirm that the public URL and viewer response contain no deletion credential. Verify unauthorized deletion fails and authorized deletion makes the next request return `404`.
- [ ] Test expiry with a controlled clock before cleanup runs. Verify cleanup removes expired content and preserves an active page.
- [ ] Verify blocked features in the browser, including attempts to navigate the parent window. Check that a large file is rejected before storage and a failed publish preserves the draft.

## Milestone 2 — Automate releases and prove rollback

### Terraform adoption · 3–4 hours

- [ ] Create `infra/` with a pinned Cloudflare provider, committed dependency lock file and remote state with locking in HCP Terraform Free. Keep state files, plans and credentials out of Git.
- [ ] Import the existing D1 database and both Worker identities. Terraform owns those resources. Wrangler owns code, bindings, routes, static assets, schedules and D1 migrations. Pass database IDs from Terraform outputs into deployment configuration. Add destruction protection for D1.
- [ ] Require the initial plan to show zero resource changes. Verify a page published before import still loads. The database must keep its existing ID.

### GitHub Actions · 2–3 hours

- [ ] **Pull requests** — Run type checks, tests, builds, Terraform formatting and validation. Run a read-only plan for trusted infrastructure changes. Use a reviewed trusted workflow for contributions from forks. Publish a short change summary and keep sensitive plan files private.
- [ ] **Merge to main** — Serialize production releases. Generate a fresh plan for the merged commit, review any infrastructure changes, then apply that exact plan. Run backward-compatible migrations, deploy the viewer and app, and run a publish → read → delete smoke test. Record the commit SHA and both Worker version IDs.
- [ ] **Failed release** — Stop the pipeline at the first failed stage. Restore any updated Worker to its previous known-good version, then verify the previous public link and a fresh upload. Worker rollback leaves D1 data and schema in place, so defer destructive schema changes until older code is retired.

### Page history and rollback · 3–5 hours

- [ ] Move existing HTML into revision 1 with a backward-compatible migration. Keep the public ID, token hash and original expiry on the page. Store immutable revisions keyed by page ID and revision number.
- [ ] Let an owner publish an update and switch the active revision back to an older one under the same public URL. Propose a limit of five revisions per page. Count every revision toward storage and reject stale concurrent updates. Delete all revisions on deletion or expiry.
- [ ] Demonstrate two independent recoveries. Publish page A, update it to B, then restore A at the original URL. Deploy a new app version, roll the Worker back and verify the same page is still readable and deletable.

## Free-tier constraints

Workers Free allows 100,000 dynamic requests per day with a 10 ms CPU budget per invocation. D1 Free allows 500 MB per database, 5 GB across the account, 5 million rows read and 100,000 rows written per day. These are shared usage limits. Start with a 250 MiB application content budget to leave space for metadata, indexes and migrations. Measure CPU time with the largest accepted example before launch and lower the file limit if needed. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

Use a standalone repository containing only Tagmoth source for the public portfolio. Standard GitHub-hosted runners are free for public repositories. HCP Terraform Free supports up to 500 managed resources. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [HCP Terraform plans](https://developer.hashicorp.com/terraform/cloud-docs/overview)

## Implementation references

- [Cloudflare D1 setup](https://developers.cloudflare.com/d1/get-started/) · [Public Worker URLs](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) · [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- [Browser sandbox policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/sandbox) · [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/default-src)
- [Cloudflare infrastructure as code](https://developers.cloudflare.com/workers/platform/infrastructure-as-code/) · [Worker rollback behavior](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

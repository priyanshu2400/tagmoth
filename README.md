# Tagmoth

[Try Tagmoth](https://tagmoth.priyanshujha024.workers.dev/) · [Browse examples](https://tagmoth.priyanshujha024.workers.dev/examples) · [Open the editor](https://tagmoth.priyanshujha024.workers.dev/editor) · [Build and test runs](https://github.com/priyanshu2400/tagmoth/actions)

Publish a single HTML file, share a temporary link or QR code, and update or restore the page at the same URL. No account required.

Try the [interactive color palette](https://tagmoth.priyanshujha024.workers.dev/examples/palette) or start with a portfolio, invitation, café menu, report, résumé or travel journal. Each example opens as editable HTML with its assets embedded. You can also copy a prompt into your preferred AI chat and paste the result into the editor. Tagmoth makes no AI service calls.

## Choose how the page runs

**Static** is the default for new uploads and older links. It displays sanitized HTML, inline CSS and embedded images. Scripts and form controls are removed from this view.

**Interactive** supports self-contained JavaScript, including buttons, calculators and canvas drawings. Choose **Run preview** to execute scripts in the editor. Editing stops the run. Visitors must choose **Run interactive page** each time they open a link. **Stop** discards the frame and its state. The scripts run in the visitor’s browser. Tagmoth does not execute them on the server.

The sandbox blocks external scripts, fetch requests, form submissions, pop-ups and access to the parent document. Only run code you trust. A page can still display misleading content or freeze a tab. Close the tab if it stops responding. Never enter sensitive details. Downloaded HTML contains the original source and runs outside this sandbox when opened locally.

## Add contact links

Use ordinary HTML links in either mode. Try the [bakery menu](https://tagmoth.priyanshujha024.workers.dev/examples/menu) and replace the sample addresses before publishing.

```html
<a href="https://www.instagram.com/your_bakery/">Instagram</a>
<a href="https://wa.me/12025550123?text=Can%20I%20order%20a%20cake%3F">Order on WhatsApp</a>
<a href="mailto:orders@example.com?subject=Cake%20order">Email</a>
<a href="tel:+12025550123">Call</a>
```

After a click or keyboard activation, Tagmoth displays the destination outside the uploaded page. Visitors can cancel or confirm. HTTPS pages open in a new tab. Email and phone links require a compatible app on the device. Use a single email address with optional `subject` and `body` fields. Links containing login credentials, HTTP addresses, unsupported schemes and automatic pop-ups are blocked. Review the destination before continuing. Tagmoth does not verify the business or the destination’s content.

## Run locally

Use Node.js 22.12 or newer and npm. Run these commands from the repository root.

```sh
npm ci
npm start
```

Open [the homepage](http://127.0.0.1:8787), select **Use template** on an example, then select **Publish page**. To start with your own HTML, open [the editor](http://127.0.0.1:8787/editor). The second Worker serves local links on port 8788. Both Workers use a local D1 database in `.wrangler/state`. Keep both ports available. Restart `npm start` after editing the frontend to rebuild its assets.

Copy the link and private key separately. The link opens the page. The key grants edit, restore and delete access through **Manage page**. Keep the key somewhere private before closing the editor. Tagmoth stores only its hash. If you select **Remember this link on this device**, the browser saves up to eight public URLs and expiry times. You can forget them in **Manage page**.

Run `npm test` from a second terminal with both Workers running. The tests exercise upload limits, private access, concurrent edits, page restoration, deletion, expiry and scheduled cleanup against local D1. The expiry test invokes the regular cleanup handler, which removes expired local records. For public deployments `npm run smoke` uses `APP_ORIGIN` and creates and deletes its own test page.

For browser tests, run `npx playwright install chromium --only-shell` once, then `npm run test:browser` with both Workers running. Set `CHROMIUM_PATH` to use an existing Chromium executable. Local tests also check blocked links and sandbox restrictions with controlled fixtures. With `APP_ORIGIN` set, the browser test checks the bakery and palette examples, publishes its own temporary page, verifies both modes and deletes it.

## How publishing works

| Component | Responsibility |
| --- | --- |
| [Homepage](src/Landing.tsx) | Example gallery, template previews, AI prompts and publishing guide |
| [React editor](src/App.tsx) | CodeMirror input, file upload, preview, link controls and version history |
| [App Worker](workers/app.ts) | Validates UTF-8 documents up to 1 MiB, issues owner keys, limits writes, schedules cleanup and authorizes edits |
| [Viewer Worker](workers/viewer.ts) | Reads the live revision on a separate origin, checks expiry at read time, returns a trusted viewer shell and receives reports |
| [Static rendering](src/Frame.tsx) | Sanitized, scriptless sandbox. For supported links only, the parent uses same-origin DOM access to handle clicks on placeholders. Actual addresses stay in the shell. |
| [Interactive rendering](src/Interactive.tsx) | The shell sends one snapshot to an [opaque sandbox](workers/sandbox.ts) and receives link requests on its private MessageChannel. The frame never receives same-origin access or popup permissions. |
| [Outbound links](src/Outbound.tsx) | The trusted shell validates destinations, displays them and waits for the visitor’s confirmation. |
| [D1 migrations](migrations/) | Store up to five immutable revisions per page and enforce the storage budget transactionally |

Each version can contain up to 1 MiB (1,048,576 UTF-8 bytes), including embedded images and styles. All versions share 350 MiB (367,001,600 bytes) and 50,000 revision slots. From empty, that allows 350 single-version pages at maximum size, or 70 pages with five full-size versions each. Restoring an existing version consumes no extra space. Expired records count toward storage until cleanup.

History returns version numbers and timestamps for every revision, with HTML only on the active one. Inactive entries have `html: null`. Run `npm run test:size` against the local Workers to check exact byte boundaries, restoration and response sizes. It creates one test page and deletes it afterward. Set `APP_ORIGIN` only when intentionally testing a deployment. Timings include network and database waits.

Pass `mode=interactive` or `mode=static` as a query parameter on `POST /api/pages` and `PUT /api/pages/:id`. Omitting it selects static for that revision. The API rejects unknown or repeated modes. Restoring a revision restores its mode along with its HTML.

Uploaded source is accessible to anyone with a link, including any comments in the source. Keep private information out of uploads. Expiry choices are one hour, one day or seven days. Updating a page preserves its deadline. A change to the active version increments a generation counter so stale edits fail with HTTP 409.

## Cloudflare and GitHub setup

The [Terraform configuration](infra/main.tf) provisions the two Worker identities and shared D1 database. Wrangler manages their code, database bindings, static assets and cleanup schedule. The [workflow](.github/workflows/tagmoth.yml) runs local tests without account credentials. Live jobs require explicit configuration.

1. Enable a Cloudflare Workers subdomain for the hosting account. Create an HCP Terraform organization and a workspace named `tagmoth`. Set workspace execution to **Local** so Terraform executes on the GitHub runner with state stored and locked in HCP.
2. Configure the standalone GitHub repository with environments `planning` and `production`. Restrict production to `main` and require review for deployments. Set repository variables `TF_CLOUD_ORGANIZATION`, `CLOUDFLARE_ACCOUNT_ID` and `WORKERS_SUBDOMAIN`. The last value is the account subdomain alone, excluding `.workers.dev`.
3. Supply `TF_STATE_TOKEN` in each environment for the workspace. Give the planning environment a `CLOUDFLARE_READ_TOKEN` with Worker and D1 read permissions. Give production a scoped `CLOUDFLARE_API_TOKEN` with Worker script and D1 edit permissions. Configure credentials in environment secrets.
4. For a fresh account, Terraform creates the resources on the first approved release. If the account already contains these resources, import them into the workspace first and verify a clean plan. Protect the D1 database throughout.
5. Set `HOSTING_ENABLED` to `true` and run **Tagmoth** on `main`. Review the plan summary. The production job compares a fresh plan with the reviewed changes before applying that saved plan. It migrates D1, deploys the viewer and app, records Worker versions and runs the smoke test. The homepage address follows `https://tagmoth.<subdomain>.workers.dev`.
6. Open the deployed address from a signed-out browser. Publish an example, open its link from a second device, update and restore it, then delete the test page. Confirm that the old link returns 404. Use the homepage address as the portfolio link.

Owner pull requests from the same repository can run the authenticated plan. Forks receive credential-free checks. The release workflow attempts to restore prior Worker versions on failure. First deployments have no prior versions. Keep schema changes backward-compatible because reverting a Worker preserves D1 data. There is a separate **Restore** control in page history for user content.

### Local infrastructure checks

```sh
terraform -chdir=infra init -backend=false -lockfile=readonly
terraform -chdir=infra fmt -recursive -check
terraform -chdir=infra validate
terraform -chdir=infra test
```

The Terraform test uses a mock provider. Run `node scripts/release.mjs --dry-run` after a build with `WORKERS_SUBDOMAIN` and `D1_DATABASE_ID` set to check the bundles without uploading. Generated deployment configuration is ignored by Git.

### Reports and takedowns

Review flagged IDs in the Cloudflare D1 console with `SELECT id, expires FROM pages WHERE reported = 1`. Inspect the corresponding viewer link, then clear a resolved report with `UPDATE pages SET reported = 0 WHERE id = 'reviewed-id'`. To take down an abusive upload, verify the ID and delete only that row with `DELETE FROM pages WHERE id = 'reviewed-id'`. This cascades to its revisions. Check the viewer URL returns 404.

[Milestones and acceptance criteria](PLAN.md)

# Tagmoth

[Try Tagmoth](https://tagmoth-app.pages.dev/) · [Browse templates](https://tagmoth-app.pages.dev/examples) · [Open the editor](https://tagmoth-app.pages.dev/editor) · [Build and test runs](https://github.com/priyanshu2400/tagmoth/actions)

**One file. One live link.** Publish a website, game or demo with HTML, CSS and inline JavaScript. Share a temporary link or QR code and update or restore the page at the same URL. No account required.

Play [Cloud Hop](https://tagmoth-app.pages.dev/examples/cloud-hop), try the [focus timer](https://tagmoth-app.pages.dev/examples/timer) or [color palette](https://tagmoth-app.pages.dev/examples/palette). You can also start with a portfolio, invitation, café menu, report, résumé or travel journal. Each example opens as editable HTML with its assets embedded. You can also copy a prompt into your preferred AI chat and paste the result into the editor. Tagmoth makes no AI service calls.

## Customize your link

Choose **Publish page** to review your title, web address, optional description and how long the page stays online. The editor suggests a free name based on your HTML and checks availability as you type. Use 3–48 lowercase letters or numbers with optional single hyphens, such as `tagmoth.pages.dev/our-wedding`. The shuffle button proposes a random name. Addresses are fixed once published. They stay reserved until 30 days after the original expiry, even after early deletion. After that, another creator can claim the name.

Published pages open full screen. Select the three dots in the bottom-right corner to report a page, get help or create a page. On interactive pages, the same control reveals **Stop**. Select **Restart** on the stopped page to start over. The title, sharing description and mode are saved with each revision. The viewer emits escaped Open Graph and Twitter metadata in the initial HTML. Social apps can cache previews. Custom cover images are outside this release.

## Edit without losing work

The editor saves your draft in the browser as you type and restores it after a refresh or restart. Opening a template or a file over existing code keeps the earlier code one click away. Each tab keeps its own draft.

The editor lists anything in your HTML that will not work once published, such as linked images, stylesheets and scripts, and explains how to fix it. **Add picture** resizes a photo and embeds it in the page. You can also drop or paste a picture. Preview the page at phone, tablet or desktop width. Search with Ctrl+F or ⌘F and run an interactive preview with Ctrl+Enter or ⌘Enter.

## Keep your private key

Publishing gives you a link to share and a private key to keep. The key is the only way to edit, restore or delete the page, and Tagmoth stores only its hash. Download it as a file, copy it, or tick **Keep the key in this browser**. The editor warns you before you leave with an unsaved key.

To change a page later, open [Manage a page](https://tagmoth-app.pages.dev/manage) and paste the key or choose the key file. An open page and its key stay in that tab's session storage until the tab closes. Keys go into local storage only when you tick the box, so leave it off on a shared computer. Published pages cannot read either store.

## Choose how the page runs

**Static** is the default for new uploads and older links. It displays sanitized HTML, inline CSS and embedded images. Scripts and form controls are removed from this view.

**Interactive** supports self-contained JavaScript, including buttons, calculators and canvas drawings. Bundled interactive templates start automatically in the editor. Choose **Run preview** for your own code. Editing stops the run. Published interactive pages and interactive examples start in the visitor’s browser as soon as they open. **Stop** discards the frame and its state. **Restart** starts a fresh run.

The sandbox blocks external scripts, fetch requests, form submissions, pop-ups and access to the parent document. Only run code you trust. A page can still display misleading content or freeze a tab. Close the tab if it stops responding. Never enter sensitive details. Downloaded HTML contains the original source and runs outside this sandbox when opened locally.

## Add contact links

Use ordinary HTML links in either mode. Try the [bakery menu](https://tagmoth-app.pages.dev/examples/menu) and replace the sample addresses before publishing.

```html
<a href="https://www.instagram.com/your_bakery/">Instagram</a>
<a href="https://wa.me/12025550123?text=Can%20I%20order%20a%20cake%3F">Order on WhatsApp</a>
<a href="mailto:orders@example.com?subject=Cake%20order">Email</a>
<a href="tel:+12025550123">Call</a>
```

Clicks and keyboard activations open validated HTTPS links in the same tab on published pages and examples. The editor asks first to avoid losing drafts. Email and phone links require a compatible app and may trigger a system prompt. Use a single email address with optional `subject` and `body` fields. Links containing login credentials, HTTP addresses, unsupported schemes and automatic pop-ups are blocked. Tagmoth does not verify the business or the destination’s content.

## Run locally

Use Node.js 22.12 or newer and npm. Run these commands from the repository root.

```sh
npm ci
npm start
```

Open [the homepage](http://127.0.0.1:8787), select **Use template** on an example, then select **Publish page**. To start with your own HTML, open [the editor](http://127.0.0.1:8787/editor). The second Worker serves local links on port 8788. Both Workers use a local D1 database in `.wrangler/state`. Keep both ports available. Restart `npm start` after editing the frontend to rebuild its assets. After changing a template, run `node scripts/thumbnails.mjs` to refresh its gallery image.

Drafts, keys and kept pages belong to the browser origin where you saved them, so local ones do not appear on the live site.

Run `npm test` from a second terminal with both Workers running. The tests exercise upload limits, private access, concurrent edits, page restoration, deletion, expiry and scheduled cleanup against local D1. The expiry test invokes the regular cleanup handler, which removes expired local records. For public deployments `npm run smoke` uses `APP_ORIGIN` and creates and deletes its own test page.

For browser tests, run `npx playwright install chromium --only-shell` once, then `npm run test:browser` with both Workers running. Set `CHROMIUM_PATH` to use an existing Chromium executable. Local tests also check blocked links and sandbox restrictions with controlled fixtures. The second script, `scripts/editing.mjs`, covers drafts, private keys, page management and the ended page, and always runs against the local Workers. The Workers accept 20 uploads per ten minutes from one address, and `npm test` with `npm run test:browser` uses about 17, so wait before repeating both. With `APP_ORIGIN` set, `node scripts/browser.mjs` checks the bakery and palette examples, publishes its own temporary page, verifies both modes and deletes it.

## How publishing works

| Component | Responsibility |
| --- | --- |
| [Pages entry points](hosting/) | Forward requests via separate service bindings to the app and viewer Workers |
| [Homepage](src/Landing.tsx) | Live HTML preview, template gallery, AI prompts and examples. The [guide](src/Guide.tsx) loads separately. |
| [React editor](src/App.tsx) | CodeMirror input, file upload, preview, link controls and version history |
| [Browser storage](src/storage.ts) | Drafts, the open page and kept keys, on the editor's origin only |
| [Manage page](src/Manage.tsx) | Opens a published page from its key, a key file or this browser |
| [App Worker](workers/app.ts) | Validates UTF-8 documents up to 1 MiB, issues owner keys, limits writes, schedules cleanup and authorizes edits |
| [Viewer Worker](workers/viewer.ts) | Reads the live revision on a separate origin, checks expiry at read time, returns a trusted viewer shell and receives reports. Browsers get a designed page for ended and unknown links, and other clients get plain text. |
| [Static rendering](src/Frame.tsx) | Sanitized, scriptless sandbox. For supported links only, the parent uses same-origin DOM access to handle clicks on placeholders. Actual addresses stay in the shell. |
| [Interactive rendering](src/Interactive.tsx) | The shell sends one snapshot to an [opaque sandbox](workers/sandbox.ts) and receives link requests on its private MessageChannel. The frame never receives same-origin access or popup permissions. |
| [Outbound links](src/Outbound.tsx) | The trusted shell checks recent user activation and validates destinations. Only editor previews ask for confirmation. |
| [D1 migrations](migrations/) | Store up to five immutable revisions per page and enforce the storage budget transactionally |

Each version can contain up to 1 MiB (1,048,576 UTF-8 bytes), including embedded images and styles. All versions share 350 MiB (367,001,600 bytes) and 50,000 revision slots. From empty, that allows 350 single-version pages at maximum size, or 70 pages with five full-size versions each. Restoring an existing version consumes no extra space. Expired records count toward storage until cleanup.

History returns version numbers and timestamps for every revision, with HTML only on the active one. Inactive entries have `html: null`. Run `npm run test:size` against the local Workers to check exact byte boundaries, restoration and response sizes. It creates one test page and deletes it afterward. Set `APP_ORIGIN` only when intentionally testing a deployment. Timings include network and database waits.

Pass `mode=interactive` or `mode=static` as a query parameter on `POST /api/pages` and `PUT /api/pages/:id`. Omitting it selects static for that revision. The API rejects unknown or repeated modes. Restoring a revision restores its mode along with its HTML.

Uploaded source is accessible to anyone with a link, including any comments in the source. Keep private information out of uploads. Expiry choices are one hour, one day or seven days. Updating a page preserves its deadline. A change to the active version increments a generation counter so stale edits fail with HTTP 409.

API clients may add `slug` to the publish query and send `X-Page-Details` on publish or update. Its value is `encodeURIComponent(JSON.stringify({ title, description }))` with limits of 100 and 240 characters. `GET /api/pages/available?slug=…` gives a preliminary answer. The database reserves the name atomically with the page, returning 409 on conflicts. Omitting the slug keeps the original `/p/<id>` format. The authorized history response includes the current public URL.

## Public addresses

The [editor](https://tagmoth-app.pages.dev/editor) and [published pages](https://tagmoth.pages.dev/) run on separate origins. Their [Pages Functions](https://developers.cloudflare.com/pages/functions/bindings/#service-bindings) forward requests to the existing Workers using [advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/). The original Worker addresses still work. Drafts and pages kept in a browser stay on the origin where they were saved. The same private keys work on both editor addresses.

The two Pages projects were created once with Wrangler. Regular deployments only update the Workers. To reproduce the setup, first deploy the Workers, select two available Pages names and update the corresponding `hosting/*/wrangler.jsonc` files. Run `npx wrangler pages project create <name> --production-branch main` for each. From each of `hosting/app` and `hosting/viewer` run `npx wrangler pages deploy --branch main` at setup and when those bindings or the forwarding code change. Use a credential with Pages edit access for these steps. For this deployment set `APP_ORIGIN=https://tagmoth-app.pages.dev` and `VIEWER_ORIGIN=https://tagmoth.pages.dev` when running `scripts/release.mjs`. Update the workflow URLs for other deployments. Omitting both variables locally selects the Workers addresses.

## Cloudflare and GitHub setup

The [Terraform configuration](infra/main.tf) provisions the two Worker identities and shared D1 database. Wrangler manages their code, database bindings, static assets and cleanup schedule. The [workflow](.github/workflows/tagmoth.yml) runs local tests without account credentials. Live jobs require explicit configuration.

1. Enable a Cloudflare Workers subdomain for the hosting account. Create an HCP Terraform organization and a workspace named `tagmoth`. Set workspace execution to **Local** so Terraform executes on the GitHub runner with state stored and locked in HCP.
2. Configure the standalone GitHub repository with environments `planning` and `production`. Restrict production to `main` and require review for deployments. Set repository variables `TF_CLOUD_ORGANIZATION`, `CLOUDFLARE_ACCOUNT_ID` and `WORKERS_SUBDOMAIN`. The last value is the account subdomain alone, excluding `.workers.dev`.
3. Supply `TF_STATE_TOKEN` in each environment for the workspace. Give the planning environment a `CLOUDFLARE_READ_TOKEN` with Worker and D1 read permissions. Give production a scoped `CLOUDFLARE_API_TOKEN` with Worker script and D1 edit permissions. Configure credentials in environment secrets.
4. For a fresh account, Terraform creates the resources on the first approved release. If the account already contains these resources, import them into the workspace first and verify a clean plan. Protect the D1 database throughout.
5. Set `HOSTING_ENABLED` to `true` and run **Tagmoth** on `main`. Review the plan summary. The production job compares a fresh plan with the reviewed changes before applying that saved plan. It migrates D1, deploys the viewer and app, records Worker versions and runs the smoke test against the configured app origin.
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

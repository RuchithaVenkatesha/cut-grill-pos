---
title: CounterLeaf POS
emoji: 🍽️
colorFrom: orange
colorTo: red
sdk: docker
app_port: 7860
fullWidth: true
pinned: false
short_description: Restaurant ordering, live kitchen tickets, and inventory
---

# Cut Grill POS

A product of **CodeVirt**. For customization and pricing, contact
[contact@codevirt.com](mailto:contact@codevirt.com).

CutGrill, formerly CounterLeaf, is a restaurant POS demonstration built with
React/Vite, FastAPI, and SQLite. The Docker image serves the frontend, REST API,
and authenticated WebSockets together on port 7860.

## Deploy to the existing Hugging Face Space

1. Extract this project's ZIP locally.
2. Open the Files tab of `ruchitha2697/CounterLeaf_POS` and upload the extracted
   project files, preserving the two source directories. `README.md`,
   `Dockerfile`, and `run.py` must be directly at the Space repository root.
3. Commit the uploaded files. Hugging Face reads `sdk: docker` and `app_port: 7860`
   from the YAML block above, builds the React frontend, installs the Python
   dependencies, and starts the application.
4. Follow the build/runtime logs until the Space is running, then open App.

Repository root layout:

```text
README.md
Dockerfile
.dockerignore
.gitignore
run.py
cutgrill-backend/
cutgrill-frontend/
tests/
```

The README configuration must begin with the opening `---` on the first line.
Upload the extracted project contents at the root so Hugging Face can find it.

Official references:
- https://huggingface.co/docs/hub/spaces-config-reference
- https://huggingface.co/docs/hub/en/spaces-sdks-docker

## Local run

Use Python 3.12 and Node 22.12 or newer. From this project's root:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r cutgrill-backend/requirements.txt
cd cutgrill-frontend
npm ci
npm run build
cd ..
python run.py
```

Open http://127.0.0.1:7860. The single process serves these routes:

- `/login`: existing owner/staff login screen; editable fields with submission disabled in the preview
- `/setup-organization`: organization setup inquiry; `/signup` redirects here
- `/explore/restaurant`: restaurant features and an optional bar preview
- `/explore/store`: grocery store features
- `/explore/restaurant/demo` and `/explore/store/demo`: interactive sample demos
- `/order`: table orders, recent/online orders, settlement, and void approvals
- `/kitchen`: authenticated live kitchen display with automatic reconnection
- `/admin`: menu, pricing, stock, removal/restoration, and trial status
- `/shop`: customer-facing ordering, sent directly to the live kitchen
- `/api/docs`: API documentation
- `/health`: startup/health check

For frontend development, run the backend on port 7860 and `npm run dev` in the
frontend directory. Vite proxies `/api`, including WebSockets, to the backend.
The deployed app uses the current host automatically; no localhost API URL or
separate frontend/backend Space is needed.

## Explore without an account

Choose **Explore application** on the login or organization setup page, then select
Restaurant or Grocery Store to open its feature page. **Try it out** starts
an interactive demo; individual feature links open the relevant demo workflow.

The restaurant demo starts with a visual dining room. Click a table to open
its order. Edit layout lets you add/remove tables, change round/square/rectangle
shapes and seat counts, and move tables through the floor layout. Table status
tracks open orders, kitchen preparation, readiness, and checkout.

**Menu View** offers a customer-style online pickup flow: browse/search dishes,
build a separate pickup basket, enter a name and pickup time, and place a sample
order. Pickup orders reserve sample stock and appear in kitchen tickets and
the dining room's service overview. Staff collect payment on pickup with Card
selected by default and an optional tip. All pickup and dining data share the
same open demo session; refresh clears the sample session.

The menu has six items each in Appetizers, Main Course, Desserts, Kids’ Menu,
and Beverages, plus six optional bar drinks. **Set up bar** controls the bar
name, seat count, drink menu/inventory, and bar counter in the room. Compact
56–64 pixel dish pictures leave room for ordering controls.

The restaurant demo also includes menu pricing, inventory, kitchen ticket
progress, and sample checkout. The
grocery demo includes product categories, stock and pricing, custom catalog
items, and sample checkout. Both let visitors customize the business name
and currency display. Changing currency does not convert sample prices.

Both demos include pictured catalogs and inventory editors, reversible item
removal, and 36 everyday grocery products in six categories. Save inventory
edits to update the checkout catalog. Card is the default payment method;
after a successful sample payment, visitors can choose a percentage tip,
enter a custom tip, or finish without a tip. The final receipt includes the tip.
Tipping options and checkout flow can be customized for a business.

The Theme control offers Classic, Forest, Ocean, Plum, and Midnight, plus a
personal theme editor with page, panel, text, and accent colors. Theme choices
are saved in this browser and shared between the two demos. Low-contrast
personal themes are rejected to keep text readable. Sample photos were
generated with the built-in image generation tool; prompts and asset details
are in `cutgrill-frontend/public/catalog/ASSETS.json` and `ASSETS_V3.json`.
Inventory is a searchable compact list with an Edit action per product;
saved changes are reflected in table ordering, online pickup, and store checkout.

Catalog and order data stay in browser memory while the demo is open.
Refreshing or leaving the demo resets them; saved themes persist in browser
storage. Demo orders and customization do not write to
the staff POS database. Cash and card checkout are simulated and collect
no real payment.

## Demo accounts

With the default `SEED_DEMO_DATA=true`, all four demo accounts use `counter123`:

| Username | Role |
| --- | --- |
| ana.reyes | Server |
| marcus.hale | Manager |
| priya.nair | Kitchen |
| j.admin | Admin |

New businesses request onboarding through **Set up your organization**. This
saves their business/contact details without creating a staff account, issuing
credentials, or starting a trial. Staff login fields are editable; the Log in
button and submission are disabled in the preview, with a notice that the
feature will be available after organization setup. Public demos and setup
inquiries remain available. This is a UI
preview setting (`STAFF_LOGIN_ENABLED` in `LoginPage.jsx`), not an API access
restriction: backend authentication and existing sessions are unchanged.
The legacy `POST /api/auth/signup` now returns `410 Gone`.

The staff POS remains a shared, single-restaurant demonstration: accounts share
the menu and orders. The inquiry flow does not provision isolated organization
workspaces or implement a multi-tenant SaaS product.

### Organization setup inquiries

The public `POST /api/organizations/inquiries` endpoint validates and saves
business name/type, contact name/email, and optional phone/location/setup needs.
There is no public endpoint for reading saved contact details. After successful
server acceptance, the response returns `status: received` and the persisted
request ID. New IDs use the `CG-` prefix plus 16 uppercase random hex characters;
existing UUID references remain valid. The customer sees **Request sent**, a
request ID, and an expandable **View request** receipt with their submitted
details. There is no second email step or copy action. The receipt stays in the
current page session and is not a public tracking link.

“Request sent” acknowledges submission to the application's request system,
not email delivery or human review. SMTP separately notifies CodeVirt operators;
`notification_status` continues to report accepted/unavailable/failed email.
Local SMTP is unconfigured, so email alerts are not sent. Operators must monitor
the saved request records, or configure SMTP for alerts. Pending/failed email
notifications remain recorded; there is no automatic notification retry worker.

## Runtime configuration

Set variables/secrets in the Hugging Face Space Settings as needed:

| Setting | Purpose |
| --- | --- |
| `PORT` | HTTP port, default `7860`; keep it aligned with `app_port`. |
| `SECRET_KEY` | Optional stable JWT signing secret. Without it, a random key is created in the data directory. |
| `DATA_DIR` | Writable local directory, default `data/` in this project. |
| `DATABASE_URL` | Optional SQLAlchemy async database URL. SQLite is the default; PostgreSQL URLs use the included asyncpg driver. |
| `SEED_DEMO_DATA` | Set `false` to omit the four demo users in a new database. |
| `CORS_ORIGINS` | Optional comma-separated origins for a separately hosted frontend. Same-origin deployment needs no setting. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` | Optional SMTP settings for organization inquiries and existing trial notifications. |
| `ALERT_FROM_EMAIL` | Optional sender; defaults to the SMTP username. |
| `ORGANIZATION_INQUIRY_TO_EMAIL` | Inquiry recipient; defaults to `contact@codevirt.com`. The manual email fallback uses the public CodeVirt contact address. |

Keep passwords, signing secrets, and database URLs in Space Secrets rather than
in the repository. SMTP delivery depends on credentials and hosting-provider
network access. Inquiries remain saved when SMTP is unavailable; successful
submission produces a receipt without requiring customers to email again.

### Data persistence

The default SQLite database is suitable for trying the app. Hugging Face's
ordinary container disk is ephemeral: accounts and orders may be lost when the
Space restarts or rebuilds. Changing `DATA_DIR` alone does not make the disk
persistent. Configure a durable database through `DATABASE_URL` for retained data.
For PostgreSQL, supply a SQLAlchemy asyncpg URL and the TLS options required by
your database provider. External PostgreSQL connectivity is not part of the local
SQLite verification.

## Interface typography

The application uses a shared 112.5% root font scale (18px with the usual
browser default), increasing text by 12.5% across public and staff screens.
Component sizes use rem units so headings, labels, controls, prices, and helper
text follow the same scale and respect browser font preferences. Change the
root scale in `cutgrill-frontend/src/index.css` to adjust it consistently.

## Browser-tab branding

The frontend uses a compact CG monogram favicon in the approved charcoal
(`#2F363C`) and orange (`#EF7502`), with a white backing for light/dark tabs.
SVG, 32px PNG, multi-size ICO, and 180px Apple touch icons are included in
`cutgrill-frontend/public`. The `?v=cg1` URLs distinguish them from a cached
starter favicon. To regenerate the raster icon files from the SVG source:

```bash
cd cutgrill-frontend
python scripts/build-icons.py  # requires Pillow; not part of the Node build
```

The checked-in generated icons require no extra build dependencies. Vite copies
them into the production `dist` folder. Deploy a fresh frontend build through
your existing Cloudflare pipeline to update the hosted site's tab icon. A
local code change alone does not change the live domain.

## Validation

After installing dependencies and building the frontend:

```bash
python tests/smoke.py
python tests/test_notifications.py
```

Run the frontend demo behavior checks from `cutgrill-frontend`:

```bash
node --test tests/demo.test.mjs
npm run build
npm run lint
```

The test starts a disposable local server and database, disables outbound email,
and checks organization inquiry validation/persistence/privacy, retired signup,
routing, authentication, orders, stock validation, kitchen WebSockets,
public checkout, menu administration, void roles, trial expiry/unlock, and restart
behavior. It leaves the normal app database untouched.

## Demonstration limits

Settlement marks an order paid in the database; it does not charge a card.
Subscription activation is also simulated. Real payment/subscription processing
requires a payment-provider integration. The default data and account layout are
for a single restaurant demonstration.

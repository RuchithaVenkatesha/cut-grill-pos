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

- `/signup` and `/login`: trial registration and role-based login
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

Choose **Explore application** on the login or signup page, then select
Restaurant or Grocery Store to open its feature page. **Try it out** starts
an interactive demo; individual feature links open the relevant demo workflow.

The restaurant demo includes editable tables, food and optional bar orders,
menu pricing, inventory, kitchen ticket progress, and sample checkout. The
grocery demo includes product categories, stock and pricing, custom catalog
items, and sample checkout. Both let visitors customize the business name
and currency display. Changing currency does not convert sample prices.

Demo data stays in browser memory while the demo is open. Refreshing or
leaving the demo resets it. Demo orders and customization do not write to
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

A new signup creates an owner/admin with a seven-day trial. This is a shared,
single-restaurant demonstration: accounts share the menu and orders. It is not
a multi-tenant SaaS product.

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
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` | Optional SMTP settings for signup/trial notifications. |
| `ALERT_FROM_EMAIL`, `SIGNUP_ALERT_TO_EMAIL` | Optional sender and business-owner notification recipient. |

Keep passwords, signing secrets, and database URLs in Space Secrets rather than
in the repository. SMTP delivery depends on credentials and hosting-provider
network access; signup works when SMTP is unconfigured.

### Data persistence

The default SQLite database is suitable for trying the app. Hugging Face's
ordinary container disk is ephemeral: accounts and orders may be lost when the
Space restarts or rebuilds. Changing `DATA_DIR` alone does not make the disk
persistent. Configure a durable database through `DATABASE_URL` for retained data.
For PostgreSQL, supply a SQLAlchemy asyncpg URL and the TLS options required by
your database provider. External PostgreSQL connectivity is not part of the local
SQLite verification.

## Validation

After installing dependencies and building the frontend:

```bash
python tests/smoke.py
```

Run the frontend demo behavior checks from `cutgrill-frontend`:

```bash
node --test tests/demo.test.mjs
npm run build
npm run lint
```

The test starts a disposable local server and database, disables outbound email,
and checks routing, authentication, orders, stock validation, kitchen WebSockets,
public checkout, menu administration, void roles, trial expiry/unlock, and restart
behavior. It leaves the normal app database untouched.

## Demonstration limits

Settlement marks an order paid in the database; it does not charge a card.
Subscription activation is also simulated. Real payment/subscription processing
requires a payment-provider integration. The default data and account layout are
for a single restaurant demonstration.

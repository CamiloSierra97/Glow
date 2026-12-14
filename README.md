# Glow Back Office

Glow is an internal operations dashboard for Glow Cosmetics. It provides authenticated workflows for sales, orders, inventory, customers, expenses, and cash inflows. The frontend is a single-page React application; Supabase provides authentication, PostgREST data access, row-level security (RLS), and an Edge Function for the assistant.

## What the application does

- **Dashboard:** sales and profit indicators, operational alerts, charts, rankings, customer summaries, and joined order data. Dashboard sections can be reordered and shown or hidden.
- **Inventory:** browse products by brand, search and filter stock, review pricing and margin summaries, and create, update, or soft-delete products.
- **Orders:** create orders and line items, track order and payout statuses, reconcile incoming payouts, and review order details.
- **Customers:** search and filter the customer directory, inspect customer order history, edit notes, and start an order for a customer.
- **Expenses and cash inflows:** record and filter operating expenses and cash receipts.
- **Glow Assistant:** ask operational questions through the `glow-assistant` Supabase Edge Function.

The UI is in Spanish. This README is in English for the development team.

## Technology

- React 19 and JavaScript ES modules
- Vite 8 for local development and production builds
- Tailwind CSS 4 for styling
- Supabase Auth and PostgREST, accessed through Axios
- Recharts for dashboard charts and Lucide React for icons
- Node.js built-in test runner (`node:test`) and ESLint

## Requirements

- Node.js supported by the installed Vite version
- pnpm (the repository includes `pnpm-lock.yaml`)
- A Supabase project configured for the Glow application

## Getting started

Run these commands from the `Glow` project root:

```sh
corepack pnpm install
```

Create a local `.env.local` file in the project root:

```dotenv
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_ANON_KEY=<your-supabase-publishable-or-anon-key>
GOOGLE_MAPS_API_KEY=<your-restricted-browser-key>
```

`vite.config.js` loads these values and makes them available to the client at build time. Restart the Vite server after changing them. Do not commit `.env.local`; local environment files are ignored by Git.

Google Maps is optional; without `GOOGLE_MAPS_API_KEY`, city and address remain
editable text fields. The Maps key is delivered to the browser, so restrict it by
HTTP referrer and enable the Maps JavaScript API and [Places API (New)](https://console.cloud.google.com/apis/library/places.googleapis.com)
in its Google Cloud project. Glow uses Google's current Place Autocomplete widget.

Start the development server:

```sh
pnpm dev
```

Vite prints the local URL in the terminal. To make the server reachable from another device or a development container, run `pnpm dev --host 0.0.0.0`.

## Available commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the Vite development server with hot module replacement. |
| `pnpm build` | Create the production bundle in `dist/`. |
| `pnpm preview` | Serve the production bundle locally for a smoke test. |
| `pnpm lint` | Run ESLint across the project. |
| `pnpm test` | Run the Node.js test files. |
| `node --test` | Discover and run all Node.js tests directly. |

## Project layout

```text
Glow/
├── index.html                 # HTML document and React mount point
├── public/                    # Static public assets
├── src/
│   ├── main.jsx               # Client entry point; mounts App
│   ├── App.jsx                # Authentication gate and top-level page routing
│   ├── App.css
│   ├── index.css              # Global Tailwind styles
│   ├── components/
│   │   ├── ui/                # Shared UI primitives
│   │   ├── DashboardLayout.jsx
│   │   └── ...
│   ├── features/
│   │   ├── auth/components/   # Login chart and session-expiry dialog
│   │   ├── customers/         # Customer directory, forms, and detail drawer
│   │   ├── dashboard/         # Dashboard page, filters, charts, and KPIs
│   │   ├── expenses/          # Expense and cash-inflow views and forms
│   │   ├── inventory/         # Inventory page and product dialogs
│   │   └── orders/
│   │       ├── components/    # Order creation page, map, details, and settlement
│   │       ├── hooks/         # Orders page controller and order creation workflow
│   │       ├── pages/         # Orders page composition and presentation
│   │       └── orderUtils.js  # Order labels, statuses, and formatting
│   ├── lib/
│   │   ├── supabaseApi.js     # Shared authenticated Supabase REST client
│   │   └── paymentRules.js    # Order fees and payout-date rules
│   └── services/              # Auth, data access, validation, and error mapping
├── package.json               # Dependencies and project commands
├── pnpm-lock.yaml             # Locked dependency versions
└── vite.config.js             # Vite plugins, aliases, and Supabase build config
```

Service tests live alongside their implementations as `*.test.mjs` files. The `@/` import alias points to `src/`.

### Feature-based organization

The migration to feature-based architecture is incremental. New or migrated domain
pages belong under `src/features/<feature>/`, with feature-owned pages, components,
hooks, and domain logic grouped together. Reusable UI remains in `src/components/`;
the dashboard, customer, expense, inventory, order, and authentication modules are
now grouped under `src/features/`. Shared layout and UI primitives remain in
`src/components/`.

## Supabase integration

The Glow Supabase data model includes these tables:

`profiles`, `customers`, `brands`, `products`, `orders`, `order_items`, `expenses`, `inventory_movements`, `suppliers`, `sales`, and `cash_inflows`.

The client also calls the `create_order_atomic` RPC to create an order and its items together, and the `glow-assistant` Edge Function for assistant requests. The database schema, RPC, Edge Function, and RLS policies must be deployed in Supabase; this repository contains the client application, not database migrations.

The profile loaded after authentication must be active. Role-based UI visibility is for navigation only: authorization must be enforced by RLS in Supabase, including the project's `private.is_active_admin()` policy helper. Do not rely on hidden buttons or frontend checks as security controls.

### Keys and access control

`SUPABASE_ANON_KEY` is a browser-visible publishable/anon key, not a secret. Never put a Supabase `service_role` key or other privileged credential in this frontend, in a `VITE_*` variable, or in a committed file. Protect data with correctly scoped RLS policies and keep privileged operations on trusted server-side code.

The Vite configuration contains fallback project configuration for environments where variables are not provided. Set the environment values explicitly for local development, preview, and deployment so each environment targets the intended Supabase project.

## Data and business rules

- Service functions validate and normalize values before sending them to Supabase. Integer columns such as `stock_qty`, `quantity`, and `wc_order_number` must be integers; monetary columns must be finite numbers.
- Dates are sent as `YYYY-MM-DD` or `null` when the column is nullable. Nullable UUID fields are normalized to a UUID or `null`.
- Orders use payment-method rules to calculate gateway fees, net amounts, and expected payout dates. `Cancelado` and `Devolución` orders are excluded from revenue and have no applicable payout.
- Moving an active order to `Cancelado` or `Devolución` returns its ordered quantities to product stock. A transition from an order already in either state must not restock it again. If a received order is returned and money is refunded, the refund should be recorded as an expense.
- Several lists use soft deletion (`deleted = true`) so records remain in the database but are omitted from active views.
- HTTP, PostgREST, RLS, authentication, and network errors are translated into user-facing Spanish messages by the service layer.

The main shared logic is in `src/services/dataValidation.js`, `src/services/serviceErrors.js`, and `src/lib/paymentRules.js`.

## Authentication and sessions

Users sign in with Supabase Auth. Glow then loads the matching `profiles` record and checks that it is active before showing the operations dashboard. Access and refresh tokens are managed by `src/services/authService.js`; the shared REST client refreshes access tokens and notifies the app when the session can no longer be renewed.

## DevTools selectors

Rendered UI uses stable HTML `data-*` attributes for inspection. Use them in the browser's Elements panel or in console selectors:

- `data-component` identifies a component, for example `[data-component="orders-page"]`.
- `data-role`, `data-action`, `data-field`, and `data-filter` identify controls and functional regions.
- `data-table`, `data-panel`, `data-state`, and `data-record` identify content structures and view states.

Keep values descriptive and in kebab-case. These attributes are debugging hooks; do not use them as a replacement for accessible labels, semantic HTML, or styling classes.

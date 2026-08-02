# Clocks & Shoes — Next.js + Supabase + Tilopay starter

A minimal but complete e-commerce scaffold: Next.js (App Router) on Vercel,
Postgres/Auth/Storage on Supabase, and Tilopay for payments (built for
Central America / Caribbean, including SINPE Móvil in Costa Rica).

## What's here

```
app/
  page.tsx                        Home page — product grid (clocks & shoes)
  product/[slug]/page.tsx         Product detail + variant picker
  cart/page.tsx                   Client-side cart (localStorage)
  checkout/page.tsx               Collects contact info, calls /api/checkout
  checkout/complete/page.tsx      Post-payment landing page
  api/checkout/route.ts           Creates order in Supabase, starts Tilopay payment
  api/webhooks/tilopay/route.ts   Confirms payment, marks order paid, decrements stock
lib/
  supabase/client.ts               Browser Supabase client
  supabase/server.ts               Server Component / Route Handler Supabase client
  supabase/admin.ts                Service-role client — SERVER ONLY
  tilopay.ts                       Tilopay API wrapper (auth, create payment, verify tx)
  cart.ts                          localStorage cart helpers
supabase/
  schema.sql                       Tables, RLS policies, seed data
  functions.sql                    Atomic stock-decrement function
```

## 1. Supabase setup

1. Create a project at supabase.com.
2. In the SQL Editor, run `supabase/schema.sql`, then `supabase/functions.sql`.
3. Grab your keys from **Project Settings → API**:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (server-only, never expose to the browser)
4. (Optional) Set up Supabase Storage for product images and update
   `image_url` on the seeded products.

## 2. Tilopay setup

1. Sign up for a Tilopay merchant account and get sandbox credentials from
   the Tilopay admin portal (API user, API password, integration key).
2. Fill in `TILOPAY_API_USER`, `TILOPAY_API_PASSWORD`, `TILOPAY_API_KEY` in
   your `.env`.
3. **Important:** `lib/tilopay.ts` is written against Tilopay's general
   REST/hosted-checkout pattern (login → token → create payment → redirect →
   webhook). Their most detailed public docs are for the WooCommerce plugin;
   for a custom integration like this one, contact Tilopay's integrations
   team for the current raw API reference and confirm:
   - exact endpoint paths and field names for `login` / `processPayment`
   - the webhook payload shape and how to verify it's genuinely from Tilopay
     (signing secret, HMAC header, or IP allowlist)
   - sandbox test card numbers
   Update `lib/tilopay.ts` and `app/api/webhooks/tilopay/route.ts` to match
   before going live. The webhook handler already re-queries Tilopay's API
   for transaction status rather than trusting the webhook body alone —
   keep that pattern regardless of what you change.
4. In the Tilopay portal, point your webhook/notification URL at:
   `https://your-domain.vercel.app/api/webhooks/tilopay`

## 3. Local development

```bash
npm install
cp .env.example .env
# fill in .env with your Supabase + Tilopay values
npm run dev
```

Visit `http://localhost:3000`. Note: Tilopay's webhook needs a public URL to
reach you — use a tunnel (e.g. `ngrok http 3000`) during local testing and
set that tunnel URL as `NEXT_PUBLIC_SITE_URL` and as the Tilopay
notification URL temporarily.

## 4. Deploy

1. Push this repo to GitHub.
2. Import the repo in Vercel (New Project → select repo — Vercel
   auto-detects Next.js).
3. Add all variables from `.env.example` in **Vercel → Project Settings →
   Environment Variables**.
4. Deploy. Update `NEXT_PUBLIC_SITE_URL` to your production Vercel URL and
   update the Tilopay webhook URL to match.
5. Every push to `main` deploys to production; every PR gets a preview URL.

## How the payment flow works

1. Customer adds items to cart (stored in `localStorage`).
2. On `/checkout`, they submit contact info → `POST /api/checkout`.
3. That route re-prices everything server-side against Supabase (never
   trusts client-sent prices), creates a `pending` order + `order_items`,
   then calls Tilopay to create a hosted payment session and returns the
   redirect URL.
4. Customer is redirected to Tilopay's hosted checkout page to pay.
5. Tilopay redirects the browser back to `/checkout/complete` **and**
   separately calls your webhook (`/api/webhooks/tilopay`) server-to-server.
6. The webhook re-verifies the transaction status directly with Tilopay's
   API (not just trusting the webhook payload), then marks the order `paid`
   and decrements variant stock atomically via the `decrement_variant_stock`
   Postgres function.

This webhook-as-source-of-truth pattern is the same one you'd use with
Stripe — never mark an order paid purely because the browser redirected
successfully, since that request never touches your server.

## Extending this

- **Auth**: wire up Supabase Auth (magic link / OAuth) so `customer_id` on
  orders is populated and customers can view order history.
- **Admin**: add a protected `/admin` area for managing products, stock, and
  order status.
- **Images**: swap the placeholder `image_url` text fields for Supabase
  Storage uploads.
- **Second payment option**: add Stripe alongside Tilopay for international
  cards — same pattern, separate API route + webhook.
- **Email receipts**: trigger a transactional email (Resend, Postmark, etc.)
  from inside the webhook handler once an order is marked paid.

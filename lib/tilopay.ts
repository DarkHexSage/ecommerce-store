// Server-only helper for talking to the Tilopay API.
// Never import this from client-side code — it uses your API user/password.
//
// Tilopay's public docs are strongest for their WooCommerce/WordPress
// plugins; the shape below follows their general REST + hosted-checkout
// pattern (login -> get access token -> create payment -> redirect ->
// webhook/return confirms). CONFIRM exact field names and endpoint paths
// against the current Tilopay API reference (ask their integrations team
// for API docs + sandbox credentials) before going live — field names in
// their API have changed across SDK versions.

const TILOPAY_BASE_URL =
  process.env.TILOPAY_API_BASE_URL || 'https://app.tilopay.com/api/v1';

interface TilopayAuthResponse {
  access_token: string;
  expires_in?: number;
}

interface CreatePaymentParams {
  orderNumber: string; // your internal order id / reference, must be unique
  amountCents: number;
  currency: string; // e.g. "USD", "CRC"
  customerEmail: string;
  customerName?: string;
  returnUrl: string; // where Tilopay redirects the browser after payment
  webhookUrl: string; // server-to-server notification URL
}

// Step 1: authenticate and get a short-lived access token.
async function getAccessToken(): Promise<string> {
  const res = await fetch(`${TILOPAY_BASE_URL}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      apiuser: process.env.TILOPAY_API_USER,
      password: process.env.TILOPAY_API_PASSWORD,
      key: process.env.TILOPAY_API_KEY,
    }),
  });

  if (!res.ok) {
    throw new Error(`Tilopay auth failed: ${res.status} ${await res.text()}`);
  }

  const data: TilopayAuthResponse = await res.json();
  return data.access_token;
}

// Step 2: create a payment / checkout session for an order.
// Returns a URL to redirect the customer to for hosted checkout.
export async function createTilopayPayment(params: CreatePaymentParams) {
  const token = await getAccessToken();

  const res = await fetch(`${TILOPAY_BASE_URL}/processPayment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      redirect: 1,
      key: process.env.TILOPAY_API_KEY,
      amount: (params.amountCents / 100).toFixed(2),
      currency: params.currency,
      orderNumber: params.orderNumber,
      capture: 1, // 1 = auto-capture, 0 = authorize only ("Do not capture")
      billToEmail: params.customerEmail,
      billToFirstName: params.customerName ?? '',
      returnUrl: params.returnUrl,
      notificationUrl: params.webhookUrl,
    }),
  });

  if (!res.ok) {
    throw new Error(
      `Tilopay payment creation failed: ${res.status} ${await res.text()}`
    );
  }

  return res.json() as Promise<{ url: string; [key: string]: unknown }>;
}

// Step 3: verify a webhook/notification payload actually came from Tilopay
// before trusting it to mark an order as paid.
//
// IMPORTANT: Tilopay's signature verification mechanism (e.g. a signing
// secret + HMAC header, or a server-to-server status lookup) should be
// confirmed against their current webhook docs — don't ship this against
// production without checking. As a fallback, always re-query Tilopay's API
// for the transaction status server-side rather than trusting the webhook
// body alone.
export async function verifyTilopayTransaction(transactionId: string) {
  const token = await getAccessToken();

  const res = await fetch(
    `${TILOPAY_BASE_URL}/transaction/${transactionId}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok) {
    throw new Error(
      `Tilopay transaction lookup failed: ${res.status} ${await res.text()}`
    );
  }

  return res.json() as Promise<{
    status: string; // e.g. "completed" | "failed" | "pending"
    orderNumber: string;
    amount: string;
    [key: string]: unknown;
  }>;
}

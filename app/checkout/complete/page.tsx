import { createClient } from '@/lib/supabase/server';

export default async function CheckoutCompletePage({
  searchParams,
}: {
  searchParams: { order?: string };
}) {
  const orderId = searchParams.order;

  if (!orderId) {
    return <p className="max-w-md mx-auto text-center py-16">No order found.</p>;
  }

  const supabase = createClient();
  const { data: order } = await supabase
    .from('orders')
    .select('id, status, total_cents, currency')
    .eq('id', orderId)
    .single();

  // NOTE: the webhook (server-to-server) is the source of truth for payment
  // status, not this page. Tilopay may redirect the browser here slightly
  // before the webhook has landed — consider polling or showing a "confirming
  // payment" state if order.status is still 'pending' a few seconds in.

  return (
    <div className="max-w-md mx-auto text-center py-16 space-y-4">
      {order?.status === 'paid' ? (
        <>
          <h1 className="text-2xl font-bold">Thank you!</h1>
          <p className="text-black/60">
            Your order for ${((order.total_cents ?? 0) / 100).toFixed(2)} has
            been confirmed.
          </p>
        </>
      ) : order?.status === 'pending' ? (
        <>
          <h1 className="text-2xl font-bold">Confirming payment…</h1>
          <p className="text-black/60">
            This should only take a moment. Refresh if it doesn&apos;t update.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold">Payment not completed</h1>
          <p className="text-black/60">
            Something went wrong with your payment. Please try again or
            contact support.
          </p>
        </>
      )}
    </div>
  );
}

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyTilopayTransaction } from '@/lib/tilopay';

// Tilopay calls this endpoint server-to-server after a payment attempt.
// NEVER mark an order paid based solely on the webhook body — re-verify the
// transaction status directly against Tilopay's API (see lib/tilopay.ts)
// before trusting it. This mirrors the standard Stripe-webhook pattern of
// "don't trust the payload, confirm with the source of truth."
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();

    // Field names below (transactionId / orderNumber) are placeholders —
    // confirm the exact webhook payload shape against current Tilopay docs.
    const transactionId = payload.transactionId ?? payload.transaction_id;
    const orderNumber = payload.orderNumber ?? payload.order_number;

    if (!transactionId || !orderNumber) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    // Re-verify with Tilopay directly instead of trusting the webhook body.
    const transaction = await verifyTilopayTransaction(transactionId);

    if (transaction.orderNumber !== orderNumber) {
      return NextResponse.json({ error: 'Order mismatch' }, { status: 400 });
    }

    const supabase = createAdminClient();

    const { data: order } = await supabase
      .from('orders')
      .select('id, status')
      .eq('tilopay_order_number', orderNumber)
      .single();

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Idempotency: if we've already processed this order, don't double-ship.
    if (order.status === 'paid') {
      return NextResponse.json({ received: true });
    }

    if (transaction.status === 'completed') {
      await supabase
        .from('orders')
        .update({
          status: 'paid',
          tilopay_transaction_id: transactionId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);

      // Decrement stock for variant-tracked items.
      const { data: items } = await supabase
        .from('order_items')
        .select('variant_id, quantity')
        .eq('order_id', order.id);

      for (const item of items ?? []) {
        if (!item.variant_id) continue;
        await supabase.rpc('decrement_variant_stock', {
          variant_id_input: item.variant_id,
          quantity_input: item.quantity,
        });
      }
    } else if (transaction.status === 'failed') {
      await supabase
        .from('orders')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', order.id);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('Tilopay webhook error:', err);
    return NextResponse.json({ error: 'Webhook failed' }, { status: 500 });
  }
}

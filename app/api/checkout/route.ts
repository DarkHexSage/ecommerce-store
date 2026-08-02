import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createTilopayPayment } from '@/lib/tilopay';

// Body shape expected from the client cart:
// {
//   items: [{ productId, variantId, quantity }],
//   contactEmail: string,
//   customerName?: string,
//   shippingAddress?: object
// }
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { items, contactEmail, customerName, shippingAddress } = body;

    if (!items?.length || !contactEmail) {
      return NextResponse.json(
        { error: 'Missing items or contactEmail' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();

    // Look up current prices & stock server-side — never trust client-sent
    // prices.
    const productIds = items.map((i: any) => i.productId);
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id, price_cents, currency')
      .in('id', productIds);

    if (productsError || !products) {
      return NextResponse.json(
        { error: 'Failed to look up products' },
        { status: 500 }
      );
    }

    let totalCents = 0;
    const orderItemsPayload = [];

    for (const item of items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) {
        return NextResponse.json(
          { error: `Unknown product: ${item.productId}` },
          { status: 400 }
        );
      }

      let unitPriceCents = product.price_cents;

      if (item.variantId) {
        const { data: variant } = await supabase
          .from('product_variants')
          .select('price_cents_override, stock')
          .eq('id', item.variantId)
          .single();

        if (!variant || variant.stock < item.quantity) {
          return NextResponse.json(
            { error: `Insufficient stock for variant ${item.variantId}` },
            { status: 400 }
          );
        }
        if (variant.price_cents_override != null) {
          unitPriceCents = variant.price_cents_override;
        }
      }

      totalCents += unitPriceCents * item.quantity;
      orderItemsPayload.push({
        product_id: item.productId,
        variant_id: item.variantId ?? null,
        quantity: item.quantity,
        unit_price_cents: unitPriceCents,
      });
    }

    // Create the order in "pending" state.
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        status: 'pending',
        total_cents: totalCents,
        currency: products[0]?.currency ?? 'USD',
        contact_email: contactEmail,
        shipping_address: shippingAddress ?? null,
      })
      .select()
      .single();

    if (orderError || !order) {
      return NextResponse.json(
        { error: 'Failed to create order' },
        { status: 500 }
      );
    }

    await supabase.from('order_items').insert(
      orderItemsPayload.map((oi) => ({ ...oi, order_id: order.id }))
    );

    // Stamp the Tilopay order number now so the webhook can match it back.
    const tilopayOrderNumber = `ORDER-${order.id}`;
    await supabase
      .from('orders')
      .update({ tilopay_order_number: tilopayOrderNumber })
      .eq('id', order.id);

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!;
    const payment = await createTilopayPayment({
      orderNumber: tilopayOrderNumber,
      amountCents: totalCents,
      currency: order.currency,
      customerEmail: contactEmail,
      customerName,
      returnUrl: `${siteUrl}/checkout/complete?order=${order.id}`,
      webhookUrl: `${siteUrl}/api/webhooks/tilopay`,
    });

    return NextResponse.json({ redirectUrl: payment.url, orderId: order.id });
  } catch (err) {
    console.error('Checkout error:', err);
    return NextResponse.json(
      { error: 'Checkout failed' },
      { status: 500 }
    );
  }
}

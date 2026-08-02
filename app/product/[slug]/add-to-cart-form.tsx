'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Product, ProductVariant } from '@/types/product';
import { addToCart } from '@/lib/cart';

export default function AddToCartForm({
  product,
  variants,
}: {
  product: Product;
  variants: ProductVariant[];
}) {
  const [variantId, setVariantId] = useState(variants[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const router = useRouter();

  function handleAdd() {
    const variant = variants.find((v) => v.id === variantId);
    addToCart({
      productId: product.id,
      variantId: variant?.id,
      name: variant ? `${product.name} — ${variant.label}` : product.name,
      priceCents: variant?.price_cents_override ?? product.price_cents,
      quantity,
    });
    router.push('/cart');
  }

  return (
    <div className="space-y-4">
      {variants.length > 0 && (
        <div>
          <label className="block text-sm font-medium mb-1">Option</label>
          <select
            className="border border-black/20 rounded px-3 py-2 w-full"
            value={variantId}
            onChange={(e) => setVariantId(e.target.value)}
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id} disabled={v.stock === 0}>
                {v.label} {v.stock === 0 ? '(out of stock)' : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-1">Quantity</label>
        <input
          type="number"
          min={1}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className="border border-black/20 rounded px-3 py-2 w-24"
        />
      </div>

      <button
        onClick={handleAdd}
        className="bg-ink text-white px-6 py-3 rounded-lg font-medium hover:opacity-90"
      >
        Add to cart
      </button>
    </div>
  );
}

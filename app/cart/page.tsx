'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { CartItem } from '@/types/product';
import { getCart, removeFromCart, cartTotalCents } from '@/lib/cart';

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    setItems(getCart());
  }, []);

  function handleRemove(productId: string, variantId?: string) {
    removeFromCart(productId, variantId);
    setItems(getCart());
  }

  const total = cartTotalCents();

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto text-center py-16">
        <p className="text-black/60 mb-4">Your cart is empty.</p>
        <Link href="/" className="underline">
          Continue shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Your Cart</h1>

      <div className="divide-y divide-black/10">
        {items.map((item) => (
          <div
            key={`${item.productId}-${item.variantId}`}
            className="py-4 flex justify-between items-center"
          >
            <div>
              <p className="font-medium">{item.name}</p>
              <p className="text-sm text-black/60">
                Qty {item.quantity} · $
                {(item.priceCents / 100).toFixed(2)} each
              </p>
            </div>
            <button
              onClick={() => handleRemove(item.productId, item.variantId)}
              className="text-sm text-red-600 hover:underline"
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center border-t border-black/10 pt-4">
        <p className="font-semibold">Total</p>
        <p className="font-semibold">${(total / 100).toFixed(2)}</p>
      </div>

      <Link
        href="/checkout"
        className="block text-center bg-ink text-white px-6 py-3 rounded-lg font-medium hover:opacity-90"
      >
        Proceed to checkout
      </Link>
    </div>
  );
}

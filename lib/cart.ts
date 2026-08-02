'use client';

import type { CartItem } from '@/types/product';

// Simple client-side cart persisted in localStorage. Fine for a small
// storefront; swap for a Supabase-backed cart table if you need it to
// persist across devices for logged-in customers.
const CART_KEY = 'clocks-shoes-cart';

export function getCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(CART_KEY);
  return raw ? JSON.parse(raw) : [];
}

export function addToCart(item: CartItem) {
  const cart = getCart();
  const existing = cart.find(
    (c) => c.productId === item.productId && c.variantId === item.variantId
  );

  if (existing) {
    existing.quantity += item.quantity;
  } else {
    cart.push(item);
  }

  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

export function removeFromCart(productId: string, variantId?: string) {
  const cart = getCart().filter(
    (c) => !(c.productId === productId && c.variantId === variantId)
  );
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

export function clearCart() {
  localStorage.removeItem(CART_KEY);
}

export function cartTotalCents(): number {
  return getCart().reduce((sum, i) => sum + i.priceCents * i.quantity, 0);
}

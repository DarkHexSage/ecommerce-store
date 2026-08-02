export interface Product {
  id: string;
  slug: string;
  name: string;
  category: 'clock' | 'shoe';
  description: string | null;
  price_cents: number;
  currency: string;
  image_url: string | null;
  is_active: boolean;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  label: string;
  sku: string;
  stock: number;
  price_cents_override: number | null;
}

export interface CartItem {
  productId: string;
  variantId?: string;
  name: string;
  priceCents: number;
  quantity: number;
}

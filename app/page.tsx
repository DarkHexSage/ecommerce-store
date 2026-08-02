import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import type { Product } from '@/types/product';

export const revalidate = 60;

export default async function HomePage() {
  const supabase = createClient();
  const { data: products } = await supabase
    .from('products')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  const clocks = (products as Product[] | null)?.filter(
    (p) => p.category === 'clock'
  );
  const shoes = (products as Product[] | null)?.filter(
    (p) => p.category === 'shoe'
  );

  return (
    <div className="max-w-5xl mx-auto space-y-12">
      <section>
        <h1 className="text-3xl font-bold mb-2">Clocks &amp; Shoes</h1>
        <p className="text-black/60">
          Well-made timepieces and footwear, shipped from Costa Rica.
        </p>
      </section>

      <ProductSection title="Clocks" products={clocks} />
      <ProductSection title="Shoes" products={shoes} />
    </div>
  );
}

function ProductSection({
  title,
  products,
}: {
  title: string;
  products?: Product[];
}) {
  if (!products?.length) return null;

  return (
    <section>
      <h2 className="text-xl font-semibold mb-4">{title}</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {products.map((product) => (
          <Link
            key={product.id}
            href={`/product/${product.slug}`}
            className="group"
          >
            <div className="aspect-square bg-black/5 rounded-lg mb-3 overflow-hidden">
              {product.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={product.image_url}
                  alt={product.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
              )}
            </div>
            <p className="text-sm font-medium">{product.name}</p>
            <p className="text-sm text-black/60">
              ${(product.price_cents / 100).toFixed(2)}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

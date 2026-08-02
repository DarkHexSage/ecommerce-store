import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import AddToCartForm from './add-to-cart-form';

export default async function ProductPage({
  params,
}: {
  params: { slug: string };
}) {
  const supabase = createClient();

  const { data: product } = await supabase
    .from('products')
    .select('*')
    .eq('slug', params.slug)
    .eq('is_active', true)
    .single();

  if (!product) notFound();

  const { data: variants } = await supabase
    .from('product_variants')
    .select('*')
    .eq('product_id', product.id);

  return (
    <div className="max-w-3xl mx-auto grid md:grid-cols-2 gap-10">
      <div className="aspect-square bg-black/5 rounded-lg overflow-hidden">
        {product.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        )}
      </div>
      <div>
        <h1 className="text-2xl font-bold mb-2">{product.name}</h1>
        <p className="text-lg mb-4">
          ${(product.price_cents / 100).toFixed(2)}
        </p>
        <p className="text-black/70 mb-6">{product.description}</p>
        <AddToCartForm product={product} variants={variants ?? []} />
      </div>
    </div>
  );
}

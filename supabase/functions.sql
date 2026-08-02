-- Run this after schema.sql. Atomic stock decrement so concurrent orders
-- can't oversell — a plain "select then update" from application code has
-- a race condition; this does it in one statement.

create or replace function decrement_variant_stock(
  variant_id_input uuid,
  quantity_input integer
) returns void as $$
begin
  update product_variants
  set stock = stock - quantity_input
  where id = variant_id_input
    and stock >= quantity_input;

  if not found then
    raise exception 'Insufficient stock for variant %', variant_id_input;
  end if;
end;
$$ language plpgsql security definer;

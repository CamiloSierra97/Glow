import { supabaseApi } from '../lib/supabaseApi';

export const getProducts = async () => {
  const { data } = await supabaseApi.get('/rest/v1/products', {
    params: {
      select:
        'id,brand_id,name,variant_name,sku,stock_qty,unit_cost,unit_price,active,created_at,brands(name,active)',
      order: 'name.asc',
    },
  });
  return data ?? [];
};

export const updateProductStock = async (id, stock_qty) => {
  const { data } = await supabaseApi.patch(
    `/rest/v1/products?id=eq.${encodeURIComponent(id)}`,
    { stock_qty },
    { headers: { Prefer: 'return=representation' } }
  );
  return Array.isArray(data) ? data[0] : data;
};
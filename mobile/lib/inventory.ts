import type { InventoryValuation, Product } from '@/types';

type ValuatedProduct = Pick<Product, 'stock_qty' | 'cost_price' | 'sale_price'>;

export function valuateInventory(products: ValuatedProduct[]): InventoryValuation {
  let totalUnits = 0;
  let costValue = 0;
  let saleValue = 0;
  let missingCost = 0;
  let missingSale = 0;

  for (const product of products) {
    const stock = product.stock_qty ?? 0;
    totalUnits += stock;
    if (stock <= 0) continue;

    const cost = product.cost_price ?? 0;
    const sale = product.sale_price ?? 0;
    if (cost <= 0) missingCost += 1;
    if (sale <= 0) missingSale += 1;
    costValue += stock * cost;
    saleValue += stock * sale;
  }

  return {
    productCount: products.length,
    totalUnits,
    costValue,
    saleValue,
    marginValue: saleValue - costValue,
    missingCost,
    missingSale,
  };
}

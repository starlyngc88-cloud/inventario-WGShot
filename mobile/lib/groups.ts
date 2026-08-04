import type { ProductWithCategory } from '@/types';

export interface ProductGroup<T extends ProductWithCategory = ProductWithCategory> {
  key: string;
  label: string;
  emoji: string | null;
  items: T[];
}

export function groupProductsByCategory<T extends ProductWithCategory>(products: T[]): ProductGroup<T>[] {
  const map = new Map<string, ProductGroup<T>>();
  for (const p of products) {
    const cat = p.categories;
    const key = cat ? cat.id : '__none__';
    const existing = map.get(key);
    if (existing) {
      existing.items.push(p);
    } else {
      map.set(key, {
        key,
        label: cat ? cat.name : 'Sin categoría',
        emoji: cat ? cat.emoji : null,
        items: [p],
      });
    }
  }
  return [...map.values()].sort((a, b) => {
    if (a.key === '__none__') return 1;
    if (b.key === '__none__') return -1;
    return a.label.localeCompare(b.label);
  });
}

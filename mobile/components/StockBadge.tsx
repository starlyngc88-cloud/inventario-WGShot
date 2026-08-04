import { Badge } from './ui/Badge';

type Tone = 'green' | 'amber' | 'red';

interface StockBadgeProps {
  stock: number;
  reorderPoint: number;
}

function getStatus(stock: number, reorderPoint: number): { label: string; tone: Tone } {
  const threshold = Math.max(Math.floor(reorderPoint / 2), 0);
  if (stock <= threshold) return { label: 'Crítico', tone: 'red' };
  if (stock <= reorderPoint) return { label: 'Bajo stock', tone: 'amber' };
  return { label: 'En stock', tone: 'green' };
}

export function StockBadge({ stock, reorderPoint }: StockBadgeProps) {
  const status = getStatus(stock, reorderPoint);
  return <Badge label={status.label} tone={status.tone} />;
}

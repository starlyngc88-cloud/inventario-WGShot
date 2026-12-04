import { ArrowDownLeft, ArrowUpRight, Repeat, RotateCcw, Undo2, User } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { fmtCOP, fmtQty } from '@/lib/format';
import type { MovementType } from '@/types';
import { Badge } from './ui/Badge';

const TYPE_META: Record<MovementType, { label: string; tone: 'green' | 'red' | 'slate' | 'amber' | 'blue'; icon: React.ComponentType<{ size: number; color: string }> }> = {
  purchase: { label: 'Compra', tone: 'green', icon: ArrowDownLeft },
  sale: { label: 'Venta', tone: 'red', icon: ArrowUpRight },
  adjustment: { label: 'Ajuste', tone: 'slate', icon: Repeat },
  return_sale: { label: 'Dev. venta', tone: 'amber', icon: Undo2 },
  return_purchase: { label: 'Dev. compra', tone: 'blue', icon: RotateCcw },
};

interface MovementItemProps {
  productName: string;
  type: MovementType;
  quantity: number;
  unitPrice: number;
  date: string;
  clientName?: string | null;
  returnedQuantity?: number | null;
}

const iconColors = {
  green: '#059669',
  red: '#e11d48',
  slate: '#57534e',
  amber: '#d97706',
  blue: '#0284c7',
};

const iconBg = {
  green: 'bg-emerald-50',
  red: 'bg-rose-50',
  slate: 'bg-stone-100',
  amber: 'bg-amber-50',
  blue: 'bg-sky-50',
};

export function MovementItem({
  productName,
  type,
  quantity,
  unitPrice,
  date,
  clientName,
  returnedQuantity,
}: MovementItemProps) {
  const meta = TYPE_META[type];
  const Icon = meta.icon;
  const signed = type === 'adjustment' ? quantity : type === 'purchase' || type === 'return_sale' ? quantity : -quantity;
  const positive = signed > 0;
  const total = unitPrice > 0 ? quantity * unitPrice : null;
  const returned = returnedQuantity ?? 0;

  return (
    <View className="flex-row items-center gap-3 py-2.5">
      <View className={`w-10 h-10 rounded-full items-center justify-center ${iconBg[meta.tone]}`}>
        <Icon size={18} color={iconColors[meta.tone]} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-stone-800" numberOfLines={1}>
          {productName}
        </Text>
        <View className="flex-row items-center gap-2">
          <Text className="text-xs text-stone-400">{date}</Text>
          <Badge label={meta.label} tone={meta.tone} />
          {clientName ? (
            <View className="flex-row items-center gap-1">
              <User size={11} color="#a8a29e" />
              <Text className="text-xs text-stone-400" numberOfLines={1}>
                {clientName}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <View className="items-end gap-0.5">
        <Text className={`text-sm font-bold ${positive ? 'text-emerald-600' : 'text-rose-600'}`}>
          {positive ? '+' : ''}
          {fmtQty(signed)}
        </Text>
        {total !== null && total > 0 ? <Text className="text-xs text-stone-500">{fmtCOP(total)}</Text> : null}
        {type === 'sale' && returned > 0 ? (
          <Text className="text-[10px] font-semibold text-amber-700">
            Devuelto {fmtQty(returned)}/{fmtQty(quantity)}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

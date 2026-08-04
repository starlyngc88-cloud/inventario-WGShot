import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { ClientPicker } from '@/components/ClientPicker';
import { ProductPicker } from '@/components/ProductPicker';
import { Button, IconButton, Input, SegmentedControl } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { toDateString } from '@/lib/format';
import { movementSchema } from '@/lib/validation';
import { getActiveProducts, getClients, registerMovement } from '@/services/api';
import type { Client, MovementType, ProductWithCategory } from '@/types';

const TYPES: MovementType[] = ['purchase', 'sale', 'adjustment', 'return_sale', 'return_purchase'];

const TYPE_CONFIG: Record<
  MovementType,
  { title: string; subtitle: string; priceLabel: string; showPrice: boolean }
> = {
  purchase: { title: 'Registrar entrada', subtitle: 'Compra de mercancía', priceLabel: 'Costo unitario (COP)', showPrice: true },
  sale: { title: 'Registrar salida', subtitle: 'Venta de mercancía', priceLabel: 'Precio de venta (COP)', showPrice: true },
  adjustment: { title: 'Ajustar stock', subtitle: 'Conteo físico', priceLabel: '', showPrice: false },
  return_sale: { title: 'Devolución de venta', subtitle: 'Cliente devolvió', priceLabel: 'Precio de venta (COP)', showPrice: true },
  return_purchase: { title: 'Devolución de compra', subtitle: 'Devolviste al proveedor', priceLabel: 'Costo unitario (COP)', showPrice: true },
};

const TYPE_OPTIONS = [
  { value: 'purchase' as MovementType, label: 'Entrada' },
  { value: 'sale' as MovementType, label: 'Salida' },
  { value: 'adjustment' as MovementType, label: 'Ajuste' },
];

export default function MovimientoFormScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string; product_id?: string }>();

  const [type, setType] = useState<MovementType>(
    (TYPES.includes(params.type as MovementType) ? params.type : 'purchase') as MovementType,
  );
  const [products, setProducts] = useState<ProductWithCategory[]>([]);
  const [product, setProduct] = useState<ProductWithCategory | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);
  const [client, setClient] = useState<Client | null>(null);
  const [clientPickerVisible, setClientPickerVisible] = useState(false);
  const [adjustMode, setAdjustMode] = useState<'add' | 'remove'>('add');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const config = TYPE_CONFIG[type];
  const isAdjustment = type === 'adjustment';

  const loadProducts = useCallback(async () => {
    try {
      setProducts(await getActiveProducts());
    } catch (err) {
      setError(friendlyError(err));
    }
  }, []);

  const loadClients = useCallback(async () => {
    try {
      setClients(await getClients());
    } catch (err) {
      setError(friendlyError(err));
    }
  }, []);

  useEffect(() => {
    loadProducts();
    loadClients();
  }, [loadProducts, loadClients]);

  useEffect(() => {
    if (params.product_id) {
      const match = products.find((p) => p.id === params.product_id);
      if (match) selectProduct(match);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.product_id, products.length]);

  const syncType = useCallback((next: MovementType) => {
    setType(next);
    setProduct(null);
    setQuantity('');
    setClient(null);
    setError('');
  }, []);

  const selectProduct = (p: ProductWithCategory) => {
    setProduct(p);
    const defaultPrice =
      type === 'sale' || type === 'return_sale'
        ? String(p.sale_price)
        : type === 'purchase' || type === 'return_purchase'
          ? String(p.cost_price)
          : '';
    setUnitPrice(defaultPrice);
  };

  const submit = async () => {
    if (!product) {
      setError('Selecciona un producto');
      return;
    }
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Ingresa una cantidad válida');
      return;
    }
    if (!isAdjustment && type !== 'purchase' && type !== 'return_sale' && qty > product.stock_qty) {
      setError(`Solo hay ${product.stock_qty} botellas en stock`);
      return;
    }

    const signedQuantity = isAdjustment ? (adjustMode === 'add' ? qty : -qty) : qty;

    const parsed = movementSchema.safeParse({
      product_id: product.id,
      type,
      quantity: signedQuantity,
      unit_price: unitPrice === '' ? 0 : Number(unitPrice),
      movement_date: toDateString(new Date()),
      client_id: client?.id ?? null,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }

    setBusy(true);
    setError('');
    try {
      await registerMovement(parsed.data);
      Alert.alert('Listo', 'Movimiento registrado', [{ text: 'OK', onPress: () => router.back() }]);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-[#fafaf9]"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View className="flex-row items-center px-2 pt-4">
        <IconButton icon={<ChevronDown size={22} color="#1c1917" />} onPress={() => router.back()} />
        <View className="flex-1 mr-2">
          <Text className="text-lg font-bold text-stone-900">{config.title}</Text>
          <Text className="text-xs text-stone-500">{config.subtitle}</Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10 gap-4 pt-2"
        keyboardShouldPersistTaps="handled">
        <SegmentedControl
          options={TYPE_OPTIONS}
          value={type}
          onChange={(v) => syncType(v)}
        />

        <View className="gap-1.5">
          <Text className="text-sm font-medium text-stone-700">Producto</Text>
          <Pressable
            onPress={() => setPickerVisible(true)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 flex-row items-center justify-between">
            <Text className={product ? 'text-base text-stone-900' : 'text-base text-stone-400'}>
              {product ? product.name : 'Seleccionar producto...'}
            </Text>
            <ChevronDown size={18} color="#a8a29e" />
          </Pressable>
          {product ? (
            <Text className="text-xs text-stone-500">
              Stock actual: {product.stock_qty} {product.stock_qty === 1 ? 'botella' : 'botellas'} ·{' '}
              {product.presentation_ml} ml
            </Text>
          ) : null}
        </View>

        {type === 'sale' || type === 'return_sale' ? (
          <View className="gap-1.5">
            <Text className="text-sm font-medium text-stone-700">Cliente</Text>
            <Pressable
              onPress={() => setClientPickerVisible(true)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 flex-row items-center justify-between">
              <Text className={client ? 'text-base text-stone-900' : 'text-base text-stone-400'}>
                {client ? client.name : 'Seleccionar cliente (opcional)...'}
              </Text>
              <ChevronDown size={18} color="#a8a29e" />
            </Pressable>
            {client ? (
              <Pressable onPress={() => setClient(null)} className="self-start">
                <Text className="text-xs font-semibold text-amber-700">Quitar cliente</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {isAdjustment ? (
          <View className="gap-1.5">
            <Text className="text-sm font-medium text-stone-700">Tipo de ajuste</Text>
            <SegmentedControl
              options={[
                { value: 'add' as const, label: 'Agregar (+)' },
                { value: 'remove' as const, label: 'Retirar (−)' },
              ]}
              value={adjustMode}
              onChange={setAdjustMode}
            />
          </View>
        ) : null}

        <Input
          label={isAdjustment ? 'Cantidad (botellas)' : 'Cantidad (botellas)'}
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="numeric"
          placeholder="0"
        />

        {config.showPrice ? (
          <Input
            label={config.priceLabel}
            value={unitPrice}
            onChangeText={setUnitPrice}
            keyboardType="numeric"
            placeholder="0"
          />
        ) : (
          <Text className="text-xs text-stone-400">
            En los ajustes no se registra valor para no afectar las finanzas.
          </Text>
        )}

        <Input
          label="Nota (opcional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="Ej: lote nuevo, conteo físico..."
          maxLength={200}
        />

        {error ? <Text className="text-sm text-rose-600">{error}</Text> : null}

        <Button
          title={isAdjustment ? 'Guardar ajuste' : 'Registrar'}
          variant={isAdjustment ? 'primary' : type === 'sale' || type === 'return_purchase' ? 'destructive' : 'success'}
          busy={busy}
          onPress={submit}
        />
      </ScrollView>

      <ProductPicker
        visible={pickerVisible}
        products={products}
        onSelect={selectProduct}
        onClose={() => setPickerVisible(false)}
      />
      <ClientPicker
        visible={clientPickerVisible}
        clients={clients}
        onSelect={setClient}
        onClose={() => setClientPickerVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}

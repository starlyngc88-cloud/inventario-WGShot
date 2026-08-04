import { supabase } from '@/lib/supabase';
import { sanitizeText } from '@/lib/sanitize';
import { toDateString, parseDateString, monthKey, monthLabel } from '@/lib/format';
import {
  categorySchema,
  clientSchema,
  loanPaymentSchema,
  loanSchema,
  movementSchema,
  productSchema,
  type CategoryInput,
  type ClientInput,
  type LoanInput,
  type LoanPaymentInput,
  type MovementInput,
  type ProductInput,
} from '@/lib/validation';
import type {
  Category,
  Client,
  DashboardData,
  FinanceData,
  InvitedUser,
  Kpis,
  Loan,
  LoanStatus,
  LoanWithClient,
  MonthlySale,
  MovementType,
  MovementWithProduct,
  Product,
  ProductWithCategory,
  ProductWithMonthMovement,
  PurchaseSuggestion,
  RankItem,
} from '@/types';

const MOVEMENT_SIGN: Record<Exclude<MovementType, 'adjustment'>, 1 | -1> = {
  purchase: 1,
  sale: -1,
  return_sale: 1,
  return_purchase: -1,
};

async function applyStockDelta(productId: string, delta: number, currentStock: number): Promise<number> {
  const newStock = currentStock + delta;
  const { data, error } = await supabase
    .from('products')
    .update({ stock_qty: newStock })
    .eq('id', productId)
    .eq('stock_qty', currentStock)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('El stock cambió, intenta de nuevo');
  return newStock;
}

export async function registerMovement(input: MovementInput): Promise<void> {
  const parsed = movementSchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const m = parsed.data;

  if (m.quantity === 0) throw new Error('La cantidad no puede ser 0');
  if (m.type !== 'adjustment' && m.quantity < 0) throw new Error('La cantidad debe ser mayor a 0');

  const delta = m.type === 'adjustment' ? m.quantity : MOVEMENT_SIGN[m.type] * Math.abs(m.quantity);

  const { data: product, error: productError } = await supabase
    .from('products')
    .select('id, name, stock_qty, cost_price, active')
    .eq('id', m.product_id)
    .maybeSingle();
  if (productError) throw productError;
  if (!product) throw new Error('Producto no encontrado');
  if (m.type === 'sale' && !product.active) throw new Error('Este producto está inactivo');

  if (delta < 0 && product.stock_qty + delta < 0) {
    throw new Error('stock_insufficient');
  }

  const newStock = await applyStockDelta(m.product_id, delta, product.stock_qty);

  if (m.type === 'purchase' && m.unit_price > 0) {
    const { error: costError } = await supabase
      .from('products')
      .update({ cost_price: m.unit_price })
      .eq('id', m.product_id);
    if (costError) throw costError;
  }

  const { error: insertError } = await supabase.from('stock_movements').insert({
    product_id: m.product_id,
    type: m.type,
    quantity: m.quantity,
    unit_price: m.unit_price,
    movement_date: m.movement_date,
    client_id: m.client_id ?? null,
    notes: m.notes?.trim() || null,
  });
  if (insertError) {
    await applyStockDelta(m.product_id, -delta, newStock);
    throw insertError;
  }
}

export async function getCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('name');
  if (error) throw error;
  return data ?? [];
}

export async function createCategory(input: CategoryInput): Promise<Category> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { data, error } = await supabase
    .from('categories')
    .insert({ name: sanitizeText(d.name), emoji: d.emoji ? sanitizeText(d.emoji) : null })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateCategory(id: string, input: CategoryInput): Promise<void> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { error } = await supabase
    .from('categories')
    .update({ name: sanitizeText(d.name), emoji: d.emoji ? sanitizeText(d.emoji) : null })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
}

export async function getClients(): Promise<Client[]> {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .order('name');
  if (error) throw error;
  return data ?? [];
}

export async function createClient(input: ClientInput): Promise<Client> {
  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { data, error } = await supabase
    .from('clients')
    .insert({
      name: sanitizeText(d.name),
      phone: d.phone?.trim() ? sanitizeText(d.phone) : null,
      email: d.email?.trim() ? sanitizeText(d.email) : null,
      notes: d.notes?.trim() ? sanitizeText(d.notes) : null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateClient(id: string, input: ClientInput): Promise<void> {
  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { error } = await supabase
    .from('clients')
    .update({
      name: sanitizeText(d.name),
      phone: d.phone?.trim() ? sanitizeText(d.phone) : null,
      email: d.email?.trim() ? sanitizeText(d.email) : null,
      notes: d.notes?.trim() ? sanitizeText(d.notes) : null,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteClient(id: string): Promise<void> {
  const { count, error } = await supabase
    .from('loans')
    .select('id', { count: 'exact', head: true })
    .eq('client_id', id);
  if (error) throw error;
  if (count && count > 0) {
    throw new Error('Este cliente tiene préstamos. Resuelve o elimina sus préstamos primero.');
  }
  const { error: delError } = await supabase.from('clients').delete().eq('id', id);
  if (delError) throw delError;
}

export async function getLoans(): Promise<LoanWithClient[]> {
  const { data, error } = await supabase
    .from('loans')
    .select('*, clients(id, name), loan_payments(*)')
    .order('loan_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(normalizeLoan);
}

export async function getLoan(id: string): Promise<LoanWithClient> {
  const { data, error } = await supabase
    .from('loans')
    .select('*, clients(id, name), loan_payments(*)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Préstamo no encontrado');
  return normalizeLoan(data);
}

export async function createLoan(input: LoanInput): Promise<Loan> {
  const parsed = loanSchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { data, error } = await supabase
    .from('loans')
    .insert({
      client_id: d.client_id,
      amount: d.amount,
      interest_rate: d.interest_rate,
      loan_date: d.loan_date,
      notes: d.notes?.trim() ? sanitizeText(d.notes) : null,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateLoan(id: string, input: LoanInput): Promise<void> {
  const parsed = loanSchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { error } = await supabase
    .from('loans')
    .update({
      client_id: d.client_id,
      amount: d.amount,
      interest_rate: d.interest_rate,
      loan_date: d.loan_date,
      notes: d.notes?.trim() ? sanitizeText(d.notes) : null,
    })
    .eq('id', id);
  if (error) throw error;
  await refreshLoanStatus(id);
}

export async function deleteLoan(id: string): Promise<void> {
  const { error } = await supabase.from('loans').delete().eq('id', id);
  if (error) throw error;
}

export async function setLoanStatus(id: string, status: LoanStatus): Promise<void> {
  const { error } = await supabase.from('loans').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function addLoanPayment(input: LoanPaymentInput): Promise<void> {
  const parsed = loanPaymentSchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { error } = await supabase.from('loan_payments').insert({
    loan_id: d.loan_id,
    amount: d.amount,
    payment_date: d.payment_date,
    notes: d.notes?.trim() ? sanitizeText(d.notes) : null,
  });
  if (error) throw error;
  await refreshLoanStatus(d.loan_id);
}

export async function deleteLoanPayment(paymentId: string, loanId: string): Promise<void> {
  const { error } = await supabase.from('loan_payments').delete().eq('id', paymentId);
  if (error) throw error;
  await refreshLoanStatus(loanId);
}

async function refreshLoanStatus(loanId: string): Promise<void> {
  const [paymentsRes, loanRes] = await Promise.all([
    supabase.from('loan_payments').select('amount').eq('loan_id', loanId),
    supabase.from('loans').select('amount, interest_rate').eq('id', loanId).maybeSingle(),
  ]);
  if (paymentsRes.error) throw paymentsRes.error;
  if (loanRes.error) throw loanRes.error;
  if (!loanRes.data) return;
  const totalPaid = (paymentsRes.data ?? []).reduce((sum, p) => sum + (p.amount ?? 0), 0);
  const totalPayable = loanRes.data.amount * (1 + (loanRes.data.interest_rate ?? 0) / 100);
  const status: LoanStatus = totalPaid >= totalPayable ? 'paid' : 'active';
  const { error } = await supabase.from('loans').update({ status }).eq('id', loanId);
  if (error) throw error;
}

function normalizeLoan(row: Record<string, unknown>): LoanWithClient {
  return {
    ...row,
    client: Array.isArray(row.clients) ? (row.clients[0] ?? null) : (row.clients ?? null),
    payments: Array.isArray(row.loan_payments) ? row.loan_payments : [],
  } as LoanWithClient;
}

export async function getProducts(): Promise<ProductWithCategory[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name, emoji)')
    .order('name');
  if (error) throw error;
  return data ?? [];
}

export async function getActiveProducts(): Promise<ProductWithCategory[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name, emoji)')
    .eq('active', true)
    .order('name');
  if (error) throw error;
  return data ?? [];
}

export async function getProduct(id: string): Promise<ProductWithCategory> {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name, emoji)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Producto no encontrado');
  return data;
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { data, error } = await supabase
    .from('products')
    .insert({
      name: sanitizeText(d.name),
      brand: d.brand ? sanitizeText(d.brand) : null,
      category_id: d.category_id ?? null,
      presentation_ml: d.presentation_ml,
      cost_price: d.cost_price,
      sale_price: d.sale_price,
      reorder_point: d.reorder_point,
      reorder_qty: d.reorder_qty,
      active: d.active,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateProduct(id: string, input: ProductInput): Promise<Product> {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { data, error } = await supabase
    .from('products')
    .update({
      name: sanitizeText(d.name),
      brand: d.brand ? sanitizeText(d.brand) : null,
      category_id: d.category_id ?? null,
      presentation_ml: d.presentation_ml,
      cost_price: d.cost_price,
      sale_price: d.sale_price,
      reorder_point: d.reorder_point,
      reorder_qty: d.reorder_qty,
      active: d.active,
    })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase.from('products').update({ active: false }).eq('id', id);
  if (error) throw error;
}

export async function getMovements(limit = 60): Promise<MovementWithProduct[]> {
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, products(id, name, presentation_ml, sale_price, cost_price), clients(id, name)')
    .order('movement_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return normalizeMovements(data ?? []);
}

export async function getMovementsByMonth(yearMonth: string, limit = 200): Promise<MovementWithProduct[]> {
  const { from, to } = monthBounds(yearMonth);
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, products(id, name, presentation_ml, sale_price, cost_price), clients(id, name)')
    .gte('movement_date', from)
    .lte('movement_date', to)
    .order('movement_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return normalizeMovements(data ?? []);
}

export async function getInventoryReport(yearMonth: string): Promise<ProductWithMonthMovement[]> {
  const { from, to } = monthBounds(yearMonth);
  const [productsRes, movementsRes] = await Promise.all([
    supabase
      .from('products')
      .select('*, categories(id, name, emoji)')
      .eq('active', true)
      .order('name'),
    supabase
      .from('stock_movements')
      .select('product_id, type, quantity')
      .gte('movement_date', from)
      .lte('movement_date', to),
  ]);
  if (productsRes.error) throw productsRes.error;
  if (movementsRes.error) throw movementsRes.error;

  const stats = new Map<string, { monthIn: number; monthOut: number }>();
  for (const mv of movementsRes.data ?? []) {
    const s = stats.get(mv.product_id) ?? { monthIn: 0, monthOut: 0 };
    if (mv.type === 'purchase' || mv.type === 'return_sale') {
      s.monthIn += mv.quantity ?? 0;
    } else if (mv.type === 'sale' || mv.type === 'return_purchase') {
      s.monthOut += mv.quantity ?? 0;
    }
    stats.set(mv.product_id, s);
  }

  return (productsRes.data ?? []).map((p) => ({
    ...p,
    categories: Array.isArray(p.categories) ? (p.categories[0] ?? null) : (p.categories ?? null),
    ...(stats.get(p.id) ?? { monthIn: 0, monthOut: 0 }),
  }));
}

export async function getProductMovements(
  productId: string,
  yearMonth?: string,
): Promise<MovementWithProduct[]> {
  let query = supabase
    .from('stock_movements')
    .select('*, products(id, name, presentation_ml, sale_price, cost_price), clients(id, name)')
    .eq('product_id', productId);
  if (yearMonth) {
    const { from, to } = monthBounds(yearMonth);
    query = query.gte('movement_date', from).lte('movement_date', to);
  }
  const { data, error } = await query
    .order('movement_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return normalizeMovements(data ?? []);
}

function normalizeMovements(rows: Array<Record<string, unknown>>): MovementWithProduct[] {
  return rows.map((mv) => ({
    ...mv,
    products: Array.isArray(mv.products) ? (mv.products[0] ?? null) : (mv.products ?? null),
    client: Array.isArray(mv.clients) ? (mv.clients[0] ?? null) : (mv.clients ?? null),
  })) as MovementWithProduct[];
}

function monthBounds(yearMonth: string): { from: string; to: string } {
  const [y, m] = yearMonth.split('-').map(Number);
  const from = toDateString(new Date(y, m - 1, 1));
  const to = toDateString(new Date(y, m, 0));
  return { from, to };
}

export async function getInventoryValue(): Promise<number> {
  const { data, error } = await supabase
    .from('products')
    .select('stock_qty, cost_price')
    .eq('active', true);
  if (error) throw error;
  return (data ?? []).reduce((sum, p) => sum + (p.stock_qty ?? 0) * (p.cost_price ?? 0), 0);
}

export async function getFinancesData(yearMonth: string): Promise<FinanceData> {
  const { from, to } = monthBounds(yearMonth);

  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, products(id, name, presentation_ml, sale_price, cost_price), clients(id, name)')
    .gte('movement_date', from)
    .lte('movement_date', to)
    .order('movement_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  const movements = normalizeMovements(data ?? []);

  let sales = 0;
  let cost = 0;
  let bottlesOut = 0;
  let bottlesIn = 0;
  let purchases = 0;
  let adjustments = 0;
  let returnSales = 0;
  let returnPurchases = 0;

  for (const mv of movements) {
    const total = (mv.quantity ?? 0) * (mv.unit_price ?? 0);
    const cogs = (mv.quantity ?? 0) * (mv.products?.cost_price ?? 0);
    switch (mv.type) {
      case 'sale':
        sales += total;
        cost += cogs;
        bottlesOut += mv.quantity;
        break;
      case 'purchase':
        purchases += total;
        bottlesIn += mv.quantity;
        break;
      case 'adjustment':
        adjustments += mv.quantity;
        break;
      case 'return_sale':
        returnSales += total;
        break;
      case 'return_purchase':
        returnPurchases += total;
        break;
    }
  }

  const profit = sales - cost;
  const margin = sales > 0 ? (profit / sales) * 100 : 0;
  const inventoryValue = await getInventoryValue();

  const kpis: Kpis = {
    monthSales: sales,
    monthCost: cost,
    monthProfit: profit,
    monthMargin: margin,
    monthBottles: bottlesOut,
    inventoryValue,
  };

  return {
    kpis,
    purchases,
    bottlesIn,
    adjustments,
    returnSales,
    returnPurchases,
    movements,
  };
}

export async function getDashboardData(yearMonth?: string): Promise<DashboardData> {
  const now = new Date();
  const [baseYear, baseMonth] = yearMonth
    ? yearMonth.split('-').map(Number).map((v, i) => v - (i === 1 ? 1 : 0))
    : [now.getFullYear(), now.getMonth()];
  const firstOfMonth = toDateString(new Date(baseYear, baseMonth, 1));
  const to = toDateString(new Date(baseYear, baseMonth + 1, 0));
  const thirtyDaysAgo = toDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30));
  const twelveMonthsAgo = toDateString(new Date(baseYear, baseMonth - 11, 1));

  const [productsRes, monthSalesRes, recentSalesRes, monthlyRes] = await Promise.all([
    supabase.from('products').select('*').order('name'),
    supabase
      .from('stock_movements')
      .select('product_id, quantity, unit_price, products(cost_price)')
      .eq('type', 'sale')
      .gte('movement_date', firstOfMonth)
      .lte('movement_date', to),
    supabase
      .from('stock_movements')
      .select('product_id, quantity, unit_price')
      .eq('type', 'sale')
      .gte('movement_date', thirtyDaysAgo),
    supabase
      .from('stock_movements')
      .select('unit_price, quantity, movement_date')
      .eq('type', 'sale')
      .gte('movement_date', twelveMonthsAgo),
  ]);

  if (productsRes.error) throw productsRes.error;
  if (monthSalesRes.error) throw monthSalesRes.error;
  if (recentSalesRes.error) throw recentSalesRes.error;
  if (monthlyRes.error) throw monthlyRes.error;

  const products = productsRes.data ?? [];
  const activeProducts = products.filter((p) => p.active);

  let monthSales = 0;
  let monthCost = 0;
  let monthBottles = 0;
  for (const mv of monthSalesRes.data ?? []) {
    monthSales += (mv.quantity ?? 0) * (mv.unit_price ?? 0);
    monthCost += (mv.quantity ?? 0) * (Array.isArray(mv.products) ? (mv.products[0]?.cost_price ?? 0) : 0);
    monthBottles += mv.quantity ?? 0;
  }
  const monthProfit = monthSales - monthCost;
  const monthMargin = monthSales > 0 ? (monthProfit / monthSales) * 100 : 0;
  const inventoryValue = activeProducts.reduce(
    (sum, p) => sum + (p.stock_qty ?? 0) * (p.cost_price ?? 0),
    0,
  );

  const kpis: Kpis = {
    monthSales,
    monthCost,
    monthProfit,
    monthMargin,
    monthBottles,
    inventoryValue,
  };

  const lowStock = activeProducts
    .filter((p) => p.stock_qty <= p.reorder_point)
    .sort((a, b) => a.stock_qty - b.stock_qty);

  const salesByProduct = new Map<string, RankItem>();
  for (const mv of recentSalesRes.data ?? []) {
    const current = salesByProduct.get(mv.product_id) ?? {
      product_id: mv.product_id,
      name: '',
      quantity: 0,
      revenue: 0,
    };
    current.quantity += mv.quantity ?? 0;
    current.revenue += (mv.quantity ?? 0) * (mv.unit_price ?? 0);
    salesByProduct.set(mv.product_id, current);
  }

  const ranked: RankItem[] = [];
  for (const p of activeProducts) {
    const sales = salesByProduct.get(p.id) ?? { product_id: p.id, quantity: 0, revenue: 0 };
    ranked.push({
      product_id: p.id,
      name: p.name,
      quantity: sales.quantity,
      revenue: sales.revenue,
    });
  }
  ranked.sort((a, b) => b.quantity - a.quantity);

  const withSales = ranked.filter((r) => r.quantity > 0);
  const top5 = withSales.slice(0, 5);
  const bestSelling = withSales[0] ?? null;
  const leastSelling = ranked.length > 1 ? ranked[ranked.length - 1] : null;

  const suggestions: PurchaseSuggestion[] = [];
  for (const p of activeProducts) {
    const sales = salesByProduct.get(p.id)?.quantity ?? 0;
    const dailySales = sales / 30;
    const daysOfStock = dailySales > 0 ? p.stock_qty / dailySales : Infinity;
    let action: PurchaseSuggestion['action'];
    let suggestedQty = 0;
    if (dailySales === 0) {
      action = 'no-pedir';
    } else if (p.stock_qty <= p.reorder_point) {
      action = 'pedir-mas';
      suggestedQty = Math.max(p.reorder_qty, Math.ceil(dailySales * 14) - p.stock_qty);
    } else if (daysOfStock > 60) {
      action = 'pedir-menos';
    } else {
      continue;
    }
    suggestions.push({
      product_id: p.id,
      name: p.name,
      stock_qty: p.stock_qty,
      reorder_point: p.reorder_point,
      reorder_qty: p.reorder_qty,
      dailySales,
      daysOfStock: Number.isFinite(daysOfStock) ? daysOfStock : 0,
      action,
      suggestedQty,
    });
  }
  const order = { 'pedir-mas': 0, 'pedir-menos': 1, 'no-pedir': 2 } as const;
  suggestions.sort((a, b) => order[a.action] - order[b.action]);

  const byMonth = new Map<string, number>();
  for (const mv of monthlyRes.data ?? []) {
    const key = monthKey(parseDateString(mv.movement_date));
    byMonth.set(key, (byMonth.get(key) ?? 0) + (mv.quantity ?? 0) * (mv.unit_price ?? 0));
  }

  const monthly: MonthlySale[] = [];
  let total = 0;
  for (let i = 11; i >= 0; i--) {
    const key = monthKey(new Date(baseYear, baseMonth - i, 1));
    const value = byMonth.get(key) ?? 0;
    monthly.push({ month: key, label: monthLabel(key), value, average: 0, good: true });
    total += value;
  }
  const average = total / 12;
  for (const entry of monthly) {
    entry.average = average;
    entry.good = entry.value >= average;
  }

  return {
    kpis,
    lowStock,
    top5,
    bestSelling,
    leastSelling,
    suggestions,
    monthly,
    productCount: activeProducts.length,
  };
}

export async function getInvitedUsers(): Promise<InvitedUser[]> {
  const { data, error } = await supabase
    .from('invited_users')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function deleteInvitedUser(id: string): Promise<void> {
  const { error } = await supabase.from('invited_users').delete().eq('id', id);
  if (error) throw error;
}

export async function sendInvite(email: string): Promise<{ emailSent: boolean }> {
  const { data, error } = await supabase.functions.invoke('invite-user', {
    body: { email },
  });
  if (error) throw error;
  return data ?? { emailSent: false };
}

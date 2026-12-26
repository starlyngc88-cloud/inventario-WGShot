import { requireActiveCompanyId, setActiveCompanyId } from '@/lib/active-company';
import { supabase } from '@/lib/supabase';
import { sanitizeText } from '@/lib/sanitize';
import { toDateString, parseDateString, monthKey, monthLabel } from '@/lib/format';
import {
  buildLoanLedger,
  loanFinalDueDate,
  type LoanPaymentLike,
  type LoanScheduleSource,
} from '@/lib/loans';
import {
  categorySchema,
  clientSchema,
  companySchema,
  inviteUserSchema,
  loanPaymentSchema,
  loanSchema,
  movementSchema,
  productSchema,
  type CategoryInput,
  type ClientInput,
  type CompanyInput,
  type InviteUserInput,
  type LoanInput,
  type LoanPaymentInput,
  type MovementInput,
  type ProductInput,
} from '@/lib/validation';
import type {
  Category,
  Client,
  Company,
  CompanyMember,
  CompanyRole,
  CompanySession,
  DashboardData,
  FinanceData,
  InventoryCountLine,
  InvitedUser,
  Kpis,
  Loan,
  LoanPreview,
  LoanStatus,
  LoanWithClient,
  MonthlySale,
  MovementType,
  MovementWithProduct,
  PeriodSalesSummary,
  Product,
  ProductWithCategory,
  ProductWithPeriodMovement,
  PurchaseSuggestion,
  RankItem,
} from '@/types';

const MOVEMENT_SIGN: Record<Exclude<MovementType, 'adjustment'>, 1 | -1> = {
  purchase: 1,
  sale: -1,
  return_sale: 1,
  return_purchase: -1,
};

function currentCompanyId(): string {
  return requireActiveCompanyId();
}

async function applyStockDelta(productId: string, delta: number, currentStock: number): Promise<number> {
  const companyId = currentCompanyId();
  const newStock = currentStock + delta;
  const { data, error } = await supabase
    .from('products')
    .update({ stock_qty: newStock })
    .eq('id', productId)
    .eq('company_id', companyId)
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
  const companyId = currentCompanyId();

  if (m.quantity === 0) throw new Error('La cantidad no puede ser 0');
  if (m.type !== 'adjustment' && m.quantity < 0) throw new Error('La cantidad debe ser mayor a 0');

  const delta = m.type === 'adjustment' ? m.quantity : MOVEMENT_SIGN[m.type] * Math.abs(m.quantity);

  const { data: product, error: productError } = await supabase
    .from('products')
    .select('id, name, stock_qty, cost_price, active')
    .eq('id', m.product_id)
    .eq('company_id', companyId)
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
      .eq('id', m.product_id)
      .eq('company_id', companyId);
    if (costError) throw costError;
  }

  const { error: insertError } = await supabase.from('stock_movements').insert({
    product_id: m.product_id,
    type: m.type,
    quantity: m.quantity,
    unit_price: m.unit_price,
    movement_date: m.movement_date,
    reference_id: m.reference_id ?? null,
    returned_quantity: m.returned_quantity ?? 0,
    client_id: m.client_id ?? null,
    notes: m.notes?.trim() || null,
    company_id: companyId,
  });
  if (insertError) {
    await applyStockDelta(m.product_id, -delta, newStock);
    throw insertError;
  }
}

export async function reverseSaleMovement(input: {
  saleMovementId: string;
  returnedQuantity: number;
  movementDate?: string;
  clientId?: string | null;
  notes?: string;
}): Promise<void> {
  const returnedQty = Math.floor(input.returnedQuantity);
  if (!Number.isInteger(returnedQty) || returnedQty <= 0) {
    throw new Error('La cantidad devuelta debe ser un entero mayor a 0');
  }
  const companyId = currentCompanyId();
  const { data: sale, error: saleError } = await supabase
    .from('stock_movements')
    .select('*')
    .eq('id', input.saleMovementId)
    .eq('company_id', companyId)
    .eq('type', 'sale')
    .maybeSingle();
  if (saleError) throw saleError;
  if (!sale) throw new Error('Salida no encontrada');
  const originalQty = sale.quantity ?? 0;
  const alreadyReturned = sale.returned_quantity ?? 0;
  if (alreadyReturned + returnedQty > originalQty) {
    throw new Error('La devoluci\u00f3n excede la cantidad vendida');
  }
  const productId = sale.product_id;
  const productRes = await supabase
    .from('products')
    .select('stock_qty')
    .eq('id', productId)
    .eq('company_id', companyId)
    .maybeSingle();
  if (productRes.error) throw productRes.error;
  const currentStock = productRes.data?.stock_qty ?? 0;
  const newStock = await applyStockDelta(productId, returnedQty, currentStock);
  const { data: inserted, error: insertError } = await supabase
    .from('stock_movements')
    .insert({
      product_id: productId,
      type: 'return_sale',
      quantity: returnedQty,
      unit_price: sale.unit_price ?? 0,
      movement_date: input.movementDate ?? toDateString(new Date()),
      reference_id: sale.id,
      returned_quantity: 0,
      client_id: input.clientId ?? sale.client_id ?? null,
      notes: input.notes?.trim() || 'Devoluci\u00f3n de venta',
      company_id: companyId,
    })
    .select('id')
    .single();
  if (insertError || !inserted) {
    await applyStockDelta(productId, -returnedQty, newStock);
    throw insertError ?? new Error('No se pudo registrar la devoluci\u00f3n');
  }
  const { error: updateError } = await supabase
    .from('stock_movements')
    .update({ returned_quantity: alreadyReturned + returnedQty })
    .eq('id', sale.id)
    .eq('company_id', companyId);
  if (updateError) {
    await supabase.from('stock_movements').delete().eq('id', inserted.id).eq('company_id', companyId);
    await applyStockDelta(productId, -returnedQty, newStock);
    throw updateError;
  }
}

export async function getCategories(): Promise<Category[]> {
  const companyId = currentCompanyId();
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('company_id', companyId)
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
    .insert({
      name: sanitizeText(d.name),
      emoji: d.emoji ? sanitizeText(d.emoji) : null,
      company_id: currentCompanyId(),
    })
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
    .eq('id', id)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
}

export async function getClients(): Promise<Client[]> {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('company_id', currentCompanyId())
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
      company_id: currentCompanyId(),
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
    .eq('id', id)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
}

export async function deleteClient(id: string): Promise<void> {
  const companyId = currentCompanyId();
  const { count, error } = await supabase
    .from('loans')
    .select('id', { count: 'exact', head: true })
    .eq('client_id', id)
    .eq('company_id', companyId);
  if (error) throw error;
  if (count && count > 0) {
    throw new Error('Este cliente tiene préstamos. Resuelve o elimina sus préstamos primero.');
  }
  const { error: delError } = await supabase
    .from('clients')
    .delete()
    .eq('id', id)
    .eq('company_id', companyId);
  if (delError) throw delError;
}

export async function getLoans(): Promise<LoanWithClient[]> {
  const { data, error } = await supabase
    .from('loans')
    .select('*, clients!loans_client_company_fkey(id, name), loan_payments!loan_payments_loan_company_fkey(*)')
    .eq('company_id', currentCompanyId())
    .order('loan_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(normalizeLoan);
}

export async function getLoan(id: string): Promise<LoanWithClient> {
  const { data, error } = await supabase
    .from('loans')
    .select('*, clients!loans_client_company_fkey(id, name), loan_payments!loan_payments_loan_company_fkey(*)')
    .eq('id', id)
    .eq('company_id', currentCompanyId())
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
      payment_frequency: d.payment_frequency,
      installment_count: d.installment_count,
      interest_mode: d.interest_mode,
      due_date: loanFinalDueDate(d.loan_date, d.payment_frequency, d.installment_count),
      notes: d.notes?.trim() ? sanitizeText(d.notes) : null,
      company_id: currentCompanyId(),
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
      payment_frequency: d.payment_frequency,
      installment_count: d.installment_count,
      interest_mode: d.interest_mode,
      due_date: loanFinalDueDate(d.loan_date, d.payment_frequency, d.installment_count),
      notes: d.notes?.trim() ? sanitizeText(d.notes) : null,
    })
    .eq('id', id)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
  await refreshLoanStatus(id);
}

export async function deleteLoan(id: string): Promise<void> {
  const { error } = await supabase
    .from('loans')
    .delete()
    .eq('id', id)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
}

export async function setLoanStatus(id: string, status: LoanStatus): Promise<void> {
  const { error } = await supabase
    .from('loans')
    .update({ status })
    .eq('id', id)
    .eq('company_id', currentCompanyId());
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
    company_id: currentCompanyId(),
  });
  if (error) throw error;
  await refreshLoanStatus(d.loan_id);
}

export async function updateLoanPayment(
  paymentId: string,
  loanId: string,
  input: LoanPaymentInput,
): Promise<void> {
  const parsed = loanPaymentSchema.safeParse({ ...input, loan_id: loanId });
  if (!parsed.success) throw parsed.error;
  const d = parsed.data;
  const { error } = await supabase
    .from('loan_payments')
    .update({
      amount: d.amount,
      payment_date: d.payment_date,
      notes: d.notes?.trim() ? sanitizeText(d.notes) : null,
    })
    .eq('id', paymentId)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
  await refreshLoanStatus(loanId);
}

export async function deleteLoanPayment(paymentId: string, loanId: string): Promise<void> {
  const { error } = await supabase
    .from('loan_payments')
    .delete()
    .eq('id', paymentId)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
  await refreshLoanStatus(loanId);
}

async function refreshLoanStatus(loanId: string): Promise<void> {
  const companyId = currentCompanyId();
  const [paymentsRes, loanRes] = await Promise.all([
    supabase
      .from('loan_payments')
      .select('id, amount, payment_date, created_at')
      .eq('loan_id', loanId)
      .eq('company_id', companyId),
    supabase
      .from('loans')
      .select(
        'id, loan_date, amount, interest_rate, due_date, payment_frequency, installment_count, interest_mode',
      )
      .eq('id', loanId)
      .eq('company_id', companyId)
      .maybeSingle(),
  ]);
  if (paymentsRes.error) throw paymentsRes.error;
  if (loanRes.error) throw loanRes.error;
  if (!loanRes.data) return;
  const ledger = buildLoanLedger(
    loanRes.data as unknown as LoanScheduleSource,
    (paymentsRes.data ?? []) as unknown as LoanPaymentLike[],
  );
  const status: LoanStatus = ledger.totalOutstanding <= 0.5 ? 'paid' : 'active';
  const { error } = await supabase
    .from('loans')
    .update({ status })
    .eq('id', loanId)
    .eq('company_id', companyId);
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
    .select('*, categories!products_category_company_fkey(id, name, emoji)')
    .eq('company_id', currentCompanyId())
    .order('name');
  if (error) throw error;
  return data ?? [];
}

export async function getActiveProducts(): Promise<ProductWithCategory[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories!products_category_company_fkey(id, name, emoji)')
    .eq('active', true)
    .eq('company_id', currentCompanyId())
    .order('name');
  if (error) throw error;
  return data ?? [];
}

export async function getProduct(id: string): Promise<ProductWithCategory> {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories!products_category_company_fkey(id, name, emoji)')
    .eq('id', id)
    .eq('company_id', currentCompanyId())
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
      company_id: currentCompanyId(),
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
    .eq('company_id', currentCompanyId())
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({ active: false })
    .eq('id', id)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
}

export async function getMovements(limit = 60): Promise<MovementWithProduct[]> {
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, products!stock_movements_product_company_fkey(id, name, presentation_ml, sale_price, cost_price), clients!stock_movements_client_company_fkey(id, name)')
    .eq('company_id', currentCompanyId())
    .order('movement_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return normalizeMovements(data ?? []);
}

export async function getMovementsByPeriod(
  from: string,
  to: string,
  limit = 200,
): Promise<MovementWithProduct[]> {
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, products!stock_movements_product_company_fkey(id, name, presentation_ml, sale_price, cost_price), clients!stock_movements_client_company_fkey(id, name)')
    .eq('company_id', currentCompanyId())
    .gte('movement_date', from)
    .lte('movement_date', to)
    .order('movement_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return normalizeMovements(data ?? []);
}

export async function getMovementsByIds(ids: string[]): Promise<MovementWithProduct[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, products!stock_movements_product_company_fkey(id, name, presentation_ml, sale_price, cost_price), clients!stock_movements_client_company_fkey(id, name)')
    .eq('company_id', currentCompanyId())
    .in('id', ids);
  if (error) throw error;
  return normalizeMovements(data ?? []);
}

export async function getInventoryReport(
  from: string,
  to: string,
): Promise<ProductWithPeriodMovement[]> {
  const companyId = currentCompanyId();
  const [productsRes, movementsRes] = await Promise.all([
    supabase
      .from('products')
      .select('*, categories!products_category_company_fkey(id, name, emoji)')
      .eq('active', true)
      .eq('company_id', companyId)
      .order('name'),
    supabase
      .from('stock_movements')
      .select('product_id, type, quantity')
      .eq('company_id', companyId)
      .gte('movement_date', from)
      .lte('movement_date', to),
  ]);
  if (productsRes.error) throw productsRes.error;
  if (movementsRes.error) throw movementsRes.error;

  const stats = new Map<string, { periodIn: number; periodOut: number }>();
  for (const mv of movementsRes.data ?? []) {
    const s = stats.get(mv.product_id) ?? { periodIn: 0, periodOut: 0 };
    if (mv.type === 'purchase' || mv.type === 'return_sale') {
      s.periodIn += mv.quantity ?? 0;
    } else if (mv.type === 'sale' || mv.type === 'return_purchase') {
      s.periodOut += mv.quantity ?? 0;
    }
    stats.set(mv.product_id, s);
  }

  return (productsRes.data ?? []).map((p) => ({
    ...p,
    categories: Array.isArray(p.categories) ? (p.categories[0] ?? null) : (p.categories ?? null),
    ...(stats.get(p.id) ?? { periodIn: 0, periodOut: 0 }),
  }));
}

export async function getPeriodSales(from: string, to: string): Promise<PeriodSalesSummary> {
  const companyId = currentCompanyId();
  const { data, error } = await supabase
    .from('stock_movements')
    .select(
      'product_id, type, quantity, unit_price, products!stock_movements_product_company_fkey(name)',
    )
    .eq('company_id', companyId)
    .in('type', ['sale', 'return_sale'])
    .gte('movement_date', from)
    .lte('movement_date', to);
  if (error) throw error;

  const byProduct = new Map<string, RankItem>();
  for (const mv of data ?? []) {
    const product = Array.isArray(mv.products) ? mv.products[0] : mv.products;
    const current = byProduct.get(mv.product_id) ?? {
      product_id: mv.product_id,
      name: product?.name ?? 'Producto',
      quantity: 0,
      revenue: 0,
    };
    const sign = mv.type === 'return_sale' ? -1 : 1;
    current.quantity += sign * (mv.quantity ?? 0);
    current.revenue += sign * (mv.quantity ?? 0) * (mv.unit_price ?? 0);
    byProduct.set(mv.product_id, current);
  }

  const items = [...byProduct.values()]
    .filter((item) => item.quantity !== 0)
    .sort((a, b) => b.quantity - a.quantity);

  return {
    from,
    to,
    totalBottles: items.reduce((sum, item) => sum + item.quantity, 0),
    totalRevenue: items.reduce((sum, item) => sum + item.revenue, 0),
    items,
  };
}

export async function getProductMovements(
  productId: string,
  range?: { from: string; to: string },
): Promise<MovementWithProduct[]> {
  let query = supabase
    .from('stock_movements')
    .select('*, products!stock_movements_product_company_fkey(id, name, presentation_ml, sale_price, cost_price), clients!stock_movements_client_company_fkey(id, name)')
    .eq('product_id', productId)
    .eq('company_id', currentCompanyId());
  if (range) {
    query = query.gte('movement_date', range.from).lte('movement_date', range.to);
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

export async function getInventoryValue(): Promise<number> {
  const { data, error } = await supabase
    .from('products')
    .select('stock_qty, cost_price')
    .eq('active', true)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
  return (data ?? []).reduce((sum, p) => sum + (p.stock_qty ?? 0) * (p.cost_price ?? 0), 0);
}

export async function applyInventoryCount(lines: InventoryCountLine[]): Promise<number> {
  const companyId = currentCompanyId();
  let applied = 0;

  for (const line of lines) {
    if (!Number.isInteger(line.counted_qty) || line.counted_qty < 0) {
      throw new Error('El conteo físico debe ser un número entero positivo');
    }

    const { data, error } = await supabase
      .from('products')
      .select('stock_qty')
      .eq('id', line.product_id)
      .eq('company_id', companyId)
      .maybeSingle();
    if (error) throw error;
    if (!data) continue;

    const delta = line.counted_qty - (data.stock_qty ?? 0);
    if (delta === 0) continue;

    await registerMovement({
      product_id: line.product_id,
      type: 'adjustment',
      quantity: delta,
      unit_price: 0,
      movement_date: toDateString(new Date()),
      notes: 'Conteo físico',
    });
    applied += 1;
  }

  return applied;
}

export async function getFinancesData(from: string, to: string): Promise<FinanceData> {
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, products!stock_movements_product_company_fkey(id, name, presentation_ml, sale_price, cost_price), clients!stock_movements_client_company_fkey(id, name)')
    .eq('company_id', currentCompanyId())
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
        sales -= total;
        cost -= cogs;
        bottlesOut -= mv.quantity;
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

export async function getDashboardData(from: string, to: string): Promise<DashboardData> {
  const now = new Date();
  const periodEnd = parseDateString(to);
  const baseYear = periodEnd.getFullYear();
  const baseMonth = periodEnd.getMonth();
  const thirtyDaysAgo = toDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30));
  const twelveMonthsAgo = toDateString(new Date(baseYear, baseMonth - 11, 1));

  const companyId = currentCompanyId();
  const [productsRes, monthSalesRes, recentSalesRes, monthlyRes, returnsMonthRes, returnsRes, loansRes] = await Promise.all([
    supabase.from('products').select('*').eq('company_id', companyId).order('name'),
    supabase
      .from('stock_movements')
      .select('product_id, quantity, unit_price, products!stock_movements_product_company_fkey(cost_price)')
      .eq('company_id', companyId)
      .eq('type', 'sale')
      .gte('movement_date', from)
      .lte('movement_date', to),
    supabase
      .from('stock_movements')
      .select('product_id, quantity, unit_price')
      .eq('company_id', companyId)
      .eq('type', 'sale')
      .gte('movement_date', thirtyDaysAgo),
    supabase
      .from('stock_movements')
      .select('unit_price, quantity, movement_date')
      .eq('company_id', companyId)
      .eq('type', 'sale')
      .gte('movement_date', twelveMonthsAgo),
    supabase
      .from('stock_movements')
      .select('product_id, quantity, unit_price, products!stock_movements_product_company_fkey(cost_price)')
      .eq('company_id', companyId)
      .eq('type', 'return_sale')
      .gte('movement_date', from)
      .lte('movement_date', to),
    supabase
      .from('stock_movements')
      .select('product_id, quantity, unit_price')
      .eq('company_id', companyId)
      .eq('type', 'return_sale')
      .gte('movement_date', thirtyDaysAgo),
    supabase
      .from('loans')
      .select(
        'id, amount, interest_rate, status, loan_date, due_date, payment_frequency, installment_count, interest_mode, clients!loans_client_company_fkey(name), loan_payments!loan_payments_loan_company_fkey(id, amount, payment_date, created_at)',
      )
      .eq('company_id', companyId)
      .order('due_date', { ascending: true }),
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
    const product = Array.isArray(mv.products) ? mv.products[0] : mv.products;
    monthSales += (mv.quantity ?? 0) * (mv.unit_price ?? 0);
    monthCost += (mv.quantity ?? 0) * (product?.cost_price ?? 0);
    monthBottles += mv.quantity ?? 0;
  }
  for (const mv of returnsMonthRes.data ?? []) {
    const product = Array.isArray(mv.products) ? mv.products[0] : mv.products;
    monthSales -= (mv.quantity ?? 0) * (mv.unit_price ?? 0);
    monthCost -= (mv.quantity ?? 0) * (product?.cost_price ?? 0);
    monthBottles -= mv.quantity ?? 0;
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
  for (const mv of returnsRes.data ?? []) {
    const current = salesByProduct.get(mv.product_id) ?? {
      product_id: mv.product_id,
      name: '',
      quantity: 0,
      revenue: 0,
    };
    current.quantity -= mv.quantity ?? 0;
    current.revenue -= (mv.quantity ?? 0) * (mv.unit_price ?? 0);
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

  const dueSoonLimit = toDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
  let activeLoanCount = 0;
  let loanOutstanding = 0;
  let loanDueSoon = 0;
  let nextLoanDueDate: string | null = null;
  const loanPreview: LoanPreview[] = [];
  for (const loan of loansRes.error ? [] : (loansRes.data ?? [])) {
    if (loan.status !== 'active') continue;
    const client = Array.isArray(loan.clients) ? loan.clients[0] : loan.clients;
    const payments = Array.isArray(loan.loan_payments) ? loan.loan_payments : [];
    const ledger = buildLoanLedger(
      loan as unknown as LoanScheduleSource,
      payments as unknown as LoanPaymentLike[],
    );
    const balance = ledger.totalOutstanding;
    const nextDueDate = ledger.nextPayment?.due_date ?? loan.due_date;
    activeLoanCount += 1;
    loanOutstanding += balance;
    if (nextDueDate && balance > 0) {
      if (nextDueDate <= dueSoonLimit) loanDueSoon += 1;
      if (!nextLoanDueDate || nextDueDate < nextLoanDueDate) nextLoanDueDate = nextDueDate;
      loanPreview.push({
        id: loan.id,
        clientName: client?.name ?? 'Cliente',
        dueDate: nextDueDate,
        balance,
      });
    }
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
    loans: {
      activeCount: activeLoanCount,
      outstanding: loanOutstanding,
      dueSoon: loanDueSoon,
      nextDueDate: nextLoanDueDate,
      preview: loanPreview.slice(0, 3),
    },
  };
}

export async function getCompanies(): Promise<Company[]> {
  const { data, error } = await supabase
    .from('companies')
    .select('*')
    .eq('active', true)
    .order('name');
  if (error) throw error;
  return data ?? [];
}

export async function createCompany(input: CompanyInput): Promise<Company> {
  const parsed = companySchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const { data: newId, error } = await supabase.rpc('create_company', {
    company_name: sanitizeText(parsed.data.name),
  });
  if (error) throw error;
  const { data, error: fetchError } = await supabase
    .from('companies')
    .select('*')
    .eq('id', newId as string)
    .single();
  if (fetchError) throw fetchError;
  return data;
}

export async function getCompanyMembers(): Promise<CompanyMember[]> {
  const { data, error } = await supabase
    .from('company_members')
    .select('*')
    .eq('company_id', currentCompanyId())
    .order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function revokeCompanyMember(userId: string): Promise<void> {
  const { error } = await supabase.rpc('revoke_company_member', {
    target_user_id: userId,
  });
  if (error) throw error;
}

export async function bootstrapSession(): Promise<CompanySession | null> {
  const { data, error } = await supabase.rpc('bootstrap_session');
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    setActiveCompanyId(null);
    return null;
  }
  const session: CompanySession = {
    company_id: row.company_id,
    company_name: row.company_name,
    role: row.role,
    is_platform_admin: row.is_platform_admin,
  };
  setActiveCompanyId(session.company_id);
  return session;
}

export async function setActiveCompany(companyId: string): Promise<void> {
  const { error } = await supabase.rpc('set_active_company', {
    target_company_id: companyId,
  });
  if (error) throw error;
  setActiveCompanyId(companyId);
}

export async function getInvitedUsers(): Promise<InvitedUser[]> {
  const { data, error } = await supabase
    .from('invited_users')
    .select('*')
    .eq('company_id', currentCompanyId())
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function deleteInvitedUser(id: string): Promise<void> {
  const { error } = await supabase
    .from('invited_users')
    .delete()
    .eq('id', id)
    .eq('company_id', currentCompanyId());
  if (error) throw error;
}

export async function getMyTempPassword(): Promise<string | null> {
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) return null;
  const { data, error } = await supabase
    .from('company_members')
    .select('temp_password')
    .eq('user_id', user.id)
    .eq('company_id', currentCompanyId())
    .maybeSingle();
  if (error) throw error;
  return (data as { temp_password: string | null } | null)?.temp_password ?? null;
}

export async function clearMyTempPassword(): Promise<void> {
  const { data, error } = await supabase.functions.invoke('clear-temp-password', { body: {} });
  if (error) {
    let detail = (error as { message?: string })?.message ?? 'Error al actualizar contraseña';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        const body = await ctx.json();
        if (body?.error) detail = String(body.error);
      }
    } catch {}
    throw new Error(detail);
  }
  if ((data as { error?: string } | null)?.error) throw new Error((data as { error: string }).error);
}

export async function sendInvite(input: InviteUserInput): Promise<{ emailSent: boolean; tempPassword?: string }> {
  const parsed = inviteUserSchema.safeParse(input);
  if (!parsed.success) throw parsed.error;
  const { email, company_id, role } = parsed.data;

  const { data: me } = await supabase.auth.getUser();
  const inviterId = me?.user?.id ?? null;

  const { data: existingMember } = await supabase
    .from('company_members')
    .select('id, status')
    .eq('company_id', company_id)
    .ilike('email', email)
    .maybeSingle();

  if (existingMember?.status === 'active') {
    return { emailSent: false };
  }

  const { data, error } = await supabase.functions.invoke('invite-user', {
    body: {
      email,
      companyId: company_id,
      role,
    },
  });

  if (error) {
    let detail = (error as { message?: string })?.message ?? 'Error al invitar';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        const body = await ctx.json();
        if (body?.error) detail = String(body.error);
      }
    } catch {}
    throw new Error(detail);
  }

  const tempPassword = (data as { tempPassword?: string } | null)?.tempPassword;
  return { emailSent: false, tempPassword: tempPassword ?? undefined };
}

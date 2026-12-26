export type CompanyRole = 'owner' | 'admin' | 'member';
export type CompanyMemberStatus = 'active' | 'suspended';

export interface Company {
  id: string;
  name: string;
  active: boolean;
  created_at: string;
}

export interface CompanyMember {
  id: string;
  company_id: string;
  user_id: string;
  email: string;
  role: CompanyRole;
  status: CompanyMemberStatus;
  temp_password: string | null;
  created_at: string;
}

export interface CompanySession {
  company_id: string;
  company_name: string;
  role: CompanyRole;
  is_platform_admin: boolean;
}

export interface UserSettings {
  user_id: string;
  active_company_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  company_id: string;
  user_id: string;
  created_at: string;
}

export type LoanStatus = 'active' | 'paid';
export type PaymentFrequency = 'weekly' | 'biweekly' | 'monthly';
export type InterestMode = 'vencido' | 'anticipado';
export type InstallmentStatus = 'paid' | 'partial' | 'pending' | 'next' | 'overdue';

export interface Loan {
  id: string;
  client_id: string;
  amount: number;
  interest_rate: number;
  status: LoanStatus;
  loan_date: string;
  due_date: string | null;
  payment_frequency: PaymentFrequency;
  installment_count: number;
  interest_mode: InterestMode;
  notes: string | null;
  company_id: string;
  user_id: string;
  created_at: string;
}

export interface LoanInstallment {
  index: number;
  due_date: string;
  amount: number;
  applied: number;
  status: InstallmentStatus;
}

export interface LoanSchedule {
  installments: LoanInstallment[];
  totalPayable: number;
  totalPaid: number;
  nextPayment: LoanInstallment | null;
}

export interface LoanPayment {
  id: string;
  loan_id: string;
  amount: number;
  payment_date: string;
  notes: string | null;
  company_id: string;
  user_id: string;
  created_at: string;
}

export interface LoanWithClient extends Loan {
  client: Pick<Client, 'id' | 'name'> | null;
  payments: LoanPayment[];
}

export interface Category {
  id: string;
  name: string;
  emoji: string | null;
  company_id: string;
  user_id: string;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string | null;
  category_id: string | null;
  presentation_ml: number;
  cost_price: number;
  sale_price: number;
  stock_qty: number;
  reorder_point: number;
  reorder_qty: number;
  active: boolean;
  company_id: string;
  user_id: string;
  created_at: string;
}

export type MovementType =
  | 'purchase'
  | 'sale'
  | 'adjustment'
  | 'return_sale'
  | 'return_purchase';

export interface StockMovement {
  id: string;
  product_id: string;
  type: MovementType;
  quantity: number;
  unit_price: number;
  movement_date: string;
  reference_id: string | null;
  returned_quantity: number | null;
  client_id: string | null;
  notes: string | null;
  company_id: string;
  user_id: string;
  created_at: string;
}

export interface ProductWithCategory extends Product {
  categories: Pick<Category, 'id' | 'name' | 'emoji'> | null;
}

export interface ProductWithPeriodMovement extends ProductWithCategory {
  periodIn: number;
  periodOut: number;
}

export interface PeriodSalesSummary {
  from: string;
  to: string;
  totalBottles: number;
  totalRevenue: number;
  items: RankItem[];
}

export interface MovementWithProduct extends StockMovement {
  products: Pick<Product, 'id' | 'name' | 'presentation_ml' | 'sale_price' | 'cost_price'> | null;
  client: Pick<Client, 'id' | 'name'> | null;
}

export interface Kpis {
  monthSales: number;
  monthCost: number;
  monthProfit: number;
  monthMargin: number;
  monthBottles: number;
  inventoryValue: number;
}

export interface RankItem {
  product_id: string;
  name: string;
  quantity: number;
  revenue: number;
}

export interface PurchaseSuggestion {
  product_id: string;
  name: string;
  stock_qty: number;
  reorder_point: number;
  reorder_qty: number;
  dailySales: number;
  daysOfStock: number;
  action: 'pedir-mas' | 'pedir-menos' | 'no-pedir';
  suggestedQty: number;
}

export interface MonthlySale {
  month: string;
  label: string;
  value: number;
  average: number;
  good: boolean;
}

export interface LoanPreview {
  id: string;
  clientName: string;
  dueDate: string | null;
  balance: number;
}

export interface DashboardLoans {
  activeCount: number;
  outstanding: number;
  dueSoon: number;
  nextDueDate: string | null;
  preview: LoanPreview[];
}

export interface DashboardData {
  kpis: Kpis;
  lowStock: ProductWithCategory[];
  top5: RankItem[];
  bestSelling: RankItem | null;
  leastSelling: RankItem | null;
  suggestions: PurchaseSuggestion[];
  monthly: MonthlySale[];
  productCount: number;
  loans: DashboardLoans;
}

export interface FinanceData {
  kpis: Kpis;
  purchases: number;
  bottlesIn: number;
  adjustments: number;
  returnSales: number;
  returnPurchases: number;
  movements: MovementWithProduct[];
}

export type InviteStatus = 'pending' | 'accepted' | 'rejected';

export interface InvitedUser {
  id: string;
  email: string;
  status: InviteStatus;
  token: string | null;
  invited_by: string | null;
  company_id: string;
  role: CompanyRole;
  temp_password: string | null;
  created_at: string;
  accepted_at: string | null;
}

export interface InventoryValuation {
  productCount: number;
  totalUnits: number;
  costValue: number;
  saleValue: number;
  marginValue: number;
  missingCost: number;
  missingSale: number;
}

export interface InventoryCountLine {
  product_id: string;
  counted_qty: number;
}

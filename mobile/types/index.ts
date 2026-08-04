export interface Client {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  user_id: string;
  created_at: string;
}

export type LoanStatus = 'active' | 'paid';

export interface Loan {
  id: string;
  client_id: string;
  amount: number;
  interest_rate: number;
  status: LoanStatus;
  loan_date: string;
  due_date: string | null;
  notes: string | null;
  user_id: string;
  created_at: string;
}

export interface LoanPayment {
  id: string;
  loan_id: string;
  amount: number;
  payment_date: string;
  notes: string | null;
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
  client_id: string | null;
  notes: string | null;
  user_id: string;
  created_at: string;
}

export interface ProductWithCategory extends Product {
  categories: Pick<Category, 'id' | 'name' | 'emoji'> | null;
}

export interface ProductWithMonthMovement extends ProductWithCategory {
  monthIn: number;
  monthOut: number;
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

export interface DashboardData {
  kpis: Kpis;
  lowStock: ProductWithCategory[];
  top5: RankItem[];
  bestSelling: RankItem | null;
  leastSelling: RankItem | null;
  suggestions: PurchaseSuggestion[];
  monthly: MonthlySale[];
  productCount: number;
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
  created_at: string;
  accepted_at: string | null;
}

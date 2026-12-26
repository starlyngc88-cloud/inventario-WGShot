import { z } from 'zod';

export const loginSchema = z.object({
  email: z.email({ error: 'Correo inválido' }),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

export const resetSchema = z.object({
  email: z.email({ error: 'Correo inválido' }),
});

export const newPasswordSchema = z.object({
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(60, 'Máximo 60 caracteres'),
  emoji: z.string().trim().max(8, 'Máximo 8 caracteres').optional(),
});

export const clientSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(100, 'Máximo 100 caracteres'),
  phone: z.string().trim().max(30, 'Máximo 30 caracteres').optional(),
  email: z.union([z.email({ error: 'Correo inválido' }), z.literal('')]).optional(),
  notes: z.string().trim().max(300, 'Máximo 300 caracteres').optional(),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(100, 'Máximo 100 caracteres'),
  brand: z.string().trim().max(80, 'Máximo 80 caracteres').optional(),
  category_id: z.uuid().nullable().optional(),
  presentation_ml: z.coerce
    .number({ error: 'La presentación debe ser un número' })
    .int('La presentación debe ser un número entero')
    .min(1, 'La presentación es obligatoria'),
  cost_price: z.coerce
    .number({ error: 'El costo debe ser un número' })
    .min(0, 'El costo no puede ser negativo'),
  sale_price: z.coerce
    .number({ error: 'El precio debe ser un número' })
    .min(0, 'El precio no puede ser negativo'),
  reorder_point: z.coerce
    .number({ error: 'Debe ser un número' })
    .int('Debe ser un número entero')
    .min(0, 'No puede ser negativo')
    .default(3),
  reorder_qty: z.coerce
    .number({ error: 'Debe ser un número' })
    .int('Debe ser un número entero')
    .min(0, 'No puede ser negativo')
    .default(6),
  active: z.boolean().default(true),
});

export const movementSchema = z.object({
  product_id: z.uuid({ error: 'Producto invǭlido' }),
  type: z.enum(['purchase', 'sale', 'adjustment', 'return_sale', 'return_purchase']),
  quantity: z.coerce
    .number({ error: 'La cantidad debe ser un nǧmero' })
    .int('La cantidad debe ser un nǧmero entero'),
  unit_price: z.coerce
    .number({ error: 'El valor debe ser un nǧmero' })
    .min(0, 'El valor no puede ser negativo')
    .default(0),
  movement_date: z.string().min(1, 'Fecha invǭlida'),
  reference_id: z.uuid().nullable().optional(),
  returned_quantity: z.coerce
    .number({ error: 'La cantidad debe ser un nǧmero' })
    .int('La cantidad debe ser un nǧmero entero')
    .min(0, 'La cantidad devuelta no puede ser negativa')
    .optional(),
  client_id: z.uuid().nullable().optional(),
  notes: z.string().trim().max(200, 'Mǭximo 200 caracteres').optional(),
});

export const companySchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(80, 'Máximo 80 caracteres'),
});

export const inviteUserSchema = z.object({
  email: z.email({ error: 'Correo inválido' }),
  company_id: z.uuid({ error: 'Empresa inválida' }),
  role: z.enum(['owner', 'admin', 'member']).default('member'),
});

export const loanSchema = z.object({
  client_id: z.uuid({ error: 'Selecciona un cliente' }),
  amount: z.coerce
    .number({ error: 'El monto debe ser un número' })
    .positive('El monto debe ser mayor a 0'),
  interest_rate: z.coerce
    .number({ error: 'El interés debe ser un número' })
    .min(0, 'El interés no puede ser negativo')
    .default(0),
  loan_date: z.string().min(1, 'Fecha inválida'),
  payment_frequency: z.enum(['weekly', 'biweekly', 'monthly']).default('monthly'),
  interest_mode: z.enum(['vencido', 'anticipado']).default('anticipado'),
  installment_count: z.coerce
    .number({ error: 'El número de cuotas debe ser un número' })
    .int('El número de cuotas debe ser un entero')
    .min(1, 'Debe haber al menos 1 cuota')
    .max(120, 'Máximo 120 cuotas')
    .default(1),
  notes: z.string().trim().max(300, 'Máximo 300 caracteres').optional(),
});

export const loanPaymentSchema = z.object({
  loan_id: z.uuid({ error: 'Préstamo inválido' }),
  amount: z.coerce
    .number({ error: 'El monto debe ser un número' })
    .positive('El monto debe ser mayor a 0'),
  payment_date: z.string().min(1, 'Fecha inválida'),
  notes: z.string().trim().max(200, 'Máximo 200 caracteres').optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CompanyInput = z.infer<typeof companySchema>;
export type InviteUserInput = z.infer<typeof inviteUserSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type ClientInput = z.infer<typeof clientSchema>;
export type MovementInput = z.infer<typeof movementSchema>;
export type LoanInput = z.infer<typeof loanSchema>;
export type LoanPaymentInput = z.infer<typeof loanPaymentSchema>;

import { ZodError } from 'zod';

export function friendlyError(err: unknown): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message ?? 'Datos inválidos';
  }
  if (err instanceof Error) {
    const message = err.message.toLowerCase();
    if (message.includes('stock_insufficient')) return 'Stock insuficiente para esta salida';
    if (message.includes('email already registered')) return 'Ese correo ya está registrado';
    if (message.includes('invalid login credentials')) return 'Correo o contraseña incorrectos';
    if (message.includes('password should be at least')) return 'La contraseña debe tener al menos 6 caracteres';
    if (message.includes('rate limit') || message.includes('too many')) return 'Demasiados intentos. Espera un momento e intenta de nuevo';
    if (message.includes('failed to fetch') || message.includes('network')) return 'Sin conexión. Verifica tu internet';
    return 'Algo salió mal. Intenta de nuevo';
  }
  return 'Algo salió mal. Intenta de nuevo';
}

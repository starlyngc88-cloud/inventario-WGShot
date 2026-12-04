export const PLATFORM_ADMIN_EMAILS = ['starlyn.gonzalez@gmail.com'];

export function isPlatformAdminEmail(email: string | null | undefined): boolean {
  return !!email && PLATFORM_ADMIN_EMAILS.includes(email.toLowerCase());
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return isPlatformAdminEmail(email);
}

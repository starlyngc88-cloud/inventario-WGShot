export const ADMIN_EMAILS = ['wilson.019@hotmail.com', 'starlyn.gonzalez@gmail.com'];

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && ADMIN_EMAILS.includes(email.toLowerCase());
}

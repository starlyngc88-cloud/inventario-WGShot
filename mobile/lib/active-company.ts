let activeCompanyId: string | null = null;

export function setActiveCompanyId(companyId: string | null): void {
  activeCompanyId = companyId;
}

export function getActiveCompanyId(): string | null {
  return activeCompanyId;
}

export function requireActiveCompanyId(): string {
  if (!activeCompanyId) throw new Error('No hay una empresa activa');
  return activeCompanyId;
}

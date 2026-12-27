export function fragmentoInvitacion(fragmento: string | null): string | null {
  return fragmento && /^invitar=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fragmento)
    ? fragmento : null;
}

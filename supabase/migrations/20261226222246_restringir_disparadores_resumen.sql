-- Supabase puede conceder EXECUTE directamente a sus roles de API al crear funciones.
revoke all on function public.actualizar_resumen_jugador() from public, anon, authenticated;
revoke all on function public.actualizar_resumen_partido() from public, anon, authenticated;

begin;

-- Cada persona puede consultar las relaciones entrantes de su propio perfil.
create policy seguimiento_lectura_entrante on public.seguimiento for select to authenticated
  using ((select auth.uid()) = id_seguido);

commit;

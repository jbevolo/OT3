-- Public order view + photo bucket setup for the OT3 project.
-- Apply after database/safe-order-operations.sql on a project that needs the
-- client-facing ?id= view. Idempotent: safe to re-run.
begin;

-- 1) Public photo bucket.
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do update set public = true;

-- 2) Owner-scoped storage policies (folder = auth.uid()).
drop policy if exists photos_owner_select on storage.objects;
create policy photos_owner_select on storage.objects for select to anon, authenticated
    using (bucket_id = 'photos');

drop policy if exists photos_owner_insert on storage.objects;
create policy photos_owner_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists photos_owner_update on storage.objects;
create policy photos_owner_update on storage.objects for update to authenticated
    using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
    with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists photos_owner_delete on storage.objects;
create policy photos_owner_delete on storage.objects for delete to authenticated
    using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3) Anonymous read of a single order by id, limited to client-safe columns.
create or replace function public.get_public_order(p_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
stable
as $$
    select to_jsonb(t) from (
        select order_number, fecha, nombre, vehiculo, dominio, novedades,
               garantia, oblea, ph, nv, retencion, mangueras, fotos,
               status, monto_cobrado, forma_pago, notas_extra
        from public.work_orders
        where id = p_id
    ) t
$$;

revoke all on function public.get_public_order(uuid) from public, authenticated;
grant execute on function public.get_public_order(uuid) to anon, authenticated;

commit;
notify pgrst, 'reload schema';

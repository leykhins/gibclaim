-- Completed vehicle claims, for GibFleet.
--
-- GibFleet (a separate Supabase project) pulls every completed "Vehicle
-- Expenses" claim so the cost lands on the matching vehicle there: Gas becomes
-- a fuel expense, Maintenance and Repairs become a service record. It calls
-- this function with this project's service role key from its sync-gibclaim
-- Edge Function, hourly and on demand.
--
-- Only completed claims are returned. By then the employee, reviewer and
-- accounting have settled the amount, so GibFleet never has to track a dispute.
-- GibFleet does a full reconcile on every run: a claim that drops out of this
-- result (reopened, recategorised or deleted) is removed on its side.
--
-- The receipt paths point into the private `receipts` bucket. GibFleet copies
-- the files across with the same service role key.

create or replace function public.fleet_vehicle_claims()
returns table (
  claim_id uuid,
  license_number text,
  subcategory text,
  description text,
  amount numeric,
  gst_amount numeric,
  pst_amount numeric,
  claim_date timestamptz,
  claimant_name text,
  claimant_email text,
  receipt_url text,
  receipt_url_2 text,
  completed_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.license_number,
    s.subcategory_name,
    nullif(btrim(c.description), ''),
    c.amount,
    c.gst_amount,
    c.pst_amount,
    c.date,
    nullif(btrim(concat_ws(' ', u.first_name, u.last_name)), ''),
    u.email,
    c.receipt_url,
    c.receipt_url_2,
    c.accounting_processed_at,
    c.updated_at
  from public.claims c
  join public.claim_categories cat on cat.id = c.category_id
  left join public.category_subcategory_mapping m on m.id = c.subcategory_mapping_id
  left join public.claim_subcategories s on s.id = m.subcategory_id
  left join public.users u on u.id = c.employee_id
  where cat.requires_license_number
    and c.status = 'completed'
    and nullif(btrim(coalesce(c.license_number, '')), '') is not null
  order by c.date
$$;

revoke execute on function public.fleet_vehicle_claims() from public, anon, authenticated;
grant execute on function public.fleet_vehicle_claims() to service_role;

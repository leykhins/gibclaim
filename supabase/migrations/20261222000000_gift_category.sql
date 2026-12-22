-- A Gift category (asked for by the user on 2026-12-22), with four
-- subcategories and the fields each one requires:
--
--   Client         client and company name
--   Employee       employee name
--   Jobsite        job number
--   Office/Admin   nothing extra
--
-- Jobsite and Office/Admin reuse the subcategories other categories share.
-- "$125 Christmas Gift" stays under Office Expenses with its claims. The claim
-- form requires a description on Gift claims, as it does on Meals.

insert into public.claim_subcategories (subcategory_name)
select n.name
  from (values ('Client'), ('Employee')) as n(name)
 where not exists (
   select 1 from public.claim_subcategories s where s.subcategory_name = n.name
 );

with added as (
  insert into public.claim_categories (category_name, requires_license_number)
  values ('Gift', false)
  returning id
)
insert into public.category_subcategory_mapping
  (category_id, subcategory_id, requires_job_number, requires_employee_name, requires_client_info)
select added.id, s.id,
       s.subcategory_name = 'Jobsite',
       s.subcategory_name = 'Employee',
       s.subcategory_name = 'Client'
  from added
 cross join public.claim_subcategories s
 where s.subcategory_name in ('Client', 'Employee', 'Jobsite', 'Office/Admin');

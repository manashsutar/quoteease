-- QuoteEase - audit fixes. Run AFTER 001, seed.sql and 002.
-- 1) Only the owner or father can delete clients, projects and estimates (sales could cascade-delete a whole project).
-- 2) Estimate versions can never be changed or deleted once saved (they are the audit trail).
-- 3) Sales cannot forge an approval or touch the approval link fields.

-- ---- clients / projects / estimates: split the broad "all" policies
drop policy clients_all  on clients;
drop policy projects_all on projects;
drop policy est_all      on estimates;
drop policy estv_all     on estimate_versions;

create policy clients_select  on clients  for select using (is_member());
create policy clients_insert  on clients  for insert with check (is_member());
create policy clients_update  on clients  for update using (is_member()) with check (is_member());
create policy clients_delete  on clients  for delete using (is_manager());

create policy projects_select on projects for select using (is_member());
create policy projects_insert on projects for insert with check (is_member());
create policy projects_update on projects for update using (is_member()) with check (is_member());
create policy projects_delete on projects for delete using (is_manager());

create policy est_select on estimates for select using (is_member());
create policy est_insert on estimates for insert with check (is_member());
create policy est_update on estimates for update using (is_member()) with check (is_member());
create policy est_delete on estimates for delete using (is_manager() and status = 'draft');

-- versions: add and read only. No update, no delete.
create policy estv_select on estimate_versions for select using (is_member());
create policy estv_insert on estimate_versions for insert with check (is_member());

-- ---- guard the approval fields
create or replace function estimates_guard() returns trigger
language plpgsql as $$
begin
  -- Logged-in staff only. The public approval function runs without a login (auth.uid() is null) and is allowed.
  if auth.uid() is not null and not is_manager() then
    if new.approved_at        is distinct from old.approved_at
       or new.approved_name   is distinct from old.approved_name
       or new.approved_ip     is distinct from old.approved_ip
       or new.approved_signature is distinct from old.approved_signature
       or new.approved_hash   is distinct from old.approved_hash
       or new.approved_version is distinct from old.approved_version
       or new.approval_token  is distinct from old.approval_token
       or new.number          is distinct from old.number then
      raise exception 'Only the owner or father can change approval details.';
    end if;
    if new.status = 'approved' and old.status is distinct from 'approved' then
      raise exception 'Only the owner or father can mark an estimate approved.';
    end if;
    if old.status = 'approved' and new.status is distinct from 'approved' then
      raise exception 'An approved estimate can only be reopened by the owner or father.';
    end if;
  end if;
  return new;
end $$;

create trigger estimates_guard_trg before update on estimates
  for each row execute function estimates_guard();

-- a new bill/payment/log entry must name the real signed-in user
create or replace function force_creator() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null then new.created_by := auth.uid(); end if;
  return new;
end $$;
create trigger payments_creator before insert on payments for each row execute function force_creator();
create trigger bills_creator    before insert on bills    for each row execute function force_creator();

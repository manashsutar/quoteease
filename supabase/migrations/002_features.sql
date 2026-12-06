-- QuoteEase - features: settings, terms, approval, bills, payments, material lists, labour contracts
-- Run AFTER 001_init.sql and seed.sql.

-- random token without extra extensions (two UUIDs = 244 random bits)
create or replace function new_token() returns text language sql volatile as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
$$;

-- ---------------------------------------------------------------- settings
create table company_settings (
  id                int primary key default 1 check (id = 1),
  company_name      text not null default 'Markanda Interiors',
  tagline           text not null default 'Interior Carpentry & Furnishing',
  phones            text not null default '+91 99649 24543  |  +91 79786 31317',
  website           text not null default 'meisiointerior.in',
  email             text,
  address           text,
  estimate_prefix   text not null default 'MI/EST',
  bill_prefix       text not null default 'MI/INV',
  default_validity_days   int not null default 30,
  default_completion_days int not null default 45,
  default_schedule  jsonb not null default '[{"label":"Advance on order confirmation","pct":50},{"label":"Mid-work stage","pct":40},{"label":"On handover","pct":10}]',
  material_basis    jsonb,                 -- overrides for the material list assumptions
  updated_at        timestamptz not null default now()
);
insert into company_settings (id) values (1);

-- bank / UPI / QR: visible to owner and father only
create table payment_details (
  id           int primary key default 1 check (id = 1),
  account_name text,
  bank_name    text,
  account_no   text,
  ifsc         text,
  upi_id       text,
  qr_image     text,                       -- optional uploaded QR as a data URL (png/jpeg, small)
  updated_at   timestamptz not null default now()
);
insert into payment_details (id) values (1);

create table terms_templates (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  sections   jsonb not null,               -- [{title, items:[text]}], tokens: {validity_days} {schedule_text} {completion_days}
  sort       int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- estimate: approval and sharing fields
alter table estimates
  add column approval_token    text unique not null default new_token(),
  add column sent_at           timestamptz,
  add column valid_until       date,
  add column approved_at       timestamptz,
  add column approved_name     text,
  add column approved_ip       text,
  add column approved_signature text,
  add column approved_hash     text,
  add column approved_version  int;

-- ---------------------------------------------------------------- bills
create table bills (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  estimate_id uuid references estimates(id) on delete set null,
  number      text unique not null,
  status      text not null default 'draft' check (status in ('draft', 'issued', 'paid')),
  data        jsonb not null,              -- lines (with change markers), discount, notes
  total       int not null default 0,
  show_qr     boolean not null default true,
  show_bank   boolean not null default true,
  view_token  text unique not null default new_token(),
  issued_at   timestamptz,
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on bills (project_id);

create table payments (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  bill_id     uuid references bills(id) on delete set null,
  estimate_id uuid references estimates(id) on delete set null,
  amount      int not null check (amount > 0),
  paid_on     date not null default current_date,
  mode        text not null check (mode in ('upi', 'cash', 'bank', 'cheque', 'other')),
  received_by uuid references profiles(id),
  stage       text,
  note        text,
  receipt_no  text,
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now()
);
create index on payments (project_id);

-- ---------------------------------------------------------------- material lists
create table material_lists (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  estimate_id uuid references estimates(id) on delete set null,
  name        text not null default 'Material list',
  data        jsonb not null,              -- items with presets, assumptions, supplied_by_client flag
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on material_lists (project_id);

-- ---------------------------------------------------------------- labour contracts (owner and father only)
create table labour_contracts (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  team_name   text not null,
  phone       text,
  mode        text not null check (mode in ('contract', 'shift')),
  scope       jsonb not null default '[]',  -- [{work, sqft, rate, amount}]
  start_date  date,
  end_date    date,
  work_days   text,                         -- e.g. "Mon-Sat"
  shift_hours numeric,                      -- hours in one shift
  shift_rate  int,                          -- rupees per shift (shift mode)
  contract_total int,                       -- agreed total (contract mode); null = sum of scope
  tools_note  text,
  terms       text,
  status      text not null default 'active' check (status in ('draft', 'active', 'completed', 'cancelled')),
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now()
);
create index on labour_contracts (project_id);

create table labour_shifts (
  id          uuid primary key default gen_random_uuid(),
  contract_id uuid not null references labour_contracts(id) on delete cascade,
  work_date   date not null,
  shifts      numeric not null check (shifts > 0 and shifts <= 3),
  note        text
);
create index on labour_shifts (contract_id);

create table labour_payments (
  id          uuid primary key default gen_random_uuid(),
  contract_id uuid not null references labour_contracts(id) on delete cascade,
  kind        text not null check (kind in ('advance', 'stage', 'shift', 'final', 'deduction')),
  amount      int not null check (amount > 0),
  paid_on     date not null default current_date,
  mode        text,
  note        text,
  created_by  uuid references profiles(id)
);
create index on labour_payments (contract_id);

-- ---------------------------------------------------------------- numbering
-- next number like MI/EST/20261201-01 (date in India time, running number per day)
create or replace function next_doc_number(kind text) returns text
language plpgsql security definer set search_path = public as $$
declare
  pfx text;
  d text := to_char(now() at time zone 'Asia/Kolkata', 'YYYYMMDD');
  n int;
begin
  if not is_member() then raise exception 'not allowed'; end if;
  if kind = 'estimate' then
    select estimate_prefix into pfx from company_settings where id = 1;
    select count(*) + 1 into n from estimates where number like pfx || '/' || d || '-%';
  elsif kind = 'bill' then
    select bill_prefix into pfx from company_settings where id = 1;
    select count(*) + 1 into n from bills where number like pfx || '/' || d || '-%';
  else
    raise exception 'unknown kind';
  end if;
  return pfx || '/' || d || '-' || lpad(n::text, 2, '0');
end $$;

-- ---------------------------------------------------------------- row level security
alter table company_settings enable row level security;
alter table payment_details  enable row level security;
alter table terms_templates  enable row level security;
alter table bills            enable row level security;
alter table payments         enable row level security;
alter table material_lists   enable row level security;
alter table labour_contracts enable row level security;
alter table labour_shifts    enable row level security;
alter table labour_payments  enable row level security;

create policy cs_read  on company_settings for select using (is_member());
create policy cs_write on company_settings for update using (is_manager()) with check (is_manager());

create policy pd_read  on payment_details for select using (is_manager());
create policy pd_write on payment_details for update using (current_role_name() = 'owner') with check (current_role_name() = 'owner');

create policy tt_read  on terms_templates for select using (is_member());
create policy tt_write on terms_templates for all using (is_manager()) with check (is_manager());

-- bills and payments: everyone reads, owner and father write
create policy bills_read  on bills for select using (is_member());
create policy bills_write on bills for all using (is_manager()) with check (is_manager());
create policy pay_read    on payments for select using (is_member());
create policy pay_write   on payments for all using (is_manager()) with check (is_manager());

create policy ml_all on material_lists for all using (is_member()) with check (is_member());

-- labour: owner and father only, sales cannot even see it
create policy lc_all on labour_contracts for all using (is_manager()) with check (is_manager());
create policy ls_all on labour_shifts    for all using (is_manager()) with check (is_manager());
create policy lp_all on labour_payments  for all using (is_manager()) with check (is_manager());

-- sales may edit only estimates (any user) - bills/payments are protected above.
-- change log is append-only, but system actions (client approvals) are written by the functions below.

-- ---------------------------------------------------------------- public (no login) functions for client links
-- Clients never get a login. These functions are the only things the public link can reach.

create or replace function get_estimate_for_approval(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  select jsonb_build_object(
    'number', e.number, 'status', e.status, 'version', v.version, 'total', v.total,
    'data', v.data, 'valid_until', e.valid_until,
    'approved_at', e.approved_at, 'approved_name', e.approved_name,
    'client_name', c.name, 'project_name', p.name, 'site_address', coalesce(p.site_address, c.address),
    'company', (select to_jsonb(cs) - 'material_basis' - 'id' from company_settings cs where id = 1)
  ) into r
  from estimates e
  join estimate_versions v on v.estimate_id = e.id and v.version = coalesce(e.approved_version, e.current_version)
  join projects p on p.id = e.project_id
  join clients  c on c.id = p.client_id
  where e.approval_token = p_token and e.status in ('sent', 'approved');
  return r;   -- null when the link is wrong or the estimate is still a draft
end $$;

create or replace function approve_estimate(p_token text, p_name text, p_signature text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  e estimates%rowtype;
  v estimate_versions%rowtype;
  ip text;
  h text;
begin
  select * into e from estimates where approval_token = p_token;
  if not found or e.status <> 'sent' then
    return jsonb_build_object('ok', false, 'error', 'This estimate cannot be approved (link wrong, not sent, or already approved).');
  end if;
  if length(trim(coalesce(p_name, ''))) < 2 then
    return jsonb_build_object('ok', false, 'error', 'Please type your full name.');
  end if;
  if p_signature is null or p_signature not like 'data:image/png;base64,%' or length(p_signature) > 400000 then
    return jsonb_build_object('ok', false, 'error', 'Please draw your signature.');
  end if;
  if e.valid_until is not null and e.valid_until < (now() at time zone 'Asia/Kolkata')::date then
    return jsonb_build_object('ok', false, 'error', 'This estimate has expired. Please ask us for an updated one.');
  end if;
  select * into v from estimate_versions where estimate_id = e.id and version = e.current_version;
  -- fingerprint of exactly what the client saw
  h := encode(sha256(convert_to(v.data::text || '|' || v.total::text || '|' || e.number || '|' || v.version::text, 'UTF8')), 'hex');
  ip := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);

  update estimates set status = 'approved', approved_at = now(), approved_name = trim(p_name),
    approved_ip = nullif(trim(ip), ''), approved_signature = p_signature, approved_hash = h,
    approved_version = v.version
  where id = e.id;

  update projects set status = 'approved'
  where id = e.project_id and status in ('enquiry', 'estimate_sent');

  insert into change_log (project_id, entity, entity_id, action, detail)
  values (e.project_id, 'estimate', e.id, 'approved_by_client',
          jsonb_build_object('name', trim(p_name), 'version', v.version, 'total', v.total, 'hash', h, 'ip', nullif(trim(ip), '')));
  return jsonb_build_object('ok', true, 'hash', h);
end $$;

create or replace function request_estimate_changes(p_token text, p_message text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e estimates%rowtype;
begin
  select * into e from estimates where approval_token = p_token and status = 'sent';
  if not found then return jsonb_build_object('ok', false, 'error', 'Link not valid.'); end if;
  if length(trim(coalesce(p_message, ''))) < 3 or length(p_message) > 2000 then
    return jsonb_build_object('ok', false, 'error', 'Please write what you would like changed.');
  end if;
  insert into change_log (project_id, entity, entity_id, action, detail)
  values (e.project_id, 'estimate', e.id, 'client_requested_changes', jsonb_build_object('message', trim(p_message)));
  return jsonb_build_object('ok', true);
end $$;

create or replace function get_bill_for_view(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  select jsonb_build_object(
    'number', b.number, 'status', b.status, 'total', b.total, 'data', b.data, 'issued_at', b.issued_at,
    'client_name', c.name, 'project_name', p.name, 'site_address', coalesce(p.site_address, c.address),
    'paid', coalesce((select sum(amount) from payments pay where pay.project_id = b.project_id and (pay.bill_id = b.id or pay.bill_id is null)), 0),
    'payments', coalesce((select jsonb_agg(jsonb_build_object('paid_on', pay.paid_on, 'amount', pay.amount, 'mode', pay.mode, 'stage', pay.stage) order by pay.paid_on)
                          from payments pay where pay.project_id = b.project_id and (pay.bill_id = b.id or pay.bill_id is null)), '[]'::jsonb),
    'company', (select to_jsonb(cs) - 'material_basis' - 'id' from company_settings cs where id = 1),
    'pay_to', case when b.show_bank or b.show_qr then
        (select jsonb_build_object(
           'account_name', case when b.show_bank then pd.account_name end,
           'bank_name',    case when b.show_bank then pd.bank_name end,
           'account_no',   case when b.show_bank then pd.account_no end,
           'ifsc',         case when b.show_bank then pd.ifsc end,
           'upi_id',       case when b.show_qr then pd.upi_id end,
           'qr_image',     case when b.show_qr then pd.qr_image end)
         from payment_details pd where pd.id = 1)
      end
  ) into r
  from bills b
  join projects p on p.id = b.project_id
  join clients  c on c.id = p.client_id
  where b.view_token = p_token and b.status in ('issued', 'paid');
  return r;
end $$;

revoke all on function get_estimate_for_approval(text), approve_estimate(text, text, text),
  request_estimate_changes(text, text), get_bill_for_view(text) from public;
grant execute on function get_estimate_for_approval(text), approve_estimate(text, text, text),
  request_estimate_changes(text, text), get_bill_for_view(text) to anon, authenticated;
grant execute on function next_doc_number(text) to authenticated;

-- ---------------------------------------------------------------- starting terms templates (edit in Settings)
insert into terms_templates (name, sort, sections) values ('Full materials supplied by us', 0, $tt$[{"title": "Validity & Scope", "items": ["This estimate is valid for {validity_days} days from the date of issue. After that, rates may change with material prices.", "This is a preliminary estimate. The final bill is based on actual measurements at site and the materials and accessories actually used, at the rates shown above.", "Only the items listed in this estimate are included. Anything not listed is not part of the scope and will be quoted separately.", "Any addition or change requested after confirmation will be quoted and charged separately.", "Lighting, painting, electrical components, electrical accessories and related labour are not included unless listed above.", "Tiles, sink and their associated labour are to be arranged by the client."]}, {"title": "Payment Terms", "items": ["Payment schedule: {schedule_text}.", "Work is scheduled on receipt of the advance. If a payment is delayed, work may be paused and the timeline extended accordingly.", "Handover and final sign-off are done on payment of the final instalment.", "Payments are accepted by bank transfer, UPI or cheque, and a receipt is issued for every payment."]}, {"title": "Approvals, Timeline & Site", "items": ["The timeline is an estimate, confirmed in writing after measurements and design approval. It may extend due to client changes, delayed payments, site not being ready, material availability, work by other trades, or unforeseen site conditions. We will keep the client informed of any delay.", "Designs, laminate shades and hardware are to be approved by the client in writing (a message is accepted) before production. Changes after production starts are charged extra. Colour and texture may vary slightly from catalogue or screen samples.", "The client is to provide site access, power, water and safe storage space, and civil, plumbing and electrical work should be complete before installation."]}, {"title": "Cancellation", "items": ["If the order is cancelled after confirmation, the advance is not refundable once materials have been ordered or production has started. The value of work done and materials procured up to that date remains payable."]}, {"title": "Materials & Finishes", "items": ["1 mm laminate is used for exterior surfaces, supplied by us at ₹1,650 per sheet; 0.75 mm laminate (off-white or fabric finish) is used for interiors.", "If the client selects a higher-cost laminate, the price difference will be borne by the client.", "Acrylic laminate, if selected, is charged at ₹2,500 per sq. ft. unless a different rate is shown against the item.", "Premium stainless-steel hinges are not included in the base price and are available at an additional charge.", "Cushions are not included in the base price; if required, they are charged at ₹600 per sq. ft."]}, {"title": "Hardware & Fittings", "items": ["Ebco or Hettich hardware and fittings will be used.", "Soft-close telescopic channels for kitchen base cabinets and outer wardrobe drawers; normal-close channels for inner cabinet drawers.", "Soft-close hinges for kitchen base cabinets and wardrobes; normal-close hinges for lofts.", "Tandem boxes: 3 units are included as standard.", "Gola profile and dish rack. Handle rates: 8\" at ₹250 each, 4\" at ₹130 each."]}, {"title": "Warranty & Handover", "items": ["1-year warranty on woodwork.", "Plywood, laminates, hardware, fittings and mechanisms carry the manufacturer's standard warranty for the brand and product supplied (for example Century Ply, Ebco, Hettich), on that manufacturer's own terms and conditions.", "Warranty does not cover normal wear and tear, misuse, water leakage or dampness, or modifications made by others.", "Please inspect the work at handover and report any issue within 7 days so it can be rectified promptly. For warranty claims, contact us and we will inspect and rectify defective workmanship."]}]$tt$::jsonb);
insert into terms_templates (name, sort, sections) values ('Labour only (client supplies materials)', 1, $tt$[{"title": "Validity & Scope", "items": ["This estimate is valid for {validity_days} days from the date of issue. After that, rates may change.", "This estimate covers carpentry labour and our tools only, at the rates shown. All materials are supplied by the client (see Client-Supplied Materials below).", "This is a preliminary estimate. The final bill is based on actual measurements at site, at the rates shown above.", "Only the items listed in this estimate are included. Anything not listed is not part of the scope and will be quoted separately.", "Any addition or change requested after confirmation will be quoted and charged separately.", "Lighting, wiring, electrical work, painting, glass, wallpaper and civil work are not included.", "Metal frames are not included in the rates. If we fabricate a metal frame, it will be charged extra and added to the final bill."]}, {"title": "Client-Supplied Materials", "items": ["The client supplies all materials required for the listed work, including plywood, boards, laminates, panels, hardware, fittings, adhesives and other consumables, in the correct specification and sufficient quantity (including normal cutting wastage). A room-wise material list can be shared on request.", "Materials are to be delivered to site before the work starts. Work is scheduled only when the required materials are available at site, and delays in supply will extend the timeline.", "Please check materials on delivery. We are not responsible for defects, shade or batch variation, or the performance of materials, hardware and fittings supplied by the client.", "The client provides safe, dry storage space at site. Extra material needed because of changes requested by the client is to be supplied by the client."]}, {"title": "Payment Terms", "items": ["Payment schedule: {schedule_text}.", "Work is scheduled on receipt of the advance and availability of materials. If a payment is delayed, work may be paused and the timeline extended accordingly.", "Handover and final sign-off are done on payment of the final instalment.", "Payments are accepted by bank transfer, UPI or cheque, and a receipt is issued for every payment."]}, {"title": "Approvals, Timeline & Site", "items": ["Estimated completion time is {completion_days} days from receipt of the advance, provided all materials are available at site. The timeline is confirmed in writing after measurements and design approval. It may extend due to client changes, delayed payments, late supply of materials, site not being ready, work by other trades, or unforeseen site conditions. We will keep the client informed of any delay.", "Designs, sizes and finishes are to be approved by the client in writing (a message is accepted) before work starts. Changes after cutting or fabrication starts are charged extra.", "The client is to provide site access, power and water, and civil, plumbing and electrical work should be complete before installation."]}, {"title": "Cancellation", "items": ["If the order is cancelled after confirmation, the advance is not refundable once work has been scheduled or started. The value of work done up to that date remains payable."]}, {"title": "Workmanship Warranty & Handover", "items": ["1-year warranty on our carpentry workmanship (joinery and installation).", "Materials, hardware and fittings supplied by the client carry only the manufacturer's or supplier's own warranty. Defects or damage arising from such materials are not covered by our warranty.", "Warranty does not cover normal wear and tear, misuse, water leakage or dampness, or modifications made by others.", "Please inspect the work at handover and report any issue within 7 days so it can be rectified promptly. For warranty claims, contact us and we will inspect and rectify defective workmanship."]}]$tt$::jsonb);

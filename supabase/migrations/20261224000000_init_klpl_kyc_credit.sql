-- Kangaroo Logistics Pvt Ltd (KLPL) — Self-KYC & Credit Approval Portal
-- Initial Schema, Storage Bucket, Helper Functions, Triggers & RLS Policies

create extension if not exists "pgcrypto";

-- 1. KLPL Reviewer Roles Table (maps Supabase Auth users to portal roles)
create table if not exists public.klpl_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  designation text not null default 'Credit Reviewer',
  role text not null check (role in ('credit_approver', 'finance_admin', 'viewer')),
  created_at timestamptz not null default now()
);

-- Helper functions for RLS
create or replace function public.get_klpl_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.klpl_reviewers where user_id = auth.uid();
$$;

create or replace function public.is_klpl_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.klpl_reviewers where user_id = auth.uid()
  );
$$;

create or replace function public.is_klpl_approver()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.klpl_reviewers
    where user_id = auth.uid()
      and role in ('credit_approver', 'finance_admin')
  );
$$;

-- 2. Stage 1: Vendor Registration Form (vendors_kyc)
create table if not exists public.vendors_kyc (
  id uuid primary key default gen_random_uuid(),
  reference_id text unique not null,
  invite_token text unique,
  status text not null default 'draft' check (
    status in ('draft', 'pending_credit_approval', 'changes_requested', 'approved', 'rejected')
  ),

  -- Metadata
  application_date date not null default current_date,
  type_of_firm text,
  date_of_incorporation date,
  service_types text[] not null default '{}',

  -- Identity & Tax
  vendor_name text,
  address text,
  office_phone text,
  email text,
  pan_no text,
  tan_no text,
  gst_no text,
  multi_gst_attachment_url text,
  iec_no text,

  -- Authorised Person
  auth_name text,
  auth_designation text,
  auth_office_phone text,
  auth_mobile text,
  auth_email text,

  -- Finance Contact
  finance_name text,
  finance_phone text,
  finance_email text,

  -- Bank Details
  bank_branch_name text,
  bank_branch_address text,
  account_type text,
  account_number text,
  ifsc_code text,
  micr_code text,
  swift_code text,

  -- Internal KLPL Block (locked on public form)
  klpl_auth_name text,
  klpl_auth_designation text,
  klpl_auth_signature_url text,

  -- Attachments & Review metadata
  attachments jsonb not null default '[]'::jsonb,
  revision_notes text,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_vendors_kyc_ref_email on public.vendors_kyc (reference_id, email);
create index if not exists idx_vendors_kyc_status on public.vendors_kyc (status);
create index if not exists idx_vendors_kyc_invite_token on public.vendors_kyc (invite_token);

-- 3. Stage 2: Credit Application Form (credit_applications)
create table if not exists public.credit_applications (
  id uuid primary key default gen_random_uuid(),
  vendor_kyc_id uuid not null references public.vendors_kyc(id) on delete cascade,
  reference_id text unique not null,
  status text not null default 'draft' check (
    status in ('draft', 'pending_credit_approval', 'changes_requested', 'approved', 'rejected')
  ),

  -- Auto-filled from Stage 1 (editable with audit diff highlight if overridden)
  vendor_name text,
  office_factory_address text,
  gst_pan_summary text,
  contact_numbers text,
  email text,
  auto_fill_overrides jsonb not null default '{}'::jsonb,

  -- Credit-specific fields
  website text,
  key_contact_1_name text,
  key_contact_1_designation text,
  key_contact_2_name text,
  key_contact_2_designation text,
  nature_of_business text check (nature_of_business in ('Manufacturing', 'Trading', 'Both')),
  scope_of_work text[] not null default '{}',
  monthly_volume_approx text,
  monthly_billing_approx numeric(15, 2),
  requested_credit_period_days integer,
  requested_credit_limit_inr numeric(15, 2),
  sales_person text,

  -- Terms & Execution
  terms_accepted boolean not null default false,
  terms_accepted_at timestamptz,
  vendor_stamp_signature_url text,
  vendor_signatory_name text,

  -- Approval Gate (only credit_approver or finance_admin can populate)
  approved_credit_limit_inr numeric(15, 2),
  approved_credit_period_days integer,
  klpl_accepted_by uuid references auth.users(id),
  klpl_accepted_by_name text,
  klpl_accepted_at timestamptz,
  rejection_reason text,
  revision_notes text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_credit_apps_vendor_kyc_id on public.credit_applications (vendor_kyc_id);
create index if not exists idx_credit_apps_status on public.credit_applications (status);

-- 4. Approval Audit Logs
create table if not exists public.approval_audit_logs (
  id uuid primary key default gen_random_uuid(),
  vendor_kyc_id uuid references public.vendors_kyc(id) on delete cascade,
  credit_application_id uuid references public.credit_applications(id) on delete cascade,
  actor_user_id uuid references auth.users(id),
  actor_email text,
  actor_role text,
  action text not null,
  previous_status text,
  new_status text,
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_vendor on public.approval_audit_logs (vendor_kyc_id, created_at desc);

-- 5. OneDrive Sync Logs
create table if not exists public.onedrive_sync_logs (
  id uuid primary key default gen_random_uuid(),
  vendor_kyc_id uuid references public.vendors_kyc(id) on delete cascade,
  credit_application_id uuid references public.credit_applications(id) on delete cascade,
  sync_stage text not null check (sync_stage in ('01_KYC', '02_Credit_Approved')),
  target_folder_path text not null,
  status text not null check (status in ('pending', 'success', 'failed', 'stubbed')),
  drive_item_id text,
  web_url text,
  error_message text,
  payload_summary jsonb not null default '{}'::jsonb,
  synced_at timestamptz not null default now()
);

create index if not exists idx_onedrive_logs_vendor on public.onedrive_sync_logs (vendor_kyc_id, synced_at desc);

-- Updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_vendors_kyc_updated_at on public.vendors_kyc;
create trigger trg_vendors_kyc_updated_at
  before update on public.vendors_kyc
  for each row execute function public.set_updated_at();

drop trigger if exists trg_credit_applications_updated_at on public.credit_applications;
create trigger trg_credit_applications_updated_at
  before update on public.credit_applications
  for each row execute function public.set_updated_at();

-- Approval Gate Trigger: Prevent non-approvers from setting approval fields or status = 'approved'
create or replace function public.enforce_credit_approval_gate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Service role / postgres bypasses auth.uid() check when called from trusted server APIs
  if auth.uid() is not null and not public.is_klpl_approver() then
    if new.status = 'approved'
       or new.approved_credit_limit_inr is distinct from old.approved_credit_limit_inr
       or new.approved_credit_period_days is distinct from old.approved_credit_period_days
       or new.klpl_accepted_by is distinct from old.klpl_accepted_by then
      raise exception 'Only KLPL credit_approver or finance_admin can approve or modify approved credit terms.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_credit_approval_gate on public.credit_applications;
create trigger trg_credit_approval_gate
  before insert or update on public.credit_applications
  for each row execute function public.enforce_credit_approval_gate();

-- ==========================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================

alter table public.klpl_reviewers enable row level security;
alter table public.vendors_kyc enable row level security;
alter table public.credit_applications enable row level security;
alter table public.approval_audit_logs enable row level security;
alter table public.onedrive_sync_logs enable row level security;

-- klpl_reviewers: staff can view their own row or all staff if approver/admin
create policy "Staff can read reviewer directory"
  on public.klpl_reviewers for select
  using (public.is_klpl_staff());

-- vendors_kyc:
-- Public applicants interact via Next.js server routes (service role) or anon draft token;
-- KLPL staff can select all rows; approvers/finance_admin can update internal KLPL block & status.
create policy "KLPL staff can view all vendors_kyc"
  on public.vendors_kyc for select
  using (public.is_klpl_staff());

create policy "KLPL approvers can update vendors_kyc"
  on public.vendors_kyc for update
  using (public.is_klpl_approver())
  with check (public.is_klpl_approver());

-- credit_applications:
create policy "KLPL staff can view all credit_applications"
  on public.credit_applications for select
  using (public.is_klpl_staff());

create policy "KLPL approvers can update credit_applications"
  on public.credit_applications for update
  using (public.is_klpl_approver())
  with check (public.is_klpl_approver());

-- approval_audit_logs:
create policy "KLPL staff can view audit logs"
  on public.approval_audit_logs for select
  using (public.is_klpl_staff());

create policy "KLPL staff can insert audit logs"
  on public.approval_audit_logs for insert
  with check (public.is_klpl_staff());

-- onedrive_sync_logs:
create policy "KLPL staff can view OneDrive sync logs"
  on public.onedrive_sync_logs for select
  using (public.is_klpl_staff());

-- ==========================================
-- STORAGE BUCKET & POLICIES
-- ==========================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'klpl-kyc-documents',
  'klpl-kyc-documents',
  false,
  10485760, -- 10MB
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

create policy "KLPL staff can read KYC storage objects"
  on storage.objects for select
  using (bucket_id = 'klpl-kyc-documents' and public.is_klpl_staff());

create policy "KLPL approvers can write KYC storage objects"
  on storage.objects for insert
  with check (bucket_id = 'klpl-kyc-documents' and public.is_klpl_approver());

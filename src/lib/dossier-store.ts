import { SEEDED_DOSSIERS, type DossierRecord } from "@/lib/demo-data";
import {
  buildStage2AutoFill,
  computeAutoFillOverrides,
  generateReferenceId,
  type ApplicationStatus,
  type CreditApplicationInput,
  type VendorKycInput,
} from "@/lib/schemas/kyc-credit";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

// Persist demo store across Next.js hot reloads in development
const globalForStore = globalThis as unknown as {
  __klplDossierStore?: Map<string, DossierRecord>;
};

function getDemoStore(): Map<string, DossierRecord> {
  if (!globalForStore.__klplDossierStore) {
    globalForStore.__klplDossierStore = new Map(
      SEEDED_DOSSIERS.map((d) => [d.reference_id, structuredClone(d)])
    );
  }
  return globalForStore.__klplDossierStore;
}

export async function listDossiers(): Promise<DossierRecord[]> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return Array.from(getDemoStore().values()).sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at)
    );
  }

  const { data: kycs, error } = await admin
    .from("vendors_kyc")
    .select(
      `
      *,
      credit_applications (*),
      approval_audit_logs (*),
      onedrive_sync_logs (*)
    `
    )
    .order("updated_at", { ascending: false });

  if (error || !kycs) {
    console.error("Supabase listDossiers error:", error);
    return Array.from(getDemoStore().values());
  }

  return kycs.map((row) => mapSupabaseRowToDossier(row));
}

export async function findDossierByReferenceAndEmail(
  referenceId: string,
  email: string
): Promise<DossierRecord | null> {
  const ref = referenceId.trim().toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();
  const admin = createSupabaseAdminClient();

  if (!admin) {
    const record = getDemoStore().get(ref);
    if (!record) return null;
    if (record.kyc.email.trim().toLowerCase() !== normalizedEmail) {
      return null;
    }
    return record;
  }

  const { data, error } = await admin
    .from("vendors_kyc")
    .select(
      `
      *,
      credit_applications (*),
      approval_audit_logs (*),
      onedrive_sync_logs (*)
    `
    )
    .eq("reference_id", ref)
    .ilike("email", normalizedEmail)
    .maybeSingle();

  if (error || !data) return null;
  return mapSupabaseRowToDossier(data);
}

export async function getDossierById(idOrRef: string): Promise<DossierRecord | null> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    const store = getDemoStore();
    if (store.has(idOrRef)) return store.get(idOrRef)!;
    for (const d of store.values()) {
      if (d.id === idOrRef) return d;
    }
    return null;
  }

  const { data, error } = await admin
    .from("vendors_kyc")
    .select(
      `
      *,
      credit_applications (*),
      approval_audit_logs (*),
      onedrive_sync_logs (*)
    `
    )
    .or(`id.eq.${idOrRef},reference_id.eq.${idOrRef}`)
    .maybeSingle();

  if (error || !data) return null;
  return mapSupabaseRowToDossier(data);
}

export async function upsertDossierSubmission(params: {
  referenceId?: string;
  inviteToken?: string | null;
  kyc: VendorKycInput;
  credit: CreditApplicationInput;
  mode: "draft" | "submit";
}): Promise<DossierRecord> {
  const ref = (params.referenceId || generateReferenceId()).toUpperCase();
  const nextStatus: ApplicationStatus =
    params.mode === "submit" ? "pending_credit_approval" : "draft";
  const now = new Date().toISOString();
  const overrides = computeAutoFillOverrides(params.kyc, params.credit);
  const autoFill = buildStage2AutoFill(params.kyc);

  const admin = createSupabaseAdminClient();
  if (!admin) {
    const store = getDemoStore();
    const existing = store.get(ref);
    const id = existing?.id || `dos-${Date.now()}`;

    const record: DossierRecord = {
      id,
      reference_id: ref,
      invite_token: params.inviteToken || existing?.invite_token || null,
      status: nextStatus,
      kyc: {
        ...params.kyc,
        submitted_at: params.mode === "submit" ? now : existing?.kyc.submitted_at,
      },
      credit: {
        ...autoFill,
        ...params.credit,
        auto_fill_overrides: overrides,
        approved_credit_limit_inr: existing?.credit.approved_credit_limit_inr ?? null,
        approved_credit_period_days: existing?.credit.approved_credit_period_days ?? null,
        klpl_accepted_by_name: existing?.credit.klpl_accepted_by_name ?? null,
        klpl_accepted_at: existing?.credit.klpl_accepted_at ?? null,
      },
      audit_logs: [
        ...(existing?.audit_logs || []),
        {
          id: `aud-${Date.now()}`,
          action: params.mode === "submit" ? "submitted" : "draft_saved",
          actor_email: params.kyc.email,
          actor_role: "vendor_applicant",
          previous_status: existing?.status || null,
          new_status: nextStatus,
          notes:
            params.mode === "submit"
              ? "Vendor submitted KYC & Credit Application."
              : "Draft synced to portal.",
          created_at: now,
        },
      ],
      onedrive_logs: existing?.onedrive_logs || [],
      created_at: existing?.created_at || now,
      updated_at: now,
    };

    store.set(ref, record);
    return record;
  }

  // Upsert into vendors_kyc
  const { data: kycRow, error: kycError } = await admin
    .from("vendors_kyc")
    .upsert(
      {
        reference_id: ref,
        invite_token: params.inviteToken || null,
        status: nextStatus,
        ...params.kyc,
        submitted_at: params.mode === "submit" ? now : null,
      },
      { onConflict: "reference_id" }
    )
    .select()
    .single();

  if (kycError || !kycRow) {
    throw new Error(kycError?.message || "Failed to save KYC record");
  }

  const { data: creditRow, error: creditError } = await admin
    .from("credit_applications")
    .upsert(
      {
        vendor_kyc_id: kycRow.id,
        reference_id: ref,
        status: nextStatus,
        ...params.credit,
        auto_fill_overrides: overrides,
        terms_accepted_at: params.credit.terms_accepted ? now : null,
      },
      { onConflict: "reference_id" }
    )
    .select()
    .single();

  if (creditError || !creditRow) {
    throw new Error(creditError?.message || "Failed to save Credit record");
  }

  await admin.from("approval_audit_logs").insert({
    vendor_kyc_id: kycRow.id,
    credit_application_id: creditRow.id,
    actor_email: params.kyc.email,
    actor_role: "vendor_applicant",
    action: params.mode === "submit" ? "submitted" : "draft_saved",
    new_status: nextStatus,
    notes:
      params.mode === "submit"
        ? "Vendor submitted KYC & Credit Application."
        : "Draft synced.",
  });

  return (await getDossierById(ref))!;
}

export async function applyReviewerDecision(params: {
  referenceId: string;
  decision: "approved" | "rejected" | "changes_requested";
  actorEmail: string;
  actorName: string;
  actorDesignation: string;
  actorRole: "credit_approver" | "finance_admin";
  approvedCreditLimitInr?: number;
  approvedCreditPeriodDays?: number;
  notes: string;
  klplAuthSignatureUrl?: string;
}): Promise<DossierRecord> {
  const now = new Date().toISOString();
  const admin = createSupabaseAdminClient();

  if (!admin) {
    const store = getDemoStore();
    const existing = store.get(params.referenceId);
    if (!existing) {
      throw new Error("Dossier not found");
    }
    const prevStatus = existing.status;
    existing.status = params.decision;
    existing.updated_at = now;

    if (params.decision === "approved") {
      existing.kyc.klpl_auth_name = params.actorName;
      existing.kyc.klpl_auth_designation = params.actorDesignation;
      existing.kyc.klpl_auth_signature_url = params.klplAuthSignatureUrl || "";
      existing.credit.approved_credit_limit_inr =
        params.approvedCreditLimitInr ?? existing.credit.requested_credit_limit_inr;
      existing.credit.approved_credit_period_days =
        params.approvedCreditPeriodDays ??
        existing.credit.requested_credit_period_days;
      existing.credit.klpl_accepted_by_name = params.actorName;
      existing.credit.klpl_accepted_at = now;
    } else if (params.decision === "rejected") {
      existing.credit.rejection_reason = params.notes;
    } else {
      existing.kyc.revision_notes = params.notes;
      existing.credit.revision_notes = params.notes;
    }

    existing.audit_logs.unshift({
      id: `aud-${Date.now()}`,
      action: params.decision,
      actor_email: params.actorEmail,
      actor_role: params.actorRole,
      previous_status: prevStatus,
      new_status: params.decision,
      notes: params.notes,
      created_at: now,
    });

    store.set(params.referenceId, existing);
    return existing;
  }

  const existing = await getDossierById(params.referenceId);
  if (!existing) throw new Error("Dossier not found");

  await admin
    .from("vendors_kyc")
    .update({
      status: params.decision,
      klpl_auth_name: params.decision === "approved" ? params.actorName : undefined,
      klpl_auth_designation:
        params.decision === "approved" ? params.actorDesignation : undefined,
      klpl_auth_signature_url:
        params.decision === "approved" ? params.klplAuthSignatureUrl : undefined,
      revision_notes:
        params.decision === "changes_requested" ? params.notes : null,
    })
    .eq("reference_id", params.referenceId);

  await admin
    .from("credit_applications")
    .update({
      status: params.decision,
      approved_credit_limit_inr:
        params.decision === "approved"
          ? params.approvedCreditLimitInr ?? existing.credit.requested_credit_limit_inr
          : null,
      approved_credit_period_days:
        params.decision === "approved"
          ? params.approvedCreditPeriodDays ??
            existing.credit.requested_credit_period_days
          : null,
      klpl_accepted_by_name:
        params.decision === "approved" ? params.actorName : null,
      klpl_accepted_at: params.decision === "approved" ? now : null,
      rejection_reason: params.decision === "rejected" ? params.notes : null,
      revision_notes:
        params.decision === "changes_requested" ? params.notes : null,
    })
    .eq("reference_id", params.referenceId);

  await admin.from("approval_audit_logs").insert({
    vendor_kyc_id: existing.id,
    actor_email: params.actorEmail,
    actor_role: params.actorRole,
    action: params.decision,
    previous_status: existing.status,
    new_status: params.decision,
    notes: params.notes,
  });

  return (await getDossierById(params.referenceId))!;
}

export async function appendOneDriveLog(
  referenceId: string,
  log: DossierRecord["onedrive_logs"][number]
) {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    const store = getDemoStore();
    const existing = store.get(referenceId);
    if (existing) {
      existing.onedrive_logs.unshift(log);
      store.set(referenceId, existing);
    }
    return;
  }

  const existing = await getDossierById(referenceId);
  if (!existing) return;

  await admin.from("onedrive_sync_logs").insert({
    vendor_kyc_id: existing.id,
    sync_stage: log.sync_stage,
    target_folder_path: log.target_folder_path,
    status: log.status,
    drive_item_id: log.drive_item_id,
    error_message: log.error_message,
    synced_at: log.synced_at,
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapSupabaseRowToDossier(row: any): DossierRecord {
  const creditRow = Array.isArray(row.credit_applications)
    ? row.credit_applications[0] || {}
    : row.credit_applications || {};

  return {
    id: row.id,
    reference_id: row.reference_id,
    invite_token: row.invite_token,
    status: row.status,
    kyc: {
      application_date: row.application_date || "",
      type_of_firm: row.type_of_firm || "",
      date_of_incorporation: row.date_of_incorporation || "",
      service_types: row.service_types || [],
      vendor_name: row.vendor_name || "",
      address: row.address || "",
      office_phone: row.office_phone || "",
      email: row.email || "",
      pan_no: row.pan_no || "",
      tan_no: row.tan_no || "",
      gst_no: row.gst_no || "",
      multi_gst_attachment_url: row.multi_gst_attachment_url || "",
      iec_no: row.iec_no || "",
      auth_name: row.auth_name || "",
      auth_designation: row.auth_designation || "",
      auth_office_phone: row.auth_office_phone || "",
      auth_mobile: row.auth_mobile || "",
      auth_email: row.auth_email || "",
      finance_name: row.finance_name || "",
      finance_phone: row.finance_phone || "",
      finance_email: row.finance_email || "",
      bank_branch_name: row.bank_branch_name || "",
      bank_branch_address: row.bank_branch_address || "",
      account_type: row.account_type || "",
      account_number: row.account_number || "",
      ifsc_code: row.ifsc_code || "",
      micr_code: row.micr_code || "",
      swift_code: row.swift_code || "",
      attachments: row.attachments || [],
      klpl_auth_name: row.klpl_auth_name,
      klpl_auth_designation: row.klpl_auth_designation,
      klpl_auth_signature_url: row.klpl_auth_signature_url,
      revision_notes: row.revision_notes,
      submitted_at: row.submitted_at,
    },
    credit: {
      vendor_name: creditRow.vendor_name || row.vendor_name || "",
      office_factory_address: creditRow.office_factory_address || row.address || "",
      gst_pan_summary: creditRow.gst_pan_summary || "",
      contact_numbers: creditRow.contact_numbers || "",
      email: creditRow.email || row.email || "",
      website: creditRow.website || "",
      key_contact_1_name: creditRow.key_contact_1_name || "",
      key_contact_1_designation: creditRow.key_contact_1_designation || "",
      key_contact_2_name: creditRow.key_contact_2_name || "",
      key_contact_2_designation: creditRow.key_contact_2_designation || "",
      nature_of_business: creditRow.nature_of_business || "Trading",
      scope_of_work: creditRow.scope_of_work || [],
      monthly_volume_approx: creditRow.monthly_volume_approx || "",
      monthly_billing_approx: Number(creditRow.monthly_billing_approx || 0),
      requested_credit_period_days: Number(creditRow.requested_credit_period_days || 30),
      requested_credit_limit_inr: Number(creditRow.requested_credit_limit_inr || 0),
      sales_person: creditRow.sales_person || "",
      terms_accepted: Boolean(creditRow.terms_accepted) as true,
      vendor_stamp_signature_url: creditRow.vendor_stamp_signature_url || "",
      vendor_signatory_name: creditRow.vendor_signatory_name || "",
      auto_fill_overrides: creditRow.auto_fill_overrides || {},
      approved_credit_limit_inr: creditRow.approved_credit_limit_inr
        ? Number(creditRow.approved_credit_limit_inr)
        : null,
      approved_credit_period_days: creditRow.approved_credit_period_days
        ? Number(creditRow.approved_credit_period_days)
        : null,
      klpl_accepted_by_name: creditRow.klpl_accepted_by_name || null,
      klpl_accepted_at: creditRow.klpl_accepted_at || null,
      rejection_reason: creditRow.rejection_reason || null,
      revision_notes: creditRow.revision_notes || null,
    },
    audit_logs: row.approval_audit_logs || [],
    onedrive_logs: row.onedrive_sync_logs || [],
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

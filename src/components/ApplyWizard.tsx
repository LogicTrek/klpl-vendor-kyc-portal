"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  UploadCloud,
  FileText,
  Trash2,
  Lock,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  ArrowRight,
} from "lucide-react";
import {
  ACCOUNT_TYPES,
  FIRM_TYPES,
  KLPL_TERMS_URL,
  NATURE_OF_BUSINESS_OPTIONS,
  SCOPE_OF_WORK_OPTIONS,
  SERVICE_TYPES,
  buildStage2AutoFill,
  computeAutoFillOverrides,
  creditApplicationSchema,
  formatInr,
  generateReferenceId,
  vendorKycSchema,
  type AttachmentItem,
  type CreditApplicationInput,
  type VendorKycInput,
} from "@/lib/schemas/kyc-credit";
import {
  DEMO_CREDIT_DATA,
  DEMO_KYC_DATA,
  type DossierRecord,
} from "@/lib/demo-data";
import { KlplHeader } from "@/components/KlplHeader";
import { LogisticsCube3D } from "@/components/LogisticsCube3D";
import { SignatureStampPad } from "@/components/SignatureStampPad";
import { PrintableDossierSheets } from "@/components/PrintableDossierSheets";

const STORAGE_KEY_PREFIX = "klpl_onboarding_draft_v1";

const EMPTY_KYC: VendorKycInput = {
  application_date: "",
  type_of_firm: "Private Limited",
  date_of_incorporation: "",
  service_types: [],
  vendor_name: "",
  address: "",
  office_phone: "",
  email: "",
  pan_no: "",
  tan_no: "",
  gst_no: "",
  multi_gst_attachment_url: "",
  iec_no: "",
  auth_name: "",
  auth_designation: "",
  auth_office_phone: "",
  auth_mobile: "",
  auth_email: "",
  finance_name: "",
  finance_phone: "",
  finance_email: "",
  bank_branch_name: "",
  bank_branch_address: "",
  account_type: "Current Account",
  account_number: "",
  ifsc_code: "",
  micr_code: "",
  swift_code: "",
  attachments: [],
};

const EMPTY_CREDIT: CreditApplicationInput = {
  vendor_name: "",
  office_factory_address: "",
  gst_pan_summary: "",
  contact_numbers: "",
  email: "",
  website: "",
  key_contact_1_name: "",
  key_contact_1_designation: "",
  key_contact_2_name: "",
  key_contact_2_designation: "",
  nature_of_business: "Trading",
  scope_of_work: [],
  monthly_volume_approx: "",
  monthly_billing_approx: 0,
  requested_credit_period_days: 30,
  requested_credit_limit_inr: 500000,
  sales_person: "",
  terms_accepted: false as unknown as true,
  vendor_stamp_signature_url: "",
  vendor_signatory_name: "",
};

const STAGES = [
  {
    id: 1,
    title: "Vendor Registration",
    subtitle: "Statutory KYC, Tax & Bank",
  },
  {
    id: 2,
    title: "Credit Application",
    subtitle: "Auto-Filled & Approval-Gated",
  },
  {
    id: 3,
    title: "Review & Submit",
    subtitle: "Print Preview & Submission",
  },
] as const;

export function ApplyWizard({ inviteToken }: { inviteToken?: string }) {
  const storageKey = inviteToken
    ? `${STORAGE_KEY_PREFIX}_${inviteToken}`
    : STORAGE_KEY_PREFIX;

  const [stage, setStage] = useState<1 | 2 | 3>(1);
  const [referenceId, setReferenceId] = useState<string>("");
  const [kyc, setKyc] = useState<VendorKycInput>(EMPTY_KYC);
  const [credit, setCredit] = useState<CreditApplicationInput>(EMPTY_CREDIT);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [demoMode, setDemoMode] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedDossier, setSubmittedDossier] = useState<DossierRecord | null>(
    null
  );
  const [submitError, setSubmitError] = useState<string>("");
  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);

  // Hydrate draft from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.referenceId) setReferenceId(parsed.referenceId);
        if (parsed.kyc) setKyc({ ...EMPTY_KYC, ...parsed.kyc });
        if (parsed.credit) setCredit({ ...EMPTY_CREDIT, ...parsed.credit });
        if (parsed.stage && [1, 2, 3].includes(parsed.stage)) {
          setStage(parsed.stage);
        }
        return;
      }
    } catch {
      // ignore corrupt local draft
    }
    setReferenceId(generateReferenceId());
    setKyc((prev) =>
      prev.application_date
        ? prev
        : { ...prev, application_date: new Date().toISOString().slice(0, 10) }
    );
  }, [storageKey]);

  // Autosave to localStorage
  useEffect(() => {
    if (!referenceId || submittedDossier) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({ referenceId, stage, kyc, credit })
        );
        setSaveState("saved");
        setLastSavedAt(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
      } catch {
        // ignore storage quota errors
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [referenceId, stage, kyc, credit, storageKey, submittedDossier]);

  // Focus step heading when stage changes (accessibility best practice)
  useEffect(() => {
    stepHeadingRef.current?.focus();
  }, [stage]);

  // Compute deterministic auto-fill overrides for audit diff highlight
  const autoFillSnapshot = useMemo(() => buildStage2AutoFill(kyc), [kyc]);
  const autoFillOverrides = useMemo(
    () => computeAutoFillOverrides(kyc, credit),
    [kyc, credit]
  );

  const toggleDemoData = () => {
    if (!demoMode) {
      setDemoMode(true);
      setKyc({ ...DEMO_KYC_DATA });
      setCredit({ ...DEMO_CREDIT_DATA });
      setFieldErrors({});
    } else {
      setDemoMode(false);
      setKyc({ ...EMPTY_KYC });
      setCredit({ ...EMPTY_CREDIT });
      setFieldErrors({});
    }
  };

  const syncDraftToServer = async () => {
    setSaveState("saving");
    try {
      await fetch("/api/dossiers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          referenceId,
          inviteToken: inviteToken || null,
          kyc,
          credit,
          mode: "draft",
        }),
      });
      setSaveState("saved");
      setLastSavedAt(
        new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    } catch {
      setSaveState("idle");
    }
  };

  const handleStage1Next = () => {
    const parsed = vendorKycSchema.safeParse(kyc);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed.error.flatten().fieldErrors)) {
        if (v && v[0]) errs[k] = v[0];
      }
      setFieldErrors(errs);
      const firstKey = Object.keys(errs)[0];
      if (firstKey) {
        const el = document.getElementById(`kyc-${firstKey}`);
        el?.focus();
      }
      return;
    }

    setFieldErrors({});
    // Auto-fill Stage 2 fields from Stage 1 if empty or matching previous auto-fill
    const mapped = buildStage2AutoFill(parsed.data);
    setCredit((prev) => ({
      ...prev,
      vendor_name: prev.vendor_name || mapped.vendor_name,
      office_factory_address:
        prev.office_factory_address || mapped.office_factory_address,
      gst_pan_summary: prev.gst_pan_summary || mapped.gst_pan_summary,
      contact_numbers: prev.contact_numbers || mapped.contact_numbers,
      email: prev.email || mapped.email,
      vendor_signatory_name:
        prev.vendor_signatory_name || parsed.data.auth_name,
    }));
    setStage(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStage2Next = () => {
    const parsed = creditApplicationSchema.safeParse(credit);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed.error.flatten().fieldErrors)) {
        if (v && v[0]) errs[k] = v[0];
      }
      setFieldErrors(errs);
      const firstKey = Object.keys(errs)[0];
      if (firstKey) {
        const el = document.getElementById(`credit-${firstKey}`);
        el?.focus();
      }
      return;
    }
    setFieldErrors({});
    setStage(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFinalSubmit = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await fetch("/api/dossiers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          referenceId,
          inviteToken: inviteToken || null,
          kyc,
          credit,
          mode: "submit",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.error || "Submission failed. Please verify all fields.");
        setSubmitting(false);
        return;
      }
      setSubmittedDossier(json.dossier);
      localStorage.removeItem(storageKey);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Network error while submitting."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAttachmentUpload = (
    category: AttachmentItem["category"],
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const url =
          typeof reader.result === "string"
            ? reader.result
            : URL.createObjectURL(file);
        const item: AttachmentItem = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          category,
          size: file.size,
          mimeType: file.type || "application/octet-stream",
          url,
          uploadedAt: new Date().toISOString(),
        };
        setKyc((prev) => ({
          ...prev,
          attachments: [...(prev.attachments || []), item],
          multi_gst_attachment_url:
            category === "multi_gst" ? url : prev.multi_gst_attachment_url,
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  const previewDossier: DossierRecord = submittedDossier || {
    id: "preview",
    reference_id: referenceId || "KLPL-KYC-PREVIEW",
    status: "draft",
    kyc,
    credit: {
      ...credit,
      auto_fill_overrides: autoFillOverrides,
    },
    audit_logs: [],
    onedrive_logs: [],
    created_at: "",
    updated_at: "",
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent">
      <KlplHeader
        rightSlot={
          <button
            type="button"
            onClick={toggleDemoData}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              demoMode
                ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                : "border-[#E4E7EC] bg-white text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {demoMode ? "Demo Data Active" : "Fill Demo Data"}
          </button>
        }
      />

      {/* Mobile Compact Progress Bar */}
      <div className="no-print border-b border-[#E4E7EC] bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center justify-between text-xs font-medium text-[#0F172A]">
          <span>
            Stage {stage} of 3: {STAGES[stage - 1].title}
          </span>
          <span className="font-mono text-[#475569] tabular-nums">
            {referenceId}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-[#1D4ED8] transition-all duration-300"
            style={{ width: `${(stage / 3) * 100}%` }}
          />
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {/* Entry Header Card with Selective 3D Element */}
        <section className="no-print mb-6 rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              <LogisticsCube3D variant="entry" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                    KLPL Vendor Onboarding
                  </span>
                  {inviteToken && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-[#475569]">
                      Invite: {inviteToken}
                    </span>
                  )}
                </div>
                <h1 className="mt-1.5 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                  Self-KYC &amp; Credit Facility Application
                </h1>
                <p className="mt-1 max-w-2xl text-xs sm:text-sm text-[#475569]">
                  Complete statutory vendor registration (Stage 1) to auto-populate your
                  approval-gated credit facility request (Stage 2).
                </p>
              </div>
            </div>

            <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
              <div className="rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] px-3 py-2 text-left sm:text-right">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                  Reference ID
                </span>
                <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                  {referenceId || "KLPL-KYC-..."}
                </span>
              </div>

              {/* Autosave Draft Banner */}
              <div className="flex items-center gap-2 text-[11px] text-[#475569]">
                <CloudUpload className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>
                  {saveState === "saving"
                    ? "Syncing draft to Supabase..."
                    : lastSavedAt
                    ? `Draft autosaved at ${lastSavedAt}`
                    : "Local & cloud draft sync ready"}
                </span>
                <button
                  type="button"
                  onClick={syncDraftToServer}
                  className="font-semibold text-[#1D4ED8] hover:underline"
                >
                  Sync now
                </button>
              </div>
            </div>
          </div>
        </section>

        {submittedDossier ? (
          <div className="space-y-6">
            <div className="no-print rounded-xl border border-emerald-200 bg-emerald-50 p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#047857]" />
                  <div>
                    <h2 className="text-base font-bold text-[#0F172A]">
                      Application Submitted — Pending Credit Approval
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-[#475569]">
                      Your KYC dossier and Credit Application have been logged under{" "}
                      <span className="font-mono font-semibold text-[#0F172A]">
                        {submittedDossier.reference_id}
                      </span>{" "}
                      and routed to the KLPL Credit Desk for review.
                    </p>
                  </div>
                </div>
                <Link
                  href={`/track?ref=${encodeURIComponent(submittedDossier.reference_id)}&email=${encodeURIComponent(submittedDossier.kyc.email)}`}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors shrink-0"
                >
                  Track Application Status
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <PrintableDossierSheets dossier={submittedDossier} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Sticky Left-Rail Stepper (Desktop) */}
            <aside className="no-print hidden lg:col-span-3 lg:block">
              <nav
                aria-label="Onboarding stages"
                className="sticky top-20 rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-xs"
              >
                <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  Onboarding Stages
                </p>
                <ol className="mt-3 space-y-1.5">
                  {STAGES.map((s) => {
                    const isCurrent = stage === s.id;
                    const isDone = stage > s.id;
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (s.id < stage) setStage(s.id as 1 | 2 | 3);
                          }}
                          aria-current={isCurrent ? "step" : undefined}
                          disabled={s.id > stage}
                          className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                            isCurrent
                              ? "bg-[#EFF6FF] text-[#1D4ED8]"
                              : isDone
                              ? "text-[#0F172A] hover:bg-slate-50"
                              : "text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                              isCurrent
                                ? "bg-[#1D4ED8] text-white"
                                : isDone
                                ? "bg-emerald-100 text-[#047857]"
                                : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            {isDone ? <Check className="h-3 w-3" /> : `0${s.id}`}
                          </span>
                          <div>
                            <span className="block text-xs font-semibold">
                              {s.title}
                            </span>
                            <span className="block text-[11px] text-[#475569]">
                              {s.subtitle}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <div className="mt-5 border-t border-[#E4E7EC] pt-4 px-2">
                  <p className="text-[11px] font-semibold text-[#0F172A]">
                    Need to resume later?
                  </p>
                  <p className="mt-1 text-[11px] text-[#475569]">
                    Save your Reference ID{" "}
                    <span className="font-mono font-semibold text-[#0F172A]">
                      {referenceId}
                    </span>{" "}
                    and check progress on{" "}
                    <Link href="/track" className="text-[#1D4ED8] underline">
                      /track
                    </Link>
                    .
                  </p>
                </div>
              </nav>
            </aside>

            {/* Main Form Workspace */}
            <div className="lg:col-span-9 space-y-6">
              {Object.keys(fieldErrors).length > 0 && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-[#B91C1C]"
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Please resolve the highlighted fields before continuing:
                  </div>
                  <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
                    {Object.entries(fieldErrors).map(([k, msg]) => (
                      <li key={k}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* STAGE 1: VENDOR REGISTRATION (KYC) */}
              {stage === 1 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleStage1Next();
                  }}
                  noValidate
                  className="space-y-6"
                >
                  <h2
                    ref={stepHeadingRef}
                    tabIndex={-1}
                    className="text-lg font-bold tracking-tight text-[#0F172A] outline-none"
                  >
                    Stage 1 — Vendor Registration (Statutory KYC)
                  </h2>

                  {/* Section 01: Metadata */}
                  <SectionCard
                    index="01"
                    title="Entity Metadata & Service Classification"
                    description="Legal constitution and logistics service categories."
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <FormField
                        id="kyc-application_date"
                        label="Application Date"
                        required
                        error={fieldErrors.application_date}
                      >
                        <input
                          id="kyc-application_date"
                          type="date"
                          value={kyc.application_date}
                          onChange={(e) =>
                            setKyc({ ...kyc, application_date: e.target.value })
                          }
                          required
                          className={inputClass(Boolean(fieldErrors.application_date))}
                        />
                      </FormField>

                      <FormField
                        id="kyc-type_of_firm"
                        label="Type of Firm"
                        required
                        error={fieldErrors.type_of_firm}
                      >
                        <select
                          id="kyc-type_of_firm"
                          value={kyc.type_of_firm}
                          onChange={(e) =>
                            setKyc({ ...kyc, type_of_firm: e.target.value })
                          }
                          required
                          className={inputClass(Boolean(fieldErrors.type_of_firm))}
                        >
                          {FIRM_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </FormField>

                      <FormField
                        id="kyc-date_of_incorporation"
                        label="Date of Incorporation"
                        required
                        error={fieldErrors.date_of_incorporation}
                      >
                        <input
                          id="kyc-date_of_incorporation"
                          type="date"
                          value={kyc.date_of_incorporation}
                          onChange={(e) =>
                            setKyc({
                              ...kyc,
                              date_of_incorporation: e.target.value,
                            })
                          }
                          required
                          className={inputClass(
                            Boolean(fieldErrors.date_of_incorporation)
                          )}
                        />
                      </FormField>
                    </div>

                    <fieldset className="mt-4">
                      <legend className="text-xs font-semibold text-[#0F172A]">
                        Service Types <span className="text-[#B91C1C]">*</span>
                      </legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {SERVICE_TYPES.map((srv) => {
                          const checked = kyc.service_types.includes(srv);
                          return (
                            <label
                              key={srv}
                              className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                                checked
                                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                                  : "border-[#E4E7EC] bg-white text-[#475569] hover:bg-slate-50"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...kyc.service_types, srv]
                                    : kyc.service_types.filter((s) => s !== srv);
                                  setKyc({ ...kyc, service_types: next });
                                }}
                                className="accent-[#1D4ED8]"
                              />
                              {srv}
                            </label>
                          );
                        })}
                      </div>
                      {fieldErrors.service_types && (
                        <p className="mt-1 text-xs text-[#B91C1C]">
                          {fieldErrors.service_types}
                        </p>
                      )}
                    </fieldset>
                  </SectionCard>

                  {/* Section 02: Identity & Tax + Split-Pane Document Dropzones */}
                  <SectionCard
                    index="02"
                    title="Identity, Statutory Tax & Document Dropzone"
                    description="PAN, GSTIN, TAN, IEC and supporting statutory certificates."
                  >
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      <div className="lg:col-span-7 space-y-4">
                        <FormField
                          id="kyc-vendor_name"
                          label="Registered Legal Vendor Name"
                          required
                          error={fieldErrors.vendor_name}
                        >
                          <input
                            id="kyc-vendor_name"
                            type="text"
                            autoComplete="organization"
                            value={kyc.vendor_name}
                            onChange={(e) =>
                              setKyc({ ...kyc, vendor_name: e.target.value })
                            }
                            placeholder="e.g., Bharat Freight Carriers Pvt Ltd"
                            required
                            className={inputClass(Boolean(fieldErrors.vendor_name))}
                          />
                        </FormField>

                        <FormField
                          id="kyc-address"
                          label="Registered Office Address"
                          required
                          error={fieldErrors.address}
                        >
                          <textarea
                            id="kyc-address"
                            rows={3}
                            autoComplete="street-address"
                            value={kyc.address}
                            onChange={(e) =>
                              setKyc({ ...kyc, address: e.target.value })
                            }
                            placeholder="Full street address, city, state, PIN"
                            required
                            className={inputClass(Boolean(fieldErrors.address))}
                          />
                        </FormField>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            id="kyc-office_phone"
                            label="Office Phone"
                            required
                            error={fieldErrors.office_phone}
                          >
                            <input
                              id="kyc-office_phone"
                              type="tel"
                              autoComplete="tel"
                              value={kyc.office_phone}
                              onChange={(e) =>
                                setKyc({ ...kyc, office_phone: e.target.value })
                              }
                              placeholder="+91 22 4890 3100"
                              required
                              className={inputClass(
                                Boolean(fieldErrors.office_phone),
                                true
                              )}
                            />
                          </FormField>

                          <FormField
                            id="kyc-email"
                            label="Corporate Email"
                            required
                            error={fieldErrors.email}
                          >
                            <input
                              id="kyc-email"
                              type="email"
                              autoComplete="email"
                              value={kyc.email}
                              onChange={(e) =>
                                setKyc({ ...kyc, email: e.target.value })
                              }
                              placeholder="compliance@company.in"
                              required
                              className={inputClass(Boolean(fieldErrors.email))}
                            />
                          </FormField>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            id="kyc-pan_no"
                            label="PAN Number"
                            hint="10-character alphanumeric (e.g. AABCB8492K)"
                            required
                            error={fieldErrors.pan_no}
                          >
                            <input
                              id="kyc-pan_no"
                              type="text"
                              maxLength={10}
                              value={kyc.pan_no}
                              onChange={(e) =>
                                setKyc({
                                  ...kyc,
                                  pan_no: e.target.value.toUpperCase(),
                                })
                              }
                              placeholder="AABCB8492K"
                              required
                              className={inputClass(Boolean(fieldErrors.pan_no), true)}
                            />
                          </FormField>

                          <FormField
                            id="kyc-gst_no"
                            label="Primary GSTIN"
                            hint="15-character GSTIN (e.g. 27AABCB8492K1Z4)"
                            required
                            error={fieldErrors.gst_no}
                          >
                            <input
                              id="kyc-gst_no"
                              type="text"
                              maxLength={15}
                              value={kyc.gst_no}
                              onChange={(e) =>
                                setKyc({
                                  ...kyc,
                                  gst_no: e.target.value.toUpperCase(),
                                })
                              }
                              placeholder="27AABCB8492K1Z4"
                              required
                              className={inputClass(Boolean(fieldErrors.gst_no), true)}
                            />
                          </FormField>

                          <FormField
                            id="kyc-tan_no"
                            label="TAN Number"
                            error={fieldErrors.tan_no}
                          >
                            <input
                              id="kyc-tan_no"
                              type="text"
                              maxLength={10}
                              value={kyc.tan_no}
                              onChange={(e) =>
                                setKyc({
                                  ...kyc,
                                  tan_no: e.target.value.toUpperCase(),
                                })
                              }
                              placeholder="MUMB19283D"
                              className={inputClass(Boolean(fieldErrors.tan_no), true)}
                            />
                          </FormField>

                          <FormField
                            id="kyc-iec_no"
                            label="IEC Code (If applicable)"
                            error={fieldErrors.iec_no}
                          >
                            <input
                              id="kyc-iec_no"
                              type="text"
                              value={kyc.iec_no}
                              onChange={(e) =>
                                setKyc({
                                  ...kyc,
                                  iec_no: e.target.value.toUpperCase(),
                                })
                              }
                              placeholder="0316049281"
                              className={inputClass(false, true)}
                            />
                          </FormField>
                        </div>
                      </div>

                      {/* Split-Pane Attachment Dropzone with Live Thumbnails */}
                      <div className="lg:col-span-5 rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-4 flex flex-col justify-between">
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                            Statutory Attachments
                          </h3>
                          <p className="mt-0.5 text-[11px] text-[#475569]">
                            Upload GST Certificate, PAN Card, Cancelled Cheque, or Multi-GST Annexure (PDF/PNG/JPG).
                          </p>

                          <div className="mt-3 grid grid-cols-2 gap-2">
                            {(
                              [
                                ["gst_certificate", "GST Certificate"],
                                ["pan_card", "PAN Card"],
                                ["cancelled_cheque", "Cancelled Cheque"],
                                ["multi_gst", "Multi-GST Sheet"],
                              ] as const
                            ).map(([cat, label]) => (
                              <label
                                key={cat}
                                className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-2 py-3 text-center hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/40 transition-colors"
                              >
                                <UploadCloud
                                  className="h-4 w-4 text-[#1D4ED8]"
                                  aria-hidden="true"
                                />
                                <span className="mt-1 text-[11px] font-medium text-[#0F172A]">
                                  {label}
                                </span>
                                <input
                                  type="file"
                                  accept=".pdf,image/*"
                                  multiple
                                  onChange={(e) =>
                                    handleAttachmentUpload(cat, e.target.files)
                                  }
                                  className="visually-hidden"
                                />
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="mt-4 space-y-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                            Uploaded Files ({kyc.attachments?.length || 0})
                          </p>
                          {(kyc.attachments || []).length === 0 ? (
                            <p className="rounded border border-[#E4E7EC] bg-white p-3 text-center text-[11px] text-[#475569]">
                              No attachments uploaded yet.
                            </p>
                          ) : (
                            <ul className="space-y-1.5 max-h-56 overflow-y-auto">
                              {(kyc.attachments || []).map((att) => (
                                <li
                                  key={att.id}
                                  className="flex items-center justify-between gap-2 rounded-md border border-[#E4E7EC] bg-white p-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    {att.mimeType.startsWith("image/") &&
                                    att.url.startsWith("data:") ? (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img
                                        src={att.url}
                                        alt={att.name}
                                        className="h-8 w-8 rounded object-cover border border-[#E4E7EC] shrink-0"
                                      />
                                    ) : (
                                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#EFF6FF] text-[#1D4ED8]">
                                        <FileText className="h-4 w-4" />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-medium text-[#0F172A]">
                                        {att.name}
                                      </p>
                                      <p className="font-mono text-[10px] text-[#475569]">
                                        {att.category} · {Math.round(att.size / 1024)} KB
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={`Remove ${att.name}`}
                                    onClick={() =>
                                      setKyc((prev) => ({
                                        ...prev,
                                        attachments: prev.attachments.filter(
                                          (a) => a.id !== att.id
                                        ),
                                      }))
                                    }
                                    className="rounded p-1 text-[#475569] hover:bg-red-50 hover:text-[#B91C1C]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  </SectionCard>

                  {/* Section 03 & 04: Authorised Person & Finance Contact */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <SectionCard
                      index="03"
                      title="Authorised Person"
                      description="Primary signatory for KYC & Credit execution."
                    >
                      <div className="space-y-4">
                        <FormField
                          id="kyc-auth_name"
                          label="Full Name"
                          required
                          error={fieldErrors.auth_name}
                        >
                          <input
                            id="kyc-auth_name"
                            type="text"
                            value={kyc.auth_name}
                            onChange={(e) =>
                              setKyc({ ...kyc, auth_name: e.target.value })
                            }
                            required
                            className={inputClass(Boolean(fieldErrors.auth_name))}
                          />
                        </FormField>

                        <FormField
                          id="kyc-auth_designation"
                          label="Designation"
                          required
                          error={fieldErrors.auth_designation}
                        >
                          <input
                            id="kyc-auth_designation"
                            type="text"
                            value={kyc.auth_designation}
                            onChange={(e) =>
                              setKyc({
                                ...kyc,
                                auth_designation: e.target.value,
                              })
                            }
                            required
                            className={inputClass(
                              Boolean(fieldErrors.auth_designation)
                            )}
                          />
                        </FormField>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            id="kyc-auth_mobile"
                            label="Mobile Number"
                            required
                            error={fieldErrors.auth_mobile}
                          >
                            <input
                              id="kyc-auth_mobile"
                              type="tel"
                              value={kyc.auth_mobile}
                              onChange={(e) =>
                                setKyc({ ...kyc, auth_mobile: e.target.value })
                              }
                              required
                              className={inputClass(
                                Boolean(fieldErrors.auth_mobile),
                                true
                              )}
                            />
                          </FormField>

                          <FormField
                            id="kyc-auth_office_phone"
                            label="Office Direct"
                          >
                            <input
                              id="kyc-auth_office_phone"
                              type="tel"
                              value={kyc.auth_office_phone}
                              onChange={(e) =>
                                setKyc({
                                  ...kyc,
                                  auth_office_phone: e.target.value,
                                })
                              }
                              className={inputClass(false, true)}
                            />
                          </FormField>
                        </div>

                        <FormField
                          id="kyc-auth_email"
                          label="Authorised Email"
                          required
                          error={fieldErrors.auth_email}
                        >
                          <input
                            id="kyc-auth_email"
                            type="email"
                            value={kyc.auth_email}
                            onChange={(e) =>
                              setKyc({ ...kyc, auth_email: e.target.value })
                            }
                            required
                            className={inputClass(Boolean(fieldErrors.auth_email))}
                          />
                        </FormField>
                      </div>
                    </SectionCard>

                    <SectionCard
                      index="04"
                      title="Finance & Accounts Contact"
                      description="Point of contact for invoicing, TDS & reconciliation."
                    >
                      <div className="space-y-4">
                        <FormField
                          id="kyc-finance_name"
                          label="Finance Contact Name"
                          required
                          error={fieldErrors.finance_name}
                        >
                          <input
                            id="kyc-finance_name"
                            type="text"
                            value={kyc.finance_name}
                            onChange={(e) =>
                              setKyc({ ...kyc, finance_name: e.target.value })
                            }
                            required
                            className={inputClass(Boolean(fieldErrors.finance_name))}
                          />
                        </FormField>

                        <FormField
                          id="kyc-finance_phone"
                          label="Finance Phone"
                          required
                          error={fieldErrors.finance_phone}
                        >
                          <input
                            id="kyc-finance_phone"
                            type="tel"
                            value={kyc.finance_phone}
                            onChange={(e) =>
                              setKyc({ ...kyc, finance_phone: e.target.value })
                            }
                            required
                            className={inputClass(
                              Boolean(fieldErrors.finance_phone),
                              true
                            )}
                          />
                        </FormField>

                        <FormField
                          id="kyc-finance_email"
                          label="Finance Email"
                          required
                          error={fieldErrors.finance_email}
                        >
                          <input
                            id="kyc-finance_email"
                            type="email"
                            value={kyc.finance_email}
                            onChange={(e) =>
                              setKyc({ ...kyc, finance_email: e.target.value })
                            }
                            required
                            className={inputClass(Boolean(fieldErrors.finance_email))}
                          />
                        </FormField>
                      </div>
                    </SectionCard>
                  </div>

                  {/* Section 05: Bank Details */}
                  <SectionCard
                    index="05"
                    title="Bank Settlement Details"
                    description="Account details matching your cancelled cheque."
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <FormField
                        id="kyc-bank_branch_name"
                        label="Bank & Branch Name"
                        required
                        error={fieldErrors.bank_branch_name}
                        className="sm:col-span-2"
                      >
                        <input
                          id="kyc-bank_branch_name"
                          type="text"
                          value={kyc.bank_branch_name}
                          onChange={(e) =>
                            setKyc({ ...kyc, bank_branch_name: e.target.value })
                          }
                          required
                          className={inputClass(
                            Boolean(fieldErrors.bank_branch_name)
                          )}
                        />
                      </FormField>

                      <FormField
                        id="kyc-account_type"
                        label="Account Type"
                        required
                        error={fieldErrors.account_type}
                      >
                        <select
                          id="kyc-account_type"
                          value={kyc.account_type}
                          onChange={(e) =>
                            setKyc({ ...kyc, account_type: e.target.value })
                          }
                          required
                          className={inputClass(Boolean(fieldErrors.account_type))}
                        >
                          {ACCOUNT_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </FormField>

                      <FormField
                        id="kyc-bank_branch_address"
                        label="Bank Branch Address"
                        required
                        error={fieldErrors.bank_branch_address}
                        className="sm:col-span-3"
                      >
                        <input
                          id="kyc-bank_branch_address"
                          type="text"
                          value={kyc.bank_branch_address}
                          onChange={(e) =>
                            setKyc({
                              ...kyc,
                              bank_branch_address: e.target.value,
                            })
                          }
                          required
                          className={inputClass(
                            Boolean(fieldErrors.bank_branch_address)
                          )}
                        />
                      </FormField>

                      <FormField
                        id="kyc-account_number"
                        label="Account Number"
                        required
                        error={fieldErrors.account_number}
                      >
                        <input
                          id="kyc-account_number"
                          type="text"
                          inputMode="numeric"
                          value={kyc.account_number}
                          onChange={(e) =>
                            setKyc({ ...kyc, account_number: e.target.value })
                          }
                          required
                          className={inputClass(
                            Boolean(fieldErrors.account_number),
                            true
                          )}
                        />
                      </FormField>

                      <FormField
                        id="kyc-ifsc_code"
                        label="IFSC Code"
                        hint="11-char code (e.g. HDFC0000240)"
                        required
                        error={fieldErrors.ifsc_code}
                      >
                        <input
                          id="kyc-ifsc_code"
                          type="text"
                          maxLength={11}
                          value={kyc.ifsc_code}
                          onChange={(e) =>
                            setKyc({
                              ...kyc,
                              ifsc_code: e.target.value.toUpperCase(),
                            })
                          }
                          required
                          className={inputClass(Boolean(fieldErrors.ifsc_code), true)}
                        />
                      </FormField>

                      <div className="grid grid-cols-2 gap-3">
                        <FormField id="kyc-micr_code" label="MICR Code">
                          <input
                            id="kyc-micr_code"
                            type="text"
                            value={kyc.micr_code}
                            onChange={(e) =>
                              setKyc({ ...kyc, micr_code: e.target.value })
                            }
                            className={inputClass(false, true)}
                          />
                        </FormField>

                        <FormField id="kyc-swift_code" label="SWIFT Code">
                          <input
                            id="kyc-swift_code"
                            type="text"
                            value={kyc.swift_code}
                            onChange={(e) =>
                              setKyc({
                                ...kyc,
                                swift_code: e.target.value.toUpperCase(),
                              })
                            }
                            className={inputClass(false, true)}
                          />
                        </FormField>
                      </div>
                    </div>
                  </SectionCard>

                  {/* Section 06: Locked Internal KLPL Block */}
                  <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-slate-50 p-5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#475569]">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        06 · Internal KLPL Signatory Block (Locked)
                      </span>
                      <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                        KLPL STAFF ONLY
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#475569]">
                      Fields <code className="font-mono">klpl_auth_name</code>,{" "}
                      <code className="font-mono">klpl_auth_designation</code>, and{" "}
                      <code className="font-mono">klpl_auth_signature_url</code> are
                      populated exclusively by KLPL Credit Approvers during `/admin` review.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-800 transition-colors"
                    >
                      Continue to Stage 2: Credit Application
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              )}

              {/* STAGE 2: CREDIT APPLICATION */}
              {stage === 2 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleStage2Next();
                  }}
                  noValidate
                  className="space-y-6"
                >
                  <h2
                    ref={stepHeadingRef}
                    tabIndex={-1}
                    className="text-lg font-bold tracking-tight text-[#0F172A] outline-none"
                  >
                    Stage 2 — Credit Application (Auto-Filled &amp; Approval-Gated)
                  </h2>

                  {/* Section 01: Auto-Filled from Stage 1 */}
                  <SectionCard
                    index="01"
                    title="Auto-Filled Vendor Particulars (From Stage 1)"
                    description="Pre-populated from your KYC registration. Edits are flagged with an audit diff for KLPL reviewers."
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <AutoFillField
                        id="credit-vendor_name"
                        label="Vendor Name"
                        value={credit.vendor_name}
                        original={autoFillSnapshot.vendor_name}
                        override={autoFillOverrides.vendor_name}
                        error={fieldErrors.vendor_name}
                        onChange={(v) => setCredit({ ...credit, vendor_name: v })}
                      />
                      <AutoFillField
                        id="credit-gst_pan_summary"
                        label="GST & PAN Summary"
                        value={credit.gst_pan_summary}
                        original={autoFillSnapshot.gst_pan_summary}
                        override={autoFillOverrides.gst_pan_summary}
                        error={fieldErrors.gst_pan_summary}
                        mono
                        onChange={(v) =>
                          setCredit({ ...credit, gst_pan_summary: v })
                        }
                      />
                      <AutoFillField
                        id="credit-office_factory_address"
                        label="Office / Factory Address"
                        value={credit.office_factory_address}
                        original={autoFillSnapshot.office_factory_address}
                        override={autoFillOverrides.office_factory_address}
                        error={fieldErrors.office_factory_address}
                        onChange={(v) =>
                          setCredit({ ...credit, office_factory_address: v })
                        }
                      />
                      <div className="space-y-4">
                        <AutoFillField
                          id="credit-contact_numbers"
                          label="Contact Numbers"
                          value={credit.contact_numbers}
                          original={autoFillSnapshot.contact_numbers}
                          override={autoFillOverrides.contact_numbers}
                          error={fieldErrors.contact_numbers}
                          mono
                          onChange={(v) =>
                            setCredit({ ...credit, contact_numbers: v })
                          }
                        />
                        <AutoFillField
                          id="credit-email"
                          label="Corporate Email"
                          value={credit.email}
                          original={autoFillSnapshot.email}
                          override={autoFillOverrides.email}
                          error={fieldErrors.email}
                          onChange={(v) => setCredit({ ...credit, email: v })}
                        />
                      </div>
                    </div>
                  </SectionCard>

                  {/* Section 02: Commercial & Key Contacts */}
                  <SectionCard
                    index="02"
                    title="Commercial Profile & Key Contacts"
                    description="Business nature, operational scope, and requested credit facility."
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <FormField id="credit-website" label="Company Website">
                        <input
                          id="credit-website"
                          type="url"
                          value={credit.website}
                          onChange={(e) =>
                            setCredit({ ...credit, website: e.target.value })
                          }
                          placeholder="https://www.company.in"
                          className={inputClass(false)}
                        />
                      </FormField>

                      <FormField
                        id="credit-sales_person"
                        label="KLPL Sales Person / Owner"
                        required
                        error={fieldErrors.sales_person}
                      >
                        <input
                          id="credit-sales_person"
                          type="text"
                          value={credit.sales_person}
                          onChange={(e) =>
                            setCredit({ ...credit, sales_person: e.target.value })
                          }
                          placeholder="e.g., Vikramaditya Nair"
                          required
                          className={inputClass(Boolean(fieldErrors.sales_person))}
                        />
                      </FormField>

                      <fieldset>
                        <legend className="text-xs font-semibold text-[#0F172A]">
                          Nature of Business <span className="text-[#B91C1C]">*</span>
                        </legend>
                        <div className="mt-2 flex gap-2">
                          {NATURE_OF_BUSINESS_OPTIONS.map((opt) => (
                            <label
                              key={opt}
                              className={`flex-1 cursor-pointer rounded-md border px-2.5 py-2 text-center text-xs font-medium transition-colors ${
                                credit.nature_of_business === opt
                                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                                  : "border-[#E4E7EC] bg-white text-[#475569]"
                              }`}
                            >
                              <input
                                type="radio"
                                name="nature_of_business"
                                value={opt}
                                checked={credit.nature_of_business === opt}
                                onChange={() =>
                                  setCredit({ ...credit, nature_of_business: opt })
                                }
                                className="visually-hidden"
                              />
                              {opt}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField
                        id="credit-key_contact_1_name"
                        label="Key Contact 1 — Name"
                        required
                        error={fieldErrors.key_contact_1_name}
                      >
                        <input
                          id="credit-key_contact_1_name"
                          type="text"
                          value={credit.key_contact_1_name}
                          onChange={(e) =>
                            setCredit({
                              ...credit,
                              key_contact_1_name: e.target.value,
                            })
                          }
                          required
                          className={inputClass(
                            Boolean(fieldErrors.key_contact_1_name)
                          )}
                        />
                      </FormField>

                      <FormField
                        id="credit-key_contact_1_designation"
                        label="Key Contact 1 — Designation"
                        required
                        error={fieldErrors.key_contact_1_designation}
                      >
                        <input
                          id="credit-key_contact_1_designation"
                          type="text"
                          value={credit.key_contact_1_designation}
                          onChange={(e) =>
                            setCredit({
                              ...credit,
                              key_contact_1_designation: e.target.value,
                            })
                          }
                          required
                          className={inputClass(
                            Boolean(fieldErrors.key_contact_1_designation)
                          )}
                        />
                      </FormField>

                      <FormField
                        id="credit-key_contact_2_name"
                        label="Key Contact 2 — Name"
                      >
                        <input
                          id="credit-key_contact_2_name"
                          type="text"
                          value={credit.key_contact_2_name}
                          onChange={(e) =>
                            setCredit({
                              ...credit,
                              key_contact_2_name: e.target.value,
                            })
                          }
                          className={inputClass(false)}
                        />
                      </FormField>

                      <FormField
                        id="credit-key_contact_2_designation"
                        label="Key Contact 2 — Designation"
                      >
                        <input
                          id="credit-key_contact_2_designation"
                          type="text"
                          value={credit.key_contact_2_designation}
                          onChange={(e) =>
                            setCredit({
                              ...credit,
                              key_contact_2_designation: e.target.value,
                            })
                          }
                          className={inputClass(false)}
                        />
                      </FormField>
                    </div>

                    <fieldset className="mt-4">
                      <legend className="text-xs font-semibold text-[#0F172A]">
                        Scope of Work <span className="text-[#B91C1C]">*</span>
                      </legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {SCOPE_OF_WORK_OPTIONS.map((scope) => {
                          const checked = credit.scope_of_work.includes(scope);
                          return (
                            <label
                              key={scope}
                              className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                                checked
                                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                                  : "border-[#E4E7EC] bg-white text-[#475569] hover:bg-slate-50"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...credit.scope_of_work, scope]
                                    : credit.scope_of_work.filter(
                                        (s) => s !== scope
                                      );
                                  setCredit({ ...credit, scope_of_work: next });
                                }}
                                className="accent-[#1D4ED8]"
                              />
                              {scope}
                            </label>
                          );
                        })}
                      </div>
                      {fieldErrors.scope_of_work && (
                        <p className="mt-1 text-xs text-[#B91C1C]">
                          {fieldErrors.scope_of_work}
                        </p>
                      )}
                    </fieldset>

                    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-4">
                      <FormField
                        id="credit-monthly_volume_approx"
                        label="Monthly Volume (Approx)"
                        required
                        error={fieldErrors.monthly_volume_approx}
                      >
                        <input
                          id="credit-monthly_volume_approx"
                          type="text"
                          value={credit.monthly_volume_approx}
                          onChange={(e) =>
                            setCredit({
                              ...credit,
                              monthly_volume_approx: e.target.value,
                            })
                          }
                          placeholder="e.g., 120 TEUs"
                          required
                          className={inputClass(
                            Boolean(fieldErrors.monthly_volume_approx)
                          )}
                        />
                      </FormField>

                      <FormField
                        id="credit-monthly_billing_approx"
                        label="Monthly Billing (INR)"
                        required
                        error={fieldErrors.monthly_billing_approx}
                      >
                        <input
                          id="credit-monthly_billing_approx"
                          type="number"
                          min={1000}
                          value={credit.monthly_billing_approx || ""}
                          onChange={(e) =>
                            setCredit({
                              ...credit,
                              monthly_billing_approx: Number(e.target.value),
                            })
                          }
                          required
                          className={inputClass(
                            Boolean(fieldErrors.monthly_billing_approx),
                            true
                          )}
                        />
                      </FormField>

                      <FormField
                        id="credit-requested_credit_period_days"
                        label="Credit Period (Days)"
                        required
                        error={fieldErrors.requested_credit_period_days}
                      >
                        <input
                          id="credit-requested_credit_period_days"
                          type="number"
                          min={1}
                          max={180}
                          value={credit.requested_credit_period_days || ""}
                          onChange={(e) =>
                            setCredit({
                              ...credit,
                              requested_credit_period_days: Number(e.target.value),
                            })
                          }
                          required
                          className={inputClass(
                            Boolean(fieldErrors.requested_credit_period_days),
                            true
                          )}
                        />
                      </FormField>

                      <FormField
                        id="credit-requested_credit_limit_inr"
                        label="Requested Limit (INR)"
                        hint={formatInr(credit.requested_credit_limit_inr)}
                        required
                        error={fieldErrors.requested_credit_limit_inr}
                      >
                        <input
                          id="credit-requested_credit_limit_inr"
                          type="number"
                          min={10000}
                          step={10000}
                          value={credit.requested_credit_limit_inr || ""}
                          onChange={(e) =>
                            setCredit({
                              ...credit,
                              requested_credit_limit_inr: Number(e.target.value),
                            })
                          }
                          required
                          className={inputClass(
                            Boolean(fieldErrors.requested_credit_limit_inr),
                            true
                          )}
                        />
                      </FormField>
                    </div>
                  </SectionCard>

                  {/* Section 03: Terms & Execution */}
                  <SectionCard
                    index="03"
                    title="Standard Terms & Vendor Execution"
                    description="Mandatory acceptance of KLPL terms and authorised stamp/signature."
                  >
                    <div className="space-y-5">
                      <div className="rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-4">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            id="credit-terms_accepted"
                            type="checkbox"
                            checked={Boolean(credit.terms_accepted)}
                            onChange={(e) =>
                              setCredit({
                                ...credit,
                                terms_accepted: e.target.checked as true,
                              })
                            }
                            className="mt-0.5 h-4 w-4 accent-[#1D4ED8]"
                          />
                          <span className="text-xs leading-relaxed text-[#0F172A]">
                            I/We confirm that all statutory KYC details and commercial
                            declarations are accurate, and accept the{" "}
                            <a
                              href={KLPL_TERMS_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] underline"
                            >
                              KLPL Standard Terms &amp; Conditions (PDF)
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                            .
                          </span>
                        </label>
                        {fieldErrors.terms_accepted && (
                          <p className="mt-1.5 text-xs text-[#B91C1C]">
                            {fieldErrors.terms_accepted}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <FormField
                          id="credit-vendor_signatory_name"
                          label="Authorised Signatory Name"
                          required
                          error={fieldErrors.vendor_signatory_name}
                        >
                          <input
                            id="credit-vendor_signatory_name"
                            type="text"
                            value={credit.vendor_signatory_name}
                            onChange={(e) =>
                              setCredit({
                                ...credit,
                                vendor_signatory_name: e.target.value,
                              })
                            }
                            required
                            className={inputClass(
                              Boolean(fieldErrors.vendor_signatory_name)
                            )}
                          />
                        </FormField>
                      </div>

                      <div>
                        <SignatureStampPad
                          value={credit.vendor_stamp_signature_url}
                          onChange={(url) =>
                            setCredit({
                              ...credit,
                              vendor_stamp_signature_url: url,
                            })
                          }
                        />
                        {fieldErrors.vendor_stamp_signature_url && (
                          <p className="mt-1.5 text-xs text-[#B91C1C]">
                            {fieldErrors.vendor_stamp_signature_url}
                          </p>
                        )}
                      </div>
                    </div>
                  </SectionCard>

                  {/* Approval Gate Notice */}
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-[#B45309]">
                    <p className="font-semibold">
                      Approval-Gated Credit Facility
                    </p>
                    <p className="mt-0.5 text-[#475569]">
                      Submitting sets status to{" "}
                      <code className="font-mono font-semibold text-[#0F172A]">
                        pending_credit_approval
                      </code>
                      . Final approved credit limit and credit period can only be
                      sanctioned by a KLPL <code className="font-mono">credit_approver</code> or{" "}
                      <code className="font-mono">finance_admin</code>.
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setStage(1)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Back to Stage 1
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-800"
                    >
                      Continue to Stage 3: Review &amp; Submit
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              )}

              {/* STAGE 3: REVIEW & SUBMIT */}
              {stage === 3 && (
                <div className="space-y-6">
                  <div className="no-print flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2
                        ref={stepHeadingRef}
                        tabIndex={-1}
                        className="text-lg font-bold tracking-tight text-[#0F172A] outline-none"
                      >
                        Stage 3 — Final Review, Print Preview &amp; Submit
                      </h2>
                      <p className="text-xs text-[#475569]">
                        Verify both deterministic KLPL sheets below before final submission.
                      </p>
                    </div>
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-[#B91C1C]"
                    >
                      {submitError}
                    </div>
                  )}

                  <PrintableDossierSheets dossier={previewDossier} />

                  <div className="no-print flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-white p-4 shadow-xs">
                    <button
                      type="button"
                      onClick={() => setStage(2)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Back to Stage 2
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleFinalSubmit}
                      className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-6 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-800 disabled:opacity-60 transition-colors"
                    >
                      {submitting
                        ? "Submitting Application..."
                        : "Submit KYC & Credit Application"}
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function SectionCard({
  index,
  title,
  description,
  children,
}: {
  index: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs">
      <div className="mb-5 flex items-start gap-3 border-b border-[#E4E7EC] pb-4">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#EFF6FF] font-mono text-xs font-bold text-[#1D4ED8]">
          {index}
        </span>
        <div>
          <h3 className="text-sm font-bold tracking-tight text-[#0F172A]">
            {title}
          </h3>
          <p className="text-xs text-[#475569]">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function FormField({
  id,
  label,
  hint,
  required,
  error,
  className = "",
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-xs font-semibold text-[#0F172A]">
        {label} {required && <span className="text-[#B91C1C]">*</span>}
      </label>
      {hint && <span className="text-[11px] text-[#475569]">{hint}</span>}
      {children}
      {error && <span className="text-[11px] font-medium text-[#B91C1C]">{error}</span>}
    </div>
  );
}

function AutoFillField({
  id,
  label,
  value,
  original,
  override,
  error,
  mono = false,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  original: string;
  override?: { original: string; current: string };
  error?: string;
  mono?: boolean;
  onChange: (val: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-[#0F172A]">
          {label} <span className="text-[#B91C1C]">*</span>
        </label>
        {override ? (
          <span
            title={`Stage 1 value: ${original}`}
            className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B45309]"
          >
            OVERRIDDEN FROM KYC
          </span>
        ) : (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-[#475569]">
            AUTO-FILLED
          </span>
        )}
      </div>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        className={`${inputClass(Boolean(error), mono)} ${
          override ? "border-amber-400 bg-amber-50/30" : ""
        }`}
      />
      {override && (
        <span className="text-[11px] text-[#B45309]">
          Stage 1 original: <span className="font-mono">{override.original}</span>
        </span>
      )}
      {error && <span className="text-[11px] font-medium text-[#B91C1C]">{error}</span>}
    </div>
  );
}

function inputClass(hasError: boolean, mono = false): string {
  return `w-full rounded-md border px-3 py-2 text-sm text-[#0F172A] bg-white transition-colors placeholder:text-slate-400 ${
    mono ? "font-mono tabular-nums" : ""
  } ${
    hasError
      ? "border-[#B91C1C] bg-red-50/30"
      : "border-[#E4E7EC] hover:border-slate-300"
  }`;
}

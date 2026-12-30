"use client";

import type { DossierRecord } from "@/lib/demo-data";
import { formatInr } from "@/lib/schemas/kyc-credit";
import { StatusBadge } from "@/components/StatusBadge";
import { LogisticsCube3D } from "@/components/LogisticsCube3D";
import { Printer, CheckCircle2, Lock } from "lucide-react";

interface PrintableDossierSheetsProps {
  dossier: DossierRecord;
  showPrintButton?: boolean;
}

export function PrintableDossierSheets({
  dossier,
  showPrintButton = true,
}: PrintableDossierSheetsProps) {
  const { kyc, credit } = dossier;
  const isApproved = dossier.status === "approved";

  return (
    <div className="space-y-6">
      {showPrintButton && (
        <div className="no-print flex items-center justify-between rounded-lg border border-[#E4E7EC] bg-white px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
              Print / PDF-Ready Dossier
            </p>
            <p className="text-xs text-[#475569]">
              Deterministic A4 layout for KLPL Vendor Registration &amp; Credit Application
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / Save as PDF
          </button>
        </div>
      )}

      {/* SHEET 1: VENDOR REGISTRATION FORM (KYC) */}
      <section className="print-sheet rounded-xl border border-[#E4E7EC] bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E7EC] pb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#1D4ED8]">
              Kangaroo Logistics Pvt Ltd (KLPL)
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-[#0F172A]">
              Sheet 01 — Vendor Registration &amp; Statutory KYC
            </h2>
          </div>
          <div className="text-right">
            <p className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
              {dossier.reference_id}
            </p>
            <div className="mt-1">
              <StatusBadge status={dossier.status} />
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
          <FieldCell label="Application Date" value={kyc.application_date} mono />
          <FieldCell label="Type of Firm" value={kyc.type_of_firm} />
          <FieldCell label="Date of Incorporation" value={kyc.date_of_incorporation} mono />
          <FieldCell label="Service Types" value={(kyc.service_types || []).join(", ")} />
        </div>

        <div className="mt-6 border-t border-[#E4E7EC] pt-4">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
            Identity &amp; Statutory Tax Registration
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <FieldCell label="Registered Legal Name" value={kyc.vendor_name} className="sm:col-span-2" />
            <FieldCell label="Corporate Email" value={kyc.email} />
            <FieldCell label="Registered Address" value={kyc.address} className="sm:col-span-2" />
            <FieldCell label="Office Phone" value={kyc.office_phone} mono />
            <FieldCell label="PAN Number" value={kyc.pan_no} mono />
            <FieldCell label="GSTIN" value={kyc.gst_no} mono />
            <FieldCell label="TAN / IEC" value={`${kyc.tan_no || "—"} / ${kyc.iec_no || "—"}`} mono />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#E4E7EC] pt-4 sm:grid-cols-2">
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              Authorised Signatory
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 text-xs">
              <FieldCell label="Name & Designation" value={`${kyc.auth_name} (${kyc.auth_designation})`} />
              <FieldCell label="Mobile / Office" value={`${kyc.auth_mobile} / ${kyc.auth_office_phone || "—"}`} mono />
              <FieldCell label="Email" value={kyc.auth_email} />
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              Finance &amp; Accounts Contact
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 text-xs">
              <FieldCell label="Contact Name" value={kyc.finance_name} />
              <FieldCell label="Phone" value={kyc.finance_phone} mono />
              <FieldCell label="Finance Email" value={kyc.finance_email} />
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-[#E4E7EC] pt-4">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
            Bank Settlement Particulars
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <FieldCell label="Bank & Branch" value={kyc.bank_branch_name} />
            <FieldCell label="Account Type" value={kyc.account_type} />
            <FieldCell label="Account Number" value={kyc.account_number} mono />
            <FieldCell label="Branch Address" value={kyc.bank_branch_address} className="sm:col-span-2" />
            <FieldCell
              label="IFSC / MICR / SWIFT"
              value={`${kyc.ifsc_code} · ${kyc.micr_code || "—"} · ${kyc.swift_code || "—"}`}
              mono
            />
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-dashed border-[#CBD5E1] bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Internal KLPL Verification Block
            </span>
            <span className="font-mono text-[11px] text-[#475569]">
              {isApproved ? "VERIFIED & SIGNED" : "LOCKED ON PUBLIC FORM"}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <FieldCell label="KLPL Authorised Name" value={kyc.klpl_auth_name || "Pending Review"} />
            <FieldCell label="Designation" value={kyc.klpl_auth_designation || "—"} />
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wider text-[#475569]">
                KLPL Signatory Stamp
              </p>
              {kyc.klpl_auth_signature_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={kyc.klpl_auth_signature_url}
                  alt="KLPL Authorised Signature"
                  className="mt-1 h-10 object-contain"
                />
              ) : (
                <p className="mt-1 font-mono text-xs text-slate-400">Pending sign-off</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SHEET 2: CREDIT APPLICATION & APPROVAL CERTIFICATE */}
      <section className="print-sheet print-page-break rounded-xl border border-[#E4E7EC] bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E7EC] pb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#1D4ED8]">
              Kangaroo Logistics Pvt Ltd (KLPL)
            </p>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-[#0F172A]">
              Sheet 02 — Credit Application &amp; Facility Approval
            </h2>
          </div>
          {isApproved && (
            <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
              <div className="no-print">
                <LogisticsCube3D variant="certificate" />
              </div>
              <div>
                <p className="inline-flex items-center gap-1 text-xs font-bold text-[#047857]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  CREDIT FACILITY APPROVED
                </p>
                <p className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                  {formatInr(credit.approved_credit_limit_inr)} ·{" "}
                  {credit.approved_credit_period_days} Days
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <FieldCell label="Applicant Vendor Name" value={credit.vendor_name} />
          <FieldCell label="GST & PAN Summary" value={credit.gst_pan_summary} mono />
          <FieldCell label="Office / Factory Address" value={credit.office_factory_address} />
          <FieldCell label="Contact Numbers & Email" value={`${credit.contact_numbers} · ${credit.email}`} />
        </div>

        <div className="mt-6 border-t border-[#E4E7EC] pt-4">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
            Commercial Profile &amp; Credit Request
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
            <FieldCell label="Nature of Business" value={credit.nature_of_business} />
            <FieldCell label="Monthly Volume (Approx)" value={credit.monthly_volume_approx} />
            <FieldCell
              label="Monthly Billing (Approx)"
              value={formatInr(credit.monthly_billing_approx)}
              mono
            />
            <FieldCell label="KLPL Sales Person" value={credit.sales_person} />
            <FieldCell
              label="Requested Credit Limit"
              value={formatInr(credit.requested_credit_limit_inr)}
              mono
            />
            <FieldCell
              label="Requested Credit Period"
              value={`${credit.requested_credit_period_days} Days`}
              mono
            />
            <FieldCell
              label="Scope of Work"
              value={(credit.scope_of_work || []).join(", ")}
              className="col-span-2"
            />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#E4E7EC] pt-4 sm:grid-cols-2">
          <div className="rounded-lg border border-[#E4E7EC] p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">
              Vendor Execution &amp; Stamp
            </p>
            {credit.vendor_stamp_signature_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={credit.vendor_stamp_signature_url}
                alt="Vendor Stamp and Signature"
                className="mt-2 h-16 max-w-full object-contain"
              />
            ) : (
              <p className="mt-2 text-xs text-slate-400">No signature uploaded</p>
            )}
            <p className="mt-2 text-xs font-semibold text-[#0F172A]">
              {credit.vendor_signatory_name || "—"}
            </p>
            <p className="text-[11px] text-[#475569]">
              KLPL Standard Terms &amp; Conditions:{" "}
              {credit.terms_accepted ? "Accepted" : "Pending"}
            </p>
          </div>

          <div
            className={`rounded-lg border p-4 ${
              isApproved
                ? "border-emerald-200 bg-emerald-50/40"
                : "border-[#E4E7EC] bg-slate-50"
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">
              KLPL Credit Committee Decision
            </p>
            <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
              <FieldCell
                label="Approved Limit"
                value={formatInr(credit.approved_credit_limit_inr)}
                mono
              />
              <FieldCell
                label="Approved Period"
                value={
                  credit.approved_credit_period_days
                    ? `${credit.approved_credit_period_days} Days`
                    : "—"
                }
                mono
              />
              <FieldCell
                label="Accepted By (KLPL)"
                value={credit.klpl_accepted_by_name || "Pending Approval"}
              />
              <FieldCell
                label="Approval Timestamp"
                value={
                  credit.klpl_accepted_at
                    ? new Date(credit.klpl_accepted_at).toLocaleString("en-IN")
                    : "—"
                }
                mono
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function FieldCell({
  label,
  value,
  mono = false,
  className = "",
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-[10px] font-medium uppercase tracking-wider text-[#475569]">
        {label}
      </p>
      <p
        className={`mt-0.5 text-xs font-medium text-[#0F172A] break-words ${
          mono ? "font-mono tabular-nums" : ""
        }`}
      >
        {value && value.trim() ? value : "—"}
      </p>
    </div>
  );
}

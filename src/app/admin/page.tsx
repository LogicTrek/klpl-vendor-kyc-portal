"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Printer,
  X,
  ShieldAlert,
} from "lucide-react";
import { KlplHeader } from "@/components/KlplHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { SignatureStampPad } from "@/components/SignatureStampPad";
import { PrintableDossierSheets } from "@/components/PrintableDossierSheets";
import { formatInr, type ApplicationStatus } from "@/lib/schemas/kyc-credit";
import type { DossierRecord } from "@/lib/demo-data";
import type { ReviewerRole } from "@/app/login/page";

interface ReviewerSession {
  email: string;
  name: string;
  designation: string;
  role: ReviewerRole;
}

const DEFAULT_REVIEWER: ReviewerSession = {
  email: "sanjay.deshmukh@kangaroologistics.co.in",
  name: "Sanjay Deshmukh",
  designation: "VP - Finance & Risk",
  role: "credit_approver",
};

export default function AdminPage() {
  const [reviewer, setReviewer] = useState<ReviewerSession>(DEFAULT_REVIEWER);
  const [dossiers, setDossiers] = useState<DossierRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">(
    "all"
  );
  const [selected, setSelected] = useState<DossierRecord | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Approval / Decision Form State
  const [approvedLimit, setApprovedLimit] = useState<number>(0);
  const [approvedPeriod, setApprovedPeriod] = useState<number>(30);
  const [decisionNotes, setDecisionNotes] = useState("");
  const [klplSignature, setKlplSignature] = useState("");
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  const printDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("klpl_reviewer_session");
      if (raw) {
        setReviewer(JSON.parse(raw));
      }
    } catch {
      // fallback to default reviewer
    }
    fetchDossiers();
  }, []);

  const fetchDossiers = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dossiers");
      const json = await res.json();
      if (res.ok && Array.isArray(json.dossiers)) {
        setDossiers(json.dossiers);
      }
    } finally {
      setLoading(false);
    }
  };

  const openInspector = (d: DossierRecord) => {
    setSelected(d);
    setApprovedLimit(
      d.credit.approved_credit_limit_inr ?? d.credit.requested_credit_limit_inr
    );
    setApprovedPeriod(
      d.credit.approved_credit_period_days ??
        d.credit.requested_credit_period_days
    );
    setDecisionNotes("");
    setKlplSignature(d.kyc.klpl_auth_signature_url || "");
    setFeedback("");
  };

  const filtered = useMemo(() => {
    return dossiers.filter((d) => {
      const matchesStatus =
        statusFilter === "all" || d.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        d.reference_id.toLowerCase().includes(q) ||
        d.kyc.vendor_name.toLowerCase().includes(q) ||
        d.kyc.gst_no.toLowerCase().includes(q) ||
        d.kyc.pan_no.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [dossiers, statusFilter, searchQuery]);

  const handleDecision = async (
    decision: "approved" | "rejected" | "changes_requested"
  ) => {
    if (!selected) return;
    if (reviewer.role === "viewer") {
      setFeedback("Viewers have read-only access and cannot submit decisions.");
      return;
    }
    if (!decisionNotes.trim()) {
      setFeedback("Please enter decision notes or revision instructions.");
      return;
    }

    setDecisionLoading(true);
    setFeedback("");
    try {
      const res = await fetch(
        `/api/dossiers/${encodeURIComponent(selected.reference_id)}/decision`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            actorEmail: reviewer.email,
            actorName: reviewer.name,
            actorDesignation: reviewer.designation,
            actorRole: reviewer.role,
            approvedCreditLimitInr: approvedLimit,
            approvedCreditPeriodDays: approvedPeriod,
            notes: decisionNotes,
            klplAuthSignatureUrl: klplSignature,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error || "Decision failed.");
      } else {
        setSelected(json.dossier);
        setDossiers((prev) =>
          prev.map((item) =>
            item.reference_id === json.dossier.reference_id
              ? json.dossier
              : item
          )
        );
        setFeedback(
          `Dossier updated to ${decision.replace(/_/g, " ").toUpperCase()}.`
        );
      }
    } finally {
      setDecisionLoading(false);
    }
  };

  const openPrintPreview = () => {
    setShowPrintModal(true);
    setTimeout(() => {
      printDialogRef.current?.showModal();
    }, 0);
  };

  const closePrintPreview = () => {
    printDialogRef.current?.close();
    setShowPrintModal(false);
  };

  const canApprove =
    reviewer.role === "credit_approver" || reviewer.role === "finance_admin";

  return (
    <div className="min-h-screen flex flex-col bg-transparent">
      <KlplHeader
        rightSlot={
          <div className="hidden sm:flex items-center gap-2 rounded-md border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1 text-xs">
            <span className="font-semibold text-[#0F172A]">{reviewer.name}</span>
            <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8]">
              {reviewer.role}
            </span>
          </div>
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Top Metrics & Filter Bar */}
        <section className="no-print flex flex-col gap-4 rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
              KLPL Credit &amp; Risk Desk
            </span>
            <h1 className="mt-1.5 text-xl font-bold tracking-tight text-[#0F172A]">
              Vendor KYC &amp; Credit Approval Queue
            </h1>
          </div>

          <search className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#475569]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search vendor dossiers"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Ref ID, Vendor, GST, PAN..."
                className="w-64 rounded-md border border-[#E4E7EC] py-2 pl-8 pr-3 text-xs text-[#0F172A]"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as ApplicationStatus | "all")
              }
              className="rounded-md border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
            >
              <option value="all">All Statuses ({dossiers.length})</option>
              <option value="pending_credit_approval">Pending Credit Approval</option>
              <option value="changes_requested">Changes Requested</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="draft">Draft</option>
            </select>
          </search>
        </section>

        {/* Responsive Queue Table */}
        <section className="no-print rounded-xl border border-[#E4E7EC] bg-white shadow-xs overflow-hidden">
          <div
            tabIndex={0}
            role="region"
            aria-label="Vendor Credit Approval Queue"
            className="overflow-x-auto"
          >
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <tr>
                  <th className="px-4 py-3">Reference ID</th>
                  <th className="px-4 py-3">Vendor &amp; Tax</th>
                  <th className="px-4 py-3">Requested Limit</th>
                  <th className="px-4 py-3">Approved Limit</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-[#475569]"
                    >
                      Loading vendor dossiers...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-[#475569]"
                    >
                      No dossiers match your current filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((d) => (
                    <tr
                      key={d.reference_id}
                      onClick={() => openInspector(d)}
                      className={`cursor-pointer transition-colors hover:bg-slate-50 ${
                        selected?.reference_id === d.reference_id
                          ? "bg-[#EFF6FF]/50"
                          : ""
                      }`}
                    >
                      <th className="px-4 py-3.5 font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {d.reference_id}
                      </th>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0F172A]">
                          {d.kyc.vendor_name}
                        </p>
                        <p className="font-mono text-[11px] text-[#475569]">
                          GST: {d.kyc.gst_no} · PAN: {d.kyc.pan_no}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatInr(d.credit.requested_credit_limit_inr)}
                        <span className="block text-[10px] text-[#475569]">
                          {d.credit.requested_credit_period_days} Days
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono font-medium text-[#047857] tabular-nums whitespace-nowrap">
                        {formatInr(d.credit.approved_credit_limit_inr)}
                        {d.credit.approved_credit_period_days && (
                          <span className="block text-[10px] text-[#475569]">
                            {d.credit.approved_credit_period_days} Days
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge status={d.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openInspector(d);
                          }}
                          className="rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] hover:border-[#1D4ED8]"
                        >
                          Inspect Dossier
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Split Dossier Inspector */}
        {selected && (
          <section className="no-print rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xs space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E7EC] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-sm font-bold text-[#1D4ED8] tabular-nums">
                    {selected.reference_id}
                  </span>
                  <StatusBadge status={selected.status} />
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#0F172A]">
                  {selected.kyc.vendor_name}
                </h2>
                <p className="text-xs text-[#475569]">
                  {selected.kyc.type_of_firm} · Services:{" "}
                  {selected.kyc.service_types.join(", ")}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openPrintPreview}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  Print / PDF Sheets
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close inspector"
                  className="rounded-md border border-[#E4E7EC] p-1.5 text-[#475569] hover:text-[#0F172A]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Side-by-Side KYC + Credit Comparison */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Left: KYC Dossier */}
              <div className="rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                  Stage 1 — Statutory KYC Dossier
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <InfoPair label="PAN" value={selected.kyc.pan_no} mono />
                  <InfoPair label="GSTIN" value={selected.kyc.gst_no} mono />
                  <InfoPair label="TAN / IEC" value={`${selected.kyc.tan_no || "—"} / ${selected.kyc.iec_no || "—"}`} mono />
                  <InfoPair label="Bank & IFSC" value={`${selected.kyc.bank_branch_name} (${selected.kyc.ifsc_code})`} mono />
                  <InfoPair label="Account No" value={selected.kyc.account_number} mono />
                  <InfoPair label="Authorised Person" value={`${selected.kyc.auth_name} (${selected.kyc.auth_mobile})`} />
                  <InfoPair label="Finance Contact" value={`${selected.kyc.finance_name} (${selected.kyc.finance_email})`} />
                </div>

                <div className="border-t border-[#E4E7EC] pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                    Attachments ({selected.kyc.attachments?.length || 0})
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {(selected.kyc.attachments || []).map((att) => (
                      <li
                        key={att.id}
                        className="flex items-center justify-between rounded border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-xs"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <FileText className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
                          <span className="truncate font-medium text-[#0F172A]">
                            {att.name}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-[#475569]">
                          {att.category}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right: Credit Application & Audit Diffs */}
              <div className="rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                  Stage 2 — Credit Request &amp; Auto-Fill Audit
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <InfoPair
                    label="Requested Limit"
                    value={formatInr(selected.credit.requested_credit_limit_inr)}
                    mono
                  />
                  <InfoPair
                    label="Requested Period"
                    value={`${selected.credit.requested_credit_period_days} Days`}
                    mono
                  />
                  <InfoPair
                    label="Monthly Billing"
                    value={formatInr(selected.credit.monthly_billing_approx)}
                    mono
                  />
                  <InfoPair
                    label="Nature of Business"
                    value={selected.credit.nature_of_business}
                  />
                  <InfoPair
                    label="KLPL Sales Person"
                    value={selected.credit.sales_person}
                  />
                  <InfoPair
                    label="Terms Accepted"
                    value={selected.credit.terms_accepted ? "Yes (Signed)" : "No"}
                  />
                </div>

                {/* Auto-Fill Overrides Audit Highlight */}
                {selected.credit.auto_fill_overrides &&
                  Object.keys(selected.credit.auto_fill_overrides).length > 0 && (
                    <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs">
                      <p className="font-bold text-[#B45309]">
                        Auto-Fill Overrides Detected
                      </p>
                      <ul className="mt-1 space-y-1">
                        {Object.entries(selected.credit.auto_fill_overrides).map(
                          ([field, diff]) =>
                            diff && (
                              <li key={field} className="text-[11px] text-[#0F172A]">
                                <span className="font-mono font-semibold">
                                  {field}
                                </span>
                                : KYC{" "}
                                <span className="line-through text-slate-500">
                                  {diff.original}
                                </span>{" "}
                                → Credit{" "}
                                <span className="font-semibold text-[#B45309]">
                                  {diff.current}
                                </span>
                              </li>
                            )
                        )}
                      </ul>
                    </div>
                  )}
              </div>
            </div>

            {/* Reviewer Decision & Signatory Workflow */}
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Credit Committee Decision &amp; KLPL Signatory Capture
                </h3>
                {!canApprove && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-1 text-xs font-medium text-[#B45309]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Read-only Viewer Mode
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="admin-approved-limit"
                    className="block text-xs font-semibold text-[#0F172A]"
                  >
                    Approved Credit Limit (INR)
                  </label>
                  <input
                    id="admin-approved-limit"
                    type="number"
                    disabled={!canApprove}
                    value={approvedLimit}
                    onChange={(e) => setApprovedLimit(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 font-mono text-sm tabular-nums disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-approved-period"
                    className="block text-xs font-semibold text-[#0F172A]"
                  >
                    Approved Credit Period (Days)
                  </label>
                  <input
                    id="admin-approved-period"
                    type="number"
                    disabled={!canApprove}
                    value={approvedPeriod}
                    onChange={(e) => setApprovedPeriod(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 font-mono text-sm tabular-nums disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-notes"
                    className="block text-xs font-semibold text-[#0F172A]"
                  >
                    Decision / Revision Notes
                  </label>
                  <input
                    id="admin-notes"
                    type="text"
                    disabled={!canApprove}
                    value={decisionNotes}
                    onChange={(e) => setDecisionNotes(e.target.value)}
                    placeholder="e.g., Approved INR 25L at 30 days net"
                    className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
              </div>

              {canApprove && (
                <SignatureStampPad
                  label="KLPL Authorised Signatory Stamp / Signature"
                  value={klplSignature}
                  onChange={setKlplSignature}
                />
              )}

              {feedback && (
                <p
                  role="status"
                  className="rounded-md bg-slate-100 px-3 py-2 text-xs font-semibold text-[#0F172A]"
                >
                  {feedback}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E4E7EC] pt-4">
                <button
                  type="button"
                  disabled={!canApprove || decisionLoading}
                  onClick={() => handleDecision("changes_requested")}
                  className="inline-flex items-center gap-1.5 rounded-md border border-orange-300 bg-orange-50 px-3.5 py-2 text-xs font-semibold text-orange-800 hover:bg-orange-100 disabled:opacity-50"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Request Changes
                </button>
                <button
                  type="button"
                  disabled={!canApprove || decisionLoading}
                  onClick={() => handleDecision("rejected")}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-red-100 disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </button>
                <button
                  type="button"
                  disabled={!canApprove || decisionLoading}
                  onClick={() => handleDecision("approved")}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#047857] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve Credit Facility
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Native <dialog> for Print / PDF Sheet Preview */}
      <dialog
        ref={printDialogRef}
        aria-labelledby="print-dialog-title"
        onClose={() => setShowPrintModal(false)}
        className="m-auto max-h-[90vh] w-[95vw] max-w-5xl rounded-xl border border-[#E4E7EC] bg-[#F7F8FA] p-6 shadow-xl"
      >
        {showPrintModal && selected && (
          <div className="space-y-4">
            <div className="no-print flex items-center justify-between border-b border-[#E4E7EC] pb-3">
              <h1
                id="print-dialog-title"
                className="text-sm font-bold text-[#0F172A]"
              >
                KLPL Dossier Print Preview — {selected.reference_id}
              </h1>
              <button
                type="button"
                onClick={closePrintPreview}
                className="rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A]"
              >
                Close
              </button>
            </div>
            <PrintableDossierSheets dossier={selected} />
          </div>
        )}
      </dialog>
    </div>
  );
}

function InfoPair({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-wider text-[#475569]">
        {label}
      </p>
      <p
        className={`mt-0.5 text-xs font-semibold text-[#0F172A] break-words ${
          mono ? "font-mono tabular-nums" : ""
        }`}
      >
        {value || "—"}
      </p>
    </div>
  );
}

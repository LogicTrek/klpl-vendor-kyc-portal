"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { KlplHeader } from "@/components/KlplHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { PrintableDossierSheets } from "@/components/PrintableDossierSheets";
import type { DossierRecord } from "@/lib/demo-data";

const DEMO_LOOKUPS = [
  {
    ref: "KLPL-KYC-2026-4812",
    email: "compliance@bharatfreight.in",
    label: "Pending Review",
  },
  {
    ref: "KLPL-KYC-2026-3904",
    email: "finance@deccanmultimodal.com",
    label: "Approved (Certificate)",
  },
  {
    ref: "KLPL-KYC-2026-5120",
    email: "kyc@kavericoastal.in",
    label: "Changes Requested",
  },
];

function TrackContent() {
  const searchParams = useSearchParams();
  const [referenceId, setReferenceId] = useState(searchParams.get("ref") || "");
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dossier, setDossier] = useState<DossierRecord | null>(null);

  const runLookup = async (refVal: string, emailVal: string) => {
    if (!refVal.trim() || !emailVal.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/dossiers/track?referenceId=${encodeURIComponent(
          refVal.trim()
        )}&email=${encodeURIComponent(emailVal.trim())}`
      );
      const json = await res.json();
      if (!res.ok) {
        setDossier(null);
        setError(json.error || "Application not found.");
      } else {
        setDossier(json.dossier);
      }
    } catch {
      setError("Network error while looking up application.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const r = searchParams.get("ref");
    const e = searchParams.get("email");
    if (r && e) {
      runLookup(r, e);
    }
  }, [searchParams]);

  return (
    <div className="min-h-screen flex flex-col bg-transparent">
      <KlplHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <section className="no-print rounded-xl border border-[#E4E7EC] bg-white p-6 shadow-xs">
          <div className="max-w-2xl">
            <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
              Vendor Status Lookup
            </span>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[#0F172A]">
              Track Your KYC &amp; Credit Application
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#475569]">
              Enter your KLPL Reference ID and registered corporate email to inspect
              approval progress, revision requests, and download your Approved Certificate.
            </p>
          </div>

          <search className="mt-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runLookup(referenceId, email);
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <label
                  htmlFor="track-ref"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Reference ID
                </label>
                <input
                  id="track-ref"
                  type="text"
                  required
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value.toUpperCase())}
                  placeholder="KLPL-KYC-2026-4812"
                  className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 font-mono text-sm text-[#0F172A] tabular-nums"
                />
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="track-email"
                  className="block text-xs font-semibold text-[#0F172A]"
                >
                  Registered Corporate Email
                </label>
                <input
                  id="track-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="compliance@company.in"
                  className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>

              <div className="sm:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  {loading ? "Searching..." : "Lookup Dossier"}
                </button>
              </div>
            </form>
          </search>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E4E7EC] pt-3">
            <span className="text-[11px] font-medium text-[#475569]">
              Quick Demo Lookups:
            </span>
            {DEMO_LOOKUPS.map((item) => (
              <button
                key={item.ref}
                type="button"
                onClick={() => {
                  setReferenceId(item.ref);
                  setEmail(item.email);
                  runLookup(item.ref, item.email);
                }}
                className="rounded-md border border-[#E4E7EC] bg-[#F7F8FA] px-2.5 py-1 text-[11px] font-medium text-[#0F172A] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
              >
                <span className="font-mono">{item.ref}</span> · {item.label}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-[#B91C1C]"
          >
            {error}
          </div>
        )}

        {dossier && (
          <div className="space-y-6">
            {/* Status Summary Card */}
            <section className="no-print rounded-xl border border-[#E4E7EC] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-base font-bold text-[#0F172A]">
                      {dossier.kyc.vendor_name}
                    </h2>
                    <StatusBadge status={dossier.status} />
                  </div>
                  <p className="mt-1 font-mono text-xs text-[#475569] tabular-nums">
                    {dossier.reference_id} · Last updated{" "}
                    {new Date(dossier.updated_at).toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {dossier.status === "approved" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-[#047857]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Credit Facility Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-[#475569]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      In KLPL Review Queue
                    </span>
                  )}
                </div>
              </div>

              {(dossier.kyc.revision_notes || dossier.credit.revision_notes) && (
                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-orange-200 bg-orange-50 p-3.5 text-xs text-orange-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-700" />
                  <div>
                    <p className="font-bold">KLPL Reviewer Revision Notes</p>
                    <p className="mt-0.5">
                      {dossier.kyc.revision_notes || dossier.credit.revision_notes}
                    </p>
                  </div>
                </div>
              )}

              {dossier.status === "rejected" && dossier.credit.rejection_reason && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-[#B91C1C]">
                  <p className="font-bold">Rejection Reason</p>
                  <p className="mt-0.5">{dossier.credit.rejection_reason}</p>
                </div>
              )}
            </section>

            <PrintableDossierSheets dossier={dossier} />
          </div>
        )}
      </main>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F8FA] p-8 text-center text-xs text-[#475569]">
          Loading status tracker...
        </div>
      }
    >
      <TrackContent />
    </Suspense>
  );
}

import type { ApplicationStatus } from "@/lib/schemas/kyc-credit";
import { CheckCircle2, Clock, FileEdit, AlertTriangle, XCircle } from "lucide-react";

const STATUS_META: Record<
  ApplicationStatus,
  {
    label: string;
    bg: string;
    text: string;
    border: string;
    Icon: typeof Clock;
  }
> = {
  draft: {
    label: "Draft",
    bg: "bg-slate-100",
    text: "text-slate-700",
    border: "border-slate-200",
    Icon: FileEdit,
  },
  pending_credit_approval: {
    label: "Pending Credit Approval",
    bg: "bg-amber-50",
    text: "text-[#B45309]",
    border: "border-amber-200",
    Icon: Clock,
  },
  changes_requested: {
    label: "Changes Requested",
    bg: "bg-orange-50",
    text: "text-orange-800",
    border: "border-orange-200",
    Icon: AlertTriangle,
  },
  approved: {
    label: "Approved",
    bg: "bg-emerald-50",
    text: "text-[#047857]",
    border: "border-emerald-200",
    Icon: CheckCircle2,
  },
  rejected: {
    label: "Rejected",
    bg: "bg-red-50",
    text: "text-[#B91C1C]",
    border: "border-red-200",
    Icon: XCircle,
  },
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const meta = STATUS_META[status] || STATUS_META.draft;
  const Icon = meta.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${meta.bg} ${meta.text} ${meta.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

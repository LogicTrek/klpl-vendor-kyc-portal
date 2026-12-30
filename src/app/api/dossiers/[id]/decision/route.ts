import { NextResponse } from "next/server";
import { z } from "zod";
import { applyReviewerDecision } from "@/lib/dossier-store";

const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected", "changes_requested"]),
  actorEmail: z.string().email().default("sanjay.deshmukh@kangaroologistics.co.in"),
  actorName: z.string().min(2).default("Sanjay Deshmukh"),
  actorDesignation: z.string().min(2).default("VP - Finance & Risk"),
  actorRole: z.enum(["credit_approver", "finance_admin", "viewer"]).default("credit_approver"),
  approvedCreditLimitInr: z.coerce.number().optional(),
  approvedCreditPeriodDays: z.coerce.number().int().optional(),
  notes: z.string().min(3, "Decision notes or reason are required"),
  klplAuthSignatureUrl: z.string().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = decisionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid decision payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.actorRole === "viewer") {
      return NextResponse.json(
        {
          error:
            "Forbidden: Viewers cannot approve, reject, or request changes on credit applications.",
        },
        { status: 403 }
      );
    }

    const updated = await applyReviewerDecision({
      referenceId: decodeURIComponent(id),
      decision: parsed.data.decision,
      actorEmail: parsed.data.actorEmail,
      actorName: parsed.data.actorName,
      actorDesignation: parsed.data.actorDesignation,
      actorRole: parsed.data.actorRole,
      approvedCreditLimitInr: parsed.data.approvedCreditLimitInr,
      approvedCreditPeriodDays: parsed.data.approvedCreditPeriodDays,
      notes: parsed.data.notes,
      klplAuthSignatureUrl: parsed.data.klplAuthSignatureUrl,
    });

    return NextResponse.json({ dossier: updated });
  } catch (err) {
    console.error("POST /api/dossiers/[id]/decision error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Decision failed" },
      { status: 500 }
    );
  }
}

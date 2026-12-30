import { NextResponse } from "next/server";
import {
  listDossiers,
  upsertDossierSubmission,
} from "@/lib/dossier-store";
import {
  creditApplicationSchema,
  vendorKycSchema,
} from "@/lib/schemas/kyc-credit";

export async function GET() {
  try {
    const dossiers = await listDossiers();
    return NextResponse.json({ dossiers });
  } catch (err) {
    console.error("GET /api/dossiers error:", err);
    return NextResponse.json(
      { error: "Failed to load vendor dossiers" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mode = body.mode === "submit" ? "submit" : "draft";

    if (mode === "submit") {
      const kycParsed = vendorKycSchema.safeParse(body.kyc);
      if (!kycParsed.success) {
        return NextResponse.json(
          {
            error: "KYC validation failed",
            issues: kycParsed.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }

      const creditParsed = creditApplicationSchema.safeParse(body.credit);
      if (!creditParsed.success) {
        return NextResponse.json(
          {
            error: "Credit Application validation failed",
            issues: creditParsed.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }

      const record = await upsertDossierSubmission({
        referenceId: body.referenceId,
        inviteToken: body.inviteToken,
        kyc: kycParsed.data,
        credit: creditParsed.data,
        mode: "submit",
      });

      return NextResponse.json({ dossier: record }, { status: 201 });
    }

    // Draft mode: allow partial save
    const record = await upsertDossierSubmission({
      referenceId: body.referenceId,
      inviteToken: body.inviteToken,
      kyc: body.kyc,
      credit: body.credit,
      mode: "draft",
    });

    return NextResponse.json({ dossier: record });
  } catch (err) {
    console.error("POST /api/dossiers error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Submission failed" },
      { status: 500 }
    );
  }
}

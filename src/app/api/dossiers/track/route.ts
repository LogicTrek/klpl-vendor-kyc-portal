import { NextResponse } from "next/server";
import { findDossierByReferenceAndEmail } from "@/lib/dossier-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const referenceId = searchParams.get("referenceId") || "";
  const email = searchParams.get("email") || "";

  if (!referenceId.trim() || !email.trim()) {
    return NextResponse.json(
      { error: "Both Reference ID and registered email are required." },
      { status: 400 }
    );
  }

  const dossier = await findDossierByReferenceAndEmail(referenceId, email);
  if (!dossier) {
    return NextResponse.json(
      {
        error:
          "No application found matching that Reference ID and registered email.",
      },
      { status: 404 }
    );
  }

  return NextResponse.json({ dossier });
}

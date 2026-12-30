import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { appendOneDriveLog, getDossierById } from "@/lib/dossier-store";
import { slugifyVendor } from "@/lib/schemas/kyc-credit";

const syncRequestSchema = z.object({
  referenceId: z.string().min(1),
  syncStage: z.enum(["01_KYC", "02_Credit_Approved"]),
});

async function getMicrosoftGraphToken(): Promise<string> {
  const tenantId = process.env.AZURE_TENANT_ID;
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error(
      "Missing AZURE_TENANT_ID, AZURE_CLIENT_ID, or AZURE_CLIENT_SECRET"
    );
  }

  const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Azure AD token error (${res.status}): ${text}`);
  }

  const json = await res.json();
  return json.access_token as string;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = syncRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid sync request", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { referenceId, syncStage } = parsed.data;
    const dossier = await getDossierById(referenceId);
    if (!dossier) {
      return NextResponse.json(
        { error: `Dossier ${referenceId} not found` },
        { status: 404 }
      );
    }

    const rootFolder = process.env.ONEDRIVE_ROOT_FOLDER || "KLPL_Onboarding";
    const vendorSlug = slugifyVendor(dossier.kyc.vendor_name);
    const targetFolderPath = `${rootFolder}/${vendorSlug}_${dossier.reference_id}/${syncStage}/`;
    const syncMode = process.env.ONEDRIVE_SYNC_MODE || "stub";
    const now = new Date().toISOString();

    const snapshotPayload = {
      reference_id: dossier.reference_id,
      sync_stage: syncStage,
      vendor_name: dossier.kyc.vendor_name,
      gst_no: dossier.kyc.gst_no,
      pan_no: dossier.kyc.pan_no,
      status: dossier.status,
      attachments_count: dossier.kyc.attachments?.length || 0,
      approved_credit_limit_inr: dossier.credit.approved_credit_limit_inr,
      approved_credit_period_days: dossier.credit.approved_credit_period_days,
      generated_at: now,
    };

    // Mode 1: Microsoft Graph API (Client Credentials)
    if (syncMode === "graph") {
      try {
        const accessToken = await getMicrosoftGraphToken();
        const driveId = process.env.ONEDRIVE_DRIVE_ID;
        if (!driveId) {
          throw new Error("Missing ONEDRIVE_DRIVE_ID");
        }

        const fileName =
          syncStage === "01_KYC"
            ? `KLPL_KYC_Snapshot_${dossier.reference_id}.json`
            : `KLPL_Credit_Approved_Certificate_${dossier.reference_id}.json`;

        const uploadUrl = `https://graph.microsoft.com/v1.0/drives/${driveId}/root:/${targetFolderPath}${fileName}:/content`;
        const uploadRes = await fetch(uploadUrl, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(snapshotPayload, null, 2),
        });

        if (!uploadRes.ok) {
          const errText = await uploadRes.text();
          throw new Error(`Graph upload failed (${uploadRes.status}): ${errText}`);
        }

        const driveItem = await uploadRes.json();
        const logEntry = {
          id: `od-${Date.now()}`,
          sync_stage: syncStage,
          target_folder_path: targetFolderPath,
          status: "success" as const,
          drive_item_id: driveItem.id as string,
          error_message: null,
          synced_at: now,
        };
        await appendOneDriveLog(dossier.reference_id, logEntry);

        return NextResponse.json({
          mode: "graph",
          log: logEntry,
          webUrl: driveItem.webUrl || null,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Graph sync failed";
        const failLog = {
          id: `od-${Date.now()}`,
          sync_stage: syncStage,
          target_folder_path: targetFolderPath,
          status: "failed" as const,
          drive_item_id: null,
          error_message: message,
          synced_at: now,
        };
        await appendOneDriveLog(dossier.reference_id, failLog);
        return NextResponse.json({ mode: "graph", log: failLog }, { status: 502 });
      }
    }

    // Mode 2: Signed Power Automate Webhook
    if (syncMode === "power_automate") {
      const webhookUrl = process.env.POWER_AUTOMATE_WEBHOOK_URL;
      const webhookSecret = process.env.POWER_AUTOMATE_WEBHOOK_SECRET || "";
      if (!webhookUrl) {
        return NextResponse.json(
          { error: "Missing POWER_AUTOMATE_WEBHOOK_URL" },
          { status: 500 }
        );
      }

      const payloadString = JSON.stringify({
        targetFolderPath,
        ...snapshotPayload,
      });
      const signature = crypto
        .createHmac("sha256", webhookSecret)
        .update(payloadString)
        .digest("hex");

      const hookRes = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-KLPL-Signature": signature,
        },
        body: payloadString,
      });

      const logEntry = {
        id: `od-${Date.now()}`,
        sync_stage: syncStage,
        target_folder_path: targetFolderPath,
        status: hookRes.ok ? ("success" as const) : ("failed" as const),
        drive_item_id: hookRes.ok ? `PA-${dossier.reference_id}-${syncStage}` : null,
        error_message: hookRes.ok ? null : `Webhook HTTP ${hookRes.status}`,
        synced_at: now,
      };
      await appendOneDriveLog(dossier.reference_id, logEntry);
      return NextResponse.json({ mode: "power_automate", log: logEntry });
    }

    // Mode 3: Deterministic Stub Mode (default when Azure/Power Automate not configured)
    const stubLog = {
      id: `od-${Date.now()}`,
      sync_stage: syncStage,
      target_folder_path: targetFolderPath,
      status: "stubbed" as const,
      drive_item_id: `OD-STUB-${dossier.reference_id.slice(-4)}-${syncStage}`,
      error_message: null,
      synced_at: now,
    };
    await appendOneDriveLog(dossier.reference_id, stubLog);

    return NextResponse.json({
      mode: "stub",
      message:
        "OneDrive sync recorded in stub mode. Set ONEDRIVE_SYNC_MODE=graph or power_automate in .env.local to push live files.",
      log: stubLog,
    });
  } catch (err) {
    console.error("POST /api/integrations/onedrive/sync error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "OneDrive sync failed" },
      { status: 500 }
    );
  }
}

import { z } from "zod";

export const APPLICATION_STATUSES = [
  "draft",
  "pending_credit_approval",
  "changes_requested",
  "approved",
  "rejected",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const SERVICE_TYPES = [
  "Transporter",
  "CHA",
  "Coloader",
  "Forwarder",
  "Other",
] as const;

export const FIRM_TYPES = [
  "Private Limited",
  "Public Limited",
  "Partnership",
  "LLP",
  "Proprietorship",
  "Other",
] as const;

export const ACCOUNT_TYPES = [
  "Current Account",
  "Cash Credit (CC)",
  "Overdraft (OD)",
  "EEFC Account",
] as const;

export const NATURE_OF_BUSINESS_OPTIONS = [
  "Manufacturing",
  "Trading",
  "Both",
] as const;

export const SCOPE_OF_WORK_OPTIONS = [
  "Ocean Freight (FCL / LCL)",
  "Air Freight",
  "Customs Clearance (CHA)",
  "Surface Transportation / FTL",
  "Warehousing & Distribution",
  "Project Cargo & Breakbulk",
] as const;

export const KLPL_TERMS_URL =
  "https://www.kangaroologistics.co.in/wp-content/uploads/2024/01/Standard-Terms-Condition.pdf";

export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
export const GST_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const TAN_REGEX = /^[A-Z]{4}[0-9]{5}[A-Z]{1}$/;

export interface AttachmentItem {
  id: string;
  name: string;
  category: "gst_certificate" | "pan_card" | "cancelled_cheque" | "multi_gst" | "other";
  size: number;
  mimeType: string;
  url: string;
  uploadedAt: string;
}

export const attachmentItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(["gst_certificate", "pan_card", "cancelled_cheque", "multi_gst", "other"]),
  size: z.number(),
  mimeType: z.string(),
  url: z.string(),
  uploadedAt: z.string(),
});

// Stage 1: Vendor Registration Form (vendors_kyc)
export const vendorKycSchema = z.object({
  application_date: z.string().min(1, "Application date is required"),
  type_of_firm: z.string().min(1, "Select the legal type of firm"),
  date_of_incorporation: z.string().min(1, "Date of incorporation is required"),
  service_types: z
    .array(z.string())
    .min(1, "Select at least one service type"),

  // Identity & Tax
  vendor_name: z.string().min(2, "Registered legal vendor name is required"),
  address: z.string().min(10, "Registered office address is required"),
  office_phone: z.string().min(6, "Office phone number is required"),
  email: z.string().email("Enter a valid corporate email address"),
  pan_no: z
    .string()
    .trim()
    .toUpperCase()
    .regex(PAN_REGEX, "PAN must be 10 characters (e.g., AAACK1234F)"),
  tan_no: z
    .string()
    .trim()
    .toUpperCase()
    .refine(
      (val) => val === "" || TAN_REGEX.test(val),
      "TAN must be 10 characters (e.g., MUMK12345E)"
    )
    .optional()
    .default(""),
  gst_no: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GST_REGEX, "GSTIN must be 15 characters (e.g., 27AAACK1234F1Z5)"),
  multi_gst_attachment_url: z.string().optional().default(""),
  iec_no: z.string().trim().toUpperCase().optional().default(""),

  // Authorised Person
  auth_name: z.string().min(2, "Authorised signatory name is required"),
  auth_designation: z.string().min(2, "Authorised signatory designation is required"),
  auth_office_phone: z.string().optional().default(""),
  auth_mobile: z.string().min(10, "Authorised mobile number is required"),
  auth_email: z.string().email("Enter a valid email for authorised person"),

  // Finance Contact
  finance_name: z.string().min(2, "Finance contact name is required"),
  finance_phone: z.string().min(8, "Finance contact phone is required"),
  finance_email: z.string().email("Enter a valid finance email address"),

  // Bank Details
  bank_branch_name: z.string().min(2, "Bank & branch name is required"),
  bank_branch_address: z.string().min(5, "Bank branch address is required"),
  account_type: z.string().min(1, "Select bank account type"),
  account_number: z.string().min(6, "Valid bank account number is required"),
  ifsc_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(IFSC_REGEX, "IFSC must be 11 characters (e.g., HDFC0000240)"),
  micr_code: z.string().trim().optional().default(""),
  swift_code: z.string().trim().toUpperCase().optional().default(""),

  // Attachments
  attachments: z.array(attachmentItemSchema).default([]),
});

export type VendorKycInput = z.infer<typeof vendorKycSchema>;

// Stage 2: Credit Application Form (credit_applications)
export const creditApplicationSchema = z.object({
  // Auto-filled from Stage 1
  vendor_name: z.string().min(2, "Vendor name is required"),
  office_factory_address: z.string().min(10, "Office / factory address is required"),
  gst_pan_summary: z.string().min(5, "GST & PAN summary is required"),
  contact_numbers: z.string().min(6, "Contact numbers are required"),
  email: z.string().email("Valid email is required"),

  // Credit-specific fields
  website: z
    .string()
    .trim()
    .refine(
      (val) =>
        val === "" ||
        val.startsWith("http://") ||
        val.startsWith("https://") ||
        val.includes("."),
      "Enter a valid website URL"
    )
    .optional()
    .default(""),
  key_contact_1_name: z.string().min(2, "Key Contact 1 name is required"),
  key_contact_1_designation: z
    .string()
    .min(2, "Key Contact 1 designation is required"),
  key_contact_2_name: z.string().optional().default(""),
  key_contact_2_designation: z.string().optional().default(""),
  nature_of_business: z.enum(["Manufacturing", "Trading", "Both"]),
  scope_of_work: z
    .array(z.string())
    .min(1, "Select at least one scope of work"),
  monthly_volume_approx: z
    .string()
    .min(1, "Approximate monthly volume is required"),
  monthly_billing_approx: z.coerce
    .number()
    .min(1000, "Monthly billing must be at least INR 1,000"),
  requested_credit_period_days: z.coerce
    .number()
    .int()
    .min(1, "Credit period must be at least 1 day")
    .max(180, "Credit period cannot exceed 180 days"),
  requested_credit_limit_inr: z.coerce
    .number()
    .min(10000, "Requested credit limit must be at least INR 10,000"),
  sales_person: z.string().min(2, "KLPL Sales Person / Account Owner is required"),

  // Terms & Execution
  terms_accepted: z.literal(true, {
    message: "You must accept the KLPL Standard Terms & Conditions to submit",
  }),
  vendor_stamp_signature_url: z
    .string()
    .min(1, "Upload or draw the authorised vendor stamp / signature"),
  vendor_signatory_name: z
    .string()
    .min(2, "Name of signatory is required"),
});

export type CreditApplicationInput = z.infer<typeof creditApplicationSchema>;

export interface AutoFillSnapshot {
  vendor_name: string;
  office_factory_address: string;
  gst_pan_summary: string;
  contact_numbers: string;
  email: string;
}

export interface AutoFillOverrideDiff {
  original: string;
  current: string;
}

export type AutoFillOverridesMap = Partial<
  Record<keyof AutoFillSnapshot, AutoFillOverrideDiff>
>;

/**
 * Deterministic Stage 1 -> Stage 2 Auto-Fill Mapper
 */
export function buildStage2AutoFill(stage1: Partial<VendorKycInput>): AutoFillSnapshot {
  const gst = (stage1.gst_no || "").trim().toUpperCase();
  const pan = (stage1.pan_no || "").trim().toUpperCase();
  const gstPanSummary =
    gst || pan
      ? `GST: ${gst || "N/A"} | PAN: ${pan || "N/A"}`
      : "";

  const contacts = [stage1.auth_mobile, stage1.office_phone]
    .map((v) => (v || "").trim())
    .filter(Boolean);
  const uniqueContacts = Array.from(new Set(contacts)).join(" / ");

  return {
    vendor_name: (stage1.vendor_name || "").trim(),
    office_factory_address: (stage1.address || "").trim(),
    gst_pan_summary: gstPanSummary,
    contact_numbers: uniqueContacts,
    email: (stage1.email || "").trim(),
  };
}

/**
 * Computes audit diff between Stage 1 derived values and Stage 2 edited values
 */
export function computeAutoFillOverrides(
  stage1: Partial<VendorKycInput>,
  stage2: Partial<CreditApplicationInput>
): AutoFillOverridesMap {
  const expected = buildStage2AutoFill(stage1);
  const overrides: AutoFillOverridesMap = {};

  (Object.keys(expected) as Array<keyof AutoFillSnapshot>).forEach((key) => {
    const original = expected[key];
    const current = (stage2[key] || "").trim();
    if (original && current && original !== current) {
      overrides[key] = { original, current };
    }
  });

  return overrides;
}

export function generateReferenceId(): string {
  const year = new Date().getFullYear();
  const random = Math.floor(1000 + Math.random() * 9000);
  return `KLPL-KYC-${year}-${random}`;
}

export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function slugifyVendor(name: string): string {
  return (name || "vendor")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

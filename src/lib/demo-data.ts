import type {
  ApplicationStatus,
  AutoFillOverridesMap,
  CreditApplicationInput,
  VendorKycInput,
} from "@/lib/schemas/kyc-credit";

export interface DossierRecord {
  id: string;
  reference_id: string;
  invite_token?: string | null;
  status: ApplicationStatus;
  kyc: VendorKycInput & {
    klpl_auth_name?: string;
    klpl_auth_designation?: string;
    klpl_auth_signature_url?: string;
    revision_notes?: string;
    submitted_at?: string;
  };
  credit: CreditApplicationInput & {
    auto_fill_overrides?: AutoFillOverridesMap;
    approved_credit_limit_inr?: number | null;
    approved_credit_period_days?: number | null;
    klpl_accepted_by_name?: string | null;
    klpl_accepted_at?: string | null;
    rejection_reason?: string | null;
    revision_notes?: string | null;
  };
  audit_logs: Array<{
    id: string;
    action: string;
    actor_email: string;
    actor_role: string;
    previous_status: string | null;
    new_status: string | null;
    notes: string;
    created_at: string;
  }>;
  onedrive_logs: Array<{
    id: string;
    sync_stage: "01_KYC" | "02_Credit_Approved";
    target_folder_path: string;
    status: "pending" | "success" | "failed" | "stubbed";
    drive_item_id: string | null;
    error_message: string | null;
    synced_at: string;
  }>;
  created_at: string;
  updated_at: string;
}

const DEMO_STAMP_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="84" viewBox="0 0 240 84">
      <rect x="4" y="4" width="232" height="76" rx="6" fill="none" stroke="#1D4ED8" stroke-width="2" stroke-dasharray="4 2"/>
      <text x="120" y="28" font-family="sans-serif" font-size="11" font-weight="700" fill="#1D4ED8" text-anchor="middle">FOR BHARAT FREIGHT CARRIERS PVT LTD</text>
      <path d="M45 58 C 72 34, 92 66, 124 44 C 146 30, 168 62, 198 46" fill="none" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/>
      <text x="120" y="72" font-family="monospace" font-size="9" fill="#475569" text-anchor="middle">AUTHORISED SIGNATORY</text>
    </svg>`
  );

export const DEMO_KYC_DATA: VendorKycInput = {
  application_date: new Date().toISOString().slice(0, 10),
  type_of_firm: "Private Limited",
  date_of_incorporation: "2016-04-18",
  service_types: ["Transporter", "Forwarder"],
  vendor_name: "Bharat Freight Carriers Pvt Ltd",
  address:
    "Plot 42, Sector 18, Turbhe Logistics Park, Navi Mumbai, Maharashtra 400705",
  office_phone: "+91 22 4890 3100",
  email: "compliance@bharatfreight.in",
  pan_no: "AABCB8492K",
  tan_no: "MUMB19283D",
  gst_no: "27AABCB8492K1Z4",
  multi_gst_attachment_url: "",
  iec_no: "0316049281",
  auth_name: "Rajeshwar Kulkarni",
  auth_designation: "Director - Operations",
  auth_office_phone: "+91 22 4890 3105",
  auth_mobile: "+91 98204 55190",
  auth_email: "rajeshwar@bharatfreight.in",
  finance_name: "Meenakshi Iyer",
  finance_phone: "+91 98204 55199",
  finance_email: "accounts@bharatfreight.in",
  bank_branch_name: "HDFC Bank Ltd — Vashi Sector 17 Branch",
  bank_branch_address:
    "Ground Floor, Real Tech Park, Sector 17, Vashi, Navi Mumbai 400703",
  account_type: "Current Account",
  account_number: "50200048192044",
  ifsc_code: "HDFC0000240",
  micr_code: "400240019",
  swift_code: "HDFCINBB",
  attachments: [
    {
      id: "att-demo-gst",
      name: "GST_Registration_27AABCB8492K1Z4.pdf",
      category: "gst_certificate",
      size: 428190,
      mimeType: "application/pdf",
      url: "demo://gst-certificate.pdf",
      uploadedAt: new Date().toISOString(),
    },
    {
      id: "att-demo-pan",
      name: "Company_PAN_AABCB8492K.png",
      category: "pan_card",
      size: 184320,
      mimeType: "image/png",
      url: "demo://pan-card.png",
      uploadedAt: new Date().toISOString(),
    },
    {
      id: "att-demo-cheque",
      name: "Cancelled_Cheque_HDFC_50200048192044.jpg",
      category: "cancelled_cheque",
      size: 245100,
      mimeType: "image/jpeg",
      url: "demo://cancelled-cheque.jpg",
      uploadedAt: new Date().toISOString(),
    },
  ],
};

export const DEMO_CREDIT_DATA: CreditApplicationInput = {
  vendor_name: DEMO_KYC_DATA.vendor_name,
  office_factory_address: DEMO_KYC_DATA.address,
  gst_pan_summary: `GST: ${DEMO_KYC_DATA.gst_no} | PAN: ${DEMO_KYC_DATA.pan_no}`,
  contact_numbers: `${DEMO_KYC_DATA.auth_mobile} / ${DEMO_KYC_DATA.office_phone}`,
  email: DEMO_KYC_DATA.email,
  website: "https://www.bharatfreight.in",
  key_contact_1_name: "Rajeshwar Kulkarni",
  key_contact_1_designation: "Director - Operations",
  key_contact_2_name: "Meenakshi Iyer",
  key_contact_2_designation: "Head of Finance & AR",
  nature_of_business: "Both",
  scope_of_work: [
    "Surface Transportation / FTL",
    "Ocean Freight (FCL / LCL)",
  ],
  monthly_volume_approx: "120 TEUs / 45 FTL Movements",
  monthly_billing_approx: 1850000,
  requested_credit_period_days: 30,
  requested_credit_limit_inr: 2500000,
  sales_person: "Vikramaditya Nair (West Zone Enterprise)",
  terms_accepted: true,
  vendor_stamp_signature_url: DEMO_STAMP_SVG,
  vendor_signatory_name: "Rajeshwar Kulkarni",
};

export const SEEDED_DOSSIERS: DossierRecord[] = [
  {
    id: "dos-101",
    reference_id: "KLPL-KYC-2026-4812",
    status: "pending_credit_approval",
    kyc: {
      ...DEMO_KYC_DATA,
      submitted_at: "2026-12-23T11:20:00Z",
    },
    credit: {
      ...DEMO_CREDIT_DATA,
      auto_fill_overrides: {},
      approved_credit_limit_inr: null,
      approved_credit_period_days: null,
      klpl_accepted_by_name: null,
      klpl_accepted_at: null,
    },
    audit_logs: [
      {
        id: "aud-1",
        action: "submitted",
        actor_email: "compliance@bharatfreight.in",
        actor_role: "vendor_applicant",
        previous_status: "draft",
        new_status: "pending_credit_approval",
        notes: "Applicant completed 3-stage KYC & Credit submission.",
        created_at: "2026-12-23T11:20:00Z",
      },
    ],
    onedrive_logs: [
      {
        id: "od-1",
        sync_stage: "01_KYC",
        target_folder_path:
          "KLPL_Onboarding/bharat_freight_carriers_pvt_ltd_KLPL-KYC-2026-4812/01_KYC/",
        status: "stubbed",
        drive_item_id: "OD-STUB-4812-KYC",
        error_message: null,
        synced_at: "2026-12-23T11:20:05Z",
      },
    ],
    created_at: "2026-12-23T10:40:00Z",
    updated_at: "2026-12-23T11:20:00Z",
  },
  {
    id: "dos-102",
    reference_id: "KLPL-KYC-2026-3904",
    status: "approved",
    kyc: {
      ...DEMO_KYC_DATA,
      vendor_name: "Deccan Multimodal Logistics LLP",
      email: "finance@deccanmultimodal.com",
      pan_no: "AAFFD3904M",
      gst_no: "29AAFFD3904M1Z1",
      ifsc_code: "ICIC0000047",
      bank_branch_name: "ICICI Bank — Koramangala Industrial Layout",
      service_types: ["CHA", "Coloader"],
      klpl_auth_name: "Sanjay Deshmukh",
      klpl_auth_designation: "VP - Finance & Risk",
      submitted_at: "2026-12-20T09:15:00Z",
    },
    credit: {
      ...DEMO_CREDIT_DATA,
      vendor_name: "Deccan Multimodal Logistics LLP",
      email: "finance@deccanmultimodal.com",
      gst_pan_summary: "GST: 29AAFFD3904M1Z1 | PAN: AAFFD3904M",
      requested_credit_limit_inr: 4000000,
      requested_credit_period_days: 45,
      approved_credit_limit_inr: 3500000,
      approved_credit_period_days: 30,
      klpl_accepted_by_name: "Sanjay Deshmukh",
      klpl_accepted_at: "2026-12-21T16:40:00Z",
      auto_fill_overrides: {
        contact_numbers: {
          original: "+91 98204 55190 / +91 22 4890 3100",
          current: "+91 80 4123 9900 / +91 98450 11223",
        },
      },
    },
    audit_logs: [
      {
        id: "aud-2",
        action: "approved",
        actor_email: "sanjay.deshmukh@kangaroologistics.co.in",
        actor_role: "credit_approver",
        previous_status: "pending_credit_approval",
        new_status: "approved",
        notes: "Approved INR 35,00,000 limit at 30 days net credit.",
        created_at: "2026-12-21T16:40:00Z",
      },
    ],
    onedrive_logs: [
      {
        id: "od-2",
        sync_stage: "01_KYC",
        target_folder_path:
          "KLPL_Onboarding/deccan_multimodal_logistics_llp_KLPL-KYC-2026-3904/01_KYC/",
        status: "success",
        drive_item_id: "01ABC93847192KYC",
        error_message: null,
        synced_at: "2026-12-20T09:15:10Z",
      },
      {
        id: "od-3",
        sync_stage: "02_Credit_Approved",
        target_folder_path:
          "KLPL_Onboarding/deccan_multimodal_logistics_llp_KLPL-KYC-2026-3904/02_Credit_Approved/",
        status: "success",
        drive_item_id: "01ABC93847192CRD",
        error_message: null,
        synced_at: "2026-12-21T16:40:12Z",
      },
    ],
    created_at: "2026-12-20T08:00:00Z",
    updated_at: "2026-12-21T16:40:00Z",
  },
  {
    id: "dos-103",
    reference_id: "KLPL-KYC-2026-5120",
    status: "changes_requested",
    kyc: {
      ...DEMO_KYC_DATA,
      vendor_name: "Kaveri Coastal Forwarding Co.",
      email: "kyc@kavericoastal.in",
      pan_no: "AACKC5120P",
      gst_no: "33AACKC5120P1Z8",
      service_types: ["Forwarder", "CHA"],
      revision_notes:
        "Cancelled cheque image is blurred; please re-upload a clear copy showing IFSC and account holder name.",
      submitted_at: "2026-12-22T14:10:00Z",
    },
    credit: {
      ...DEMO_CREDIT_DATA,
      vendor_name: "Kaveri Coastal Forwarding Co.",
      email: "kyc@kavericoastal.in",
      gst_pan_summary: "GST: 33AACKC5120P1Z8 | PAN: AACKC5120P",
      requested_credit_limit_inr: 1500000,
      requested_credit_period_days: 30,
      revision_notes:
        "Cancelled cheque image is blurred; please re-upload a clear copy showing IFSC and account holder name.",
    },
    audit_logs: [
      {
        id: "aud-3",
        action: "changes_requested",
        actor_email: "ananya.rao@kangaroologistics.co.in",
        actor_role: "finance_admin",
        previous_status: "pending_credit_approval",
        new_status: "changes_requested",
        notes:
          "Cancelled cheque image is blurred; please re-upload a clear copy showing IFSC and account holder name.",
        created_at: "2026-12-22T17:05:00Z",
      },
    ],
    onedrive_logs: [],
    created_at: "2026-12-22T13:00:00Z",
    updated_at: "2026-12-22T17:05:00Z",
  },
];

export const digiLockerPack = {
  portalId: "digilocker",
  portalName: "DigiLocker (MeitY Digital Document Wallet)",
  officialDomains: ["digilocker.gov.in", "www.digilocker.gov.in", "accounts.digilocker.gov.in"],
  homepageUrl: "https://www.digilocker.gov.in/",
  serviceUrls: [
    { name: "DigiLocker Home", url: "https://www.digilocker.gov.in/" },
    { name: "Sign In", url: "https://accounts.digilocker.gov.in/signin/smart_v2" },
    { name: "Sign Up", url: "https://accounts.digilocker.gov.in/signup/smart_v2" },
    { name: "Search Issuers / Documents", url: "https://www.digilocker.gov.in/web/dashboard/issuers" },
    { name: "DigiLocker FAQs / Help", url: "https://www.digilocker.gov.in/web/faq" },
  ],
  services: [
    { id: "signin-signup", name: "Account Registration & Sign In", purpose: "Create or access a DigiLocker account linked to Aadhaar/mobile." },
    { id: "issued-docs", name: "Issued Documents", purpose: "View and download digitally signed certificates pulled directly from official issuers." },
    { id: "search-documents", name: "Search Documents by Issuer", purpose: "Locate central/state issuers (UIDAI, MoRTH, CBSE, Income Tax, universities) to fetch documents." },
    { id: "digilocker-drive", name: "DigiLocker Drive", purpose: "Store self-uploaded PDF/image scans separately from issuer-verified Issued Documents." },
  ],
  navigationMenus: [
    { menu: "Sign In / Sign Up", path: "Top Header > Sign In / Sign Up" },
    { menu: "Home / Dashboard", path: "Left Sidebar > Home" },
    { menu: "Issued Documents", path: "Left Sidebar > Issued Documents" },
    { menu: "Search Documents", path: "Left Sidebar > Search Documents" },
    { menu: "Drive", path: "Left Sidebar > Drive" },
  ],
  formFields: [
    { label: "Mobile / Aadhaar / Username", aliases: ["Mobile Number", "Aadhaar Number", "Username"], required: true, notes: "Select the matching login tab (Mobile, Aadhaar, or Username) on the Sign In screen." },
    { label: "6 Digit Security PIN", aliases: ["Security PIN", "PIN"], required: true, notes: "User enters their private 6-digit PIN directly; never share PINs with any tool." },
    { label: "Document Parameters (Roll No / Year / Registration No)", aliases: ["Roll Number", "Registration Number", "PAN", "DL Number"], required: true, notes: "Must match the issuer's official record exactly." },
  ],
  documents: [
    { name: "Aadhaar / Registered Mobile", required: true, acceptedFormats: "OTP verification during Sign Up / Fetch", notes: "Aadhaar linkage enables pulling Aadhaar-verified issued documents." },
  ],
  validationRules: [
    { rule: "Issuer Data Match", message: "Name and Date of Birth on DigiLocker must match the issuing authority's database to pull a document." },
    { rule: "Consent Checkbox", message: "User must manually read and tick issuer consent before fetching a document." },
  ],
  commonErrors: [
    { errorPattern: "No record found / Unable to fetch", cause: "Entered roll number, registration number, year, or name/DOB mismatch with issuer records.", solution: "Verify the exact spelling, year, and registration format printed on your original document and ensure your Aadhaar profile matches." },
    { errorPattern: "Issuer server not responding", cause: "Upstream issuer department API is temporarily unavailable.", solution: "Wait and try fetching again later; this is an upstream issuer delay, not a user error." },
  ],
  commonProblems: [
    { problem: "Uploaded a PDF to Drive, but portal asks for Issued Document", solution: "Drive stores self-uploads; use Search Documents to pull the official digitally verified record into Issued Documents." },
    { problem: "Forgot 6-digit Security PIN", solution: "Use the Forgot Security PIN option on the official DigiLocker Sign In screen with OTP verification." },
  ],
  workflows: [
    {
      id: "dl-signin-signup",
      title: "Registration and Sign-In Navigation",
      goalKeywords: ["sign in", "signup", "register", "login", "account"],
      steps: [
        { stepNumber: 1, title: "Click Sign In or Sign Up", menuPath: "Top Navigation > Sign In / Sign Up", targetLabels: ["Sign In", "Sign Up", "Get Started"], instruction: "Open the official DigiLocker authentication page on accounts.digilocker.gov.in.", requiredInfo: ["Mobile / Aadhaar", "6-digit PIN (entered privately)"] },
      ],
    },
    {
      id: "dl-issued-documents",
      title: "Find and Download Issued Documents",
      goalKeywords: ["issued", "download", "certificate", "view document"],
      steps: [
        { stepNumber: 1, title: "Open Issued Documents", menuPath: "Sidebar > Issued Documents", targetLabels: ["Issued Documents", "Download"], instruction: "Open Issued Documents to see fetched official records and click the PDF/download icon beside the document.", requiredInfo: ["Signed-in DigiLocker account"] },
      ],
    },
    {
      id: "dl-search-issuer",
      title: "Locate an Issuer and Document Category",
      goalKeywords: ["issuer", "search document", "board", "pan", "driving licence"],
      steps: [
        { stepNumber: 1, title: "Open Search Documents", menuPath: "Sidebar > Search Documents", targetLabels: ["Search Documents", "Explore More", "View All"], instruction: "Search by category (Central Government, State Government, Education) or issuer name (e.g. UIDAI, Ministry of Road Transport).", requiredInfo: ["Issuer Name"] },
      ],
    },
    {
      id: "dl-fetch-share",
      title: "Fetch and Share Verified Documents",
      goalKeywords: ["fetch", "get document", "share", "consent"],
      steps: [
        { stepNumber: 1, title: "Fill Issuer Parameters & Grant Consent", menuPath: "Issuer Document Form > Get Document", targetLabels: ["Get Document", "Consent"], instruction: "Enter the issuer-specific ID (such as DL number or Roll Number), review the consent checkbox yourself, and click Get Document.", requiredInfo: ["Document-specific ID", "User Consent"] },
      ],
    },
    {
      id: "dl-visibility-troubleshoot",
      title: "Troubleshoot Document Visibility / Fetch Errors",
      goalKeywords: ["not showing", "error", "no record", "missing", "visibility"],
      steps: [
        { stepNumber: 1, title: "Check Issued Documents vs Drive & Issuer Status", menuPath: "Issued Documents / FAQ", targetLabels: ["Issued Documents", "Refresh", "FAQ"], instruction: "Check whether you saved in Drive instead of Issued Documents, verify exact name/DOB match with the issuer, or retry if the issuer server is busy.", requiredInfo: ["Exact Registration/Roll Number", "DOB"] },
      ],
    },
  ],
  support: {
    faqUrl: "https://www.digilocker.gov.in/web/faq",
    contactUrl: "https://support.digitallocker.gov.in/",
    helpline: "Official ticket portal at support.digitallocker.gov.in",
  },
  sources: [
    {
      sourceTitle: "DigiLocker Official Portal — National e-Governance Division",
      sourceUrl: "https://www.digilocker.gov.in/",
      sourceDomain: "digilocker.gov.in",
      lastVerifiedDate: "2026-12-08",
      updateStatus: "Verified static portal structure; confirm issuer availability live on portal.",
    },
  ],
};

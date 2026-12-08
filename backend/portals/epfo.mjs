export const epfoPack = {
  portalId: "epfo",
  portalName: "EPFO (Employees' Provident Fund Organisation)",
  officialDomains: [
    "epfindia.gov.in",
    "www.epfindia.gov.in",
    "unifiedportal-mem.epfindia.gov.in",
    "passbook.epfindia.gov.in",
  ],
  homepageUrl: "https://www.epfindia.gov.in/",
  serviceUrls: [
    { name: "EPFO Official Home", url: "https://www.epfindia.gov.in/" },
    { name: "Member e-Sewa (UAN Portal)", url: "https://unifiedportal-mem.epfindia.gov.in/memberinterface/" },
    { name: "EPF Passbook Portal", url: "https://passbook.epfindia.gov.in/MemberPassBook/login" },
    { name: "EPFiGMS Grievance Portal", url: "https://epfigms.gov.in/" },
  ],
  services: [
    { id: "uan-services", name: "UAN Activation & Member e-Sewa", purpose: "Activate your 12-digit Universal Account Number (UAN), check UAN status, and log into Member Interface." },
    { id: "passbook", name: "Member Passbook & Balance", purpose: "View employee and employer monthly PF/EPS contributions and downloaded passbook PDF." },
    { id: "kyc", name: "Manage KYC (Bank, PAN, Aadhaar)", purpose: "Link and verify Bank Account, PAN, and Aadhaar against your UAN." },
    { id: "online-claims", name: "Online Claims (Form 31, 19, 10C, 10D)", purpose: "Submit advance or final settlement claims when eligible and KYC-verified." },
    { id: "claim-status", name: "Track Claim Status", purpose: "Check submitted claim stage, settlement status, or rejection remarks." },
  ],
  navigationMenus: [
    { menu: "Services > For Employees", path: "Home > Services > For Employees" },
    { menu: "Member UAN/Online Service (OCS/OTCP)", path: "For Employees > Member UAN/Online Service" },
    { menu: "Member Passbook", path: "For Employees > Member Passbook" },
    { menu: "Manage > KYC", path: "Member Interface > Manage > KYC" },
    { menu: "Online Services > Claim / Track Claim Status", path: "Member Interface > Online Services > Claim / Track Claim Status" },
  ],
  formFields: [
    { label: "UAN", aliases: ["Universal Account Number", "12-digit UAN"], required: true, notes: "12-digit Universal Account Number assigned to an EPF member." },
    { label: "Password", aliases: ["Member Password"], required: true, notes: "Private credential; enter directly on the official EPFO login page." },
    { label: "Captcha", aliases: ["Security Code", "Enter Captcha"], required: true, notes: "Must be entered manually." },
    { label: "Bank Account Number & IFSC", aliases: ["IFSC", "Bank Account"], required: true, notes: "Must match active bank account seeded in KYC for claim settlement." },
  ],
  documents: [
    { name: "Activated UAN & Registered Mobile", required: true, acceptedFormats: "Aadhaar-linked OTP", notes: "Online claims require Aadhaar OTP authentication and active KYC." },
    { name: "Seeded Bank / PAN / Aadhaar KYC", required: true, acceptedFormats: "Digital KYC approval (employer/UIDAI depending on type)", notes: "Check Manage > KYC before filing online claims." },
  ],
  validationRules: [
    { rule: "UAN Activation Delay", message: "Newly activated UANs may take a short sync period before Passbook login reflects data; verify official portal notice." },
    { rule: "KYC & Date of Exit", message: "Final settlement (Form 19/10C) requires Date of Exit to be updated on Service History." },
  ],
  commonErrors: [
    { errorPattern: "Invalid UAN or Password", cause: "Incorrect credentials or UAN not yet activated.", solution: "Verify UAN activation under Important Links > Activate UAN on unifiedportal-mem.epfindia.gov.in." },
    { errorPattern: "Passbook not available / Portal busy", cause: "EPFO passbook server high load or unlinked/exempted establishment.", solution: "Exempted trusts maintain PF separately; if server returns HTTP 5xx/busy, retry later." },
    { errorPattern: "Claim rejected due to KYC / Bank mismatch", cause: "Bank IFSC or member name differs from Aadhaar/EPFO record.", solution: "Update KYC under Manage > KYC and verify Name/DOB under Manage > Basic Details." },
  ],
  commonProblems: [
    { problem: "Cannot find Passbook link from epfindia.gov.in", solution: "Go to Services > For Employees > Member Passbook (opens passbook.epfindia.gov.in)." },
    { problem: "Date of Exit missing after leaving previous job", solution: "Check Manage > Mark Exit in Member e-Sewa (available after the official waiting period from last contribution) or request your employer." },
  ],
  workflows: [
    {
      id: "epfo-uan",
      title: "Find UAN-Related Services",
      goalKeywords: ["uan", "activate uan", "member interface", "for employees"],
      steps: [
        { stepNumber: 1, title: "Open Services > For Employees", menuPath: "Home > Services > For Employees", targetLabels: ["For Employees", "Services", "Member UAN/Online Service"], instruction: "Navigate to For Employees and open Member UAN/Online Service (OCS/OTCP) for UAN activation or member login.", requiredInfo: ["12-digit UAN", "Registered Mobile"] },
      ],
    },
    {
      id: "epfo-passbook",
      title: "Passbook Navigation & Balance Check",
      goalKeywords: ["passbook", "balance", "pf balance", "statement"],
      steps: [
        { stepNumber: 1, title: "Open Member Passbook", menuPath: "Home > Services > For Employees > Member Passbook", targetLabels: ["Member Passbook", "e-Passbook", "Passbook"], instruction: "Open passbook.epfindia.gov.in, enter your UAN, Password, and Captcha yourself, then choose your Member ID to view balances.", requiredInfo: ["Activated UAN", "Password", "Captcha"] },
      ],
    },
    {
      id: "epfo-kyc",
      title: "Locate KYC Services (Bank, PAN, Aadhaar)",
      goalKeywords: ["kyc", "seed", "bank", "pan", "aadhaar"],
      steps: [
        { stepNumber: 1, title: "Open Manage > KYC in Member e-Sewa", menuPath: "Member Interface > Manage > KYC", targetLabels: ["Manage", "KYC"], instruction: "Check Currently Active KYC and Pending KYC for Approval under Manage > KYC.", requiredInfo: ["Bank Account + IFSC", "PAN", "Aadhaar"] },
      ],
    },
    {
      id: "epfo-claims",
      title: "Find Claim & Withdrawal Information",
      goalKeywords: ["claim", "withdraw", "advance", "form 31", "form 19"],
      steps: [
        { stepNumber: 1, title: "Open Online Services > Claim", menuPath: "Member Interface > Online Services > Claim (Form-31, 19, 10C & 10D)", targetLabels: ["Online Services", "Claim", "Withdraw"], instruction: "Verify your Bank Account and KYC first, then open Online Services > Claim to check eligible claim forms.", requiredInfo: ["Verified Bank Account", "Aadhaar OTP"] },
      ],
    },
    {
      id: "epfo-claim-status",
      title: "View Claim Status & Troubleshoot Errors",
      goalKeywords: ["claim status", "track claim", "rejected", "error"],
      steps: [
        { stepNumber: 1, title: "Open Track Claim Status", menuPath: "Member Interface > Online Services > Track Claim Status", targetLabels: ["Track Claim Status", "Claim Status"], instruction: "View live claim stage and rejection remarks if any; use EPFiGMS (epfigms.gov.in) for unresolved delays.", requiredInfo: ["Signed-in Member Interface or Passbook"] },
      ],
    },
  ],
  support: {
    faqUrl: "https://www.epfindia.gov.in/site_en/FAQ.php",
    contactUrl: "https://epfigms.gov.in/",
    helpline: "1800-118-005 (verify hours on epfindia.gov.in)",
  },
  sources: [
    {
      sourceTitle: "Employees' Provident Fund Organisation (EPFO) Official Portal",
      sourceUrl: "https://www.epfindia.gov.in/",
      sourceDomain: "epfindia.gov.in",
      lastVerifiedDate: "2026-12-08",
      updateStatus: "Verified official navigation structure; confirm claim rules & passbook availability on portal.",
    },
  ],
};

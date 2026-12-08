export const uidaiPack = {
  portalId: "uidai",
  portalName: "UIDAI / Aadhaar Services",
  officialDomains: ["uidai.gov.in", "www.uidai.gov.in", "myaadhaar.uidai.gov.in", "tathya.uidai.gov.in"],
  homepageUrl: "https://uidai.gov.in/",
  serviceUrls: [
    { name: "UIDAI Home", url: "https://uidai.gov.in/" },
    { name: "myAadhaar Self-Service Portal", url: "https://myaadhaar.uidai.gov.in/" },
    { name: "Download Aadhaar", url: "https://myaadhaar.uidai.gov.in/genrateDownloadAadhaar" },
    { name: "Book an Appointment (Aadhaar Seva Kendra)", url: "https://appointments.uidai.gov.in/" },
    { name: "List of Supporting Documents", url: "https://uidai.gov.in/images/commdoc/List_of_Supporting_Document_for_Aadhaar_Enrolment_and_Update.pdf" },
  ],
  services: [
    { id: "update-aadhaar", name: "Update Aadhaar Details", purpose: "Update address online (via myAadhaar) or book an Aadhaar Seva Kendra appointment for biometric/demographic updates." },
    { id: "address-update", name: "Online Address Update", purpose: "Submit Proof of Address online using Aadhaar OTP authentication on myAadhaar." },
    { id: "download-eaadhaar", name: "Download e-Aadhaar", purpose: "Download a password-protected digital Aadhaar PDF after OTP verification." },
    { id: "book-appointment", name: "Book an Appointment", purpose: "Schedule an in-person slot at an Aadhaar Seva Kendra or registrar centre." },
    { id: "verify-status", name: "Check Enrolment & Update Status", purpose: "Track EID/SRN/URN update progress online." },
  ],
  navigationMenus: [
    { menu: "My Aadhaar > Update Your Aadhaar", path: "Home > My Aadhaar > Update Your Aadhaar" },
    { menu: "My Aadhaar > Get Aadhaar > Download Aadhaar", path: "Home > My Aadhaar > Get Aadhaar > Download Aadhaar" },
    { menu: "My Aadhaar > Get Aadhaar > Book an Appointment", path: "Home > My Aadhaar > Get Aadhaar > Book an Appointment" },
    { menu: "myAadhaar Login", path: "myaadhaar.uidai.gov.in > Login (Aadhaar Number + Captcha + OTP)" },
  ],
  formFields: [
    { label: "Enter Aadhaar Number", aliases: ["12-digit Aadhaar Number", "Aadhaar No", "VID"], required: true, notes: "Never share full Aadhaar numbers in public chat; enter directly on myaadhaar.uidai.gov.in." },
    { label: "Enter Captcha", aliases: ["Captcha", "Security Code"], required: true, notes: "Must be typed manually by the user." },
    { label: "Enter OTP", aliases: ["One Time Password", "OTP"], required: true, notes: "Sent to your Aadhaar-registered mobile number; never share OTPs with any assistant." },
    { label: "Enter EID / SRN / URN", aliases: ["Enrolment ID", "Service Request Number", "Update Request Number"], required: true, notes: "Used to track enrolment or update status." },
  ],
  documents: [
    { name: "Proof of Address (PoA)", required: true, acceptedFormats: "Check exact format & size limit on myAadhaar upload screen", notes: "Must match UIDAI's current List of Supporting Documents and display your name and address clearly." },
    { name: "Proof of Identity (PoI)", required: false, acceptedFormats: "Check UIDAI supporting documents list", notes: "Required for identity/name updates at Aadhaar Seva Kendra." },
  ],
  validationRules: [
    { rule: "Registered Mobile Requirement", message: "Online address update and e-Aadhaar download require OTP sent to your registered mobile number." },
    { rule: "Document clarity", message: "Uploaded scans must be legible, uncropped, and within the portal's displayed size limit." },
  ],
  commonErrors: [
    { errorPattern: "Mobile number not registered", cause: "No mobile number is linked to your Aadhaar.", solution: "Online OTP services cannot proceed; use Book an Appointment to update your mobile number at an Aadhaar Seva Kendra." },
    { errorPattern: "Invalid Captcha", cause: "Captcha mistyped or expired.", solution: "Click refresh beside the Captcha box and enter the new characters." },
    { errorPattern: "Document rejected / mismatch", cause: "Address on uploaded PoA differs from entered fields or scan is blurry.", solution: "Ensure entered address fields match your official supporting document exactly." },
  ],
  commonProblems: [
    { problem: "Need to update Name, DOB, Gender, or Biometrics", solution: "Check current myAadhaar eligibility; biometric/mobile updates require visiting an Aadhaar Seva Kendra via Book an Appointment." },
    { problem: "Downloaded e-Aadhaar PDF asks for a password", solution: "Check the official UIDAI instructions beside Download Aadhaar (typically an 8-character combination of first 4 letters of name in CAPITALS + birth year, verify on portal)." },
  ],
  workflows: [
    {
      id: "uidai-update-services",
      title: "Find Aadhaar Update Services",
      goalKeywords: ["update", "aadhaar update", "change details"],
      steps: [
        { stepNumber: 1, title: "Open My Aadhaar Menu", menuPath: "Home > My Aadhaar > Update Your Aadhaar", targetLabels: ["My Aadhaar", "Update Your Aadhaar", "Update Aadhaar"], instruction: "Hover or click My Aadhaar to see online document update and centre-based update options.", requiredInfo: ["Registered mobile for online services"] },
        { stepNumber: 2, title: "Go to myAadhaar Portal", menuPath: "myaadhaar.uidai.gov.in", targetLabels: ["Login", "Document Update", "Address Update"], instruction: "Log in directly on myaadhaar.uidai.gov.in using your Aadhaar/VID, Captcha, and OTP.", requiredInfo: ["Aadhaar/VID", "OTP"] },
      ],
    },
    {
      id: "uidai-address-update",
      title: "Address Update Requirements & Process",
      goalKeywords: ["address", "address update", "poa", "move"],
      steps: [
        { stepNumber: 1, title: "Verify Supporting PoA Document", menuPath: "UIDAI Supporting Documents List", targetLabels: ["List of Supporting Documents", "Address Update"], instruction: "Ensure you have an officially accepted Proof of Address document showing your name and current address.", requiredInfo: ["Valid Proof of Address"] },
        { stepNumber: 2, title: "Submit Address Update on myAadhaar", menuPath: "myAadhaar > Address Update", targetLabels: ["Address Update", "Update Aadhaar Online"], instruction: "Enter the new address matching your PoA word-for-word, upload the clear document, and confirm any displayed fee on the official portal.", requiredInfo: ["PoA Document", "OTP"] },
      ],
    },
    {
      id: "uidai-download-appointment",
      title: "Locate Download e-Aadhaar & Appointment Services",
      goalKeywords: ["download", "e-aadhaar", "appointment", "seva kendra"],
      steps: [
        { stepNumber: 1, title: "Open Get Aadhaar Section", menuPath: "Home > My Aadhaar > Get Aadhaar", targetLabels: ["Download Aadhaar", "Book an Appointment", "Get Aadhaar"], instruction: "Select Download Aadhaar for a digital copy or Book an Appointment for in-person biometric/mobile updates.", requiredInfo: ["Aadhaar/EID/VID + Registered Mobile"] },
      ],
    },
    {
      id: "uidai-status-verify",
      title: "Check Enrolment / Update Status & Verification",
      goalKeywords: ["status", "check", "verify", "urn", "srn", "eid"],
      steps: [
        { stepNumber: 1, title: "Open Check Enrolment & Update Status", menuPath: "Home > My Aadhaar > Check Aadhaar Status", targetLabels: ["Check Enrolment & Update Status", "Check Aadhaar Update Status"], instruction: "Enter your Enrolment ID (EID), SRN, or URN and Captcha to inspect live processing status.", requiredInfo: ["EID / SRN / URN", "Captcha"] },
      ],
    },
    {
      id: "uidai-error-guidance",
      title: "Troubleshoot Common Aadhaar Update Errors",
      goalKeywords: ["error", "rejected", "otp", "captcha", "mobile"],
      steps: [
        { stepNumber: 1, title: "Check Error Banner & Official FAQ", menuPath: "Error Message / UIDAI Help", targetLabels: ["Help", "FAQs", "Grievance"], instruction: "Identify whether the issue is mobile-OTP unavailability, Captcha mismatch, or PoA document mismatch, and follow UIDAI's official correction steps.", requiredInfo: ["SRN/URN if raising a grievance"] },
      ],
    },
  ],
  support: {
    faqUrl: "https://uidai.gov.in/en/contact-support/have-any-question.html",
    contactUrl: "https://uidai.gov.in/en/contact-support.html",
    helpline: "1947 (Toll-Free, verify availability on uidai.gov.in)",
  },
  sources: [
    {
      sourceTitle: "Unique Identification Authority of India (UIDAI) Official Portal",
      sourceUrl: "https://uidai.gov.in/",
      sourceDomain: "uidai.gov.in",
      lastVerifiedDate: "2026-12-08",
      updateStatus: "Verified static portal structure; confirm fee/document updates on uidai.gov.in.",
    },
  ],
};

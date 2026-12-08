export const passportSevaPack = {
  portalId: "passport-seva",
  portalName: "Passport Seva (Ministry of External Affairs)",
  officialDomains: ["passportindia.gov.in", "www.passportindia.gov.in", "portal2.passportindia.gov.in"],
  homepageUrl: "https://www.passportindia.gov.in/",
  serviceUrls: [
    { name: "Passport Seva Home", url: "https://www.passportindia.gov.in/" },
    { name: "New User Registration", url: "https://portal2.passportindia.gov.in/AppOnlineProject/user/RegistrationBaseAction" },
    { name: "Existing User Login", url: "https://portal2.passportindia.gov.in/AppOnlineProject/user/UserLogin" },
    { name: "Document Advisor", url: "https://www.passportindia.gov.in/AppOnlineProject/docAdvisor/attachmentAdvisorInp" },
    { name: "Fee Calculator", url: "https://www.passportindia.gov.in/AppOnlineProject/fee/feeInput" },
    { name: "Track Application Status", url: "https://portal2.passportindia.gov.in/AppOnlineProject/statusTracker/trackStatusInpNew" },
  ],
  services: [
    { id: "fresh-passport", name: "Apply for Fresh Passport", purpose: "Submit online application for a new Indian passport under Normal or Tatkaal scheme." },
    { id: "reissue-passport", name: "Re-issue / Renewal of Passport", purpose: "Renew expiring/expired passport or update personal/address details or exhausted pages." },
    { id: "appointment", name: "PSK / POPSK Appointment Scheduling", purpose: "Pay applicable fee and book an in-person biometric & document verification slot." },
    { id: "doc-advisor", name: "Document Advisor", purpose: "Check officially accepted identity, address, and birth-date documents by applicant category." },
    { id: "track-status", name: "Track Application Status", purpose: "Check processing, police verification, and dispatch status using File Number and DOB." },
  ],
  navigationMenus: [
    { menu: "New User Registration", path: "Home > New User Registration" },
    { menu: "Existing User Login", path: "Home > Existing User Login > Apply for Fresh Passport/Re-issue of Passport" },
    { menu: "Document Advisor", path: "Home > Before You Apply > Document Advisor" },
    { menu: "Fee Calculator", path: "Home > Before You Apply > Fee Calculator" },
    { menu: "Track Application Status", path: "Home > Track Application Status" },
  ],
  formFields: [
    { label: "Passport Office", aliases: ["RPO", "Passport Office District", "Register to apply at"], required: true, notes: "Select the Regional Passport Office covering your present residential address." },
    { label: "Given Name", aliases: ["First Name", "Applicant Full Legal Name", "Applicant Name"], required: true, notes: "Enter first and middle names exactly as shown on supporting ID documents." },
    { label: "Surname", aliases: ["Last Name", "Family Name"], required: false, notes: "Leave blank only if you have no surname on official ID documents; verify portal tooltip." },
    { label: "Date of Birth (DD/MM/YYYY)", aliases: ["DOB", "Birth Date", "Date of Birth"], required: true, notes: "Must use DD/MM/YYYY format and match your Proof of Date of Birth document." },
    { label: "E-mail Id", aliases: ["Email Address", "Email", "E-mail"], required: true, notes: "Used to receive registration activation link and login confirmation." },
    { label: "Login Id", aliases: ["User ID", "Username"], required: true, notes: "Choose a unique portal login ID or check availability." },
    { label: "File Number", aliases: ["Application Reference Number", "ARN"], required: true, notes: "15-character reference printed on the application receipt for status tracking." },
  ],
  documents: [
    { name: "Proof of Present Address", required: true, acceptedFormats: "Originals at PSK; verify upload rules on Document Advisor", notes: "Examples on official Document Advisor include Aadhaar, electricity/water bill, bank passbook, or registered rent agreement." },
    { name: "Proof of Date of Birth", required: true, acceptedFormats: "Originals at PSK; verify upload rules on Document Advisor", notes: "Examples include Municipal Birth Certificate, PAN Card, or Matriculation Certificate depending on applicant category." },
    { name: "Previous Passport (for Re-issue)", required: false, acceptedFormats: "Original + self-attested copies of first two and last two pages", notes: "Required only for passport renewal or re-issue applications." },
  ],
  validationRules: [
    { rule: "Date of Birth format", pattern: "DD/MM/YYYY", message: "Dates must follow DD/MM/YYYY format." },
    { rule: "Session timeout", message: "Portal sessions expire after inactivity; save progress frequently or re-login." },
    { rule: "Password & CAPTCHA", message: "User must complete registration passwords, security questions, and CAPTCHAs directly." },
  ],
  commonErrors: [
    { errorPattern: "Invalid date format", cause: "Date entered without DD/MM/YYYY slashes or invalid calendar date.", solution: "Enter Date of Birth in DD/MM/YYYY format (for example, 15/08/1998)." },
    { errorPattern: "Login Id already exists", cause: "Chosen Login ID is taken.", solution: "Click Check Availability and choose a different Login ID." },
    { errorPattern: "Session expired", cause: "Inactivity timeout on Passport Seva session.", solution: "Sign in again via Existing User Login and resume from Saved/Submitted Applications." },
  ],
  commonProblems: [
    { problem: "Unsure which documents apply to my age or Tatkaal category", solution: "Use the official Document Advisor on passportindia.gov.in before booking an appointment." },
    { problem: "Confused between Fresh Passport and Re-issue", solution: "Choose Fresh only if you have never held an Indian passport; choose Re-issue if renewing, updating details, or replacing a damaged/lost passport." },
  ],
  workflows: [
    {
      id: "ps-fresh-application",
      title: "Start a Fresh Passport Application",
      goalKeywords: ["fresh passport", "new passport", "apply", "register"],
      steps: [
        { stepNumber: 1, title: "Open New User Registration", menuPath: "Home > New User Registration", targetLabels: ["New User Registration", "Register"], instruction: "Create an account on Passport Seva if you do not already have a Login ID.", requiredInfo: ["Passport Office", "Full Name", "DOB (DD/MM/YYYY)", "Email Id"] },
        { stepNumber: 2, title: "Activate & Sign In", menuPath: "Email Activation > Existing User Login", targetLabels: ["Existing User Login", "Login"], instruction: "Activate your account from your email link, then sign in with your Login ID, Password, and CAPTCHA.", requiredInfo: ["Login Id", "Password", "CAPTCHA"] },
        { stepNumber: 3, title: "Select Fresh Passport Form", menuPath: "Applicant Home > Apply for Fresh Passport/Re-issue of Passport", targetLabels: ["Apply for Fresh Passport", "Fresh Passport"], instruction: "Choose Fresh Passport and Normal or Tatkaal type based on urgency.", requiredInfo: ["Application Type", "Booklet Type (36/60 pages)"] },
        { stepNumber: 4, title: "Complete Applicant & Address Details", menuPath: "Online Application Form", targetLabels: ["Given Name", "Date of Birth", "District", "Save My Details"], instruction: "Fill personal, family, and present residential address details matching your documents.", requiredInfo: ["Address Proof", "DOB Proof", "Emergency Contact"] },
        { stepNumber: 5, title: "Pay & Schedule PSK Appointment", menuPath: "View Saved/Submitted Applications > Pay and Schedule Appointment", targetLabels: ["Pay and Schedule", "Schedule Appointment"], instruction: "Confirm fee on the official fee screen, complete payment yourself, and print the appointment receipt.", requiredInfo: ["Verify exact fee on official Fee Calculator before payment"] },
      ],
    },
    {
      id: "ps-reissue",
      title: "Passport Renewal or Re-issue",
      goalKeywords: ["renew", "reissue", "re-issue", "expired"],
      steps: [
        { stepNumber: 1, title: "Sign In to Existing Account", menuPath: "Home > Existing User Login", targetLabels: ["Existing User Login", "Login"], instruction: "Log in with your Passport Seva Login ID (or register if new to the online portal).", requiredInfo: ["Login Id", "Password"] },
        { stepNumber: 2, title: "Choose Re-issue of Passport", menuPath: "Applicant Home > Apply for Fresh Passport/Re-issue of Passport", targetLabels: ["Re-issue", "Apply for Fresh Passport/Re-issue"], instruction: "Select Re-issue and pick the exact reason (validity expired, pages exhausted, change in particulars, etc.).", requiredInfo: ["Previous Passport Number", "Date of Issue & Expiry", "Place of Issue"] },
        { stepNumber: 3, title: "Check Document Requirements & Book Slot", menuPath: "Document Advisor & Appointment", targetLabels: ["Document Advisor", "Pay and Schedule"], instruction: "Carry your original previous passport and self-attested copies to your PSK appointment.", requiredInfo: ["Original Old Passport", "Address/Particulars Change Proof if applicable"] },
      ],
    },
    {
      id: "ps-appointment",
      title: "Find Application & Appointment Section",
      goalKeywords: ["appointment", "slot", "psk", "schedule"],
      steps: [
        { stepNumber: 1, title: "Open Saved / Submitted Applications", menuPath: "Applicant Home > View Saved/Submitted Applications", targetLabels: ["View Saved/Submitted Applications", "Schedule Appointment"], instruction: "Select your submitted Application Reference Number (ARN).", requiredInfo: ["ARN / File Reference"] },
        { stepNumber: 2, title: "Check Appointment Availability", menuPath: "Before You Apply > Appointment Availability", targetLabels: ["Appointment Availability", "Pay and Schedule"], instruction: "Select your Passport Office and nearest PSK/POPSK to view available dates.", requiredInfo: ["Passport Office", "Preferred PSK"] },
      ],
    },
    {
      id: "ps-documents",
      title: "Understand Document Requirements",
      goalKeywords: ["document", "checklist", "proof", "required"],
      steps: [
        { stepNumber: 1, title: "Open Official Document Advisor", menuPath: "Home > Before You Apply > Document Advisor", targetLabels: ["Document Advisor", "Documents"], instruction: "Select Fresh or Re-issue, applicant category (Adult/Minor), and application type (Normal/Tatkaal) to see the exact official list.", requiredInfo: ["Applicant Category", "Application Type"] },
      ],
    },
    {
      id: "ps-error-help",
      title: "Resolve Validation Error or Missing Field",
      goalKeywords: ["error", "invalid", "missing", "date", "district"],
      steps: [
        { stepNumber: 1, title: "Locate Highlighted Field", menuPath: "Active Form", targetLabels: ["Date of Birth", "District", "Email"], instruction: "Check the red validation banner and correct DD/MM/YYYY format or empty mandatory fields marked with *.", requiredInfo: ["Match ID card spelling and DD/MM/YYYY format"] },
      ],
    },
  ],
  support: {
    faqUrl: "https://www.passportindia.gov.in/AppOnlineProject/online/faqServicesAvailable",
    contactUrl: "https://www.passportindia.gov.in/AppOnlineProject/online/callCenter",
    helpline: "1800-258-1800 (verify hours on official Contact page)",
  },
  sources: [
    {
      sourceTitle: "Passport Seva Official Portal — Ministry of External Affairs",
      sourceUrl: "https://www.passportindia.gov.in/",
      sourceDomain: "passportindia.gov.in",
      lastVerifiedDate: "2026-12-08",
      updateStatus: "Verified static portal structure; verify current fees and slot rules live on portal.",
    },
  ],
};

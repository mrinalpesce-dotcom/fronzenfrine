export const parivahanPack = {
  portalId: "parivahan",
  portalName: "Parivahan Sewa (MoRTH — Sarathi & Vahan)",
  officialDomains: [
    "parivahan.gov.in",
    "www.parivahan.gov.in",
    "sarathi.parivahan.gov.in",
    "vahan.parivahan.gov.in",
    "echallan.parivahan.gov.in",
  ],
  homepageUrl: "https://parivahan.gov.in/parivahan/",
  serviceUrls: [
    { name: "Parivahan Home", url: "https://parivahan.gov.in/parivahan/" },
    { name: "Sarathi (Driving / Learner Licence)", url: "https://sarathi.parivahan.gov.in/" },
    { name: "Vahan (Vehicle Registration Services)", url: "https://vahan.parivahan.gov.in/" },
    { name: "e-Challan Portal", url: "https://echallan.parivahan.gov.in/" },
  ],
  services: [
    { id: "learners-licence", name: "Learner's Licence (LL) via Sarathi", purpose: "Apply for a new Learner's Licence, upload documents, and take online/RTO LL test depending on State rules." },
    { id: "driving-licence", name: "Driving Licence (DL) Application & Renewal", purpose: "Apply for permanent Driving Licence after holding a valid Learner's Licence, or renew/duplicate DL." },
    { id: "slot-booking", name: "Appointment & Slot Booking", purpose: "Book LL test, DL driving test, or RTO document verification slots on Sarathi." },
    { id: "vehicle-services", name: "Vehicle Related Services (Vahan)", purpose: "Check RC status, pay road tax, transfer ownership, or update hypothecation/mobile number." },
    { id: "challan-status", name: "e-Challan & Application Status", purpose: "Check/pay pending traffic challans and track Sarathi/Vahan application numbers." },
  ],
  navigationMenus: [
    { menu: "Online Services > Driving Licence Related Services", path: "Home > Online Services > Driving Licence Related Services (Sarathi)" },
    { menu: "Online Services > Vehicle Related Services", path: "Home > Online Services > Vehicle Related Services (Vahan)" },
    { menu: "Online Services > e-Challan", path: "Home > Online Services > e-Challan" },
    { menu: "Sarathi > Apply for Learner Licence / Driving Licence", path: "Sarathi (Select State) > Apply for Learner Licence / Driving Licence" },
    { menu: "Sarathi > Appointments / Application Status", path: "Sarathi (Select State) > Appointments / Application Status" },
  ],
  formFields: [
    { label: "Select State Name", aliases: ["State", "Select State"], required: true, notes: "Sarathi and Vahan workflows and fees vary by State/UT RTO." },
    { label: "Application Number", aliases: ["Appl No", "Application No"], required: true, notes: "Generated after submitting Step 1 of Learner/Driving Licence application." },
    { label: "Date of Birth (DD-MM-YYYY)", aliases: ["DOB", "Date of Birth"], required: true, notes: "Check whether the active Sarathi form expects DD-MM-YYYY or DD/MM/YYYY in its placeholder." },
    { label: "Vehicle Registration Number", aliases: ["Regn No", "Vehicle No", "Challan Number"], required: true, notes: "Required on Vahan and e-Challan lookups." },
  ],
  documents: [
    { name: "Proof of Age & Address", required: true, acceptedFormats: "Check exact KB & PDF/JPEG limits on Sarathi Upload Documents step", notes: "Accepted list is shown per State inside Sarathi." },
    { name: "Photo & Signature", required: true, acceptedFormats: "JPEG (verify exact dimensions on upload screen)", notes: "Not required separately in States supporting Aadhaar e-KYC contactless flow—confirm on State prompt." },
    { name: "Form 1 / Form 1A (Medical Certificate)", required: false, acceptedFormats: "PDF", notes: "Form 1A medical certificate applies to specific categories such as applicants aged 40+ or transport licences; verify on portal." },
  ],
  validationRules: [
    { rule: "State Selection Required", message: "You must select your State before Sarathi/Vahan menus and forms appear." },
    { rule: "Learner Licence Prerequisite", message: "A permanent Driving Licence application generally requires an existing valid Learner Licence number." },
  ],
  commonErrors: [
    { errorPattern: "Invalid Date of Birth / Format", cause: "Sarathi status/appointment screens may expect DD-MM-YYYY vs DD/MM/YYYY.", solution: "Match the separator shown right inside the Date of Birth placeholder on the open page." },
    { errorPattern: "Slot not available / Quota full", cause: "Selected RTO test slots are full for the chosen date.", solution: "Check Appointments > LL/DL Slot Booking on another date or nearby permitted RTO." },
  ],
  commonProblems: [
    { problem: "Stuck after submitting basic application on Sarathi", solution: "Use Application Status with your Application Number and DOB to see the exact pending stage (Upload Documents, Fee Payment, or Slot Booking)." },
    { problem: "Unsure whether to pick Sarathi or Vahan", solution: "Use Sarathi (Driving Licence Related Services) for Learner/Driving Licences; use Vahan (Vehicle Related Services) for RC/vehicle tax." },
  ],
  workflows: [
    {
      id: "parivahan-ll",
      title: "Find Learner's Licence (LL) Services",
      goalKeywords: ["learner", "ll", "learning licence", "learning license"],
      steps: [
        { stepNumber: 1, title: "Open Driving Licence Related Services", menuPath: "Home > Online Services > Driving Licence Related Services", targetLabels: ["Driving Licence Related Services", "Online Services", "Apply for Learner Licence"], instruction: "Open Sarathi, select your State, and choose Apply for Learner Licence.", requiredInfo: ["State", "Age & Address Proof", "Aadhaar (if contactless)"] },
      ],
    },
    {
      id: "parivahan-dl",
      title: "Driving Licence (DL) Application Steps",
      goalKeywords: ["driving licence", "driving license", "dl", "permanent licence"],
      steps: [
        { stepNumber: 1, title: "Select Apply for Driving Licence on Sarathi", menuPath: "Sarathi (Select State) > Apply for Driving Licence", targetLabels: ["Apply for Driving Licence", "Driving Licence Related Services"], instruction: "Select your State, enter your valid Learner's Licence Number and DOB, verify vehicle class, upload documents, pay fees, and book a driving test slot.", requiredInfo: ["Valid Learner's Licence Number", "DOB"] },
      ],
    },
    {
      id: "parivahan-slots",
      title: "Find Appointment & Slot-Booking Sections",
      goalKeywords: ["appointment", "slot", "booking", "test date"],
      steps: [
        { stepNumber: 1, title: "Open Appointments Menu on Sarathi", menuPath: "Sarathi > Appointments > LL/DL Test Slot Booking", targetLabels: ["Appointments", "Slot Booking", "DL Test Slot"], instruction: "Enter Application Number, Date of Birth, and Verification Code to choose an RTO date and time slot.", requiredInfo: ["Application Number", "DOB"] },
      ],
    },
    {
      id: "parivahan-vahan",
      title: "Locate Vehicle Related Services (Vahan)",
      goalKeywords: ["vehicle", "rc", "vahan", "registration", "road tax", "ownership"],
      steps: [
        { stepNumber: 1, title: "Open Vehicle Related Services", menuPath: "Home > Online Services > Vehicle Related Services", targetLabels: ["Vehicle Related Services", "Vahan"], instruction: "Select your State and RTO, then enter Vehicle Registration Number to access RC, tax, and permit services.", requiredInfo: ["State", "Vehicle Registration Number"] },
      ],
    },
    {
      id: "parivahan-challan-status",
      title: "Challan & Application Status Services",
      goalKeywords: ["challan", "echallan", "fine", "application status", "track"],
      steps: [
        { stepNumber: 1, title: "Open e-Challan or Application Status", menuPath: "Online Services > e-Challan / Sarathi > Application Status", targetLabels: ["e-Challan", "Application Status", "Check Challan Status"], instruction: "Use e-Challan (echallan.parivahan.gov.in) with Challan/Vehicle/DL number for traffic fines, or Application Status on Sarathi to track licence progress.", requiredInfo: ["Application Number or Challan/Vehicle Number"] },
      ],
    },
  ],
  support: {
    faqUrl: "https://parivahan.gov.in/parivahan//en/content/faq",
    contactUrl: "https://parivahan.gov.in/parivahan//en/content/contact-us",
    helpline: "0120-4925505 (Vahan/Sarathi Helpdesk, verify hours on Contact Us)",
  },
  sources: [
    {
      sourceTitle: "Parivahan Sewa Official Portal — Ministry of Road Transport & Highways",
      sourceUrl: "https://parivahan.gov.in/parivahan/",
      sourceDomain: "parivahan.gov.in",
      lastVerifiedDate: "2026-12-08",
      updateStatus: "Verified official navigation structure; confirm State-specific fees and rules on Sarathi/Vahan.",
    },
  ],
};

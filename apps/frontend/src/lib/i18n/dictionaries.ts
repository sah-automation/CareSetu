// PHASE-2.6 T03 (#194): app-wide typed bilingual string dictionaries,
// generalized from the proven patient-auth-wizard string table (blueprint
// §9.2, spec #191 decision 5). No i18n framework: typed per-locale objects
// with keys grouped by surface (`auth.*`, later tickets add `home.*`,
// `nav.*`, ...) so new sections land without merge friction.
//
// REQ-006 bilingual parity: every key must exist in both locales with the
// same shape. `hi` is annotated as `Dictionary` (= typeof en) so TypeScript
// rejects a missing or reshaped key at compile time; the bilingual parity
// unit test re-enforces it mechanically at runtime (a key missing from
// either locale fails the suite).

/**
 * The locales the app ships, with their native (language-internal) display
 * names. A native name never translates with the surrounding locale, so these
 * live here on the i18n config surface (coding-standards §9.1/§9.2 - a locale
 * change is a single edit, not a source sweep) rather than as scattered JSX
 * option literals or in the per-locale dictionaries. Every language picker
 * renders from this list, and Lang is derived from it so the code set exists
 * once.
 */
export const SUPPORTED_LOCALES = [
  { code: "hi", nativeName: "हिंदी" },
  { code: "en", nativeName: "English" },
] as const;

export type Lang = (typeof SUPPORTED_LOCALES)[number]["code"];

const SETTING_LABELS_EN = {
  "cache.enabled": {
    label: "Cache Enabled",
    description: "Master switch for the read cache. Takes effect immediately.",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
    yes: "Yes",
    no: "No",
  },
  "redis.enabled": {
    label: "Redis Enabled",
    description:
      "Master switch for the Redis backend. Falls back to in-memory when off.",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
    yes: "Yes",
    no: "No",
  },
  "redis.max_connections": {
    label: "Redis Max Connections",
    description: "Maximum connections in the Redis pool (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "redis.socket_connect_timeout_seconds": {
    label: "Redis Socket Connect Timeout (seconds)",
    description:
      "Seconds to wait while opening a Redis connection (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "redis.socket_timeout_seconds": {
    label: "Redis Socket Timeout (seconds)",
    description:
      "Seconds to wait for a Redis socket response (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "redis.consent_ttl_seconds": {
    label: "Consent Cache TTL (seconds)",
    description: "Time-to-live for cached consent grants (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "redis.directory_ttl_seconds": {
    label: "Directory Cache TTL (seconds)",
    description: "Time-to-live for cached directory entries (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "redis.rate_limit_key_prefix": {
    label: "Rate Limit Key Prefix",
    description: "Prefix for Redis rate-limit keys (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "cache.ttl_seconds": {
    label: "Cache TTL (seconds)",
    description: "Default time-to-live for cached entries (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "cache.max_entries": {
    label: "Cache Max Entries",
    description:
      "Maximum entries held in the in-memory cache (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "scaling.max_workers": {
    label: "Max Workers",
    description: "Maximum worker processes/threads (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "scaling.queue_timeout_seconds": {
    label: "Queue Timeout (seconds)",
    description:
      "Seconds a request waits in queue before timing out (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "scaling.rate_limit_rps": {
    label: "Rate Limit (requests/sec)",
    description: "Maximum requests per second (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
  "scaling.rate_limit_backend": {
    label: "Rate Limit Backend",
    description:
      "Backend used for rate limiting: redis or memory (applied at boot).",
    validationRequired: "Enter a value.",
    validationNumber: "Enter a valid number.",
  },
};

const SETTING_LABELS_HI = {
  "cache.enabled": {
    label: "कैश सक्षम",
    description: "रीड कैश का मास्टर स्विच। तुरंत लागू होता है।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
    yes: "हाँ",
    no: "नहीं",
  },
  "redis.enabled": {
    label: "रेडिस सक्षम",
    description: "रेडिस बैकएंड का मास्टर स्विच। बंद होने पर इन-मेमोरी पर वापस।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
    yes: "हाँ",
    no: "नहीं",
  },
  "redis.max_connections": {
    label: "रेडिस अधिकतम कनेक्शन",
    description: "रेडिस पूल में अधिकतम कनेक्शन (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "redis.socket_connect_timeout_seconds": {
    label: "रेडिस सॉकेट कनेक्ट टाइमआउट (सेकंड)",
    description: "रेडिस कनेक्शन खोलने का इंतज़ार (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "redis.socket_timeout_seconds": {
    label: "रेडिस सॉकेट टाइमआउट (सेकंड)",
    description: "रेडिस सॉकेट रिस्पॉन्स का इंतज़ार (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "redis.consent_ttl_seconds": {
    label: "कंसेंट कैश TTL (सेकंड)",
    description: "कैश किए गए कंसेंट रिकॉर्ड की टाइम-टू-लिव (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "redis.directory_ttl_seconds": {
    label: "डायरेक्टरी कैश TTL (सेकंड)",
    description: "कैश किए गए डायरेक्टरी एंट्रीज़ की टाइम-टू-लिव (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "redis.rate_limit_key_prefix": {
    label: "रेट लिमिट की प्रीफिक्स",
    description: "रेडिस रेट-लिमिट कीज़ का प्रीफिक्स (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "cache.ttl_seconds": {
    label: "कैश TTL (सेकंड)",
    description: "कैश एंट्रीज़ का डिफ़ॉल्ट टाइम-टू-लिव (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "cache.max_entries": {
    label: "कैश अधिकतम एंट्रीज़",
    description: "इन-मेमोरी कैश में अधिकतम एंट्रीज़ (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "scaling.max_workers": {
    label: "अधिकतम वर्कर",
    description: "अधिकतम वर्कर प्रक्रियाएँ/थ्रेड (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "scaling.queue_timeout_seconds": {
    label: "क्यू टाइमआउट (सेकंड)",
    description: "टाइमआउट से पहले रिक्वेस्ट का क्यू इंतज़ार (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "scaling.rate_limit_rps": {
    label: "रेट लिमिट (रिक्वेस्ट/सेकंड)",
    description: "अधिकतम रिक्वेस्ट प्रति सेकंड (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
  "scaling.rate_limit_backend": {
    label: "रेट लिमिट बैकएंड",
    description: "रेट लिमिटिंग के लिए बैकएंड: रेडिस या मेमोरी (बूट पर लागू)।",
    validationRequired: "एक मान दर्ज करें।",
    validationNumber: "सही संख्या दर्ज करें।",
  },
};

const en = {
  // auth.* surface - the patient OTP wizard's copy, moved verbatim from
  // otpState.ts (PHASE-2 T9, #60). Byte-stable by contract: the deployed
  // live smoke asserts parts of it literally (spec #191 decision 16).
  auth: {
    brand: "CareSetu",
    tagline: "Your health, connected",
    phoneLabel: "Mobile number",
    phonePlaceholder: "10-digit mobile number",
    getCode: "Get verification code",
    verify: "Verify & continue",
    resend: "Resend code",
    backToEdit: "Edit number",
    codeLabel: "Verification code",
    codeHint: "6-digit code sent by SMS to",
    codeExpires: "Code expires in",
    resendIn: (s: number) => `Resend in ${s}s`,
    attemptsLeft: (n: number) =>
      `${n} ${n === 1 ? "attempt" : "attempts"} left`,
    noAttempts: "No attempts left. Request a new code.",
    wrongCode: (n: number) =>
      `Wrong code. ${n} ${n === 1 ? "attempt" : "attempts"} left.`,
    badPhone: "Enter a valid 10-digit Indian mobile number.",
    shortCode: "Enter the full 6-digit code.",
    lockout: (m: number) =>
      `Too many failed attempts. Verification locked for ${m} min.`,
    resendEarly: (s: number) => `Cooldown active. Resend in ${s}s.`,
    expiredOrUsed:
      "This code has expired or was already used. Request a new one.",
    latestWins: "A new code was sent. The previous code is no longer valid.",
    duplicateNotice:
      "This number is already registered - verifying logs you in.",
    verifiedTitle: "Identity verified",
    verifiedBody: "Your number is verified and your session is ready.",
    goHome: "Go to CareSetu home",
    welcome: "One verified identity for your entire health journey.",
    stepPhone: "Phone",
    stepVerify: "Verify",
    stepDone: "Done",
    stepProgress: "Sign in progress",
    valueProps: [
      "One stable identity - no duplicate accounts",
      "Your record stays yours, shared only with your consent",
      "Works in English and Hindi",
    ],
    networkError: "Could not reach the server. Check your connection.",
    smsFailed: "We could not send the code. Try again in a moment.",
    suspendedNotice:
      "This number is suspended. Contact support for assistance.",
    notRegistered:
      "This number was never registered. Go back and get a code first.",
    sessionTitle: "You're signed in",
    sessionBody: "Your identity is verified and your health journey is ready.",
    signedInAs: (phone: string) => `Signed in as ${phone}`,
    signOut: "Sign out",
  },

  // doneScreen.* surface - #536: the shared verified-login handoff screen
  // rendered after a successful OTP verify (patient flow #536; the doctor
  // flow #537 consumes the same component). #581 made it a loading mask
  // rather than a countdown: `openingDashboard` is the one status line for
  // the whole life of the screen and names the indeterminate progress
  // indicator, and no key here carries a digit. `goToDashboard` is the
  // always-available CTA, which navigates through the host's own readiness
  // gate (#578's hook). The remaining keys are the doctor handoff's
  // practice/destination facts (US-3): values come from data, labels from here.
  doneScreen: {
    openingDashboard: "Opening your dashboard",
    goToDashboard: "Go to Dashboard",
    practiceLabel: "Practice",
    specialtyLabel: "Specialty",
    destinationLabel: "Destination",
    consoleDestination: "Doctor console",
  },

  // staffAuth.* surface - PHASE-2.6 T10 (#201): the split-auth staff entry
  // (/staff/login), partner status screens, and the scoped staff-role picker.
  // Pages only this phase: submits name Phase 5 honestly, never fake success.
  staffAuth: {
    login: {
      brand: "CareSetu",
      subtitle: "Staff sign-in - doctor, lab, chemist",
      heading: "Sign in",
      emailLabel: "Email",
      emailPlaceholder: "you@example.com",
      passwordLabel: "Password",
      showPassword: "Show",
      hidePassword: "Hide",
      forgotPassword: "Forgot password?",
      signIn: "Sign in",
      phoneLabel: "Phone number",
      phonePlaceholder: "10-digit mobile number",
      phoneInvalid: "Enter a valid phone number.",
      mfaCodeLabel: "Authentication code (2FA)",
      mfaHelp: "Enter the 6-digit code from your authenticator app.",
      mfaSubmit: "Verify code",
      codeRequired: "Enter the 6-digit code.",
      codeInvalid: "The code must be exactly 6 digits.",
      newHereTitle: "New to CareSetu?",
      newHereBody:
        "Register your practice or business - our team verifies before you are listed.",
      registerDoctor: "Doctor",
      registerLab: "Lab",
      registerChemist: "Chemist",
      emailInvalid: "Enter a valid email address.",
      passwordRequired: "Enter your password.",
      summaryTitle: (n: number) =>
        `${n} ${
          n === 1 ? "field needs" : "fields need"
        } attention before you continue.`,
      phase5Notice:
        "Sign-in is not connected yet: staff authentication arrives in Phase 5. Nothing was sent or saved just now.",
      invalidCredentials: "Incorrect email or password.",
      accountLocked:
        "This account is temporarily locked after repeated failures. Try again in about 15 minutes or reset your password.",
      genericError:
        "Something went wrong, please check your credentials and try again.",
      invalidOperatorCode: "Invalid authentication code. Please try again.",
      // Partner phone-OTP mode (F014-T07 #467): partner staff sign in with
      // phone + SMS code, mirroring the patient wizard's interaction copy.
      getCode: "Get verification code",
      // #573: the code step's own top-level heading, so a partner can tell which
      // step they are on without reading the copy around it. Deliberately not
      // `heading` ("Sign in"): that names the page, this names the step.
      codeStepTitle: "Enter the verification code",
      codeLabel: "Verification code",
      codeHint: "6-digit code sent by SMS to",
      codeExpires: "Code expires in",
      resend: "Resend code",
      backToEdit: "Edit number",
      resendIn: (s: number) => `Resend in ${s}s`,
      attemptsLeft: (n: number) =>
        `${n} ${n === 1 ? "attempt" : "attempts"} left`,
      noAttempts: "No attempts left. Request a new code.",
      wrongCode: (n: number) =>
        `Wrong code. ${n} ${n === 1 ? "attempt" : "attempts"} left.`,
      shortCode: "Enter the full 6-digit code.",
      lockout: (m: number) =>
        `Too many failed attempts. Verification locked for ${m} min.`,
      resendEarly: (s: number) => `Cooldown active. Resend in ${s}s.`,
      expiredOrUsed:
        "This code has expired or was already used. Request a new one.",
      latestWins: "A new code was sent. The previous code is no longer valid.",
      suspendedNotice:
        "This account is suspended. Contact support for assistance.",
      noAccount:
        "No doctor, lab or chemist account was found for this number. Register your practice or business to get started.",
      networkError: "Could not reach the server. Check your connection.",
      smsFailed: "We could not send the code. Try again in a moment.",
      demoOtp: (code: string) => `Demo OTP: ${code}`,
      verifiedTitle: "Identity verified",
      verifiedBody: "Your practice is verified and your console is ready.",
      // #566: the terminal step's own submit label. The handoff is up and the
      // sign-in submit control is gone by then, so this only ever names the
      // state - it must never read as "request a code" again.
      verifiedSubmit: "Continue",
    },
    pending: {
      badge: "Under Verification",
      headerTitle: "Application status",
      title: "Your application is being verified",
      submittedLabel: "Submitted",
      applicationLabel: "Application",
      verifyingLabel: "Being verified",
      windowLabel: "Expected review window",
      detailPlaceholder: "Shown once staff accounts go live (Phase 5)",
      windowValue: "Within 48 hours",
      infoBanner:
        "You are not listed publicly until activated. We will call or message you if anything more is needed.",
      helpCta: "Help: contact the CareSetu team",
      loadError:
        "Could not load your application status. Please check your connection and try again.",
    },
    rejected: {
      badge: "Rejected",
      headerTitle: "Application status",
      title: "We could not verify your application",
      reasonHeading: "Reason:",
      reasonPlaceholder:
        "The specific reason appears here once operator review goes live (Phase 5).",
      fixNote:
        "Fix the issue and resubmit - your corrected upload goes straight back into verification; you do not start over.",
      resubmitCta: "Re-upload and resubmit",
      resubmitStubNotice:
        "Resubmission opens with Phase 5 - nothing was resubmitted just now.",
      helpCta: "Help: contact the CareSetu team",
      loadError:
        "Could not load your rejection details. Please check your connection and try again.",
      appealProcessing: "Submitting your appeal...",
      appealSuccess:
        "Appeal submitted. You are back in the verification queue.",
    },
    picker: {
      title: "Choose a role to continue",
      sub: "This account holds more than one staff role. Pick which console to open - you can switch later from the top bar.",
      doctorDesc: "Queue, cases, patients, profile",
      partnerDesc: "Orders, history, settlements, profile",
      operatorDesc: "Verifications, disputes, audit",
    },

    // register.* surface - PHASE-2.6 T11 (#202): the four-step provider
    // application wizard (/staff/register, blueprint §4.3). Client-side
    // validation mirrors the planned Phase 5 field schemas (prototype
    // provider-register.html is the binding copy spec); error keys below are
    // produced by providerRegisterState.ts and resolved with t.errors[key].
    register: {
      subtitle:
        "Apply now - our team verifies every credential before you are listed.",
      stepperLabel: "Registration steps",
      steps: [
        "Account basics",
        "Identity",
        "Credentials",
        "Review & declarations",
      ],
      typeBadge: {
        doctor: "Doctor application",
        lab: "Lab application",
        chemist: "Chemist application",
      },
      typeLabels: { doctor: "Doctor", lab: "Lab", chemist: "Chemist" },
      back: "Back",
      continueCta: "Continue",
      submitApplication: "Submit application",
      // FEAT-014 T08 (#468): phone-confirmation step between review and
      // landing - the OTP card itself reuses the staffAuth.login copy; only
      // the step's own heading and submit label live here.
      phoneConfirm: {
        title: "Confirm your phone",
        helper:
          "We texted a 6-digit code to this number to keep your application tied to a phone you control. Enter the code to finish - your details are saved.",
        confirmCode: "Confirm code",
      },
      summaryTitle: (n: number) =>
        `${n} ${
          n === 1 ? "field needs" : "fields need"
        } attention before you continue.`,
      accountTitle: "Account basics",
      identityTitleDoctor: "Professional identity",
      identityTitlePartner: "Business identity",
      credentialsTitle: "Credentials upload",
      credentialsNote:
        "Photos or PDFs. Files are checked by our team; nothing is listed publicly until activation.",
      reviewTitle: "Review & declarations",
      fields: {
        fullName: "Full name",
        fullNamePlaceholder: "e.g. Dr. Asha Kumar",
        email: "Email",
        emailPlaceholder: "you@example.com",
        password: "Password",
        passwordHelp:
          "Strength: use 12+ characters with a number and a symbol.",
        mobile: "Mobile for alerts",
        mobilePlaceholder: "10-digit mobile number",
        degreeName: "Name as per degree",
        degreeNamePlaceholder: "Exactly as printed on your certificate",
        council: "State medical council",
        councilPlaceholder: "Select your council",
        city: "City",
        cityPlaceholder: "e.g. Daltonganj",
        languages: "Languages spoken",
        languagesPlaceholder: "e.g. Hindi, English",
        businessName: "Business name",
        address: "Address",
        serviceArea: "Service area",
        serviceAreaPlaceholder: "e.g. Daltonganj + 15 km",
        ownerContact: "Owner contact",
      },
      optionalSuffix: "(optional)",
      mobilePrefix: "+91",
      councils: [
        "Jharkhand State Medical Council",
        "Bihar State Medical Council",
        "Other",
      ],
      slots: {
        councilCert: {
          label: "State medical council registration certificate",
          hint: "Upload photo/PDF",
        },
        degrees: {
          label: "Degree certificates (MBBS / MD)",
          hint: "Upload photo/PDF",
        },
        photoId: { label: "Government photo ID", hint: "Aadhaar / PAN / DL" },
        businessReg: {
          label: "Business registration",
          hint: "GST / trade license",
        },
        accreditations: { label: "Accreditations", hint: "NABL / ISO if held" },
        kyc: { label: "Owner KYC", hint: "Government photo ID" },
        drugLicense: {
          label: "Drug license (Form 20/21)",
          hint: "Upload photo/PDF",
        },
        shopLicense: { label: "Shop license", hint: "Municipal trade license" },
      },
      uploadPrompt: "Upload photo/PDF",
      removeFile: "Remove",
      review: {
        applicant: "Applicant",
        email: "Email",
        mobile: "Mobile for alerts",
        notProvided: "Not provided",
        type: "Type",
        credentialsAttached: "Credentials attached",
        fileCount: (n: number) => `${n} ${n === 1 ? "file" : "files"}`,
        noFile: "Nothing attached yet",
      },
      declarations: {
        truth: "I declare the information and documents provided are true.",
        consent: "I consent to credential verification by CareSetu.",
        terms: "I accept the Terms of Service.",
      },
      errors: {
        fullNameRequired: "Enter your full name.",
        emailInvalid: "Enter a valid email address.",
        passwordWeak:
          "Use at least 12 characters including a number and a symbol.",
        mobileRequired: "Enter your mobile number.",
        mobileInvalid: "Enter a valid 10-digit Indian mobile number.",
        degreeNameRequired: "Enter your name as per degree.",
        councilRequired: "Select your state medical council.",
        cityRequired: "Enter your city.",
        languagesRequired: "Enter the languages you speak with patients.",
        businessNameRequired: "Enter the business name.",
        addressRequired: "Enter the business address.",
        serviceAreaRequired: "Enter the area you serve.",
        ownerContactInvalid:
          "Enter the owner's valid 10-digit Indian mobile number.",
        uploadRequired: "Attach this document to continue.",
        uploadWrongType:
          "Only photos (JPEG, PNG, WebP) or PDF files work here.",
        uploadTooLarge: "Files must be 10 MB or smaller.",
        declarationRequired: "Tick this declaration to continue.",
      },
      phase5Notice:
        "Submission is not connected yet: applications arrive in Phase 5. Nothing was sent or saved just now.",
      submitting: "Submitting...",
      traceWithId: (traceId: string) => `Trace: ${traceId}`,
      errorsSubmitLocationRequired:
        "Unable to determine your location. Please allow location access and try again.",
      errorsSubmitUnexpected: "An unexpected error occurred. Please try again.",
    },
  },

  // doctor.* surface - PROGRAM landing inside the doctor console (Phase 5,
  // doctor landing page, P5 FE #291). String keys come from the binding
  // doctor-resolved view; bilingual parity is compile-time enforced via
  // Dictionary = typeof en.
  doctor: {
    welcome: (displayName: string) => `Welcome, ${displayName}`,
    doctorLabel: "Doctor",
    doctorWithPhone: (phone: string) => `Doctor (${phone})`,
    workspaceActive: "Your doctor workspace is active.",
    statusHeading: "Status",
    profileActive:
      "Your profile is active and verified. You can begin accepting consultations.",
    nextStepsHeading: "Next Steps",
    nextSteps: [
      "- Complete your professional profile (coming soon)",
      "- Browse the patient directory (Phase 6)",
      "- Start a consultation from a patient record",
    ],
  },

  // home.* surface - the resolved public homepage's copy (PHASE-2.6 T09,
  // #200), carried over verbatim from the finalized PROTO-PHASE-2.6 view
  // home-resolved.html; the specialty-chip labels the prototype left
  // untranslated get their Hindi strings here so REQ-006 parity holds for
  // every rendered node. Copy rules baked in: categories are marketing
  // navigation over specialties - no disease-based program promises (G1);
  // the directory empty state stays honest about launch status (G2).
  home: {
    nav: {
      doctors: "Doctors",
      labs: "Labs",
      chemists: "Chemists",
    },
    authButton: {
      login: "Login",
      dashboard: "Dashboard",
    },
    hero: {
      eyebrow: "Verified providers near you",
      h1: "Find trusted doctors, labs and chemists near you",
      sub: "Ready to be seen? Start searching below",
      careLabel: "Care",
      searchLabel: "Search",
      typeLabel: "Provider type",
      typeDoctor: "Doctor",
      typeLab: "Lab",
      typeChemist: "Chemist",
      searchPlaceholder: "Condition, procedure or doctor name",
      locationLabel: "Location",
      locationPlaceholder: "Daltonganj, JH",
      cta: "Find care",
      getStarted: "Get started",
    },
    chips: {
      title: "Common needs",
      headline: "Top-searched specialties",
      generalPhysician: "General Physician",
      pediatrician: "Pediatrician",
      gynecologist: "Gynecologist",
      dentist: "Dentist",
      bloodTest: "Blood test",
      xRay: "X-ray",
      fullBodyCheckup: "Full body checkup",
      medicineDelivery: "Medicine delivery",
    },
    tiles: {
      eyebrow: "Browse",
      title: "Browse by category",
      doctorsSub: "GP, Pediatrician, Gynecologist, Dentist",
      labsSub: "Blood tests, X-ray, full body checkup",
      chemistsSub: "Medicine delivery with e-prescription",
      explore: "Explore doctors",
      exploreLabs: "Explore labs",
      exploreChemists: "Explore chemists",
    },
    featured: {
      eyebrow: "Directory",
      title: "Featured doctors",
      viewAll: "View all doctors",
      verified: "Verified",
      viewProfile: "View profile",
      consultLabel: "consult",
      carouselPrev: "Scroll cards left",
      carouselNext: "Scroll cards right",
      carouselLabel: "Featured doctors",
      carouselHint: "Swipe or use the arrows to see more",
      emptyTitle: "Directory launching soon in Daltonganj",
      emptyBody:
        "We verify every provider before listing. No doctors are shown until their credentials clear verification.",
      emptyCta: "Get started as a patient",
    },
    how: {
      eyebrow: "The care loop",
      title: "How CareSetu works",
      sub: "Three steps from search to a record you control.",
      aiTag: "AI assisted",
      s1t: "Find a provider",
      s1b: "Search verified doctors, labs and chemists near you.",
      s2t: "Share symptoms by voice",
      s2b: "AI drafts a pre-summary - your doctor always reviews it before anything moves forward.",
      s3t: "Everything stays in one place",
      s3b: "Prescriptions, reports and records live in your health record, shared only with your consent.",
    },
    trust: {
      eyebrow: "Trust & consent",
      title: "Built on consent, not surprises",
      t1: "Credentials verified before listing",
      t2: "Nothing is shared without your consent",
      t3: "Your records, your control - revocable anytime",
      privacy: "Privacy & terms",
    },
    providers: {
      eyebrow: "Supply side",
      title: "Are you a provider?",
      sub: "Register now - our team verifies before you are listed.",
      doctorT: "Are you a doctor?",
      doctorB: "Reach patients looking for verified care in your city.",
      labT: "Run a lab?",
      labB: "Receive booked-test orders and file reports digitally.",
      chemistT: "Own a chemist shop?",
      chemistB: "Fill approved e-prescriptions and grow your counter.",
      register: "Register",
    },
    finalCta: {
      title: "Start with your health record",
      sub: "One free account keeps your records, bookings and orders together.",
    },
    footer: {
      patients: "Patients",
      providersCol: "Providers",
      companyLegal: "Company & legal",
      why: "Why CareSetu",
      whyNote:
        "Verified providers, consent-first sharing, and one record for your whole family - built for Daltonganj and peri-urban care.",
      findDoctors: "Find doctors",
      findLabs: "Find labs",
      findChemists: "Find chemists",
      howItWorks: "How it works",
      regDoctor: "Register as doctor",
      regLab: "Register as lab",
      regChemist: "Register as chemist",
      staffLogin: "Staff login",
      about: "About",
      privacy: "Privacy",
      terms: "Terms",
      contact: "Contact",
      meta: "\u00a9 CareSetu - serving Daltonganj & peri-urban areas",
      operatorConsole: "Operator console",
    },
  },

  // patientHome.* surface - PHASE-2.7 T1 (#499), the reworked patient home
  // (PROTO-2.7 binding: a full-width greeting strip above a responsive
  // two-column feed). The greeting is i18n-driven: the saved first name is
  // interpolated when one exists, the generic greeting stands in when none is
  // saved. Feed-card copy lands with the sibling PROTO-2.7 tickets.
  //
  // #500: the slim one-line profile banner lives here too (PROTO-2.7
  // `profile.banner` copy, re-keyed to the home surface) - a dismissible
  // nudge, never a blocking gate, gone entirely once name/age/gender exist.
  patientHome: {
    welcome: (firstName: string) => `Namaste, ${firstName}`,
    welcomeGuest: "Namaste",
    greetSub: "Good to see you. What would you like to do today?",
    banner: "Add your name, age & gender to start a visit",
    bannerCta: "Complete profile",
    bannerDismiss: "Dismiss profile reminder",
  },

  // loc.* surface - #501, the patient location chip and its single-city picker
  // sheet (PROTO-2.7 binding, shell-light.html #location-sheet). The picker
  // lists only the launch beachhead today, explicitly marked single-city with a
  // coming-soon note for future cities; choosing it persists the area through
  // the profile draft/save flow (REQ-008 single-service-area). `cities` is keyed
  // by the service-area enum id (lib/location/serviceArea) so the enum stays the
  // single source of truth and each id carries its localized label.
  loc: {
    aria: "Change my location",
    title: "My location",
    desc: "Used to find care near you and saved to your profile. Find Care and medicine checkout respect it.",
    cities: {
      Daltonganj: "Daltonganj",
    },
    citySub: "Daltonganj + peri-urban",
    more: "More cities coming soon",
    apply: "Apply location",
  },

  // search.* surface - #502, the home search card (PROTO-2.7 binding,
  // shell-light.html `.search-card`): the Doctor / Lab / Chemist scope pills
  // reuse the provider-type tri-state as display-driven scope, and the search
  // bar routes to scoped Find Care (`/patient/find?type=...&q=...`). The
  // directory is the single filter source - this card never searches itself.
  search: {
    scopeAria: "Search scope",
    doctor: "Doctor",
    lab: "Lab",
    chemist: "Chemist",
    // #509: distinct from `aria` - the placeholder hints at what can be
    // searched ("Doctor, lab, test or medicine") while the label announces the
    // screen's search purpose ("Search care near you"). Both kept EN/HI.
    placeholder: "Doctor, lab, test or medicine",
    aria: "Search care near you",
    go: "Search",
    seeAll: "See all",
  },

  // rec.* surface - #503, the "Recommended near you" rail (PROTO-2.7 binding,
  // shell-light.html `.rec`). A sibling of the home search card: fetches the
  // active scope's verified directory entries so patients can jump straight to
  // verified care near them. Card-internal labels (Verified, distance,
  // specialty/type words) reuse the directory.* card language - this surface
  // only owns the rail's own heading and states.
  rec: {
    title: "Recommended near you",
    aria: "Recommended care near you",
    loading: "Finding care near you...",
    emptyTitle: "No verified providers nearby yet",
    emptyBody: "As providers in Daltonganj get verified, they appear here.",
    providerFallback: "CareSetu provider",
  },

  // services.* surface - #504, the fixed 4-tile services grid (PROTO-2.7
  // binding, shell-light.html `.services-grid`): Consult a doctor, Book a lab
  // test, Start visit (the accent tile) and Order medicine - in that fixed
  // order. Order medicine renders marked Soon and never navigates (`soon`);
  // the other three tiles are one-tap actions. The consult and lab tiles reuse
  // the scoped Find Care destinations the home search card (#502) owns; Start
  // visit points at the live intake start (the center accent of the patient
  // tab bar).
  services: {
    title: "Services",
    doctor: "Consult a doctor",
    lab: "Book a lab test",
    chemist: "Order medicine",
    start: "Start visit",
    soon: "Soon",
  },

  // actions.* surface - #505, the home "Action required" card (PROTO-2.7
  // binding, shell-light.html `actions.*`). Hidden entirely when nothing is
  // pending. Today the only source is pending patient-consent requests
  // (consent log filtered to status "requested"): each row names the requester
  // and scope, and Allow / Not now answer it through the existing grant-
  // requested and decline flows. Rx substitute/refund and booking
  // confirmations are future sources and are deliberately not stubbed.
  actions: {
    title: "Action required",
    consentBadge: "Consent",
    consentRequest: (name: string, scope: string) =>
      `${name} requested access to your ${scope}.`,
    allow: "Allow",
    deny: "Not now",
    actionFailed: "Couldn't update. Please try again.",
  },

  // recent.* surface - #506, the home "Recent activity" card (PROTO-2.7
  // binding, shell-light.html `recent.*`). Shows the top few record-timeline
  // events (consultations, prescriptions, lab results, metric logs) rendered
  // through the shared My Record describe/format helper, so the card only owns
  // its heading, the View all destination copy and the fresh-record empty
  // state. Per-type badge labels are reused from record.badge, never re-keyed.
  recent: {
    title: "Recent activity",
    all: "View all",
    loading: "Loading your recent activity...",
    empty: "Your activity will appear here",
    emptyBody:
      "After your first consult, completed visits, reports and logs show up here. Find a doctor below to get started.",
  },

  // health.* surface - #507, the home "Health snapshot" right-rail card
  // (PROTO-2.7 binding, shell-light.html `health.*`). Honest by construction:
  // the last logged metric and latest report are derived from the record
  // timeline when they exist; when either is absent the card says Soon instead
  // of inventing values. The binding's demo-only KPI copy (bpValue, bpWhen,
  // report1 etc.) is deliberately never shipped - only derived facts render
  // numbers and dates here.
  health: {
    title: "Health snapshot",
    metricLabel: "Last logged metric",
    trackSoon: "Health tracking",
    teaser: "Track your blood pressure & sugar",
    teaserBody:
      "Daily logging and trends arrive with Health tracking. Your data stays under your consent control.",
    reportsTitle: "Reports",
    reportSoon: "Lab reports appear here once available",
    soon: "Soon",
    loading: "Loading your health snapshot...",
  },

  // directory.* surface - PHASE-6 T05a (#317), the public /directory browse
  // page (blueprint §3.1 row 2 look, PROTO-PHASE-6 finalized views are the
  // visual binding). Copy rules baked in: the location indicator is the fixed
  // launch beachhead (REQ-008) - never promise multi-city search; filters are
  // provider type + doctor specialty (closed pick-list), never disease
  // browsing (G1); the wider-area fallback labels results honestly "outside
  // your area" with every other filter preserved (glossary).
  directory: {
    heading: {
      all: "Find verified care near you",
      doctor: "Find doctors near you",
      lab: "Find labs near you",
      chemist: "Find chemists near you",
    },
    subtitle:
      "Only activated providers with valid credentials are listed, sorted by distance.",
    searchLabel: "Search providers",
    searchPlaceholder: "Search by name or specialty",
    searchCta: "Search",
    filtersLabel: "Filter by provider type and specialty",
    typeAll: "All",
    typeDoctor: "Doctors",
    typeLab: "Labs",
    typeChemist: "Chemists",
    verified: "Verified",
    locationDaltonganj: "Daltonganj",
    distanceKm: (km: string) => `${km} km`,
    resultsCount: (n: number) =>
      `${n} ${n === 1 ? "provider" : "providers"} found`,
    loading: "Searching providers...",
    emptyTitle: "No providers found for this search",
    emptyBody: "Try broadening your search or check nearby areas.",
    clearSearch: "Clear search",
    outsideAreaLabel: "Showing providers outside your area",
    outsideAreaBody:
      "Nothing matched within your area with the filters you chose, so here are the nearest available providers. Your filters are kept.",
    errorTitle: "We could not load the directory",
    errorBody: "Check your connection and try again.",
    retry: "Try again",
    experienceYears: (n: number) => `${n} years experience`,
    photoAlt: (name: string) => `${name}'s photo`,
    clinic: "Clinic",
    address: "Address",
    fee: "Consultation fee",
    rangeLabel: (start: string, end: string) => `${start} \u2013 ${end}`,
    prevWeek: "Previous week",
    nextWeek: "Next week",
    more: "More",
    viewAll: "View all",
    appts: (n: number) => `${n} appts`,
    slots: (n: number) => `${n} slots`,
    windows: (n: number) => `${n} windows`,
    videoVisit: "Video visits",
    homeCollection: "Home collection",
    delivery: "Delivery",
    noAppts: "No appts",
    noSlots: "No slots",
    noWindows: "No windows",
    today: "Today",
    mon: "Mon",
    tue: "Tue",
    wed: "Wed",
    thu: "Thu",
    fri: "Fri",
    sat: "Sat",
    sun: "Sun",
    monthNavPrev: "Previous month",
    monthNavNext: "Next month",
    ratingReviews: (n: number) => `${n} reviews`,
    selectionOpen: "Open",
    selectionClosed: "Closed",
    selectionPast: "Past",
    filtersCta: "Filters",
    activeFiltersLabel: "Active filters",
    clearQuery: "Clear query",
    clearTypeFilter: "Clear type filter",
    clearSpecialty: "Clear specialty",
    clearLocation: "Clear location",
    filterSheet: {
      title: "Filters",
      description: "Narrow the results with the filters below.",
      locationLabel: "Location",
      locationPlaceholder: "City or area",
      specialtyLabel: "Specialty",
      consultTypeLabel: "Consultation type",
      consultAll: "All",
      consultInClinic: "In-clinic",
      consultOnline: "Online",
      testTypeLabel: "Test type",
      servicesLabel: "Services",
      availabilityLabel: "Availability",
      availabilityAnyTime: "Any time",
      availabilityOpenNow: "Open now",
      reset: "Reset",
      showCount: (n: number, noun: string) => `Show ${n} ${noun}`,
      nounDoctors: "doctors",
      nounLabs: "labs",
      nounChemists: "chemists",
      filterHomeCollection: "Home collection",
      filterNABL: "NABL accredited only",
      filterHomeDelivery: "Home delivery",
      filterEPrescription: "E-prescription delivery",
      filterGeneric: "Generic medicines",
      filterCountSuffix: (n: number) => `+${n}`,
      labTestTypes: [
        { id: "blood_tests", label: "Blood tests" },
        { id: "x_ray", label: "X-ray" },
        { id: "full_body", label: "Full body checkup" },
        { id: "pathology", label: "Pathology" },
        { id: "ecg", label: "ECG" },
      ],
      labServices: [
        { id: "home_collection", label: "Home collection" },
        { id: "nabl", label: "NABL accredited only" },
      ],
      chemistServices: [
        { id: "home_delivery", label: "Home delivery" },
        { id: "e_prescription", label: "E-prescription delivery" },
        { id: "generic", label: "Generic medicines" },
      ],
    },
  },

  // providerProfile.* surface - PHASE-6 T06 (#312): the public provider
  // profile at /providers/:id (blueprint §3.1 row 5, PROTO-PHASE-6
  // doctor-profile.html / partner-profile.html as the visual binding). Shows
  // only the verified-safe fields the profile API returns - name, partner
  // type, doctor specialty, service area, the verified indicator and the
  // verified credential type + expiry labels. `provider` is the display word
  // legal in this route's copy; `partner` stays the domain word in data.
  providerProfile: {
    verifiedByCareSetu: "Verified by CareSetu",
    verified: "Verified",
    active: "Active",
    credentialsHeading: "Credentials",
    credentialsAndLicensesHeading: "Credentials & licenses",
    practiceDetailsHeading: "Practice details",
    detailsHeading: "Details",
    typeLabel: "Type",
    // PHASE-6 profile redesign (#968): the two-column prototype layout's copy -
    // the hero's price line, the trust cue's per-type titles, the details card's
    // services row, the CTA titles, and the whole right rail (month grid + map).
    trustDoctorTitle: "Council registration verified",
    trustPartnerTitle: "License verified",
    servicesHeading: "Services",
    ctaDoctorTitle: "Book a consultation",
    ctaPartnerTitle: "Book a test",
    // #968 left-column completeness: the prototype's practice/details grid,
    // hero fee label, OPD strip prefix, and per-type CTA notes.
    consultationFeeLabel: "consultation fee",
    opdLabel: "OPD",
    specialtyLabel: "Specialty",
    consultationTypesLabel: "Consultation types",
    locationLabel: "Location",
    accreditationLabel: "Accreditation",
    serviceAreaLabel: "Service area",
    homeCollectionLabel: "Home collection",
    reportTurnaroundLabel: "Report turnaround",
    ctaDoctorBody:
      "Availability and slot booking will be available in a future phase.",
    ctaPartnerBody:
      "Test booking and report filing will be available in a future phase.",
    availability: {
      heading: "Availability",
      ariaLabel: "Availability for the whole month",
      sub: (kind: string) => `${kind} \u00b7 whole month in one view`,
      kinds: {
        doctor: "Consultation slots",
        lab: "Home collection windows",
        chemist: "Delivery windows",
      },
      prevMonth: "Previous month",
      nextMonth: "Next month",
      legendOpen: {
        doctor: "Slots open",
        lab: "Collection open",
        chemist: "Delivery open",
      },
      legendClosed: {
        doctor: "No slots",
        lab: "Closed",
        chemist: "Closed",
      },
      legendToday: "Today",
      cellOpen: {
        doctor: (n: number) => `${n} slots`,
        lab: (n: number) => `${n} open`,
        chemist: (n: number) => `${n} open`,
      },
      cellClosed: {
        doctor: "No slots",
        lab: "Closed",
        chemist: "Closed",
      },
      cellAriaOpen: {
        doctor: (n: number) => `${n} consultation slots`,
        lab: (n: number) => `${n} home-collection windows`,
        chemist: (n: number) => `${n} delivery windows`,
      },
      cellAriaClosed: {
        doctor: "no slots",
        lab: "closed",
        chemist: "closed",
      },
      cellAriaPast: "past date",
      selectedOpen: {
        doctor: (label: string, n: number, hours: string | null) =>
          hours
            ? `${label} \u00b7 ${n} consultation slots \u00b7 ${hours}`
            : `${label} \u00b7 ${n} consultation slots`,
        lab: (label: string, n: number, hours: string | null) =>
          hours
            ? `${label} \u00b7 ${n} home-collection windows \u00b7 ${hours}`
            : `${label} \u00b7 ${n} home-collection windows`,
        chemist: (label: string, n: number, hours: string | null) =>
          hours
            ? `${label} \u00b7 ${n} delivery windows \u00b7 ${hours}`
            : `${label} \u00b7 ${n} delivery windows`,
      },
      selectedClosed: {
        doctor: (label: string) =>
          `${label} \u00b7 No slots \u00b7 clinic closed`,
        lab: (label: string) =>
          `${label} \u00b7 Closed \u00b7 no home collection`,
        chemist: (label: string) => `${label} \u00b7 Closed \u00b7 no delivery`,
      },
      selectedPast: (label: string) => `${label} \u00b7 Past date`,
    },
    map: {
      heading: "Location & directions",
      ariaLabel: "Location and directions",
      ariaTravelMode: "Travel mode",
      drive: "Drive",
      walk: "Walk",
      transit: "Transit",
      getDirections: "Get directions",
      openMap: "Open map",
      addressMissing: "No address declared yet",
    },
    // #619: the DECLARED disclaimer - what the provider says about itself, as
    // opposed to the verified band above, which is what the platform checked.
    // It is now a one-line note on the details card (the #968 layout folds the
    // declared fields into that card), and the copy still has to make the split
    // legible in words: a patient must not have to infer which half of the page
    // we are standing behind.
    declaredNote:
      "The provider's own details. CareSetu has not checked them - only the credentials above are verified.",
    declaredPracticeHeading: "Clinic",
    declaredAddressHeading: "Address",
    declaredConsultingHeading: "Consulting",
    declaredAboutHeading: "About",
    clinicNameLabel: "Clinic name",
    specialtiesLabel: "Specialties",
    languagesLabel: "Languages",
    consultingDaysLabel: "Consulting days",
    consultingHoursLabel: "Consulting hours",
    // The address parts are NOT re-declared here. `doctorProfile` already owns a
    // label for each of the same five fields - the same form the doctor fills in,
    // for the same fact - and a second set of Hindi words for "Locality" would be
    // a second place to reword it and a second place to get it wrong. The band
    // reads those maps. The one exception is the landmark: the editor's copy says
    // "optional" because that is an instruction to the doctor filling a form, and
    // on a patient-facing page a landmark they saved is not optional - so that
    // word is ours and only ours.
    declaredLandmarkLabel: "Landmark",
    yearsOfExperience: (years: number) =>
      years === 1 ? "1 year of experience" : `${years} years of experience`,
    experienceLabel: "Experience",
    expiresOn: (date: string) => `Expires ${date}`,
    credentialTypes: {
      medical_registration: "Medical registration",
      qualification_certificate: "Qualification certificate",
      lab_license: "Lab license",
      accreditation: "Accreditation",
      drug_license: "Drug license",
      pharmacist_registration: "Pharmacist registration",
    },
    typeDoctor: "Doctor",
    typeLab: "Laboratory",
    typeChemist: "Chemist",
    breadcrumbDirectory: "Directory",
    loadingProfile: "Loading profile",
    comingSoon: "Coming soon",
    comingSoonBody: "Booking and ordering will be available in a future phase.",
    notFoundTitle: "Provider not found",
    notFoundBody:
      "This provider is either not listed in the directory or is no longer active. Only activated and verified providers appear here.",
    notFoundCta: "Browse the directory",
    loadError: "We could not load this provider profile.",
    retry: "Try again",
  },

  // consent.* surface - PHASE-2.6 T12 (#203): the reusable consent-moment
  // bottom sheet (blueprint §5.10, finalized PROTO-PHASE-2.6 view
  // consent-sheet.html). Labels/buttons are component-owned; the per-request
  // content (requester, scope, validity) is host-supplied - the demo keys
  // under `demo` carry it for the patient-surface demo integration point.
  // Copy rules baked in: scope is always specific, never blanket wording;
  // denial explains plainly what stays blocked and never nags.
  consent: {
    title: "Sharing permission",
    whoLabel: "Who is asking",
    whatLabel: "What they will see",
    howLongLabel: "For how long",
    verifiedBadge: "Verified",
    allow: "Allow",
    deny: "Not now",
    logLink: "See all permissions",
    grantedNote: "Allowed - recorded in your consent log.",
    deniedNote:
      "No problem. Without permission the lab cannot attach your history to this booking - you can still book, just without record sharing.",
    demo: {
      badge: "Demo care action",
      cardTitle: "Book a lab test",
      cardBody:
        "This booking wants to attach your recent history so the doctor has context. Nothing is shared unless you allow it.",
      cta: "Continue booking",
      requesterName: "Sahyog Path Lab",
      requesterContext: "via your booking · Dr. A. Kumar reference",
      scope: "Your prescriptions from the last 3 months",
      validity:
        "This one booking only. You can revoke anytime in My Record → Consent log.",
      allowedProceed: "Your booking continues - your history is attached.",
      standingDenial: "You chose Not now earlier - nothing has been shared.",
    },
  },

  // profile.* surface - PHASE-2.6 T13 (#204): the first-login profile-
  // completion wizard (blueprint §5.9, finalized PROTO-PHASE-2.6 view
  // profile-completion.html is the binding copy spec). Step/copy keys carry
  // the prototype's pc.* strings; nudge/gate/demo keys extend the §5.9 rules
  // (browse never gated; intake/booking gated on basics; medicine-delivery
  // checkout gated on area; skips resurface as gentle Home nudges - never
  // modals).
  profile: {
    title: "Welcome! Set up your profile",
    sub: "Three quick steps. You can skip the optional ones and finish later.",
    pageTitle: "Complete your profile",
    steps: ["Required", "Optional", "Optional"],
    s1: "About you",
    s2: "Health tracking (optional)",
    s2sub:
      "Turn on daily logging for blood pressure or sugar - we will remind you gently.",
    s3: "Contact & photo (optional)",
    name: "Full name",
    namePlaceholder: "e.g. Asha Devi",
    age: "Age",
    agePlaceholder: "Years",
    gender: "Gender",
    genderPlaceholder: "Select",
    genders: { female: "Female", male: "Male", other: "Other" },
    langLabel: "Language preference",
    bp: "Blood pressure",
    sugar: "Blood sugar",
    photo: "Profile photo",
    photoPrompt: "Upload photo",
    area: "Area / address",
    areaPlaceholder: "Ward, mohalla, landmark",
    ec: "Emergency contact",
    ecPlaceholder: "+91",
    skip: "Skip for now",
    continueCta: "Continue",
    finish: "Finish",
    meterLabel: "Profile complete",
    errors: {
      nameRequired: "Enter your full name.",
      ageRequired: "Enter your age.",
      ageInvalid: "Enter age as a whole number between 1 and 120.",
      genderRequired: "Select your gender.",
    },
    nudges: {
      basicsTitle: "Add your name to start a visit",
      basicsBody: "Care actions need a named record - it takes one minute.",
      trackingTitle: "Turn on health tracking",
      trackingBody:
        "Daily BP or sugar logging switches on gentle due-card reminders.",
      photoTitle: "Add a profile photo",
      photoBody: "Helps providers confirm they are treating the right person.",
      areaTitle: "Add your area for medicine delivery",
      areaBody: "Delivery checkout needs an area or address to ship to.",
      emergencyTitle: "Add an emergency contact",
      emergencyBody:
        "One phone number we can reach if something urgent happens.",
      dismiss: "Dismiss",
      completeCta: "Complete profile",
    },
    gate: {
      basicsExplain:
        "A named record (name, age, gender) is required for care actions - add it here to continue.",
      areaExplain:
        "Medicine delivery needs your area or address - add it here to continue.",
    },
    // save.* - PHASE-8.1 T2 (#488): Finish persistence state surfaced by the
    // wizard hosts (complete page + inline gate) while PUT /v1/me/profile runs.
    save: {
      saving: "Saving your profile...",
      saved: "Profile saved",
      error:
        "We could not save your profile. Please check your connection and try again.",
    },
    // settings.* - Profile & Settings page (#522): the patient account surface
    // for editing identity basics, gated on a complete name/age/gender.
    settings: {
      title: "Profile & Settings",
      sub: "Your name, age, and gender help us keep your care records correct.",
      basics: "Personal details",
      save: "Save changes",
      blocked: "Enter your name, age, and gender to save your profile.",
    },
    demo: {
      badge: "Demo care actions",
      title: "Care-action gating",
      body: "Browsing Find Care and My Record is never gated. Care actions check your profile at the moment you act:",
      intake: "Start visit (intake)",
      booking: "Book appointment",
      checkout: "Medicine delivery - go to checkout",
      proceedNote:
        "This action clears gating - the real intake/booking/checkout flows arrive in their build phases.",
    },
  },

  // profileZones.* - PHASE-8.1 #548: the three-zone patient profile page
  // (US-24/US-25). Identity carries the editable profile fields plus the photo
  // control (upload/preview/remove against the private photo endpoint, #533);
  // HealthBackground is a placeholder zone the next ticket fills; Settings
  // carries notification preferences, the default language, consent-grant
  // management, and the data export/delete leads. A "coming soon" string is
  // used only where the capability genuinely does not exist yet, so the page
  // never promises a control that would do nothing.
  profileZones: {
    identityHeading: "Identity",
    identitySub:
      "How you appear on your care record and to the providers you see",
    photoHeading: "Profile photo",
    photoHelp:
      "JPEG, PNG or WebP, up to 5MB. Shared only with providers you consent with.",
    photoUpload: "Upload photo",
    photoReplace: "Replace photo",
    photoRemove: "Remove photo",
    photoFailed: "We could not update your photo. Please try again.",
    healthHeading: "Health background",
    healthSub:
      "What your providers should know about you before they treat you",
    healthPending:
      "You have not added a health background yet. Add your allergies, conditions and current medicines below.",
    healthLoading: "Loading your health background...",
    healthLoadFailed: "We could not load your health background.",
    healthRetry: "Try again",
    bloodGroupLabel: "Blood group",
    bloodGroupPlaceholder: "For example, B+",
    listHint: "Write one item per line.",
    conditionsLabel: "Conditions",
    conditionsPlaceholder: "For example, Asthma",
    allergiesLabel: "Allergies",
    allergiesPlaceholder: "For example, Penicillin",
    medicationsLabel: "Current medicines",
    medicationsPlaceholder: "For example, Salbutamol inhaler",
    immunizationsLabel: "Immunizations",
    immunizationsPlaceholder: "For example, Tetanus in 2024",
    familyHistoryLabel: "Family history",
    familyHistoryPlaceholder: "For example, Father - diabetes",
    snapshotSave: "Save health background",
    snapshotSaved: "Health background saved.",
    snapshotSaveFailed:
      "We could not save your health background. Please try again.",
    snapshotSharedNote:
      "Your doctors with an active relationship with you can see this health background.",
    metricsHeading: "Height and weight",
    metricsSub: "Your measurements over time, newest first.",
    metricsEmpty: "You have not added any height or weight measurements yet.",
    metricsLoading: "Loading your measurements...",
    metricsLoadFailed: "We could not load your measurements.",
    // The series is a server-paged list; the rest is one tap away rather than
    // silently absent.
    metricsLoadMore: "Show earlier measurements",
    metricsLoadingMore: "Loading earlier measurements...",
    metricsMoreFailed: "We could not load the earlier measurements.",
    heightLabel: "Height (cm)",
    weightLabel: "Weight (kg)",
    // The units stand on their own in a measurement row, where the label is
    // already spoken by the value's own column heading.
    heightUnit: "cm",
    weightUnit: "kg",
    recordedAtLabel: "Measured on",
    metricAdd: "Add measurement",
    metricAdded: "Measurement added.",
    metricAddFailed: "We could not add that measurement. Please try again.",
    metricNotRecorded: "Not recorded",
    metricValueRequired: "Enter a height, a weight, or both.",
    metricValueNotANumber: "Use numbers only, like 170 or 68.5.",
    // The bounds are interpolated from the constants the same form enforces
    // (lib/health-background/form.ts), so a change to what the client accepts
    // cannot leave the message quoting a different range.
    metricHeightRange: (min: number, max: number) =>
      `Enter a height between ${min} and ${max} cm.`,
    metricWeightRange: (min: number, max: number) =>
      `Enter a weight between ${min} and ${max} kg.`,
    metricRecordedAtRequired: "Tell us when this was measured.",
    metricDateInvalid: "That date could not be read. Pick it again.",
    // The one-time first-save confirmation (US-21/US-22/US-23, ADR-0018). Plain
    // language about exactly who gains visibility, what they will see, and how
    // to take it back - never a blanket "your data will be shared" line. The
    // backend stamps this acknowledgment once and never re-asks, so the sheet
    // opens only before that first acknowledged save.
    healthConsentTitle: "Share your health background?",
    healthConsentBody:
      "Saving your health background for the first time makes it visible to the doctors you have an active relationship with. They will see your blood group, conditions, allergies, current medicines, immunizations and family history.",
    healthConsentRecall:
      "You can take back this access at any time from Who can see your records, further down this page.",
    healthConsentConfirm: "Save and share",
    healthConsentCancel: "Not now",
    settingsHeading: "Settings",
    notificationsHeading: "Notifications",
    notificationsHelp:
      "Choose which reminders CareSetu sends you. Arriving with the next release.",
    notificationsSoon: "Coming soon",
    notificationLabels: {
      appointment_reminders: "Appointment reminders",
      prescription_updates: "Prescription updates",
      report_ready: "Reports ready",
      care_messages: "Messages from your provider",
    },
    languageHeading: "Default language",
    languageHelp:
      "The language your care record uses. You can change it in Identity above.",
    consentHeading: "Who can see your records",
    consentSub:
      "Every access you have granted. Revoking one stops future access from that provider.",
    consentEmpty: "You have not shared your records with anyone yet.",
    consentLoading: "Loading your consent grants...",
    consentLoadFailed: "We could not load your consent grants.",
    consentRetry: "Try again",
    consentRevoke: "Revoke access",
    consentRevokeTitle: "Revoke access?",
    consentRevokeBody: (name: string) =>
      `${name} will not be able to see your records from now on. Access already made stays in your access history.`,
    consentRevokeConfirm: "Revoke",
    consentRevokeCancel: "Keep access",
    consentRevokeDone: "Access revoked.",
    consentRevokeFailed: "We could not revoke that access. Please try again.",
    dataHeading: "Your data",
    dataExport: "Download a copy of my data",
    dataExportHelp: "Everything we hold about you, as a file.",
    dataDelete: "Delete my account and data",
    dataDeleteHelp: "Permanently remove your account and care records.",
    dataSoon: "Coming soon",
    scopeLabels: {
      consultations: "Consultations",
      prescriptions: "Prescriptions",
      lab_results: "Lab results",
      metrics: "Metrics",
      health_background: "Health background",
      full_record: "Full record",
    },
    // Shown when the backend returns a scope this build has no label for. The
    // patient must never read a raw snake_case token as though it were a name,
    // and the revoke control stays available regardless: an unlabelled scope is
    // still access they hold and can give back.
    consentScopeOther: "Other parts of your record",
  },

  // nav.* surface - the typed nav-config labels (PHASE-2.6 T06, #197).
  // One entry per NavItemDef.labelKey across all four role configs; the
  // bottom tabs / top-nav / sidebar all render through this section.
  nav: {
    home: "Home",
    find: "Find Care",
    start: "Start",
    record: "My Record",
    inbox: "Inbox",
    bookings: "Bookings & Orders",
    profileSettings: "Profile & Settings",
    more: "More",
    // #525/#526: the account cluster's sign-out row in both the mobile More
    // sheet and the desktop dropdown. Spell "Log out" as two words per spec
    // #520 vocabulary.
    logOut: "Log out",
    // #604: the doctor landing area is the doctor's Dashboard, not a "Queue".
    // Value-only change on this one key: NavItemDef.key stays "queue" and
    // href stays /doctor, so the route and every test id derived from that key
    // (nav-queue, tab-queue, more-queue) are untouched, while the sidebar and
    // the phone tab bar - both fed from NAV_CONFIG.doctor and both resolving
    // this same labelKey - move together and cannot drift.
    queue: "Dashboard",
    cases: "Cases",
    patients: "Patients",
    orders: "Orders",
    history: "History",
    settlements: "Settlements",
    profile: "Profile",
    verifications: "Verifications",
    disputes: "Disputes",
    audit: "Audit",
    // #708: the operator Observability console (plan-phase14 §9.2). A live
    // entry, so it needs a label in both locales like every other destination.
    observability: "Observability",
    // #737: the Business lens destination inside the Observability console. The
    // label lands here ahead of the sidebar destination that renders it (#744
    // owns the console's IA): spec #717 decision 34 makes a new nav label a
    // both-locales build gate, so shipping the English half alone would fail the
    // parity test rather than quietly fall back.
    business: "Business",
    // #738: the Reliability lens destination, on the same terms as `business`
    // above - both locales ship together or the parity test fails.
    reliability: "Reliability",
    // #874 / #876: metrics + quality & security section labels. Both locales
    // ship together (bilingual parity gate).
    metrics: "Metrics",
    qualitySecurity: "Quality & Security",
    // #743: the Product lens destination. Same both-locales gate as the two
    // labels above (#717 decision 34).
    product: "Product",
    // #744: the Observability group's own sub-destination labels - its landing
    // Overview, the four existing AI panels and the Batch 2 Settings
    // placeholder. Both locales ship together (#717 decisions 27/34); the
    // parity test plus the Dictionary type are the gate.
    overview: "Overview",
    cost: "Cost",
    usage: "Usage",
    quality: "Quality",
    health: "Health",
    security: "Security",
    settings: "Settings",
    // #794: the Evals page destination inside the Observability console.
    evals: "Evals",
    // #538: section-group labels for the redesigned full-shell sidebar. Nav
    // items declare a group via NavItemDef.group; the sidebar composes ordered
    // labeled groups from these keys.
    sections: {
      work: "Work",
      account: "Account",
      // #744: the operator console's Observability section (spec #717
      // decision 28) - the disclosure parent's group membership.
      observability: "Observability",
      // #874 / #876: new sidebar section groups for the split observability IA.
      metrics: "Metrics",
      reliability: "Reliability",
      qualitySecurity: "Quality & Security",
    },
    // #574: the sidebar's collapse control. Two flat keys, not one conditional
    // function - this namespace carries plain strings only, like `logOut`,
    // `more` and `sections` above. Each names the ACTION, so the polarity
    // flips with the rail: the collapsed rail's control says "expand".
    collapseSidebar: "Collapse sidebar",
    expandSidebar: "Expand sidebar",
  },

  // evals.* surface - #794: the operator Evals page (PHASE-14B Batch 2).
  evals: {
    title: "Evals",
    description:
      "The active evaluation dataset, judge run progress, judge scores, and agreement.",
    noDatasetTitle: "No active dataset",
    noDatasetBody:
      "No evaluation dataset has been activated yet, so there is nothing to score.",
    datasetTitle: "Active dataset",
    datasetName: "Name",
    datasetVersion: "Version",
    datasetStatus: "Status",
    datasetExamples: "Examples",
    datasetCreated: "Created",
    datasetUpdated: "Updated",
    judgeRunTitle: "Latest judge run",
    judgeRunRef: "Run ref",
    judgeRunStatus: "Status",
    judgeRunBudget: "Budget",
    judgeRunCost: "Cost",
    judgeRunExamples: "Examples",
    judgeRunScored: "Scored",
    judgeRunStarted: "Started",
    judgeRunCompleted: "Completed",
    judgeRunFailure: "Failure reason",
    scoresTitle: "Judge scores ({count})",
    scoresEvaluator: "Evaluator",
    scoresObservation: "Observation",
    scoresKind: "Kind",
    scoresSource: "Source",
    scoresType: "Type",
    scoresValue: "Value",
    scoresDate: "Date",
    agreementTitle: "Judge-vs-human agreement ({count})",
    agreementEvaluator: "Evaluator",
    agreementCount: "Count",
    agreementMae: "MAE",
    agreementWithinTolerance: "Within tolerance",
    agreementKappa: "Kappa",
    agreementTolerance: "Tolerance",
    agreementType: "Type",
    agreementEmpty: "Empty",
    labelingTitle: "Labeling view",
    labelingEvaluator: "Evaluator",
    labelingObservation: "Observation",
    labelingKind: "Kind",
    labelingSource: "Source",
    labelingDataType: "Data type",
    syntheticOnlyTitle: "Synthetic-only",
    syntheticOnlyBody:
      "All data on this page is synthetic. The evaluation pipeline runs deterministic code evaluators over the synthetic golden dataset and LLM-as-judge runs over synthetic examples. No production content or PHI is used in evaluation.",
    errorMessage: "Could not load the evaluation report.",
    rupees: (paise: number) => `₹${(paise / 100).toFixed(2)}`,
    percent: (share: number) => `${(share * 100).toFixed(1)}%`,
    yes: "Yes",
    no: "No",
    // #795: admin controls strings (both locales).
    adminTitle: "Admin controls",
    adminDatasetNameLabel: "Dataset name",
    adminDatasetVersionLabel: "Dataset version",
    adminDatasetExamplesLabel: "Examples (JSON)",
    createDatasetDraft: "Create draft",
    editDatasetDraft: "Edit draft",
    activateDatasetVersion: "Activate version",
    startJudgeRun: "Start judge run",
    judgeRunBudgetCap: "Budget cap",
    labelExample: "Apply human label",
    adminErrorPrefix: "Could not save the admin change.",
    labelErrorPrefix: "Could not apply the human label.",
  },

  // accountMenu.* surface - #526: chrome copy for the desktop account
  // dropdown. Model note (spec #520): "account menu" is UI chrome terminology
  // only, not a domain entity; these keys are display chrome, never shared
  // with the nav-config surface (which indexes `nav.*` and carries one entry
  // per NavItemDef.labelKey - no functions allowed there).
  accountMenu: {
    trigger: "Account menu",
    completeProfile: "Complete your profile",
    // #604: the popup's own Profile row label. It used to read nav.profile -
    // the sidebar's label key - so the popup row and the sidebar entry could
    // only ever say the same thing. This namespace owns it instead, so the
    // popup can say what it means (Profile & Settings) and the sidebar label
    // for the profile entry stays exactly as it was.
    profileSettings: "Profile & Settings",
    switchRole: (roleLabel: string) => `Switch to ${roleLabel}`,
  },

  // record.* surface - PHASE-3 T7 (#216): the My Record timeline screen
  // (blueprint §5.5, binding prototype record.html). Filter naming follows
  // the ratified review outcome: "Consultations" everywhere incl. Hindi
  // परामर्श - consultation wording, never physical-visit.
  // PROTO-3.1 (#511): heading and snapshot/rail copy for the two-zone
  // redesign; month names come from Intl, never from these dictionaries.
  record: {
    title: "My Health Record",
    description:
      "Your health story in one place - consultations, prescriptions, lab results and daily metrics.",
    summaryLabel: "At a glance",
    today: "Today",
    yesterday: "Yesterday",
    snapshot: {
      all: "Everything",
    },
    snapshotIssued: (count: number) => `${count} issued`,
    snapshotFlagged: (count: number) => `${count} flagged`,
    outOfRange: {
      above: "above usual range",
      below: "below usual range",
      footnote: (count: number) =>
        `${count} values outside your usual range - open the report for details.`,
    },
    accessAccordionHint:
      "Expand to see the latest 5 accesses - the full audit lives in your consent log.",
    openConsentLog: "Open consent log",
    filterGroupLabel: "Filter record entries",
    moreMenuLabel: "More filters",
    filter: {
      all: "All",
      consultation: "Consultations",
      prescription: "Prescriptions",
      labReport: "Lab results",
      metric: "Metrics",
      more: "More",
    },
    badge: {
      consultation: "Consultation",
      prescription: "Prescription",
      labReport: "Lab result",
      metric: "Metric",
      settlement: "Settlement",
      issued: "Issued",
      active: "Active",
      delivered: "Delivered",
    },
    filedFromBooking: "filed from booking",
    // #515: professional prescription card lines - the attribution reads
    // "issued by <doctor>" when the payload names one and falls back to
    // neutral copy when `attributed_doctor_name` is null, so the card never
    // invents a doctor.
    issuedBy: (doctor: string) => `issued by ${doctor}`,
    issuedByNeutral: "issued by your care team",
    prescribedBy: "Prescribed by",
    moreItems: (count: number) => `+${count} more`,
    // #677: the shared record-entry renderer's per-type detail labels. Type
    // tags reuse `badge`, medicine field labels reuse `detail.medicine`, and
    // `prescribedBy`/`filedFromBooking` are reused too - only the labels that
    // had no prior home live here, so nothing is re-keyed.
    history: {
      status: "Status",
      medicines: "Medicines",
      file: "File",
      order: "Order",
      amount: "Amount",
    },
    empty: {
      title: "No entries yet",
      body: "Your consultations, prescriptions, lab results and metrics appear here as your care happens.",
    },
    loadError: "Could not load your record.",
    accessHistory: {
      heading: "Who accessed my record",
      loadError: "Could not load access history.",
      emptyTitle: "No access yet",
      emptyBody:
        "When a doctor, lab or chemist views your record, it appears here.",
      scopePrefix: "Consent scope: ",
      deniedLabel: "Denied",
      deniedReasonPrefix: "Reason: ",
    },
    detail: {
      loadError: "Could not load this entry.",
      notFound: "Entry not found.",
      filedOn: "Filed",
      bookingRef: "booking",
      sourceHeading: "Source",
      verified: "Verified",
      consentHeading: "Consent reference",
      consentLine: (lineageRef: string, version: number, date: string) =>
        `Shared to your record under consent #${lineageRef} v${version}, granted ${date}.`,
      consentLink: "See this permission in your consent log",
      resultsHeading: "Results",
      resultsThTest: "Test",
      resultsThValue: "Value",
      resultsThRange: "Usual range",
      resultsThStatus: "Status",
      resultsNote:
        "Values are shown exactly as the lab filed them. Your doctor reads them in full context - the app does not interpret results.",
      resultsStatusInRange: "In range",
      resultsStatusBelowRange: "Below range",
      resultsStatusAboveRange: "Above range",
      // #656: the entry-detail medicine block's term labels - one per field,
      // rendered as <dt>/<dd> pairs; a field with no value omits itself along
      // with its label, so the labels are only ever shown with their value.
      medicine: {
        dose: "Dose",
        frequency: "Frequency",
        duration: "Duration",
      },
      egressHeading: "Who has seen this entry",
      shareEntry: "Share this entry",
      downloadPdf: "Download PDF",
    },
  },
  consentLog: {
    title: "Consent log",
    description:
      "Every permission you have given or taken back - each with its own receipt.",
    pendingHeading: "Needs your answer",
    historyHeading: "Earlier permissions",
    badge: {
      requested: "Requested",
      active: "Active",
      revoked: "Revoked",
    },
    viewReceipt: "View receipt",
    metaRequested: "requested",
    metaGranted: "granted",
    receiptRequested: "Requested on {date}.",
    receiptGranted: "Granted on {date}.",
    receiptRevoked: "Revoked on {date} - any further use stopped immediately.",
    allow: "Allow",
    decline: "Not now",
    revoke: "Revoke",
    stopForward:
      "Revocation does not erase what was already seen. This partner retains any data they received under this permission.",
    revokeConfirm: {
      title: "Take back this permission?",
      body: "Sharing stops immediately - the partner loses access going forward. What was already seen or sent stays with them as per their retention duty. You can always allow a similar permission again later (it becomes a new version).",
      confirm: "Yes, take it back",
      cancel: "Keep it",
      done: "Permission taken back - future sharing stopped.",
    },
    egress: {
      heading: "What has left your record",
      description:
        "Every time something from your record was read or sent, it is written here - who, when, under which permission.",
      th: {
        when: "When",
        what: "What",
        to: "To whom",
        via: "Under which permission",
      },
    },
    // #653: step two of the counterparty-label fallback - a word for the
    // counterparty type, plus the branded name for the AI intake pseudo-
    // counterparty (the frontend's copy of the backend's
    // AI_INTAKE_COUNTERPARTY_DISPLAY_NAME, so both ends say the same thing).
    // #654: aiRole is the role in words the consent card prints beside a
    // resolved name - a field of its own, never concatenated into the name.
    counterparty: {
      doctor: "Doctor",
      lab: "Lab",
      chemist: "Pharmacy",
      // #672 review: a cross-patient denied row in the access history is the
      // only place a patient-type actor surfaces; the role word keeps its
      // label off the raw identity id (story 22).
      patient: "Patient",
      aiService: "CareSetu AI Intake Assistant",
      aiRole: "AI intake service",
    },
    empty: {
      title: "No consent history yet",
      body: "Consent interactions will appear here as you share or restrict access to your record.",
    },
    loadError: "Could not load your consent log.",
  },

  // intake.* surface - MOD-005 symptom intake (PHASE-7 T15, #359): the
  // intake-start mode chooser (blueprint §5.4, finalized PROTO-PHASE-7/8
  // intake-start.html is the binding copy spec). Two oversized first-class
  // inputs - voice is default-highlighted (recommended, never forced) and
  // text is equally first-class (REQ-007 Rule 2). ADR-0001 honesty: the
  // chooser never markets an AI diagnosis.
  intake: {
    breadcrumb: "Start visit",
    title: "Tell us what's bothering you",
    reassure:
      "No forms, no typing. This helps your doctor understand you faster.",
    modeVoice: "Speak",
    modeVoiceSub: "Record in Hindi or English",
    modeText: "Type",
    modeTextSub: "Type your symptoms",

    // voice.- recording surface (PHASE-7 T16, #360): the voice recorder page
    // (blueprint §5.4, finalized PROTO-PHASE-7/8 intake-voice.html is the
    // binding copy spec). A large always-visible mic target, live duration
    // counter capped at 180s, playback + re-record before submit, at most 3
    // voice attempts before the patient types instead, and a plain-language
    // re-record-or-type prompt on short or unclear audio (FEAT-006 scenario
    // 2) - never a silent proceed. Submit uses an in-button Structuring
    // pending state per §9.1; uploads auto-retry ×3 with backoff (§5.2).
    voice: {
      title: "Record your symptoms",
      breadcrumb: "Voice intake",
      reassure: "Just speak naturally - Hindi or English, both are fine.",
      statusIdle: "Tap the mic and describe what's bothering you",
      statusRecording: "Recording… tap to stop",
      statusPaused: "Paused - tap to continue",
      statusPreview: "Preview your recording",
      statusPending: "Structuring… please wait",
      statusDone: "Recording captured",
      statusPoor: "We couldn't hear clearly",
      pause: "Pause",
      resume: "Resume",
      stop: "Stop",
      play: "Play preview",
      stopPreview: "Stop preview",
      recordAgain: "Record again",
      submit: "Submit",
      submitting: "Structuring…",
      poorTitle: "We couldn't hear that clearly",
      poorBody:
        "We couldn't hear clearly. Please re-record or switch to typing.",
      poorRetry: "Try again",
      poorType: "Type instead",
      attemptsExhausted:
        "You've used all 3 voice attempts. Please type your symptoms instead.",
      doneBody: "Taken. We're preparing your pre-summary.",
      next: "See your pre-summary",
      uploadErrorTitle: "We couldn't send your recording",
      uploadErrorBody:
        "Your recording is safe. Check your connection and try again.",
      micUnavailableTitle: "We couldn't reach your microphone",
      micUnavailableBody:
        "Check that microphone access is allowed, then try again.",
    },

    // text- intake surface (PHASE-7 T17, #361): the text form (blueprint §5.4,
    // finalized PROTO-PHASE-7/8 intake-text.html is the binding copy spec). A
    // prominent large textarea capped at 2000 chars in-page (server caps too,
    // T07/T12) with a bilingual hint - Hindi and English both accepted. The
    // optional voice-note attach is a doctor-only audio artifact: stored for
    // the doctor to listen to, never fed to the structuring pipeline, and
    // strictly non-blocking (the note is never required and never blocks the
    // text). Submit shows the same in-button Structuring pending state per
    // §9.1 (never a full-page spinner), then advances to the pre-summary
    // review link once the intake reaches ready_for_review.
    text: {
      title: "Type your symptoms",
      breadcrumb: "Text intake",
      reassure:
        "Describe what's bothering you in your own words - Hindi or English.",
      placeholder: "e.g. Fever since 2 days, dry cough, body ache...",
      langHint: "Hindi and English both accepted",
      emptyTitle: "Add your symptoms to continue",
      emptyBody: "Please type what's bothering you before submitting.",
      voiceAttach: "Add a voice note",
      voiceAttachHint: "Optional - record a voice note to go with your text",
      voiceRecording: "Recording… tap to stop",
      voiceStop: "Stop",
      voicePreview: "Voice note attached",
      voiceRemove: "Remove",
      submit: "Submit",
      submitting: "Structuring…",
      doneBody: "Taken. We're preparing your pre-summary.",
      next: "See your pre-summary",
      voiceTooShortTitle: "Your voice note is too short",
      voiceTooShortBody:
        "Keep the note above 3 seconds, remove it, or type your symptoms instead.",
      uploadErrorTitle: "We couldn't send your recording",
      uploadErrorBody:
        "Your recording is safe. Check your connection and try again.",
      micUnavailableTitle: "We couldn't reach your microphone",
      micUnavailableBody:
        "Check that microphone access is allowed, then try again.",
    },

    // pre-summary review surface (PHASE-7 T18, #362): the AI draft shown to
    // the patient with the honesty cue "AI draft - doctor will verify"
    // (never "AI diagnosis", ADR-0001), the structuring confidence value +
    // light indicator, and - for low_confidence drafts - a calm amber
    // doctor-must-check notice with the forced-review framing (warn, never
    // red). Structured fields render read-only; the patient can edit them
    // and the edits persist via the save-edits route and render as
    // corrections. A continuation CTA points toward consultation booking
    // (FEAT-007, blueprint §5.4/§6.4; PROTO-PHASE-7/8 page is the copy spec).
    preSummary: {
      breadcrumb: "Pre-summary",
      title: "Your pre-summary",
      description:
        "A quick look at what we understood. You can correct anything.",
      bannerLine1: "AI draft - your doctor will verify this",
      bannerLine2:
        "This is not a diagnosis. Your doctor will review and confirm.",
      lowBannerLine1: "AI is not fully sure here",
      lowBannerLine2: "Doctor will need to check this before it can be used.",
      lowVerifyLine:
        "This pre-summary will force a doctor review before any prescription.",
      confidence: "Structuring confidence",
      lowTag: "Low confidence",
      groupTitle: "What the AI understood",
      editBtn: "Edit this summary",
      confirmBtn: "Confirm & continue",
      confirmBtnLow: "Continue to consultation",
      editNote: "Your edits help the doctor understand you better.",
      cancelEdit: "Cancel",
      saveEdit: "Save edits",
      savingEdit: "Saving…",
      correctionsTag: "Corrected",
      doneClean: "Use as is",
      doneLow: "Summary noted. Doctor will verify.",
      bookTitle: "Book consultation with this summary",
      bookSub: "Find a doctor who can review your pre-summary.",
      bookSubLow:
        "Your doctor will verify this pre-summary before it can be used for a prescription.",
      loading: "Checking your pre-summary…",
      emptyTitle: "Your pre-summary isn't ready yet",
      emptyBody:
        "Check again in a moment - the doctor will review your symptoms.",
      loadFailedTitle: "We couldn't load your pre-summary",
      loadFailedBody: "Check your connection and try again.",
      processingTitle: "Your summary is still being prepared",
      processingBody:
        "The AI is finishing your summary. This usually takes a few seconds.",
      processingFailedTitle: "Your summary took too long",
      processingFailedBody:
        "We couldn't find your pre-summary. Please go back and try again.",
      degradedTitle: "Your doctor will review this directly",
      degradedEvidenceTitle: "What the doctor will review",
      degradedVoiceNote: "Your recording has been shared with the doctor.",
      degradedBody:
        "There is no AI pre-summary for this visit. Your doctor will review your symptoms directly.",
      degradedRefresh:
        "This page updates automatically when your doctor takes action.",
      degradedStatusLink: "Back to intake status",
      saveFailedTitle: "We couldn't save your edits",
      saveFailedBody: "Check your connection and try again.",
      fields: {
        chief_complaints: "Chief complaints",
        symptoms: "Symptoms",
        duration: "Duration",
      },
    },

    // status.- intake status list surface (PHASE-7 T19, #363): the patient
    // sees where each submission stands with four statuses - Captured /
    // Structuring / Ready for Review / Recapture needed - mapped 1:1 onto the
    // backend machine status values (T02 state_machine.py). Statuses refresh
    // from the backend (get_intake / get_pre_summary) in-page. A ready
    // pre-summary offers a continue affordance into consultation booking
    // (Phase 8 boundary). Bilingual EN/HI.
    status: {
      breadcrumb: "Status",
      title: "Your intake status",
      description: "Track where your submission stands",
      refresh: "Refresh",
      refreshing: "Checking\u2026",
      captured: "Captured",
      capturedDesc: "Your symptoms have been recorded.",
      structuring: "Structuring",
      structuringDesc: "AI is organizing your information for the doctor.",
      readyForReview: "Ready for Review",
      readyForReviewDesc: "Your information is ready for the doctor to review.",
      rawReviewNote:
        "There is no AI pre-summary for this visit. Your doctor will review the submitted evidence directly.",
      reRecord: "Recapture needed",
      reRecordDesc:
        "We couldn't process your recording clearly. Please re-record or type your symptoms.",
      failed: "Something went wrong",
      failedDesc: "We couldn't process your intake. Please start a new visit.",
      continue: "Continue to consultation",
      reRecordAction: "Re-record",
      typeInstead: "Type instead",
      loading: "Loading your intake status\u2026",
      loadFailedTitle: "We couldn't load your status",
      loadFailedBody: "Check your connection and try again.",
    },
  },

  // doctorConsole.* surface - PHASE-8.1 T12 (#450): the doctor console
  // landing page. Three surfaces: the entry cards into the live Patients and
  // Profile pages, the compact consultation-fee summary (the editor itself
  // lives on Profile since #543), and the review queue (low-confidence first,
  // oldest-first within each group) plus open care cases, with a retry path on
  // load failure. #544 replaced the coming-soon patients/profile placeholders
  // with real entry cards. All copy bilingual en/hi (REQ-006).
  doctorConsole: {
    title: "Doctor console",
    consoleDescription: "Your review queue, open cases and profile",
    entryHeading: "Go to",
    patientsEntryBody: "Everyone who has shared a record with you",
    profileEntryBody: "Practice details, photo and consultation fee",
    feeHeading: "Consultation fee",
    feeUnset: "Not set",
    feeUnsetHelp: "Set a fee so patients can book you.",
    feeEditAction: "Edit in Profile",
    feeLoadFailed: "Could not load your consultation fee.",
    queueHeading: "Review queue",
    queueEmpty: "No pre-summaries waiting for review",
    queueEmptyBody: "A pre-summary lands here once a patient submits a visit.",
    patientFallback: "Patient",
    photoAlt: (name: string) => `${name}'s photo`,
    patientAge: (age: number) => `${age} yrs`,
    sectionsCount: (n: number) => `${n} ${n === 1 ? "section" : "sections"}`,
    queueItemMeta: (id: number) => `Intake #${id}`,
    caseItemMeta: (id: number) => `Case #${id}`,
    verifyChip: "Verify",
    confidenceLabel: "Confidence",
    waitingFor: (time: string) => `Waiting ${time}`,
    reviewAction: "Review",
    casesHeading: "Open cases",
    casesEmpty: "No open care cases",
    casesEmptyBody: "A case opens as soon as you start a consultation.",
    // #683: per-section read failures. Each section owns its message and retry,
    // so a partial outage reads as "this section could not load" rather than a
    // page-wide "the console could not load".
    queueLoadFailed: "Could not load the review queue.",
    casesLoadFailed: "Could not load open cases.",
    casesIndexTitle: "My cases",
    casesIndexDescription: "Your open care cases",
    stagePreSummary: "Pre-summary",
    stagePrescriptionPending: "Prescription pending",
    stageClosed: "Closed",
    // #652: the case card. The accessible name must include the patient
    // (US-66) because the whole card is one overlay link, and the meta line
    // dates the case so triage runs on staleness rather than memory (US-6).
    // The unit words live here too: "ago" wraps differently per locale, so
    // one wrapper + three granularities keeps the whole string translatable.
    caseCardA11y: (name: string) => `Open case for ${name}`,
    caseUpdatedAgo: (time: string) => `Updated ${time} ago`,
    caseUpdatedJustNow: "Updated just now",
    timeAgoMinutes: (n: number) => `${n} min`,
    timeAgoHours: (n: number) => `${n} hr`,
    timeAgoDays: (n: number) => `${n} d`,
    loadFailed: "Could not load the console.",
    retry: "Try again",
    // #678: the time-based greeting that opens the dashboard and the
    // profile-status card beside the fee summary. The greeting uses the
    // doctor's own name from the same single profile read (honorifics stripped
    // into the first-name form); while that read is still loading, the greeting
    // renders a name-free form rather than a blank heading or a skeleton. The
    // status card reads that same projection and calls out what is missing.
    greetingMorning: "Good morning",
    greetingAfternoon: "Good afternoon",
    greetingEvening: "Good evening",
    greetingNamed: (greeting: string, name: string) => `${greeting}, ${name}`,
    statusHeading: "Profile status",
    statusChipsLabel: "Verified status and specialties",
    statusHintUnverified: "Your profile is not verified yet.",
    statusHintNoAbout: "Add an introduction so patients can get to know you.",
    statusHintNoClinic:
      "Add your clinic name so patients can find your practice.",
    statusComplete: "Your profile is complete.",
    statusProfileAction: "Fix in profile",
    // #674: the getting-started checklist shown only to a brand-new doctor with
    // no open cases and an empty review queue. The step states mirror the
    // profile-status card's completeness hints (verified / fee / about /
    // clinic name) so the two surfaces agree on what counts as "done"; each
    // step deep-links to the profile section where the doctor completes it.
    checklistHeading: "Getting started",
    checklistBody:
      "A few things to finish so patients can find and choose you.",
    checklistStepVerified: "Get verified",
    checklistStepFee: "Set your consultation fee",
    checklistStepAbout: "Write an introduction",
    checklistStepClinic: "Add your clinic name",
    checklistDone: "Done",
    checklistPending: "Pending",
    // #681: the workload KPI row and the quick-actions row. Three of the four
    // tile values reuse existing copy (the open-cases and consultation-fee
    // headings, the unset-fee word), so this block ships the two standby tile
    // labels with no existing home, the sr-only section heading, the
    // quick-actions heading, and the My-cases action body. The quick-actions
    // row supersedes #544's entry cards and adds My cases, whose label reuses
    // casesIndexTitle.
    kpiHeading: "At a glance",
    kpiAwaitingReview: "Awaiting review",
    kpiCurrentPatients: "Current patients",
    quickActionsHeading: "Quick actions",
    casesEntryBody: "Your open care cases",
  },

  // doctorProfile.* surface - PHASE-8.1 (#543): the doctor console Profile
  // page, the live destination behind the un-sooned Profile nav entry. Renders
  // and edits the private projection from #542 - photo upload/preview/remove,
  // practice details, experience, languages, about, availability, credential
  // status, notification toggles - and hosts the consultation-fee editor that
  // moved here off the landing (its save still runs the unchanged PATCH route).
  // The public directory entry stays a read-only preview link. All copy
  // bilingual en/hi (REQ-006).
  doctorProfile: {
    title: "My profile",
    description: "Your practice details, photo and consultation fee",
    loadFailed: "Could not load your profile.",
    photoHeading: "Profile photo",
    photoHelp: "JPG, PNG or WebP. Your photo stays private to this page.",
    photoUpload: "Upload photo",
    photoReplace: "Replace photo",
    photoRemove: "Remove photo",
    photoFailed: "Could not update your photo.",
    // #615: the identity band. `photoHeading` no longer titles a card of its own
    // - the picker moved into the band - so it names the control group instead.

    // #615: names the identity band's chip row, which now holds two different
    // things - the verification verdict and the specialty selection. Neither
    // existing label fits: "Specialties" alone would hide the verdict from
    // assistive tech, and the verdict's own label would hide the selection.
    //
    // No `clinicNameLabel` here on purpose. The identity band shows the clinic
    // directly beneath the doctor's name and it is no longer a labelled row, so a
    // separate label would have no label to sit on. `practice_name` is the
    // doctor's own name on this projection, which is why this field says so.
    identityChipsLabel: "Profile status and specialties",
    // The identity band's empty chip. Named "yet" rather than as a dead end: the
    // selection belongs to #608's closed pick-list, and this page has no editor
    // for it yet, so the chip states the absence instead of implying the doctor
    // has no specialty.
    noSpecialtiesYet: "No specialty added yet",
    verified: "Verified",
    notVerified: "Not verified",
    // #615: the two trust bands. The verified band is what the platform derived
    // and checked; the declared band is what the doctor typed, and it SAYS SO in
    // words rather than leaving the distinction to colour alone (blueprint §1.6,
    // §9.4 - a tick the platform cannot substantiate is the failure this avoids).
    // State-NEUTRAL on purpose. This titles the band of things CareSetu checked;
    // it does not assert the outcome, because a doctor whose flag is false would
    // read "Verified by CareSetu" as a claim the backend is not making. The
    // outcome is the activation row's job, one line below, and it reads the same
    // flag the tick reads - so the heading cannot overclaim a verdict its child
    // is about to contradict.
    verifiedBandTitle: "Checked by CareSetu",
    verifiedBandHelp:
      "CareSetu checks your credentials and your activation status.",
    // #623: relabelled from "Activation state". The row shows `verified`,
    // which is a COMPOSITE - activation state AND every credential's dates - so
    // the old label made an Active doctor with one lapsed credential read
    // "Activation state: Not verified", which is a false claim about their
    // activation. The label now names the quantity that is actually rendered.
    // Label and value still come from one flag, so the band cannot claim one
    // verdict and show another.
    verificationStateLabel: "Verification status",
    // The tick's own accessible name. The tick is decorative next to a text
    // verdict in the same row, so the name says what it means rather than being
    // read as "check mark" and leaving the doctor to work out what was checked.
    verifiedTickLabel: "CareSetu verified this profile",
    declaredBandTitle: "Your details",
    declaredBandHelp:
      "These are the details you typed. CareSetu has not checked them.",
    // The sticky anchor-chip index: an accessible name for the landmark, plus the
    // section titles it jumps between and those sections' own headings reuse.
    sectionIndexLabel: "Sections",
    practiceSectionTitle: "Practice",
    addressSectionTitle: "Address",
    aboutSectionTitle: "About",
    credentialsHeading: "Credentials",
    credentialsEmpty: "No credentials on file",
    credentialExpires: (date: string) => `Valid until ${date}`,
    credentialStatus: {
      pending: "Pending review",
      verified: "Verified",
      expired: "Expired",
      revoked: "Revoked",
      reverification_failed: "Re-verification failed",
    },
    // The two credential kinds a doctor partner may hold; any other literal the
    // API sends falls back to its own text rather than going unlabelled.
    credentialType: {
      medical_registration: "Medical registration",
      qualification_certificate: "Qualification certificate",
    },
    experienceLabel: "Years of experience",
    // #617: the languages are a closed selection of chips now, not a comma-
    // separated box, so `languagesHelp` says "choose" rather than "separate with
    // commas" - the old sentence described an editor this surface no longer has.
    // `languagesPlaceholder` is gone with that editor.
    experienceHelp: "Whole years, up to 60",
    languagesLabel: "Languages you consult in",
    languagesHelp: "Choose every language you see patients in",
    aboutLabel: "About",
    aboutHelp: "In your own words. Patients read this before they choose you.",
    aboutPlaceholder: "Tell patients about your practice",
    // #617: the consulting days and the consulting hours, which #610 split out of
    // the retired free-text `availability` blob. The days are a closed selection
    // of the week; the hours stay PROSE, and the copy says why - the platform
    // does not book appointments, so an editor that invited a weekly template
    // would be promising something the server cannot keep.
    consultingDaysLabel: "Days you consult on",
    consultingDaysHelp: "Choose every day you see patients",
    consultingHoursLabel: "Consulting hours",
    consultingHoursHelp:
      "In your own words. CareSetu does not book appointments.",
    consultingHoursPlaceholder: "e.g. Mon-Sat mornings, Saturday after 5 pm",
    // #617: the Practice card's copy, and the only place the doctor's name is
    // named now. The retired `PracticeFields` labelled this row `practiceNameLabel`,
    // "Full name / practice name", which hedged between two readings the card cannot
    // hedge between: this field IS the full name, and the clinic name is the row
    // below it.
    practiceSectionHelp:
      "The name and the kinds of care patients see when they choose you.",
    practiceFullNameLabel: "Full name",
    practiceFullNameHelp: "The name patients see",
    practiceClinicNameLabel: "Clinic name",
    practiceClinicNameHelp: "The building you see patients in. Optional.",
    practiceSpecialtiesLabel: "Specialties",
    practiceSpecialtiesHelp:
      "Choose every kind of care you offer. You may choose more than one.",
    // #617: the three closed vocabularies' labels, keyed by the DOMAIN's machine
    // value rather than by a slug of this surface's own. The key is what the wire
    // carries and what the column is keyed on, so a label can be reworded in
    // either locale without touching a value or a chip test hook.
    //
    // In English every label equals its own value, and that is deliberate rather
    // than a lazy copy: these are English medical terms already, so an "English
    // label" for them can only differ by rewriting a term doctors use. The map is
    // still spelled out, because a dictionary whose English half is derived is a
    // dictionary whose Hindi half nobody can diff against it.
    specialtyLabels: {
      "General Physician": "General Physician",
      Pediatrician: "Pediatrician",
      Gynecologist: "Gynecologist",
      Dentist: "Dentist",
      "General Surgeon": "General Surgeon",
      "Orthopedic Surgeon": "Orthopedic Surgeon",
      Ophthalmologist: "Ophthalmologist",
      "ENT Specialist": "ENT Specialist",
      Dermatologist: "Dermatologist",
      Psychiatrist: "Psychiatrist",
      Cardiologist: "Cardiologist",
      Neurologist: "Neurologist",
      Gastroenterologist: "Gastroenterologist",
      Urologist: "Urologist",
      Nephrologist: "Nephrologist",
      Pulmonologist: "Pulmonologist",
      Endocrinologist: "Endocrinologist",
      Oncologist: "Oncologist",
      "Ayurvedic Practitioner": "Ayurvedic Practitioner",
      "Homeopathy Practitioner": "Homeopathy Practitioner",
    },
    languageLabels: {
      Assamese: "Assamese",
      Bengali: "Bengali",
      Bodo: "Bodo",
      Dogri: "Dogri",
      English: "English",
      Gujarati: "Gujarati",
      Hindi: "Hindi",
      Kannada: "Kannada",
      Kashmiri: "Kashmiri",
      Konkani: "Konkani",
      Maithili: "Maithili",
      Malayalam: "Malayalam",
      Manipuri: "Manipuri",
      Marathi: "Marathi",
      Nepali: "Nepali",
      Odia: "Odia",
      Punjabi: "Punjabi",
      Sanskrit: "Sanskrit",
      Santali: "Santali",
      Sindhi: "Sindhi",
      Tamil: "Tamil",
      Telugu: "Telugu",
      Urdu: "Urdu",
    },
    dayLabels: {
      Monday: "Monday",
      Tuesday: "Tuesday",
      Wednesday: "Wednesday",
      Thursday: "Thursday",
      Friday: "Friday",
      Saturday: "Saturday",
      Sunday: "Sunday",
    },
    // The one client-side rule the Practice card can state in a sentence.
    practiceNameRequired: "Enter your name.",
    practiceNameTooLong: "This name is too long.",
    practiceClinicNameTooLong: "This clinic name is too long.",
    practiceExperienceInvalid: "Enter whole years between 0 and 60.",
    // The expected-4xx copy for a 422 whose `details.errors[].path` names the
    // selection field. Client sentence, never the API's own `reason`
    // (api-standards §2, blueprint §9.5) - the API says which member it refused,
    // and a doctor who tapped a chip cannot have meant the value it rejected.
    practiceSpecialtiesRejected:
      "CareSetu could not accept one of the specialties you chose. Choose again and save.",
    practiceSaved: "Practice details saved.",
    practiceSaveFailed: "Could not save your practice details.",
    aboutSectionHelp:
      "Your own words, the languages you consult in, and the days you see patients.",
    aboutTooLong: "This text is too long.",
    aboutSaved: "About section saved.",
    aboutSaveFailed: "Could not save your about section.",
    languagesRejected:
      "CareSetu could not accept one of the languages you chose. Choose again and save.",
    consultingDaysRejected:
      "CareSetu could not accept one of the days you chose. Choose again and save.",
    // #617: the Notification card's copy. `notificationsHeading` above titles the
    // section and its anchor chip; these are the card's own strings.
    notificationsHelp: "Choose what CareSetu tells you about.",
    notificationGroupLabel: "Notification choices",
    notificationPreferencesRejected:
      "CareSetu could not accept one of these choices. Try again.",
    notificationsSaved: "Notification choices saved.",
    notificationsSaveFailed: "Could not save your notification choices.",
    // #616: the Address section card's copy, which replaces the free-text
    // `addressLabel` this card took over - the field that key named is gone with
    // the declared band's whole-form textarea, because the address now has
    // exactly one editor on the page and this card is it.
    //
    // The two derived rows (district, state) are labelled and read-only, and they
    // render empty today: the profile projection and the address write's answer
    // both stop at the PIN code, and the centroid table's own district/region
    // columns are not carried through the position decision (#603), so there is
    // nothing for the client to read them from. The labels stay so the shape is
    // on the page and the gap is a visible empty value, not a missing row.
    addressSectionHelp:
      "CareSetu works out your map position from your PIN code, so there are no coordinates to enter.",
    addressLineLabel: "Building and street",
    addressLineHelp: "Building, street and locality",
    addressLandmarkLabel: "Landmark (optional)",
    addressLocalityLabel: "Locality",
    addressCityLabel: "City",
    addressPinLabel: "PIN code",
    addressPinHelp: "Six digits",
    addressDistrictLabel: "District",
    addressStateLabel: "State",
    addressDerivedHelp:
      "CareSetu fills these in from your PIN code. They are not editable.",
    addressDerivedEmpty: "Not available",
    // The client-side mirror of the server's own PIN rule (#603: an Indian PIN code
    // is exactly six ASCII digits), refused on submit rather than by rewriting
    // what the doctor typed.
    addressPinInvalid: "Enter the six-digit PIN code.",
    // The expected-4xx copy for a 422 whose `details.errors[].path` names the PIN
    // field, keyed on the envelope's stable code and never on its `reason`: one
    // client sentence covers both machine reasons because a doctor cannot tell a
    // length failure from an unlisted code, and the API's prose is not copy this
    // surface may show (api-standards §2, ui-blueprint §9.5).
    addressPinUnresolved:
      "CareSetu cannot place this PIN code. Check the six digits and save again.",
    // The belt notice, and it is a warning rather than a refusal: the save
    // succeeded and only this doctor's own listing surfaces as an
    // outside-your-area result, which is why the copy says so instead of calling
    // the address invalid (ADR-0021, the wider-area fallback).
    addressOutsideBelt: (km: string) =>
      `This address is ${km} km from the centre of the area CareSetu serves. Your address is saved, and patients searching nearby will see you as a result from outside your area.`,
    // The form summary (blueprint §9.5): a failed submit states how many
    // fields need attention and takes focus to the first of them. A server path
    // the card cannot map lands here too, as client copy - a raw path or the
    // API's own reason is never shown to a doctor.
    //
    // #617: `addressInvalidSummary`/`addressUnmappedField` were address-prefixed
    // names for the two sentences every saving card needs. They are section-
    // generic, and #617 needs them on three more cards, so one key each replaces
    // the pair rather than four copies of the same sentence in four locales.
    invalidSummary: (count: number) =>
      count === 1
        ? "Check the highlighted field and save again."
        : `Check the ${count} highlighted fields and save again.`,
    unmappedField:
      "CareSetu could not check one of these fields. Review this section and save again.",
    addressSaved: "Address saved.",
    addressSaveFailed: "Could not save your address.",
    notificationsHeading: "Notifications",
    notificationLabels: {
      new_consultations: "New consultations",
      record_shared: "Records shared with you",
      pre_summary_ready: "Pre-summaries ready to review",
      case_updates: "Case updates",
      credential_status: "Credential status changes",
    },
    save: "Save changes",
    // #617 retired the page's one whole-form save, and with it the one string that
    // said "Profile saved." / "Could not save your profile." for every section at
    // once. Each saving card now owns its own saved and failed sentence, next to the
    // section those sentences are about.
    //
    // #605: the reusable section shell's dirty hint - the only copy the shell
    // presents that no section owns, so it ships here in both locales like the
    // rest of the surface.
    unsavedChanges: "Unsaved changes",
    publicPreviewHeading: "Public profile",
    publicPreviewHelp:
      "This is how patients see you in the directory. It is read-only here.",
    publicPreviewAction: "View public profile",
    // #618: the LIVE preview - the public profile rendered from the fields being
    // edited, updating as they are typed. It says where it comes from and that the
    // tick in it is CareSetu's, because a doctor who cannot tell those apart is
    // being shown a verification they did not earn. `Show`/`Hide` are the mobile
    // disclosure's own two states (blueprint §9.3 progressive disclosure).
    livePreviewHeading: "Live preview",
    livePreviewHelp:
      "Updates as you type. The tick is CareSetu's, not something you set.",
    livePreviewShow: "Show",
    livePreviewHide: "Hide",
    feeHeading: "Consultation fee",
    feeHelp:
      "Set the fee patients see when choosing you. Leave blank until set.",
    feeFieldLabel: "Fee (\u20B9)",
    feeFieldPlaceholder: "e.g. 400",
    saveFee: "Save fee",
    clearFee: "Clear fee",
    feeInvalid: "Enter a fee of 0 or more.",
    feeSaved: "Fee saved.",
    feeSaveFailed: "Could not save the fee.",
  },

  // doctorPatients.* surface - PHASE-8.1 (#541): the doctor console Patients
  // page (US-11..US-19). Groups Current/Past rows from the derived list API,
  // with name search, granted-scope badges and the latest case stage; the
  // per-patient detail view surfaces contact/photo/consultation-history/
  // health-background sections, where an ungranted section renders a calm
  // locked "not shared" state - never an error. Stage chips reuse
  // doctorConsole.stage*; entry-type labels reuse record.badge*. All copy
  // bilingual en/hi (REQ-006).
  doctorPatients: {
    title: "My patients",
    description: "Patients currently sharing records with you, and past ones",
    searchPlaceholder: "Search by name",
    currentHeading: "Current",
    pastHeading: "Past",
    patientsEmpty: "No patients yet",
    currentEmpty: "No current patients",
    pastEmpty: "No past patients",
    noResultsTitle: "No patients found",
    noResultsBody: "No patient name matches your search.",
    noCaseStage: "No open case",
    openPatientAction: "Open",
    openPatientNamed: (name: string) => `Open ${name}`,
    loadFailed: "Could not load your patients.",
    retry: "Try again",
    backToPatients: "Back to patients",
    loadFailedDetail: "Could not load this patient.",
    notSharedTitle: "Not shared",
    notSharedBody: "The patient has not shared this section with you.",
    contactHeading: "Contact",
    ageLabel: "Age",
    genderLabel: "Gender",
    areaLabel: "Area",
    emergencyContactLabel: "Emergency contact",
    notRecorded: "Not recorded",
    consultationHistoryHeading: "Consultation history",
    consultationHistoryEmpty: "No consultations yet.",
    healthBackgroundHeading: "Health background",
    healthBackgroundEmpty: "No health background shared yet.",
    caseWorkspaceHeading: "Case workspace",
    openCaseAction: "Open case",
    noPhoto: "No photo",
    photoAlt: (name: string) => `${name}'s photo`,
    bloodGroupLabel: "Blood group",
    conditionsLabel: "Conditions",
    allergiesLabel: "Allergies",
    medicationsLabel: "Medications",
    immunizationsLabel: "Immunizations",
    familyHistoryLabel: "Family history",
    noneRecorded: "None recorded",
    scopeBadge: {
      consultations: "Consultations",
      prescriptions: "Prescriptions",
      lab_results: "Lab results",
      metrics: "Metrics",
      health_background: "Health background",
      full_record: "Full record",
    },
  },

  // caseWorkspace.* surface - PHASE-8.1 T13/T14 (#451/#452): the case
  // workspace. Serves both the review-entry (queue -> review/[intakeId]) and
  // the case-entry (open cases -> cases/[caseId]) routes: case stage chip, the
  // forced-review requirement, the full pre-summary content, the patient's
  // consented health history, the single-action attributed review+finalize,
  // and the consult-complete handshake into prescription-pending (US-13/14/16/
  // 17/24). Prescription drafting (US-18/#452) covers the AI-draft request,
  // the editable rx-item rows, save-revision, and reload of the in-progress
  // working revision; approval/rejection/close are built by #453.
  caseWorkspace: {
    title: "Case workspace",
    backToConsole: "Back to console",
    stageLabel: "Stage",
    forcedReviewChip: "Review required",
    forcedReviewDetail:
      "This pre-summary has low confidence and needs your review before any prescription.",
    summaryHeading: "Pre-summary to review",
    confidenceLabel: "Confidence",
    chiefComplaintsLabel: "Chief complaints",
    symptomsLabel: "Symptoms",
    durationLabel: "Duration",
    durationNotSet: "Not captured",
    patientEditsLabel: "Patient edits",
    patientEditsNone: "No patient edits",
    reviewStateLabel: "Review state",
    reviewStateDraft: "Awaiting your review",
    reviewStateReviewed: "Reviewed",
    reviewStateFinal: "Finalized",
    attributionLabel: "Attributed to",
    reviewedOnLabel: "Reviewed on",
    notReviewedYet: "Not yet attributed",
    historyHeading: "Patient history",
    historyConsentNote: "Only what the patient consented to share.",
    historyEmpty: "No history yet.",
    historyLoadFail: "Could not load patient history.",
    // PHASE-8.1 #484: case workspace inner tabs + original transcript + audio.
    tabPreSummary: "Pre-summary",
    tabHistory: "History",
    tabPrescription: "Prescription",
    // Case stepper step labels (FEAT-008, PROTO-8)
    consultCompleteStep: "Consult complete",
    rxPendingStep: "Rx pending",
    issuedStep: "Issued",
    caseProgressLabel: "Case progress",
    transcriptHeading: "Original intake",
    transcriptEmpty: "No transcript available for this intake.",
    transcriptLoadFail: "Could not load the intake transcript.",
    audioPlayLabel: "Play recording",
    audioLoadFail: "Could not load the recording.",
    loadFailed: "Could not load this case workspace.",
    retry: "Try again",
    // PHASE-8.1 #547: the review route's restyled surface - its own titled
    // review-action card, and the calm case-not-showing empty state. The copy
    // states only what is observable (no care case in the open list) rather
    // than asserting a cause: a queue-originated review has no case until the
    // outbox consumer births it, and the post-finalize re-poll can still come
    // back empty, so "not created yet" would be wrong in the second case.
    reviewActionHeading: "Your review",
    handshakeHeading: "Consultation",
    casePendingTitle: "Care case not showing",
    casePendingBody:
      "This pre-summary has no care case in your open cases yet. The case is created when the pre-summary is finalized.",
    finalizeAction: "Finalize + attribute review",
    finalizeHelp:
      "One action records your review and finalizes the pre-summary.",
    finalizeSuccess: "Pre-summary finalized and attributed to you.",
    finalizeFail: "Could not finalize this pre-summary.",
    handshakeAction: "Complete consultation",
    handshakeHelp: "Moves the case to prescription pending.",
    handshakeFail: "Could not complete the consultation.",
    handshakeSuccess:
      "Consultation complete - the case is now prescription pending.",
    prescriptionPendingCta: "The prescription editor is ready below.",
    // PHASE-8.1 #484: prescription tab stage lock - the case must consult
    // before any prescription. Pre-summary is always finalized on a born case;
    // the pending item is the consult-complete handshake, and the action jumps
    // to the pre-summary tab where the handshake form lives.
    rxLockTitle: "Prescription not yet open",
    rxLockSubtitle:
      "To unlock the prescription, both of these must be complete:",
    rxLockPreSummary: "Pre-summary finalized",
    rxLockHandshake: "Consult marked complete",
    rxLockGoToSummary: "Go to summary",
    rxLockMarkComplete: "Mark complete",
    rxLockDone: "Pre-summary finalized",
    rxLockPending: "Consult marked complete",
    rxLockAction: "Complete consultation",
    prescriptionHeading: "Prescription",
    prescriptionHelp:
      "Request an AI draft, then edit the items to match your clinical judgment before saving.",
    requestDraftAction: "Request AI draft",
    requestingDraft: "Requesting",
    requestDraftFail: "Could not generate the AI draft.",
    draftCapReached:
      "The AI drafting limit for this case has been reached. Edit and save the current draft instead.",
    noDraftYet:
      "No prescription draft yet. Add your input below to get started.",
    // PHASE-8.1 T6 (#490): the empty-state doctor-input capture surface -
    // voice note / photo / typed addendum ride the doctor media route and
    // post media_ref to doctor-input; the AI draft gate and manual authoring
    // live here too. Refusal codes map to specific messages (#487).
    doctorInputHelp:
      "Share what informed this prescription - a voice note, a photo, or a short typed addendum.",
    voiceNoteAction: "Voice note",
    photoAction: "Photo",
    addendumLabel: "Typed addendum (optional)",
    addendumPlaceholder: "e.g. dosage notes or instructions",
    addendumSubmit: "Attach addendum",
    inputSubmitting: "Uploading",
    doctorInputFail: "Could not attach your input. Please try again.",
    doctorInputReceived: "Input attached - you can now request the AI draft.",
    requestDraftBlocked:
      "Attach a voice note, photo, or typed addendum to enable the AI draft.",
    manualAuthoringAction: "Type prescription yourself",
    manualAuthoringHelp:
      "Write the prescription items yourself - no AI needed, and no patient consent required.",
    draftConsentDenied:
      "The patient has not granted consent for the AI to consult their records. Type the prescription yourself, or ask the patient to grant access.",
    draftNoDoctorInput:
      "Attach a voice note, photo, or typed addendum before requesting the AI draft.",
    draftCaseClosed: "This case is closed, so no new draft can be requested.",
    draftCaseNotFound:
      "This case could not be found. It may be closed or assigned to a different doctor.",
    workingRxLoadFail: "Could not load the in-progress prescription.",
    rxItemsLabel: "Prescription items",
    rxNameLabel: "Medicine",
    rxDoseLabel: "Dose",
    rxDurationLabel: "Duration",
    rxFrequencyLabel: "Frequency",
    rxEmptyItems: "No items yet. Add the first one below.",
    // #657: the bare-number refusal - which field, and why. Each sentence
    // names its own field and carries the unit it is asking for. The medicine
    // name has no rule at all: real product names contain numbers.
    rxDoseBareNumber: "Dose must include a unit, such as 500 mg.",
    rxFrequencyBareNumber:
      "Frequency must include a unit, such as 3 times daily.",
    rxDurationBareNumber: "Duration must include a unit, such as 5 days.",
    addItemAction: "Add item",
    removeItemAction: "Remove",
    saveRevisionAction: "Save revision",
    savingRevision: "Saving",
    revisionSaved: "Revision saved.",
    saveRevisionFail: "Could not save this revision.",
    sourceLabel: "Source",
    sourceAiDraft: "AI draft",
    sourceManual: "Manual",
    // Approval/rejection/close (#453, US-19..22): the review decision on the
    // prescription plus close-without-prescription for the case.
    rxStatusLabel: "Prescription status",
    rxStatusDraft: "Draft",
    rxStatusReviewed: "Reviewed",
    rxStatusRejected: "Rejected",
    rxStatusIssued: "Issued",
    rxStatusFulfilled: "Fulfilled",
    decisionHeading: "Doctor decision",
    editedTracker: (n: number) =>
      n === 1 ? "1 item edited by you" : `${n} items edited by you`,
    // Step 1: Review & approve
    approvalGateTitle: "Review & approve",
    approvalGateHelp:
      "Confirm you reviewed every item against the patient record before issuing.",
    verificationDeclaration:
      "I have reviewed this prescription (Maine check kar liya)",
    // Step 2: Confirm issue details
    confirmIssueTitle: "Confirm issue details",
    confirmIssueHelp:
      "By confirming, this prescription will be issued to the patient and cannot be changed.",
    confirmIssueDeclaration:
      "I confirm this prescription is correct and ready to issue to the patient.",
    approveIssueAction: "Approve & issue",
    approvingIssuance: "Approving",
    approveBlockedHelp:
      "Complete both confirmations to approve and issue the prescription.",
    approveFail: "Could not approve and issue this prescription.",
    issuedHeading: "Prescription issued",
    issuedImmutableNote:
      "The issued prescription is final and cannot be changed.",
    issuedAtLabel: "Issued on",
    issuedAttributedTo: "Attributed to you",
    rejectAction: "Reject draft",
    rejectingDraft: "Rejecting",
    rejectReasonLabel: "Reason for the patient",
    rejectReasonPlaceholder:
      "Explain in plain language why this draft was not approved, so the patient understands.",
    rejectFail: "Could not reject the draft.",
    rejectedHeading: "Draft rejected",
    rejectedHelp:
      "The reason is recorded for the patient. The case stays open - you can request a new draft or close without prescribing.",
    rejectedReasonLabel: "Recorded reason",
    closeWithoutRxHeading: "Close without prescription",
    closeWithoutRxHelp:
      "Use when no medicine is needed. The case moves to Closed and leaves your pending list.",
    closeReasonLabel: "Close reason",
    closeCaseAction: "Close case",
    closingCase: "Closing",
    closeFail: "Could not close the case.",
    closeReasons: {
      patientWithdrawn: "Patient withdrew",
      doctorRejected: "Doctor declined treatment",
      noShow: "Patient did not show up",
      duplicate: "Duplicate visit",
    },
  },

  // pick.* surface - PHASE-8.1 T11 (#449): the patient pick-a-doctor step
  // (suggested specialty, verified doctor cards, consent sheet, confirmation).
  // Suggested specialty is a start-here filter, not blocking choice (US-2/US-3).
  pick: {
    title: "Choose your doctor",
    subtitle: "Pick the doctor who will review your pre-summary",
    suggestedSpecialtyLabel: "Suggested for you",
    suggestionNote: "You can choose any verified doctor",
    bookCta: "Book with this doctor",
    viewProfile: "View verified profile",
    feeNotSet: "Fee not set",
    feeLabel: "Consultation fee",
    credentialsVerified: "Credentials verified",
    noDoctorsTitle: "No doctors found",
    noDoctorsBody:
      "There are no verified doctors available for this specialty right now.",
    lowConfidenceHint:
      "Your pre-summary needs review. You can edit your symptoms before choosing a doctor.",
    editSymptoms: "Edit symptoms",
    allow: "Allow",
    consentTitle: "Sharing your pre-summary",
    consentScope:
      "This doctor will see your symptoms summary and may consult your consultations, prescriptions, and health background records while drafting your care.",
    consentValidity: "This access lasts until you revoke it.",
    confirmTitle: "Doctor chosen",
    confirmBody: "Your pre-summary is now visible to this doctor only.",
    whatHappensNext: "What happens next",
    whatHappensNextItems:
      "The doctor reviews your pre-summary. If needed, they will contact you for a consultation. You can track the status from your intake page.",
    loading: "Finding verified doctors…",
    recordingChoice: "Recording your choice…",
    genericError: "Something went wrong. Please try again.",
    viewIntakeStatus: "View intake status",
    errorTitle: "We couldn't load the doctor list",
    errorBody: "Check your connection and try again.",
    retry: "Try again",
    breadcrumb: "Choose doctor",
  },

  // findCare.* surface - PHASE-8.1 T11 (#485): the authed Find Care page at
  // /patient/find (blueprint §5.3). Reuses the verified directory browse;
  // the continuation CTA deep-links back into the intake pick step when an
  // intake is in progress (the intake flow carries ?intake=<id>).
  findCare: {
    resumeTitle: "A consultation is in progress",
    resumeBody:
      "Your pre-summary is ready. Resume choosing the doctor who will review it.",
    bookCta: "Book consultation",
  },

  // operatorBusiness.* surface - spec #717, plan-phase14 §9.2: the operator
  // Business lens page at /operator/observability/business.
  //
  // Its own namespace rather than a slice of `nav`: `nav.business` is the
  // DESTINATION's label in the sidebar, and this namespace is the PAGE - every
  // panel title, every figure label and every empty-state reason on it.
  //
  // Both locales ship together (spec #717 decision 34), and the parity test is
  // the gate. The composable strings are FUNCTIONS, not fragments: "₹1,250
  // spent · 25% of ₹5,000 cap" is one English sentence and a different word
  // order in Hindi, so a fragment table would assemble English word order in
  // both locales.
  operatorBusiness: {
    title: "Business",
    description:
      "Whether this spend is healthy, where it goes, what a unit of value costs, and who is heavy.",

    // The window every panel below reports on. It drives the whole read, so it
    // is a PAGE-level control rather than one filter per panel.
    period: {
      label: "Period",
      today: "Today",
      weekToDate: "Week to date",
      monthToDate: "Month to date",
      showing: (period: string) => `Currently showing: ${period}`,
    },
    window: (period: string, start: string, end: string) =>
      `${period}, ${start} to ${end}`,

    spend: {
      title: "Spend against the monthly cap",
      emptyTitle: "No AI spend recorded in this window",
      emptyBody:
        "No AI job ran in this window, so there is no spend to report.",
      error: "Could not load the AI spend against the cap.",
      spent: (amount: string) => `${amount} spent`,
      capShare: (share: string, cap: string) => `${share} of ${cap} cap`,
      projected: (amount: string) => `${amount} projected by month end`,
      projectedOverCap: (amount: string) =>
        `${amount} projected by month end, over cap`,
      chart: {
        ariaLabel:
          "AI spend against the monthly cap, with the projected month-end burn",
        consumed: "Consumed",
        monthlyCap: "Monthly cap",
        projectedMonthEnd: "Projected month end",
        projectedOverCap: "Projected over cap",
        noProjection: "no projection for this period",
        projectedAt: (amount: string) => `projected month end ${amount}`,
        projectedAtOverCap: (amount: string) =>
          `projected month end ${amount}, over cap`,
        description: (consumed: string, cap: string, projected: string) =>
          `${consumed} consumed against a ${cap} cap, ${projected}`,
      },
    },

    breakdown: {
      title: "Where the spend goes",
      emptyTitle: "No AI spend by task type in this window",
      emptyBody:
        "AI jobs ran in this window but none recorded a task type to bill against.",
      error: "Could not load the AI spend breakdown.",
      takeaway: (count: number, task: string | null, amount: string | null) =>
        task === null
          ? `${count} task types`
          : `${count} task types · the largest is ${task} at ${amount}`,
      chart: {
        ariaLabel: "AI spend by task type",
        series: "AI spend",
        emptyDescription: "No AI spend by task type in this window.",
        description: (rows: string) => `AI spend by task type: ${rows}`,
      },
    },

    unitCosts: {
      title: "What a unit of value costs",
      emptyTitle: "No unit costs to price",
      emptyBody:
        "No unit cost was measured in this window, so there is nothing to price.",
      error: "Could not load the AI unit costs.",
      takeaway: (jobs: number, completed: number, failed: number) =>
        `${jobs} AI jobs · ${completed} completed · ${failed} failed`,
      perRequest: "Per request",
      perCompletedTask: "Per completed task",
      perPatient: "Per patient",
      perDoctor: "Per doctor",
      costOfPass: "Cost of pass",
    },

    margin: {
      title: "Is it worth it?",
      emptyTitle: "Revenue not captured yet",
      emptyBody:
        "The platform has not recorded revenue yet, so a margin cannot be computed. AI cost of goods is still counted above.",
      error: "Could not load the AI margin.",
      takeaway: (
        revenue: string,
        costOfGoods: string,
        margin: string | null,
      ) =>
        margin === null
          ? `${revenue} revenue · ${costOfGoods} AI cost of goods`
          : `${revenue} revenue · ${costOfGoods} AI cost of goods · ${margin} gross margin`,
      revenue: "Revenue",
      costOfGoods: "AI cost of goods",
      headlineMonthCostOfGoods: "AI cost of goods this month",
      grossMargin: "Gross margin",
      aiCostPct: "AI cost as a share of revenue",
      tiersCaptured: "Revenue tiers captured",
      // Why a margin figure is absent. These read as the VALUE of the row they
      // stand in for, so they are phrases, not sentences.
      reasons: {
        revenueNotCaptured: "revenue not captured",
        revenueZero: "revenue was zero in this period",
      },
    },

    actors: {
      title: "Who is heavy",
      emptyTitle: "No attributed patients or doctors in this window",
      emptyBody: "No patient or doctor has an AI spend edge in this window.",
      error: "Could not load the AI spend attribution.",
      takeaway: (patients: number, doctors: number) =>
        `${patients} patients · ${doctors} doctors attributed`,
      distribution: (median: string, p95: string) =>
        `median ${median}, p95 ${p95}`,
      patientsTitle: (distribution: string) =>
        `Heaviest patients (${distribution})`,
      doctorsTitle: (distribution: string) =>
        `Heaviest doctors (${distribution})`,
      jobs: (jobs: number) => `${jobs} jobs`,
      patients: (patients: number) => `${patients} patients`,
      noDoctorAttributed: "no doctor attributed",
      noPatientsRecorded: "no patients recorded",
      noActors: "No attributed actors in this window.",
    },

    providers: {
      title: "Cost by provider",
      emptyTitle: "No AI spend by provider in this window",
      emptyBody:
        "No AI job in this window recorded a provider, so there is no provider bill to break down.",
      error: "Could not load the AI spend by provider.",
      takeaway: (
        count: number,
        provider: string | null,
        amount: string | null,
      ) =>
        provider === null
          ? `${count} providers`
          : `${count} providers · the largest is ${provider} at ${amount}`,
      table: {
        caption:
          "Each provider's job count, spend, token volumes and cost per thousand tokens.",
      },
    },

    models: {
      title: "Cost by model",
      emptyTitle: "No AI spend by model in this window",
      emptyBody:
        "No AI job in this window recorded a model, so there is no model bill to break down.",
      error: "Could not load the AI spend by model.",
      takeaway: (count: number, model: string | null, amount: string | null) =>
        model === null
          ? `${count} models`
          : `${count} models · the largest is ${model} at ${amount}`,
      table: {
        caption:
          "Each model's provider, job count, spend, token volumes and cost per thousand tokens.",
      },
    },

    tokens: {
      title: "Input versus output tokens",
      emptyTitle: "No AI tokens in this window",
      emptyBody:
        "No AI job ran in this window, so there are no tokens to price.",
      error: "Could not load the AI token costs.",
      takeaway: (input: string, output: string) =>
        `${input} input tokens · ${output} output tokens`,
      inputTokens: "Input tokens",
      outputTokens: "Output tokens",
      perThousandInput: "Cost per 1,000 input tokens",
      perThousandOutput: "Cost per 1,000 output tokens",
      chart: {
        ariaLabel: "AI input and output tokens by provider",
        input: "Input tokens",
        output: "Output tokens",
        description: (rows: string) =>
          `Input and output tokens by provider: ${rows}`,
      },
    },

    // The two breakdown tables share every column but their key column.
    table: {
      provider: "Provider",
      model: "Model",
      jobs: "Jobs",
      spend: "Spend",
      inputTokens: "Input tokens",
      outputTokens: "Output tokens",
      perThousandInput: "Per 1k input",
      perThousandOutput: "Per 1k output",
    },
  },

  // operatorSettings.* surface - #797: the admin-only Settings page shell and
  // its read-only AI section (PHASE-14B Batch 2). The four sections ship as a
  // shell now; notifications, feature flags and users fill in later (#799-#801).
  operatorSettings: {
    title: "Settings",
    description:
      "The effective configuration for the operator console, and where each value comes from.",
    permissionDeniedTitle: "Permission denied",
    permissionDeniedBody: "You do not have permission to access Settings.",
    retry: "Retry",
    sections: {
      ai: "AI & LLM",
      notifications: "Notifications",
      featureFlags: "Feature Flags",
      users: "Users",
      cache: "Cache & Redis",
      scaling: "Scaling & Performance",
      observabilityTuning: "Observability Tuning",
    },
    ai: {
      description:
        "The effective AI values, their source, and whether a restart is needed. Budget, threshold, timeout and the fallback switch are editable.",
      emptyTitle: "No AI settings",
      emptyBody: "The settings registry returned no AI settings.",
      error: "Could not load the effective AI settings.",
      errorExpected: "The API rejected the settings request.",
      takeaway: (count: number) => `${count} effective settings`,
      key: "Setting",
      value: "Effective value",
      source: "Source",
      notReturned: "Not returned",
      emptyList: "None",
      yes: "Yes",
      no: "No",
      restartRequired: "Restart required",
      actions: "Actions",
      readOnly: "Read-only",
      save: "Save",
      saving: "Saving...",
      saved: "Saved",
      saveChanges: "Save changes",
      savingChanges: "Saving…",
      savedChanges: "Saved",
      validationRequired: "Enter a value.",
      validationNumber: "Enter a valid number.",
      saveError:
        "Could not save this setting. Check your connection and retry.",
      saveErrorExpected: "The API refused this value.",
      historyTitle: "Setting history",
      historyDescription: "Every AI setting change, newest first.",
      historyEmpty: "No AI setting changes yet.",
      historyError: "Could not load the setting history.",
      historyErrorExpected: "The API rejected the history request.",
      historyRetry: "Retry history",
      historyVersion: "Version",
      historyChangedBy: "Changed by",
      historyChangedAt: "Changed at",
      historyUnknownActor: "System",
      traceLabel: "Trace",
      noTrace: "No trace id: the request did not reach the API.",
      sources: {
        database: "Database override",
        environment: "Environment",
        default: "Default",
      },
      provider: "AI provider",
      model: "Chat model",
      asrModel: "ASR model",
      fallbackProvider: "Fallback provider",
      fallbackModel: "Fallback model",
      pricingTable: "Pricing table",
      baseUrl: "Base URL (auto-derived)",
      customModel: "Custom model name …",
      customModelOption: "Custom model name (enter below)",
      customModelMarked: "(custom)",
      usdPer1M: "USD per 1M tokens",
      usdInput: "input",
      usdOutput: "output",
      pricingPlaceholder: "model:price_in:price_out, one per line",
      pricingHint:
        "Prices are stored as paise per token. The preview shows USD per 1M tokens at ₹88.5/USD.",
      apiKeyStatus: "API key status",
      apiKeyLabel: "API key",
      apiKeyPlaceholder: "Enter API key …",
      keyConfigured: "Configured",
      keyMissing: "Not configured",
      keyFromEnv: "From environment",
      keyFromDashboard: "From dashboard",
      validationCustomPrice:
        "A custom model needs a pricing-table entry before it can be saved.",
      catalogError: "Could not load the provider catalog.",
      catalogEmpty: "No AI providers in the catalog.",
      bandRefreshed: "Refreshed",
      bandPricingEntries: (count: number) => `${count} pricing entries`,
    },
    labels: SETTING_LABELS_EN,
    settingLabels: SETTING_LABELS_EN,
    settingsLabels: SETTING_LABELS_EN,
    keyLabels: SETTING_LABELS_EN,
    displayLabels: SETTING_LABELS_EN,
    settingDisplayLabels: SETTING_LABELS_EN,
    notifications: {
      description: "Routing, recipients and delivery channels for alerts.",
      body: "Configure how alerts are routed, who receives them, and which channels are enabled.",
      routing: {
        title: "Routing Matrix",
        description:
          "For each alert kind, choose which channels receive it. Multiple channels can be selected.",
        alertKind: "Alert Kind",
        channels: "Channels",
        none: "None",
        slack: "Slack",
        email: "Email",
        selectChannels: "Select channels",
      },
      recipients: {
        title: "Email Recipients",
        description:
          "Comma-separated list of email addresses that receive alert notifications.",
        placeholder: "ops@example.com, oncall@example.com",
        save: "Save Recipients",
        saving: "Saving...",
        saved: "Recipients saved",
        saveError: "Could not save recipients",
      },
      channels: {
        title: "Delivery Channels",
        description:
          "Enable or disable each delivery channel. Disabled channels will not receive any alerts.",
        slack: {
          label: "Slack",
          enabled: "Enabled",
          disabled: "Disabled",
          notConfigured: "Not configured (set SLACK_WEBHOOK_URL)",
          testSend: "Send Test",
          testing: "Sending...",
          testSuccess: "Test sent successfully",
          testFailed: "Test failed: {error}",
        },
        email: {
          label: "Email",
          enabled: "Enabled",
          disabled: "Disabled",
          notConfigured: "Not configured (set SMTP credentials)",
          testSend: "Send Test",
          testing: "Sending...",
          testSuccess: "Test sent successfully",
          testFailed: "Test failed: {error}",
        },
      },
      recentDeliveries: {
        title: "Recent Delivery Attempts",
        description:
          "Recent alert delivery attempts. Failed deliveries can be redelivered.",
        empty: "No delivery attempts yet",
        columns: {
          id: "ID",
          alertKind: "Alert Kind",
          channel: "Channel",
          status: "Status",
          attempts: "Attempts",
          lastAttempt: "Last Attempt",
          deliveredAt: "Delivered At",
          actions: "Actions",
        },
        status: {
          pending: "Pending",
          inProgress: "In Progress",
          delivered: "Delivered",
          failed: "Failed",
          deadLetter: "Dead Letter",
        },
        redeliver: "Redeliver",
        redelivering: "Redelivering...",
        redeliverSuccess: "Delivery queued for retry",
        redeliverFailed: "Could not queue for retry",
      },
      error: "Could not load notification settings",
      errorExpected: "The API rejected the request",
      saveError: "Could not save this setting",
      retry: "Retry",
    },
    featureFlags: {
      description: "Runtime switches and boot-time gates.",
      body: "Runtime flags take effect immediately. Restart-required flags need a service restart to change.",
      title: "Feature flags",
      flagKey: "Flag key",
      enabled: "Enabled",
      type: "Type",
      descriptionLabel: "Description",
      lastUpdated: "Last updated",
      runtime: "Runtime",
      restartRequired: "Restart required",
      actions: "Actions",
      readOnly: "Read-only",
      save: "Save",
      saving: "Saving...",
      saved: "Saved",
      restartExplanation:
        "This flag requires a service restart to change. Edit the configuration and restart the service.",
      toggleOn: "On",
      toggleOff: "Off",
      historyTitle: "Flag history",
      historyDescription: "Every feature flag change, newest first.",
      historyEmpty: "No feature flag changes yet.",
      historyError: "Could not load the flag history.",
      historyErrorExpected: "The API rejected the history request.",
      historyRetry: "Retry history",
      historyVersion: "Version",
      historyChangedBy: "Changed by",
      historyChangedAt: "Changed at",
      historyUnknownActor: "System",
      editError: "Could not save this flag. Check your connection and retry.",
      editErrorExpected: "The API refused this change.",
    },
    users: {
      description: "Operator accounts, tiers and access state.",
      body: "Manage operator accounts, invite new operators, and change tiers or access state.",
      emptyTitle: "No operators",
      emptyBody: "No operators have been invited yet.",
      operatorCount: (n: number) =>
        `${n} ${n === 1 ? "operator" : "operators"}`,
      columns: {
        phone: "Phone",
        tier: "Tier",
        active: "Active",
        mfa: "MFA",
        created: "Joined",
        actions: "Actions",
      },
      tierAdmin: "Admin",
      tierOperator: "Operator",
      active: "Active",
      inactive: "Inactive",
      mfaEnabled: "Enabled",
      mfaDisabled: "Disabled",
      inviteButton: "Invite operator",
      inviteTitle: "Invite new operator",
      invitePhoneLabel: "Phone number",
      inviteTierLabel: "Tier",
      saveTier: "Save tier",
      saveActive: "Save status",
      cancel: "Cancel",
      save: "Save",
      saving: "Saving...",
      saved: "Saved",
      inviteError:
        "Could not invite operator. Check your connection and retry.",
      inviteErrorExpected: "The API refused this invite.",
      editError: "Could not save this change. Check your connection and retry.",
      editErrorExpected: "The API refused this change.",
      historyEvent: "Event",
      historyTitle: "Operator history",
      historyDescription:
        "Tier, active and invite changes recorded in the audit ledger.",
      historyEmpty: "No operator changes recorded yet.",
      historyError: "Could not load operator history.",
      historyErrorExpected: "The API rejected the history request.",
      historyRetry: "Retry",
      historyVersion: "Version",
      historyChangedBy: "Changed by",
      historyChangedAt: "Changed at",
      historyUnknownActor: "Unknown",
    },
  },
  operatorProfile: {
    title: "Operator profile",
    description: "Your identity, account, and security settings",
    identityHeading: "Identity",
    accountHeading: "Account",
    securityHeading: "Security",
    nameLabel: "Name",
    namePlaceholder: "Your name",
    tierLabel: "Tier",
    mfaLabel: "MFA",
    mfaEnabled: "Enabled",
    mfaDisabled: "Disabled",
    mfaManage: "Manage MFA",
    phoneLabel: "Phone",
    createdLabel: "Created",
    photoHeading: "Profile photo",
    photoHelp: "JPG, PNG or WebP. Your photo stays private to this page.",
    photoUpload: "Upload photo",
    photoReplace: "Replace photo",
    photoRemove: "Remove photo",
    photoFailed: "Could not update photo.",
    save: "Save",
    saved: "Saved",
    saveFailed: "Could not save. Try again.",
    loadFailed: "Could not load your profile.",
    sections: "Sections",
    tierAdmin: "Admin",
    tierOperator: "Operator",
  },
};

export type Dictionary = typeof en;
export type AuthStrings = Dictionary["auth"];
export type DoneScreenStrings = Dictionary["doneScreen"];
export type StaffAuthStrings = Dictionary["staffAuth"];
export type ProfileStrings = Dictionary["profile"];
export type DoctorStrings = Dictionary["doctor"];
export type PatientHomeStrings = Dictionary["patientHome"];
export type SearchStrings = Dictionary["search"];
export type RecStrings = Dictionary["rec"];
export type ServicesStrings = Dictionary["services"];
export type ActionsStrings = Dictionary["actions"];
export type RecentStrings = Dictionary["recent"];
export type HealthStrings = Dictionary["health"];
export type OperatorBusinessStrings = Dictionary["operatorBusiness"];
export type OperatorSettingsStrings = Dictionary["operatorSettings"];

/**
 * Which `operatorBusiness.period` key each wire period is labelled with.
 *
 * The wire speaks in `today` / `week_to_date` / `month_to_date` and the
 * dictionary speaks in prose, so the two are joined here rather than by a
 * lookup at each call site: a `Record<BusinessPeriod, string>` of labels would
 * need the label to exist in both languages before either could be read.
 */
export const BUSINESS_PERIOD_LABEL_KEY = {
  today: "today",
  week_to_date: "weekToDate",
  month_to_date: "monthToDate",
} as const satisfies Record<string, "today" | "weekToDate" | "monthToDate">;

export const STRINGS: Record<Lang, Dictionary> = {
  en,
  hi: {
    auth: {
      brand: "सेतु",
      tagline: "आपका स्वास्थ्य, जुड़ा हुआ",
      phoneLabel: "मोबाइल नंबर",
      phonePlaceholder: "10 अंकों का मोबाइल नंबर",
      getCode: "वेरिफिकेशन कोड पाएँ",
      verify: "सत्यापित करें",
      resend: "कोड फिर से भेजें",
      backToEdit: "नंबर बदलें",
      codeLabel: "वेरिफिकेशन कोड",
      codeHint: "SMS से भेजा गया 6 अंकों का कोड",
      codeExpires: "कोड समाप्त होने में",
      resendIn: (s) => `${s}s में फिर से भेजें`,
      attemptsLeft: (n) => `${n} प्रयास शेष`,
      noAttempts: "कोई प्रयास नहीं बचा। नया कोड माँगें।",
      wrongCode: (n) => `गलत कोड। ${n} प्रयास शेष।`,
      badPhone: "सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।",
      shortCode: "पूरा 6 अंकों का कोड दर्ज करें।",
      lockout: (m) => `बहुत अधिक गलत प्रयास। ${m} मिनट के लिए लॉक किया गया।`,
      resendEarly: (s) => `कूलडाउन सक्रिय। ${s}s में फिर से भेजें।`,
      expiredOrUsed: "यह कोड समाप्त या उपयोग हो चुका है। नया कोड माँगें।",
      latestWins: "नया कोड भेजा गया। पुराना कोड अब मान्य नहीं है।",
      duplicateNotice:
        "यह नंबर पहले से पंजीकृत है - सत्यापन से आप लॉग इन होंगे।",
      verifiedTitle: "पहचान सत्यापित",
      verifiedBody: "आपका नंबर सत्यापित हो गया और सत्र तैयार है।",
      goHome: "सेतु होम पर जाएँ",
      welcome: "आपकी पूरी स्वास्थ्य यात्रा के लिए एक स्थिर पहचान।",
      stepPhone: "फ़ोन",
      stepVerify: "सत्यापन",
      stepDone: "पूर्ण",
      stepProgress: "साइन इन प्रगति",
      valueProps: [
        "एक स्थिर पहचान - कोई डुप्लीकेट खाता नहीं",
        "आपका रिकॉर्ड आपका है, केवल आपकी सहमति से साझा",
        "हिंदी और अंग्रेज़ी दोनों में",
      ],
      networkError: "सर्वर से संपर्क नहीं हो सका। अपना कनेक्शन जाँचें।",
      smsFailed: "कोड भेजा नहीं जा सका। कुछ देर में फिर कोशिश करें।",
      suspendedNotice: "यह नंबर निलंबित है। सहायता के लिए संपर्क करें।",
      notRegistered: "यह नंबर पंजीकृत नहीं था। वापस जाकर पहले कोड माँगें।",
      sessionTitle: "आप साइन इन हैं",
      sessionBody: "आपकी पहचान सत्यापित है और स्वास्थ्य यात्रा तैयार है।",
      signedInAs: (phone) => `${phone} से साइन इन`,
      signOut: "साइन आउट",
    },
    doneScreen: {
      openingDashboard: "आपका डैशबोर्ड खुल रहा है",
      goToDashboard: "डैशबोर्ड पर जाएँ",
      practiceLabel: "प्रैक्टिस",
      specialtyLabel: "विशेषज्ञता",
      destinationLabel: "गंतव्य",
      consoleDestination: "डॉक्टर कंसोल",
    },
    staffAuth: {
      login: {
        brand: "CareSetu",
        subtitle: "स्टाफ साइन-इन - डॉक्टर, लैब, केमिस्ट",
        heading: "साइन इन करें",
        emailLabel: "ईमेल",
        emailPlaceholder: "you@example.com",
        passwordLabel: "पासवर्ड",
        showPassword: "दिखाएँ",
        hidePassword: "छिपाएँ",
        forgotPassword: "पासवर्ड भूल गए?",
        signIn: "साइन इन करें",
        phoneLabel: "फ़ोन नंबर",
        phonePlaceholder: "10 अंकों का मोबाइल नंबर",
        phoneInvalid: "एक सही फ़ोन नंबर दर्ज करें।",
        mfaCodeLabel: "प्रमाणीकरण कोड (2FA)",
        mfaHelp: "अपने authenticator ऐप से 6 अंकों का कोड दर्ज करें।",
        mfaSubmit: "कोड सत्यापित करें",
        codeRequired: "6 अंकों का कोड दर्ज करें।",
        codeInvalid: "कोड ठीक 6 अंकों का होना चाहिए।",
        newHereTitle: "CareSetu पर नए हैं?",
        newHereBody:
          "अपनी प्रैक्टिस या व्यवसाय रजिस्टर करें - लिस्ट होने से पहले हमारी टीम जाँच करती है।",
        registerDoctor: "डॉक्टर",
        registerLab: "लैब",
        registerChemist: "केमिस्ट",
        emailInvalid: "एक सही ईमेल पता दर्ज करें।",
        passwordRequired: "अपना पासवर्ड दर्ज करें।",
        summaryTitle: (n) => `आगे बढ़ने से पहले ${n} फ़ील्ड में ध्यान देना है।`,
        phase5Notice:
          "साइन-इन अभी जुड़ा नहीं है: स्टाफ प्रमाणीकरण Phase 5 में आएगा। अभी कुछ भेजा या सहेजा नहीं गया।",
        invalidCredentials: "ईमेल या पासवर्ड गलत है।",
        accountLocked:
          "बार-बार विफल प्रयासों के बाद यह खाता अस्थायी रूप से लॉक है। लगभग 15 मिनट बाद फिर कोशिश करें या पासवर्ड रीसेट करें।",
        genericError:
          "कुछ गड़बड़ हुई, कृपया अपनी साख़ीयाँ जाँचें और फिर से कोशिश करें।",
        invalidOperatorCode: "अमान्य प्रमाणीकरण कोड। कृपया फिर से कोशिश करें।",
        getCode: "वेरिफिकेशन कोड पाएँ",
        codeStepTitle: "वेरिफिकेशन कोड दर्ज करें",
        codeLabel: "वेरिफिकेशन कोड",
        codeHint: "SMS से भेजा गया 6 अंकों का कोड",
        codeExpires: "कोड समाप्त होने में",
        resend: "कोड फिर से भेजें",
        backToEdit: "नंबर बदलें",
        resendIn: (s) => `${s}s में फिर से भेजें`,
        attemptsLeft: (n) => `${n} प्रयास शेष`,
        noAttempts: "कोई प्रयास नहीं बचा। नया कोड माँगें।",
        wrongCode: (n) => `गलत कोड। ${n} प्रयास शेष।`,
        shortCode: "पूरा 6 अंकों का कोड दर्ज करें।",
        lockout: (m) => `बहुत अधिक गलत प्रयास। ${m} मिनट के लिए लॉक किया गया।`,
        resendEarly: (s) => `कूलडाउन सक्रिय। ${s}s में फिर से भेजें।`,
        expiredOrUsed: "यह कोड समाप्त या उपयोग हो चुका है। नया कोड माँगें।",
        latestWins: "नया कोड भेजा गया। पुराना कोड अब मान्य नहीं है।",
        suspendedNotice: "यह खाता निलंबित है। सहायता के लिए संपर्क करें।",
        noAccount:
          "इस नंबर के लिए कोई डॉक्टर, लैब या केमिस्ट खाता नहीं मिला। शुरू करने के लिए अपनी प्रैक्टिस या व्यवसाय रजिस्टर करें।",
        networkError: "सर्वर से संपर्क नहीं हो सका। अपना कनेक्शन जाँचें।",
        smsFailed: "कोड भेजा नहीं जा सका। कुछ देर में फिर कोशिश करें।",
        demoOtp: (code) => `डेमो OTP: ${code}`,
        verifiedTitle: "पहचान सत्यापित",
        verifiedBody: "आपकी प्रैक्टिस सत्यापित है और आपका कंसोल तैयार है।",
        verifiedSubmit: "जारी रखें",
      },
      pending: {
        badge: "जाँच प्रक्रिया में",
        headerTitle: "आवेदन की स्थिति",
        title: "आपका आवेदन जाँचा जा रहा है",
        submittedLabel: "जमा किया गया",
        applicationLabel: "आवेदन",
        verifyingLabel: "जिसकी जाँच हो रही है",
        windowLabel: "समीक्षा अपेक्षित अवधि",
        detailPlaceholder: "स्टाफ खाते लाइव होने पर दिखेगा (Phase 5)",
        windowValue: "48 घंटे के भीतर",
        infoBanner:
          "सक्रिय होने तक आप सार्वजनिक रूप से सूचीबद्ध नहीं होंगे। यदि कुछ और चाहिए तो हम आपको कॉल या संदेश भेजेंगे।",
        helpCta: "सहायता: CareSetu टीम से संपर्क करें",
        loadError:
          "आपकी आवेदन स्थिति लोड नहीं हो सकी। कृपया अपना कनेक्शन जाँचें और फिर से प्रयास करें।",
      },
      rejected: {
        badge: "अस्वीकृत",
        headerTitle: "आवेदन की स्थिति",
        title: "हम आपका आवेदन सत्यापित नहीं कर सके",
        reasonHeading: "कारण:",
        reasonPlaceholder:
          "ऑपरेटर समीक्षा लाइव होने पर विशिष्ट कारण यहाँ दिखेगा (Phase 5)।",
        fixNote:
          "समस्या ठीक करें और फिर से जमा करें - आपका संशोधित अपलोड सीधे जाँच में वापस चला जाएगा; आप शुरुआत से नहीं करते।",
        resubmitCta: "दोबारा अपलोड करें और जमा करें",
        resubmitStubNotice:
          "दोबारा जमा करना Phase 5 के साथ खुलेगा - अभी कुछ भी दोबारा जमा नहीं हुआ।",
        helpCta: "सहायता: CareSetu टीम से संपर्क करें",
        loadError:
          "आपकी अस्वीकृति विवरण लोड नहीं हो सका। कृपया अपना कनेक्शन जाँचें और फिर से प्रयास करें।",
        appealProcessing: "आपकी अपील जमा हो रही है...",
        appealSuccess: "अपील जमा हो गई। आप फिर से सत्यापन कतार में हैं।",
      },
      picker: {
        title: "जारी रखने के लिए एक रोल चुनें",
        sub: "इस खाते में एक से अधिक स्टाफ रोल हैं। कौन-सा कंसोल खोलना है चुनें - बाद में ऊपरी बार से बदल सकते हैं।",
        doctorDesc: "कतार, केस, मरीज़, प्रोफ़ाइल",
        partnerDesc: "ऑर्डर, इतिहास, सेटलमेंट, प्रोफ़ाइल",
        operatorDesc: "सत्यापन, विवाद, ऑडिट",
      },

      register: {
        subtitle:
          "अभी आवेदन करें - लिस्ट होने से पहले हमारी टीम हर दस्तावेज़ जाँचती है।",
        stepperLabel: "पंजीकरण चरण",
        steps: [
          "खाते की मूल जानकारी",
          "पहचान",
          "दस्तावेज़",
          "समीक्षा और घोषणाएँ",
        ],
        typeBadge: {
          doctor: "डॉक्टर आवेदन",
          lab: "लैब आवेदन",
          chemist: "केमिस्ट आवेदन",
        },
        typeLabels: { doctor: "डॉक्टर", lab: "लैब", chemist: "केमिस्ट" },
        back: "वापस",
        continueCta: "आगे बढ़ें",
        submitApplication: "आवेदन जमा करें",
        phoneConfirm: {
          title: "अपना फ़ोन सत्यापित करें",
          helper:
            "आपके नियंत्रण वाले फ़ोन से आवेदन जुड़ा रहे, इसके लिए इस नंबर पर 6 अंकों का कोड SMS से भेजा गया है। खत्म करने के लिए कोड दर्ज करें - आपकी जानकारी सहेजी हुई है।",
          confirmCode: "कोड की पुष्टि करें",
        },
        summaryTitle: (n) => `जारी रखने से पहले ${n} फ़ील्ड में ध्यान देना है।`,
        accountTitle: "खाते की मूल जानकारी",
        identityTitleDoctor: "प्रोफ़ेशनल पहचान",
        identityTitlePartner: "व्यवसाय की पहचान",
        credentialsTitle: "दस्तावेज़ अपलोड",
        credentialsNote:
          "फ़ोटो या PDF। फ़ाइलें हमारी टीम जाँचती है; सक्रिय होने तक कुछ भी सार्वजनिक रूप से नहीं दिखता।",
        reviewTitle: "समीक्षा और घोषणाएँ",
        fields: {
          fullName: "पूरा नाम",
          fullNamePlaceholder: "जैसे डॉ. आशा कुमार",
          email: "ईमेल",
          emailPlaceholder: "you@example.com",
          password: "पासवर्ड",
          passwordHelp:
            "मज़बूती: 12+ अक्षरों में एक अंक और एक प्रतीक के साथ बनाएँ।",
          mobile: "सूचनाओं के लिए मोबाइल",
          mobilePlaceholder: "10 अंकों का मोबाइल नंबर",
          degreeName: "डिग्री के अनुसार नाम",
          degreeNamePlaceholder: "प्रमाणपत्र पर जैसा छपा है वैसा ही",
          council: "राज्य मेडिकल काउंसिल",
          councilPlaceholder: "अपनी काउंसिल चुनें",
          city: "शहर",
          cityPlaceholder: "जैसे डालटनगंज",
          languages: "बोली जाने वाली भाषाएँ",
          languagesPlaceholder: "जैसे हिंदी, English",
          businessName: "व्यवसाय का नाम",
          address: "पता",
          serviceArea: "सेवा क्षेत्र",
          serviceAreaPlaceholder: "जैसे डालटनगंज + 15 किमी",
          ownerContact: "मालिक का संपर्क",
        },
        optionalSuffix: "(वैकल्पिक)",
        mobilePrefix: "+91",
        councils: [
          "झारखंड राज्य मेडिकल काउंसिल",
          "बिहार राज्य मेडिकल काउंसिल",
          "अन्य",
        ],
        slots: {
          councilCert: {
            label: "राज्य मेडिकल काउंसिल पंजीकरण प्रमाणपत्र",
            hint: "फ़ोटो/PDF अपलोड करें",
          },
          degrees: {
            label: "डिग्री प्रमाणपत्र (MBBS / MD)",
            hint: "फ़ोटो/PDF अपलोड करें",
          },
          photoId: { label: "सरकारी फ़ोटो ID", hint: "आधार / पैन / DL" },
          businessReg: {
            label: "व्यवसाय पंजीकरण",
            hint: "GST / ट्रेड लाइसेंस",
          },
          accreditations: { label: "मान्यताएँ", hint: "NABL / ISO हो तो" },
          kyc: { label: "मालिक का KYC", hint: "सरकारी फ़ोटो ID" },
          drugLicense: {
            label: "ड्रग लाइसेंस (फ़ॉर्म 20/21)",
            hint: "फ़ोटो/PDF अपलोड करें",
          },
          shopLicense: {
            label: "दुकान लाइसेंस",
            hint: "नगर पालिका ट्रेड लाइसेंस",
          },
        },
        uploadPrompt: "फ़ोटो/PDF अपलोड करें",
        removeFile: "हटाएँ",
        review: {
          applicant: "आवेदक",
          email: "ईमेल",
          mobile: "सूचनाओं के लिए मोबाइल",
          notProvided: "नहीं दिया गया",
          type: "प्रकार",
          credentialsAttached: "संलग्न दस्तावेज़",
          fileCount: (n) => `${n} ${n === 1 ? "फ़ाइल" : "फ़ाइलें"}`,
          noFile: "कुछ संलग्न नहीं",
        },
        declarations: {
          truth:
            "मैं घोषणा करता/करती हूँ कि दी गई जानकारी और दस्तावेज़ सही हैं।",
          consent:
            "मैं CareSetu द्वारा दस्तावेज़ सत्यापन की सहमति देता/देती हूँ।",
          terms: "मैं सेवा की शर्तें स्वीकार करता/करती हूँ।",
        },
        errors: {
          fullNameRequired: "अपना पूरा नाम दर्ज करें।",
          emailInvalid: "एक सही ईमेल पता दर्ज करें।",
          passwordWeak:
            "कम से कम 12 अक्षर, जिसमें एक अंक और एक प्रतीक हो, इस्तेमाल करें।",
          mobileRequired: "अपना मोबाइल नंबर दर्ज करें।",
          mobileInvalid: "सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।",
          degreeNameRequired: "डिग्री के अनुसार नाम दर्ज करें।",
          councilRequired: "अपनी राज्य मेडिकल काउंसिल चुनें।",
          cityRequired: "अपना शहर दर्ज करें।",
          languagesRequired: "मरीज़ों से बोली जाने वाली भाषाएँ दर्ज करें।",
          businessNameRequired: "व्यवसाय का नाम दर्ज करें।",
          addressRequired: "व्यवसाय का पता दर्ज करें।",
          serviceAreaRequired: "अपना सेवा क्षेत्र दर्ज करें।",
          ownerContactInvalid:
            "मालिक का सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।",
          uploadRequired: "जारी रखने के लिए यह दस्तावेज़ संलग्न करें।",
          uploadWrongType:
            "यहाँ केवल फ़ोटो (JPEG, PNG, WebP) या PDF फ़ाइलें चलेंगी।",
          uploadTooLarge: "फ़ाइलें 10 MB या उससे छोटी होनी चाहिए।",
          declarationRequired: "आगे बढ़ने के लिए यह घोषणा टिक करें।",
        },
        phase5Notice:
          "जमा करना अभी जुड़ा नहीं है: आवेदन Phase 5 में आएँगे। अभी कुछ भेजा या सहेजा नहीं गया।",
        submitting: "जमा हो रहा है...",
        traceWithId: (traceId) => `ट्रेस: ${traceId}`,
        errorsSubmitLocationRequired:
          "आपका स्थान निर्धारित नहीं हो सका। कृपया स्थान की अनुमति दें और फिर से प्रयास करें।",
        errorsSubmitUnexpected:
          "अप्रत्याशित त्रुटि हुई। कृपया फिर से प्रयास करें।",
      },
    },
    doctor: {
      welcome: (displayName) => `स्वागत है, ${displayName}`,
      doctorLabel: "डॉक्टर",
      doctorWithPhone: (phone) => `डॉक्टर (${phone})`,
      workspaceActive: "आपका डॉक्टर वर्कस्पेस सक्रिय है।",
      statusHeading: "स्थिति",
      profileActive:
        "आपकी प्रोफ़ाइल सक्रिय और सत्यापित है। आप परामर्श स्वीकार करना शुरू कर सकते हैं।",
      nextStepsHeading: "अगले कदम",
      nextSteps: [
        "- अपनी पेशेवर प्रोफ़ाइल पूरी करें (जल्द आ रही है)",
        "- मरीज़ निर्देशिका ब्राउज़ करें (Phase 6)",
        "- किसी मरीज़ के रिकॉर्ड से परामर्श शुरू करें",
      ],
    },
    consent: {
      title: "साझा करने की अनुमति",
      whoLabel: "कौन पूछ रहा है",
      whatLabel: "वे क्या देखेंगे",
      howLongLabel: "कितने समय के लिए",
      verifiedBadge: "सत्यापित",
      allow: "अनुमति दें",
      deny: "अभी नहीं",
      logLink: "सभी अनुमतियाँ देखें",
      grantedNote: "अनुमति मिल गई - आपके अनुमति लॉग में दर्ज हुई।",
      deniedNote:
        "कोई बात नहीं। अनुमति के बिना लैब आपका इतिहास इस बुकिंग से नहीं जोड़ पाएगा - बुकिंग फिर भी हो सकती है, बस रिकॉर्ड साझा नहीं होगा।",
      demo: {
        badge: "डेमो केयर एक्शन",
        cardTitle: "लैब टेस्ट बुक करें",
        cardBody:
          "यह बुकिंग आपका हाल का रिकॉर्ड जोड़ना चाहती है ताकि डॉक्टर को संदर्भ मिले। आपकी अनुमति के बिना कुछ साझा नहीं होता।",
        cta: "बुकिंग जारी रखें",
        requesterName: "सहयोग पैथ लैब",
        requesterContext: "आपकी बुकिंग के माध्यम से · डॉ. ए. कुमार का रेफ़रंस",
        scope: "आपकी पिछले 3 महीने की प्रिस्क्रिप्शन",
        validity:
          "सिर्फ़ इसी बुकिंग के लिए। आप मेरा रिकॉर्ड → अनुमति लॉग से कभी भी वापस ले सकते हैं।",
        allowedProceed: "आपकी बुकिंग जारी है - आपका रिकॉर्ड जुड़ गया।",
        standingDenial: "आपने पहले 'अभी नहीं' चुना था - कुछ भी साझा नहीं हुआ।",
      },
    },
    profile: {
      title: "स्वागत है! प्रोफ़ाइल पूरी करें",
      sub: "तीन छोटे कदम। ज़रूरी नहीं वाले कदम छोड़ भी सकते हैं।",
      pageTitle: "अपनी प्रोफ़ाइल पूरी करें",
      steps: ["ज़रूरी", "वैकल्पिक", "वैकल्पिक"],
      s1: "आपके बारे में",
      s2: "हेल्थ ट्रैकिंग (ऐच्छिक)",
      s2sub:
        "ब्लड प्रेशर या शुगर की रोज़ एंट्री चालू करें - हम धीरे-धीरे याद दिलाएँगे।",
      s3: "संपर्क और फ़ोटो (ऐच्छिक)",
      name: "पूरा नाम",
      namePlaceholder: "जैसे आशा देवी",
      age: "उम्र",
      agePlaceholder: "साल",
      gender: "लिंग",
      genderPlaceholder: "चुनें",
      genders: { female: "महिला", male: "पुरुष", other: "अन्य" },
      langLabel: "भाषा पसंद",
      bp: "ब्लड प्रेशर",
      sugar: "ब्लड शुगर",
      photo: "प्रोफ़ाइल फ़ोटो",
      photoPrompt: "फ़ोटो अपलोड करें",
      area: "इलाक़ा / पता",
      areaPlaceholder: "वार्ड, मोहल्ला, पहचान",
      ec: "आपातकालीन संपर्क",
      ecPlaceholder: "+91",
      skip: "अभी नहीं",
      continueCta: "आगे बढ़ें",
      finish: "पूरा करें",
      meterLabel: "प्रोफ़ाइल पूरी",
      errors: {
        nameRequired: "अपना पूरा नाम दर्ज करें।",
        ageRequired: "अपनी उम्र दर्ज करें।",
        ageInvalid: "पूरी संख्या में 1 से 120 के बीच उम्र दर्ज करें।",
        genderRequired: "अपना लिंग चुनें।",
      },
      nudges: {
        basicsTitle: "विज़िट शुरू करने के लिए नाम जोड़ें",
        basicsBody:
          "इलाज से जुड़े कामों के लिए नाम वाला रिकॉर्ड ज़रूरी है - एक मिनट लगेगा।",
        trackingTitle: "हेल्थ ट्रैकिंग चालू करें",
        trackingBody:
          "ब्लड प्रेशर या शुगर की रोज़ एंट्री से धीमे-धीमे याद-दिलाने वाले कार्ड मिलेंगे।",
        photoTitle: "प्रोफ़ाइल फ़ोटो जोड़ें",
        photoBody:
          "इससे प्रोवाइडर पक्का कर पाते हैं कि वे सही व्यक्ति का इलाज कर रहे हैं।",
        areaTitle: "दवाई डिलीवरी के लिए अपना इलाक़ा जोड़ें",
        areaBody: "डिलीवरी चेकआउट के लिए इलाक़ा या पता ज़रूरी है।",
        emergencyTitle: "आपातकालीन संपर्क जोड़ें",
        emergencyBody:
          "एक फ़ोन नंबर जिससे हम किसी आपात स्थिति में संपर्क कर सकें।",
        dismiss: "हटाएँ",
        completeCta: "प्रोफ़ाइल पूरी करें",
      },
      gate: {
        basicsExplain:
          "इलाज से जुड़े कामों के लिए नाम वाला रिकॉर्ड (नाम, उम्र, लिंग) ज़रूरी है - जारी रखने के लिए यहाँ जोड़ें।",
        areaExplain:
          "दवाई डिलीवरी के लिए आपका इलाक़ा या पता ज़रूरी है - जारी रखने के लिए यहाँ जोड़ें।",
      },
      save: {
        saving: "आपकी प्रोफ़ाइल सेव हो रही है...",
        saved: "प्रोफ़ाइल सेव हो गई",
        error:
          "आपकी प्रोफ़ाइल सेव नहीं हो सकी। कृपया अपना कनेक्शन जाँचें और फिर से कोशिश करें।",
      },
      settings: {
        title: "प्रोफ़ाइल और सेटिंग",
        sub: "आपका नाम, उम्र और लिंग हमें आपके इलाज के रिकॉर्ड सही रखने में मदद करते हैं।",
        basics: "व्यक्तिगत विवरण",
        save: "परिवर्तन सेव करें",
        blocked: "अपना नाम, उम्र और लिंग दर्ज करें ताकि प्रोफ़ाइल सेव हो सके।",
      },
      demo: {
        badge: "डेमो केयर एक्शन",
        title: "केयर-एक्शन गेटिंग",
        body: "Find Care और My Record देखना कभी गेट नहीं होता। केयर एक्शन पर आपकी प्रोफ़ाइल उसी समय जाँची जाती है:",
        intake: "विज़िट शुरू करें (इंटेक)",
        booking: "अपॉइंटमेंट बुक करें",
        checkout: "दवाई डिलीवरी - चेकआउट पर जाएँ",
        proceedNote:
          "यह एक्शन गेटिंग पार करता है - असली इंटेक/बुकिंग/चेकआउट फ़्लो अपने बिल्ड फ़ेज़ में आएँगे।",
      },
    },

    // profileZones.* - the three-zone patient profile page (#548). See the en
    // block for the "coming soon" rule and the placeholder-zone convention.
    profileZones: {
      identityHeading: "पहचान",
      identitySub:
        "आपके इलाज के रिकॉर्ड में और आपके प्रोवाइडर के सामने आप कैसे दिखते हैं",
      photoHeading: "प्रोफ़ाइल फ़ोटो",
      photoHelp:
        "JPEG, PNG या WebP, 5MB तक। सिर्फ़ उन्हीं प्रोवाइडर को दिखती है जिनकी आप सहमति देते हैं।",
      photoUpload: "फ़ोटो अपलोड करें",
      photoReplace: "फ़ोटो बदलें",
      photoRemove: "फ़ोटो हटाएँ",
      photoFailed: "आपकी फ़ोटो अपडेट नहीं हो सकी। कृपया फिर से कोशिश करें।",
      healthHeading: "स्वास्थ्य पृष्ठभूमि",
      healthSub:
        "इलाज शुरू करने से पहले आपके प्रोवाइडर को आपके बारे में क्या जानना चाहिए",
      healthPending:
        "आपने अभी तक स्वास्थ्य पृष्ठभूमि नहीं जोड़ी है। नीचे अपनी एलर्जी, बीमारियाँ और वर्तमान दवाइयाँ जोड़ें।",
      healthLoading: "आपकी स्वास्थ्य पृष्ठभूमि लोड हो रही है...",
      healthLoadFailed: "आपकी स्वास्थ्य पृष्ठभूमि लोड नहीं हो सकी।",
      healthRetry: "फिर से कोशिश करें",
      bloodGroupLabel: "ब्लड ग्रुप",
      bloodGroupPlaceholder: "उदाहरण के लिए, B+",
      listHint: "हर आइटम अलग लाइन में लिखें।",
      conditionsLabel: "बीमारियाँ",
      conditionsPlaceholder: "उदाहरण के लिए, अस्थमा",
      allergiesLabel: "एलर्जी",
      allergiesPlaceholder: "उदाहरण के लिए, पेनिसिलिन",
      medicationsLabel: "वर्तमान दवाइयाँ",
      medicationsPlaceholder: "उदाहरण के लिए, सालबुटामोल इनहेलर",
      immunizationsLabel: "टीकाकरण",
      immunizationsPlaceholder: "उदाहरण के लिए, 2024 में टिटनेस",
      familyHistoryLabel: "पारिवारिक इतिहास",
      familyHistoryPlaceholder: "उदाहरण के लिए, पिता - मधुमेह",
      snapshotSave: "स्वास्थ्य पृष्ठभूमि सहेजें",
      snapshotSaved: "स्वास्थ्य पृष्ठभूमि सहेजी गई।",
      snapshotSaveFailed:
        "आपकी स्वास्थ्य पृष्ठभूमि सहेजी नहीं जा सकी। कृपया फिर से कोशिश करें।",
      snapshotSharedNote:
        "आपसे जुड़े सक्रिय रिश्ते वाले आपके डॉक्टर यह स्वास्थ्य पृष्ठभूमि देख सकते हैं।",
      metricsHeading: "ऊँचाई और वज़न",
      metricsSub: "आपके माप, सबसे नए पहले।",
      metricsEmpty: "आपने अभी तक कोई ऊँचाई या वज़न दर्ज नहीं किया है।",
      metricsLoading: "आपके माप लोड हो रहे हैं...",
      metricsLoadFailed: "आपके माप लोड नहीं हो सके।",
      metricsLoadMore: "पुराने माप दिखाएँ",
      metricsLoadingMore: "पुराने माप लोड हो रहे हैं...",
      metricsMoreFailed: "पुराने माप लोड नहीं हो सके।",
      heightLabel: "ऊँचाई (सेमी)",
      weightLabel: "वज़न (किलो)",
      heightUnit: "सेमी",
      weightUnit: "किलो",
      recordedAtLabel: "कब मापा",
      metricAdd: "माप जोड़ें",
      metricAdded: "माप जोड़ दिया गया।",
      metricAddFailed: "यह माप जोड़ा नहीं जा सका। कृपया फिर से कोशिश करें।",
      metricNotRecorded: "दर्ज नहीं",
      metricValueRequired: "ऊँचाई, वज़न, या दोनों में से कुछ दर्ज करें।",
      metricValueNotANumber: "केवल अंक लिखें, जैसे 170 या 68.5।",
      metricHeightRange: (min: number, max: number) =>
        `${min} से ${max} सेमी के बीच ऊँचाई दर्ज करें।`,
      metricWeightRange: (min: number, max: number) =>
        `${min} से ${max} किलो के बीच वज़न दर्ज करें।`,
      metricRecordedAtRequired: "यह कब मापा गया, यह बताएँ।",
      metricDateInvalid: "यह तारीख पढ़ी नहीं जा सकी। कृपया दोबारा चुनें।",
      healthConsentTitle: "अपनी स्वास्थ्य पृष्ठभूमि साझा करें?",
      healthConsentBody:
        "पहली बार अपनी स्वास्थ्य पृष्ठभूमि सहेजने पर यह उन डॉक्टरों को दिखने लगेगी जिनका आपसे सक्रिय रिश्ता है। वे आपका ब्लड ग्रुप, बीमारियाँ, एलर्जी, वर्तमान दवाइयाँ, टीकाकरण और पारिवारिक इतिहास देख पाएँगे।",
      healthConsentRecall:
        "यह एक्सेस आप कभी भी नीचे दिए गए 'आपका रिकॉर्ड कौन देख सकता है' से वापस ले सकते हैं।",
      healthConsentConfirm: "सहेजें और साझा करें",
      healthConsentCancel: "अभी नहीं",
      settingsHeading: "सेटिंग",
      notificationsHeading: "नोटिफ़िकेशन",
      notificationsHelp:
        "चुनें कि CareSetu आपको किन याद दिलाव भेजे। अगली रिलीज़ के साथ आ रहा है।",
      notificationsSoon: "जल्द आ रहा है",
      notificationLabels: {
        appointment_reminders: "अपॉइंटमेंट याद दिलाव",
        prescription_updates: "पर्चे अपडेट",
        report_ready: "रिपोर्ट तैयार",
        care_messages: "आपके प्रोवाइडर के संदेश",
      },
      languageHeading: "डिफ़ॉल्ट भाषा",
      languageHelp:
        "आपके इलाज के रिकॉर्ड की भाषा। आप इसे ऊपर पहचान में बदल सकते हैं।",
      consentHeading: "आपका रिकॉर्ड कौन देख सकता है",
      consentSub:
        "आपने जो हर अनुमति दी है। इसे वापस लेने पर उस प्रोवाइडर को आगे का एक्सेस नहीं मिलेगा।",
      consentEmpty: "आपने अभी तक अपना रिकॉर्ड किसी के साथ साझा नहीं किया है।",
      consentLoading: "आपकी सहमति लोड हो रही है...",
      consentLoadFailed: "आपकी सहमति लोड नहीं हो सकी।",
      consentRetry: "फिर से कोशिश करें",
      consentRevoke: "एक्सेस वापस लें",
      consentRevokeTitle: "एक्सेस वापस लें?",
      consentRevokeBody: (name: string) =>
        `${name} अब आपका रिकॉर्ड नहीं देख पाएँगे। पहले किया गया एक्सेस आपके एक्सेस हिस्ट्री में रहेगा।`,
      consentRevokeConfirm: "वापस लें",
      consentRevokeCancel: "एक्सेस बनाए रखें",
      consentRevokeDone: "एक्सेस वापस ले लिया गया।",
      consentRevokeFailed:
        "यह एक्सेस वापस नहीं लिया जा सका। कृपया फिर से कोशिश करें।",
      dataHeading: "आपका डेटा",
      dataExport: "मेरे डेटा की एक कॉपी डाउनलोड करें",
      dataExportHelp: "आपके बारे में हमारे पास जो कुछ है, एक फ़ाइल के रूप में।",
      dataDelete: "मेरा अकाउंट और डेटा मिटाएँ",
      dataDeleteHelp: "आपका अकाउंट और इलाज के रिकॉर्ड हमेशा के लिए हटाएँ।",
      dataSoon: "जल्द आ रहा है",
      scopeLabels: {
        consultations: "परामर्श",
        prescriptions: "पर्चे",
        lab_results: "लैब परिणाम",
        metrics: "मेट्रिक्स",
        health_background: "स्वास्थ्य पृष्ठभूमि",
        full_record: "पूरा रिकॉर्ड",
      },
      consentScopeOther: "आपके रिकॉर्ड के अन्य हिस्से",
    },

    nav: {
      home: "होम",
      find: "खोजें",
      start: "शुरू करें",
      record: "मेरा रिकॉर्ड",
      inbox: "इनबॉक्स",
      bookings: "बुकिंग और ऑर्डर",
      profileSettings: "प्रोफ़ाइल और सेटिंग",
      more: "और",
      logOut: "लॉग आउट",
      // #604: replaces "कतार". Spelled without a nukta it is also how the
      // country name is written, so as console chrome a doctor's nav could
      // read "Qatar" - it belongs to no such thing on this screen. "डैशबोर्ड"
      // is the Hindi this dictionary already uses for Dashboard
      // (openingDashboard, goToDashboard, home.authButton.dashboard), so the
      // landing label matches it.
      queue: "डैशबोर्ड",
      cases: "केस",
      patients: "मरीज़",
      orders: "ऑर्डर",
      history: "इतिहास",
      settlements: "सेटलमेंट",
      profile: "प्रोफ़ाइल",
      verifications: "सत्यापन",
      disputes: "विवाद",
      audit: "ऑडिट",
      observability: "प्रेक्षण",
      // #737: the Business lens destination. Both locales ship together - spec
      // #717 decision 34, and the parity test is what holds them to it.
      business: "व्यवसाय",
      // #738: the Reliability lens destination, on the same terms as `business`.
      reliability: "विश्वसनीयता",
      // #874 / #876: metrics + quality & security section labels in Hindi.
      metrics: "मीट्रिक्स",
      qualitySecurity: "गुणवत्ता और सुरक्षा",
      // #743: the Product lens destination, on the same both-locales terms.
      product: "उत्पाद",
      // #744: the Observability group's sub-destination labels, shipping with
      // their English halves or not at all (#717 decisions 27/34).
      overview: "अवलोकन",
      cost: "लागत",
      usage: "उपयोग",
      quality: "गुणवत्ता",
      health: "स्वास्थ्य",
      security: "सुरक्षा",
      settings: "सेटिंग्स",
      // #794: the Evals page destination inside the Observability console.
      evals: "मूल्यांकन",
      sections: {
        work: "कार्य",
        account: "खाता",
        // #744: the operator console's Observability section label.
        observability: "प्रेक्षण",
        // #874 / #876: new sidebar section groups in Hindi.
        metrics: "मीट्रिक्स",
        reliability: "विश्वसनीयता",
        qualitySecurity: "गुणवत्ता और सुरक्षा",
      },
      // #574: the sidebar's collapse control, action-named like the English
      // pair above. Blueprint §9.2 line 578: neither locale ships alone.
      collapseSidebar: "साइडबार संकुचित करें",
      expandSidebar: "साइडबार विस्तार करें",
    },
    accountMenu: {
      trigger: "अकाउंट मेन्यू",
      completeProfile: "अपनी प्रोफ़ाइल पूरी करें",
      // #604: this namespace's own Profile row label, replacing the borrowed
      // nav.profile. Same Hindi the patient popup row already renders from
      // nav.profileSettings above.
      profileSettings: "प्रोफ़ाइल और सेटिंग",
      switchRole: (roleLabel: string) => `${roleLabel} पर स्विच करें`,
    },

    // evals.* surface - #794: the operator Evals page (PHASE-14B Batch 2).
    evals: {
      title: "मूल्यांकन",
      description: "सक्रिय मूल्यांकन डेटासेट, जज रन प्रगति, जज स्कोर और सहमति।",
      noDatasetTitle: "कोई सक्रिय डेटासेट नहीं",
      noDatasetBody:
        "अभी तक कोई मूल्यांकन डेटासेट सक्रिय नहीं किया गया है, इसलिए स्कोर करने के लिए कुछ नहीं है।",
      datasetTitle: "सक्रिय डेटासेट",
      datasetName: "नाम",
      datasetVersion: "संस्करण",
      datasetStatus: "स्थिति",
      datasetExamples: "उदाहरण",
      datasetCreated: "बनाया गया",
      datasetUpdated: "अपडेट किया गया",
      judgeRunTitle: "नवीनतम जज रन",
      judgeRunRef: "रन रेफ",
      judgeRunStatus: "स्थिति",
      judgeRunBudget: "बजट",
      judgeRunCost: "लागत",
      judgeRunExamples: "उदाहरण",
      judgeRunScored: "स्कोर किए गए",
      judgeRunStarted: "शुरू हुआ",
      judgeRunCompleted: "पूरा हुआ",
      judgeRunFailure: "विफलता का कारण",
      scoresTitle: "जज स्कोर ({count})",
      scoresEvaluator: "मूल्यांकनकर्ता",
      scoresObservation: "अवलोकन",
      scoresKind: "प्रकार",
      scoresSource: "स्रोत",
      scoresType: "डेटा प्रकार",
      scoresValue: "मान",
      scoresDate: "तारीख",
      agreementTitle: "जज-बनाम-मानव सहमति ({count})",
      agreementEvaluator: "मूल्यांकनकर्ता",
      agreementCount: "गिनती",
      agreementMae: "MAE",
      agreementWithinTolerance: "सहनशीलता के भीतर",
      agreementKappa: "कप्पा",
      agreementTolerance: "सहनशीलता",
      agreementType: "डेटा प्रकार",
      agreementEmpty: "खाली",
      labelingTitle: "लेबलिंग दृश्य",
      labelingEvaluator: "मूल्यांकनकर्ता",
      labelingObservation: "अवलोकन",
      labelingKind: "प्रकार",
      labelingSource: "स्रोत",
      labelingDataType: "डेटा प्रकार",
      syntheticOnlyTitle: "सिंथेटिक-ओनली",
      syntheticOnlyBody:
        "इस पृष्ठ का सारा डेटा सिंथेटिक है। मूल्यांकन पाइपलाइन सिंथेटिक गोल्डन डेटासेट पर डिटरमिनिस्टिक कोड मूल्यांकनकर्ता चलाती है और सिंथेटिक उदाहरणों पर LLM-एज़-जज रन करती है। कोई प्रोडक्शन सामग्री या PHI मूल्यांकन में उपयोग नहीं की जाती।",
      errorMessage: "मूल्यांकन रिपोर्ट लोड नहीं की जा सकी।",
      rupees: (paise: number) => `₹${(paise / 100).toFixed(2)}`,
      percent: (share: number) => `${(share * 100).toFixed(1)}%`,
      yes: "हाँ",
      no: "नहीं",
      adminTitle: "प्रशासन नियंत्रण",
      adminDatasetNameLabel: "डेटासेट नाम",
      adminDatasetVersionLabel: "डेटासेट संस्करण",
      adminDatasetExamplesLabel: "उदाहरण (JSON)",
      createDatasetDraft: "ड्राफ्ट बनाएँ",
      editDatasetDraft: "ड्राफ्ट संपादित करें",
      activateDatasetVersion: "संस्करण सक्रिय करें",
      startJudgeRun: "जज रन शुरू करें",
      judgeRunBudgetCap: "बजट सीमा",
      labelExample: "मानव लेबल लगाएँ",
      adminErrorPrefix: "प्रशासन परिवर्तन सहेजा नहीं जा सका।",
      labelErrorPrefix: "मानव लेबल लगाया नहीं जा सका।",
    },

    home: {
      nav: {
        doctors: "डॉक्टर",
        labs: "लैब",
        chemists: "केमिस्ट",
      },
      authButton: {
        login: "लॉगिन",
        dashboard: "डैशबोर्ड",
      },
      hero: {
        eyebrow: "आपके आसपास सत्यापित प्रोवाइडर",
        h1: "अपने आसपास भरोसेमंद डॉक्टर, लैब और केमिस्ट खोजें",
        sub: "दिखाने को तैयार? नीचे खोज शुरू करें",
        careLabel: "केयर",
        searchLabel: "खोजें",
        typeLabel: "प्रोवाइडर प्रकार",
        typeDoctor: "डॉक्टर",
        typeLab: "लैब",
        typeChemist: "केमिस्ट",
        searchPlaceholder: "शर्त, प्रक्रिया या डॉक्टर का नाम",
        locationLabel: "स्थान",
        locationPlaceholder: "डालटनगंज, झा",
        cta: "केयर खोजें",
        getStarted: "शुरू करें",
      },
      chips: {
        title: "आम ज़रूरतें",
        headline: "सबसे ज़्यादा खोजी जाने वाली विशेषताएँ",
        generalPhysician: "जनरल फ़िज़िशियन",
        pediatrician: "बाल रोग विशेषज्ञ",
        gynecologist: "स्त्री रोग विशेषज्ञ",
        dentist: "दंत चिकित्सक",
        bloodTest: "खून जाँच",
        xRay: "एक्स-रे",
        fullBodyCheckup: "फुल बॉडी चेकअप",
        medicineDelivery: "दवाई डिलीवरी",
      },
      tiles: {
        eyebrow: "ब्राउज़ करें",
        title: "श्रेणी से खोजें",
        doctorsSub: "जनरल फ़िज़िशियन, बाल रोग, स्त्री रोग, दंत",
        labsSub: "खून जाँच, एक्स-रे, फुल बॉडी चेकअप",
        chemistsSub: "ई-प्रिस्क्रिप्शन से दवाई डिलीवरी",
        explore: "डॉक्टर देखें",
        exploreLabs: "लैब देखें",
        exploreChemists: "केमिस्ट देखें",
      },
      featured: {
        eyebrow: "डायरेक्टरी",
        title: "चुनिंदा डॉक्टर",
        viewAll: "सभी डॉक्टर देखें",
        verified: "सत्यापित",
        viewProfile: "प्रोफ़ाइल देखें",
        consultLabel: "परामर्श",
        carouselPrev: "कार्ड बाएँ स्क्रॉल करें",
        carouselNext: "कार्ड दाएँ स्क्रॉल करें",
        carouselLabel: "चुनिंदा डॉक्टर",
        carouselHint: "और देखने के लिए स्वाइप करें या तीरों का उपयोग करें",
        emptyTitle: "डालटनगंज में डायरेक्टरी जल्द आ रही है",
        emptyBody:
          "लिस्ट होने से पहले हम हर प्रोवाइडर की जाँच करते हैं। जाँच पूरी होने तक कोई डॉक्टर नहीं दिखता।",
        emptyCta: "मरीज़ के तौर पर शुरू करें",
      },
      how: {
        eyebrow: "केयर लूप",
        title: "CareSetu कैसे काम करता है",
        sub: "खोज से लेकर आपके नियंत्रण वाले रिकॉर्ड तक - तीन कदम।",
        aiTag: "AI सहायता",
        s1t: "प्रोवाइडर खोजें",
        s1b: "आसपास के जाँचे-परखे डॉक्टर, लैब और केमिस्ट खोजें।",
        s2t: "आवाज़ में बताएँ तकलीफ़",
        s2b: "AI एक ड्राफ़्ट सारांश बनाता है - आगे बढ़ने से पहले आपका डॉक्टर हमेशा उसे जाँचता है।",
        s3t: "सब एक जगह रहता है",
        s3b: "प्रिस्क्रिप्शन, रिपोर्ट और रिकॉर्ड आपके हेल्थ रिकॉर्ड में - सिर्फ़ आपकी सहमति से साझा।",
      },
      trust: {
        eyebrow: "भरोसा और सहमति",
        title: "सहमति पर बना, झाँसे पर नहीं",
        t1: "लिस्टिंग से पहले दस्तावेज़ जाँचे जाते हैं",
        t2: "आपकी सहमति के बिना कुछ साझा नहीं होता",
        t3: "आपके रिकॉर्ड, आपका नियंत्रण - कभी भी वापस ले सकते हैं",
        privacy: "प्राइवेसी और शर्तें",
      },
      providers: {
        eyebrow: "प्रोवाइडर पक्ष",
        title: "क्या आप प्रोवाइडर हैं?",
        sub: "अभी रजिस्टर करें - लिस्ट होने से पहले हमारी टीम जाँच करती है।",
        doctorT: "आप डॉक्टर हैं?",
        doctorB:
          "अपने शहर में जाँचे-परखे इलाज की तलाश करने वाले मरीज़ों तक पहुँचें।",
        labT: "लैब चलाते हैं?",
        labB: "बुक किए गए टेस्ट ऑर्डर पाएँ और रिपोर्ट डिजिटल तरीके से भेजें।",
        chemistT: "केमिस्ट की दुकान है?",
        chemistB: "मंज़ूर ई-प्रिस्क्रिप्शन भरें और अपनी दुकान बढ़ाएँ।",
        register: "रजिस्टर करें",
      },
      finalCta: {
        title: "अपने हेल्थ रिकॉर्ड से शुरू करें",
        sub: "एक मुफ़्त खाता रिकॉर्ड, बुकिंग और ऑर्डर सब एक साथ रखता है।",
      },
      footer: {
        patients: "मरीज़",
        providersCol: "प्रोवाइडर",
        companyLegal: "कंपनी और कानूनी",
        why: "CareSetu क्यों",
        whyNote:
          "सत्यापित प्रोवाइडर, सहमति-पहले साझाकरण, और पूरे परिवार के लिए एक रिकॉर्ड - डालटनगंज और आसपास की देखभाल के लिए बना।",
        findDoctors: "डॉक्टर खोजें",
        findLabs: "लैब खोजें",
        findChemists: "केमिस्ट खोजें",
        howItWorks: "यह कैसे काम करता है",
        regDoctor: "डॉक्टर के रूप में रजिस्टर",
        regLab: "लैब के रूप में रजिस्टर",
        regChemist: "केमिस्ट के रूप में रजिस्टर",
        staffLogin: "स्टाफ लॉगिन",
        about: "हमारे बारे में",
        privacy: "प्राइवेसी",
        terms: "शर्तें",
        contact: "संपर्क",
        meta: "\u00a9 CareSetu - डालटनगंज और आसपास के इलाक़ों में",
        operatorConsole: "ऑपरेटर कंसोल",
      },
    },

    // patientHome.* surface - PHASE-2.7 T1 (#499). See the en block for the
    // greeting rules; parity is compile-checked via Dictionary. #500 adds the
    // profile-banner copy (marked banner/bannerCta/bannerDismiss) to this same
    // surface.
    patientHome: {
      welcome: (firstName: string) => `नमस्ते, ${firstName}`,
      welcomeGuest: "नमस्ते",
      greetSub: "आपको देखकर अच्छा लगा। आज आप क्या करना चाहेंगे?",
      banner: "विज़िट शुरू करने के लिए अपना नाम, उम्र और लिंग जोड़ें",
      bannerCta: "प्रोफ़ाइल पूरी करें",
      bannerDismiss: "प्रोफ़ाइल अनुस्मारक बंद करें",
    },

    // loc.* surface - #501. See the en block for the single-city picker rules.
    loc: {
      aria: "मेरा स्थान बदलें",
      title: "मेरा स्थान",
      desc: "पास की सेवाएं खोजने और आपकी प्रोफ़ाइल में सहेजने के लिए उपयोग होता है। खोजें और दवाई चेकआउट इसे मानते हैं।",
      cities: {
        Daltonganj: "डालटनगंज",
      },
      citySub: "डालटनगंज और आस-पास",
      more: "और शहर जल्द आ रहे हैं",
      apply: "स्थान लागू करें",
    },

    // search.* surface - #502. See the en block; parity compile-checked via
    // Dictionary (`search.*` keys must exist in both locales).
    search: {
      scopeAria: "खोज का दायरा",
      doctor: "डॉक्टर",
      lab: "लैब",
      chemist: "केमिस्ट",
      placeholder: "डॉक्टर, लैब, टेस्ट या दवा",
      aria: "अपने आसपास देखभाल खोजें",
      go: "खोजें",
      seeAll: "सभी देखें",
    },

    // rec.* surface - #503. See the en block; parity compile-checked via
    // Dictionary (`rec.*` keys must exist in both locales).
    rec: {
      title: "आपके आस-पास सुझाया गया",
      aria: "आपके आस-पास सुझाई गई देखभाल",
      loading: "आपके आस-पास देखभाल ढूँढी जा रही है...",
      emptyTitle: "आस-पास अभी कोई सत्यापित प्रोवाइडर नहीं",
      emptyBody: "डालटनगंज के प्रोवाइडर सत्यापित होते ही वे यहाँ दिखेंगे।",
      providerFallback: "CareSetu प्रोवाइडर",
    },

    // services.* surface - #504. See the en block; parity compile-checked via
    // Dictionary (`services.*` keys must exist in both locales).
    services: {
      title: "सेवाएं",
      doctor: "डॉक्टर से परामर्श लें",
      lab: "लैब टेस्ट बुक करें",
      chemist: "दवाई मंगवाएं",
      start: "विज़िट शुरू करें",
      soon: "जल्द",
    },

    // actions.* surface - #505. See the en block; parity compile-checked via
    // Dictionary (`actions.*` keys must exist in both locales).
    actions: {
      title: "कार्रवाई आवश्यक",
      consentBadge: "सहमति",
      consentRequest: (name: string, scope: string) =>
        `${name} ने आपके ${scope} तक पहुँच का अनुरोध किया।`,
      allow: "अनुमति दें",
      deny: "अभी नहीं",
      actionFailed: "अपडेट नहीं हो सका। फिर कोशिश करें।",
    },

    // recent.* surface - #506. See the en block; parity compile-checked via
    // Dictionary (`recent.*` keys must exist in both locales).
    recent: {
      title: "हाल की गतिविधि",
      all: "सभी देखें",
      loading: "आपकी हाल की गतिविधि लोड हो रही है...",
      empty: "आपकी गतिविधि यहाँ दिखाई देगी",
      emptyBody:
        "पहली विज़िट के बाद पूरी हुई विज़िट, रिपोर्ट और लॉग यहाँ दिखेंगे। शुरू करने के लिए नीचे डॉक्टर खोजें।",
    },

    // health.* surface - #507. See the en block; parity compile-checked via
    // Dictionary (`health.*` keys must exist in both locales).
    health: {
      title: "स्वास्थ्य झलक",
      metricLabel: "आख़िरी दर्ज मेट्रिक",
      trackSoon: "स्वास्थ्य ट्रैकिंग",
      teaser: "अपना BP और शुगर ट्रैक करें",
      teaserBody:
        "रोज़ की एंट्री और रुझान हेल्थ ट्रैकिंग के साथ आते हैं। आपका डेटा आपकी सहमति के नियंत्रण में रहता है।",
      reportsTitle: "रिपोर्ट्स",
      reportSoon: "लैब रिपोर्ट उपलब्ध होने पर यहाँ दिखेंगी",
      soon: "जल्द",
      loading: "आपका स्वास्थ्य स्नैपशॉट लोड हो रहा है...",
    },

    directory: {
      heading: {
        all: "अपने आसपास जाँची-परखी देखभाल खोजें",
        doctor: "अपने आसपास डॉक्टर खोजें",
        lab: "अपने आसपास लैब खोजें",
        chemist: "अपने आसपास केमिस्ट खोजें",
      },
      subtitle:
        "केवल सक्रिय और वैध प्रमाण वाले प्रोवाइडर ही सूचीबद्ध होते हैं, दूरी के हिसाब से।",
      searchLabel: "प्रोवाइडर खोजें",
      searchPlaceholder: "नाम या विशेषज्ञता से खोजें",
      searchCta: "खोजें",
      filtersLabel: "प्रोवाइडर प्रकार और विशेषज्ञता से छाँटें",
      typeAll: "सभी",
      typeDoctor: "डॉक्टर",
      typeLab: "लैब",
      typeChemist: "केमिस्ट",
      verified: "सत्यापित",
      locationDaltonganj: "डालटनगंज",
      distanceKm: (km: string) => `${km} किमी`,
      resultsCount: (n: number) => `${n} प्रोवाइडर मिले`,
      loading: "प्रोवाइडर खोजे जा रहे हैं...",
      emptyTitle: "इस खोज के लिए कोई प्रोवाइडर नहीं मिला",
      emptyBody: "अपनी खोज को और व्यापक बनाएँ या आस-पास के इलाक़े देखें।",
      clearSearch: "खोज साफ़ करें",
      outsideAreaLabel: "आपके इलाक़े के बाहर के प्रोवाइडर दिखाए जा रहे हैं",
      outsideAreaBody:
        "आपके चुने गए फ़िल्टर से आपके इलाक़े में कुछ नहीं मिला, इसलिए नज़दीकी उपलब्ध प्रोवाइडर दिखाए गए हैं। आपके फ़िल्टर वही रखे गए हैं।",
      errorTitle: "डायरेक्टरी लोड नहीं हो सकी",
      errorBody: "अपना कनेक्शन जाँचें और फिर कोशिश करें।",
      retry: "फिर कोशिश करें",
      experienceYears: (n: number) => `${n} साल का अनुभव`,
      photoAlt: (name: string) => `${name} की फोटो`,
      clinic: "क्लिनिक",
      address: "पता",
      fee: "परामर्श शुल्क",
      rangeLabel: (start: string, end: string) => `${start} \u2013 ${end}`,
      prevWeek: "पिछला सप्ताह",
      nextWeek: "अगला सप्ताह",
      more: "और",
      viewAll: "सभी देखें",
      appts: (n: number) => `${n} अपॉइंटमेंट`,
      slots: (n: number) => `${n} स्लॉट`,
      windows: (n: number) => `${n} डिलीवरी विंडो`,
      videoVisit: "वीडियो मुलाक़ात",
      homeCollection: "होम कलेक्शन",
      delivery: "डिलीवरी",
      noAppts: "कोई अपॉइंटमेंट नहीं",
      noSlots: "कोई स्लॉट नहीं",
      noWindows: "कोई विंडो नहीं",
      today: "आज",
      mon: "सोम",
      tue: "मंगल",
      wed: "बुध",
      thu: "गुरु",
      fri: "शुक्र",
      sat: "शनि",
      sun: "रवि",
      monthNavPrev: "पिछला महीना",
      monthNavNext: "अगला महीना",
      ratingReviews: (n: number) => `${n} समीक्षाएँ`,
      selectionOpen: "खुला",
      selectionClosed: "बंद",
      selectionPast: "बीता",
      filtersCta: "फ़िल्टर",
      activeFiltersLabel: "सक्रिय फ़िल्टर",
      clearQuery: "खोज हटाएँ",
      clearTypeFilter: "प्रकार का फ़िल्टर हटाएँ",
      clearSpecialty: "विशेषज्ञता हटाएँ",
      clearLocation: "स्थान हटाएँ",
      filterSheet: {
        title: "फ़िल्टर",
        description: "नीचे दिए गए फ़िल्टर से परिणाम सीमित करें।",
        locationLabel: "स्थान",
        locationPlaceholder: "शहर या इलाक़ा",
        specialtyLabel: "विशेषज्ञता",
        consultTypeLabel: "परामर्श का प्रकार",
        consultAll: "सभी",
        consultInClinic: "क्लिनिक में",
        consultOnline: "ऑनलाइन",
        testTypeLabel: "जाँच का प्रकार",
        servicesLabel: "सेवाएँ",
        availabilityLabel: "उपलब्धता",
        availabilityAnyTime: "कभी भी",
        availabilityOpenNow: "अभी खुला",
        reset: "रीसेट करें",
        showCount: (n: number, noun: string) => `${n} ${noun} दिखाएँ`,
        nounDoctors: "डॉक्टर",
        nounLabs: "लैब",
        nounChemists: "केमिस्ट",
        filterHomeCollection: "होम कलेक्शन",
        filterNABL: "केवल नैबल मान्यता प्राप्त",
        filterHomeDelivery: "होम डिलीवरी",
        filterEPrescription: "ई-प्रिस्क्रिप्शन डिलीवरी",
        filterGeneric: "जेनेरिक दवाइयाँ",
        filterCountSuffix: (n: number) => `+${n}`,
        labTestTypes: [
          { id: "blood_tests", label: "ब्लड टेस्ट" },
          { id: "x_ray", label: "एक्स-रे" },
          { id: "full_body", label: "फुल बॉडी चेकअप" },
          { id: "pathology", label: "पैथोलॉजी" },
          { id: "ecg", label: "ईसीजी" },
        ],
        labServices: [
          { id: "home_collection", label: "होम कलेक्शन" },
          { id: "nabl", label: "केवल नैबल मान्यता प्राप्त" },
        ],
        chemistServices: [
          { id: "home_delivery", label: "होम डिलीवरी" },
          { id: "e_prescription", label: "ई-प्रिस्क्रिप्शन डिलीवरी" },
          { id: "generic", label: "जेनेरिक दवाइयाँ" },
        ],
      },
    },

    providerProfile: {
      verifiedByCareSetu: "CareSetu द्वारा सत्यापित",
      verified: "सत्यापित",
      active: "सक्रिय",
      credentialsHeading: "प्रमाण",
      credentialsAndLicensesHeading: "प्रमाण और लाइसेंस",
      practiceDetailsHeading: "अभ्यास विवरण",
      detailsHeading: "विवरण",
      typeLabel: "प्रकार",
      // PHASE-6 profile redesign (#968): mirrors the en block above key for key
      // - the bilingual parity gate fails on a reshaped or missing key, so this
      // list is the same list in the same order.
      trustDoctorTitle: "काउंसिल पंजीकरण सत्यापित",
      trustPartnerTitle: "लाइसेंस सत्यापित",
      servicesHeading: "सेवाएँ",
      ctaDoctorTitle: "परामर्श बुक करें",
      ctaPartnerTitle: "टेस्ट बुक करें",
      consultationFeeLabel: "परामर्श शुल्क",
      opdLabel: "ओपीडी",
      specialtyLabel: "विशेषज्ञता",
      consultationTypesLabel: "परामर्श के प्रकार",
      locationLabel: "स्थान",
      accreditationLabel: "मान्यता",
      serviceAreaLabel: "सेवा क्षेत्र",
      homeCollectionLabel: "होम कलेक्शन",
      reportTurnaroundLabel: "रिपोर्ट टर्नअराउंड",
      ctaDoctorBody: "उपलब्धता और स्लॉट बुकिंग भविष्य के चरण में उपलब्ध होंगी।",
      ctaPartnerBody:
        "टेस्ट बुकिंग और रिपोर्ट फाइलिंग भविष्य के चरण में उपलब्ध होंगी।",
      availability: {
        heading: "उपलब्धता",
        ariaLabel: "पूरे महीने की उपलब्धता",
        sub: (kind: string) => `${kind} \u00b7 पूरा महीना एक नज़र में`,
        kinds: {
          doctor: "परामर्श स्लॉट",
          lab: "होम कलेक्शन विंडो",
          chemist: "डिलीवरी विंडो",
        },
        prevMonth: "पिछला महीना",
        nextMonth: "अगला महीना",
        legendOpen: {
          doctor: "स्लॉट खुले",
          lab: "कलेक्शन खुला",
          chemist: "डिलीवरी खुली",
        },
        legendClosed: {
          doctor: "कोई स्लॉट नहीं",
          lab: "बंद",
          chemist: "बंद",
        },
        legendToday: "आज",
        cellOpen: {
          doctor: (n: number) => `${n} स्लॉट`,
          lab: (n: number) => `${n} खुले`,
          chemist: (n: number) => `${n} खुली`,
        },
        cellClosed: {
          doctor: "कोई स्लॉट नहीं",
          lab: "बंद",
          chemist: "बंद",
        },
        cellAriaOpen: {
          doctor: (n: number) => `${n} परामर्श स्लॉट`,
          lab: (n: number) => `${n} होम कलेक्शन विंडो`,
          chemist: (n: number) => `${n} डिलीवरी विंडो`,
        },
        cellAriaClosed: {
          doctor: "कोई स्लॉट नहीं",
          lab: "बंद",
          chemist: "बंद",
        },
        cellAriaPast: "बीती तारीख",
        selectedOpen: {
          doctor: (label: string, n: number, hours: string | null) =>
            hours
              ? `${label} \u00b7 ${n} परामर्श स्लॉट \u00b7 ${hours}`
              : `${label} \u00b7 ${n} परामर्श स्लॉट`,
          lab: (label: string, n: number, hours: string | null) =>
            hours
              ? `${label} \u00b7 ${n} होम कलेक्शन विंडो \u00b7 ${hours}`
              : `${label} \u00b7 ${n} होम कलेक्शन विंडो`,
          chemist: (label: string, n: number, hours: string | null) =>
            hours
              ? `${label} \u00b7 ${n} डिलीवरी विंडो \u00b7 ${hours}`
              : `${label} \u00b7 ${n} डिलीवरी विंडो`,
        },
        selectedClosed: {
          doctor: (label: string) =>
            `${label} \u00b7 कोई स्लॉट नहीं \u00b7 क्लिनिक बंद`,
          lab: (label: string) => `${label} \u00b7 बंद \u00b7 होम कलेक्शन नहीं`,
          chemist: (label: string) => `${label} \u00b7 बंद \u00b7 डिलीवरी नहीं`,
        },
        selectedPast: (label: string) => `${label} \u00b7 बीती तारीख`,
      },
      map: {
        heading: "स्थान और दिशा",
        ariaLabel: "स्थान और दिशा",
        ariaTravelMode: "यात्रा का तरीका",
        drive: "ड्राइव",
        walk: "पैदल",
        transit: "पब्लिक ट्रांसपोर्ट",
        getDirections: "रास्ता देखें",
        openMap: "मैप खोलें",
        addressMissing: "अभी कोई पता घोषित नहीं",
      },
      // #619: `declaredHeading` and `areaLabel` are GONE from this namespace. The
      // singular specialty now reads through the hero subtitle and the whole
      // selection through the declared groups below, and `area` IS the declared
      // locality - so they own both. A string with no reader is a string nobody
      // can reword, and one more of them is one more place for the two locales
      // to drift apart. `declaredHeading` went with the #968 fold: the disclaimer
      // is now the one-line note on the details card, and `declaredNote` is the
      // sentence that carries it.
      declaredNote:
        "यह प्रोवाइडर के अपने विवरण हैं। CareSetu ने इनकी जाँच नहीं की है - केवल ऊपर दिए गए प्रमाण सत्यापित हैं।",
      declaredPracticeHeading: "क्लिनिक",
      declaredAddressHeading: "पता",
      declaredConsultingHeading: "परामर्श",
      declaredAboutHeading: "परिचय",
      clinicNameLabel: "क्लिनिक का नाम",
      specialtiesLabel: "विशेषज्ञताएँ",
      languagesLabel: "भाषाएँ",
      consultingDaysLabel: "परामर्श के दिन",
      consultingHoursLabel: "परामर्श का समय",
      declaredLandmarkLabel: "पहचान की जगह",
      yearsOfExperience: (years: number) =>
        years === 1 ? "1 वर्ष का अनुभव" : `${years} वर्ष का अनुभव`,
      experienceLabel: "अनुभव",
      expiresOn: (date: string) => `${date} तक वैध`,
      credentialTypes: {
        medical_registration: "मेडिकल पंजीकरण",
        qualification_certificate: "योग्यता प्रमाणपत्र",
        lab_license: "लैब लाइसेंस",
        accreditation: "मान्यता",
        drug_license: "दवा लाइसेंस",
        pharmacist_registration: "फार्मासिस्ट पंजीकरण",
      },
      typeDoctor: "डॉक्टर",
      typeLab: "प्रयोगशाला",
      typeChemist: "केमिस्ट",
      breadcrumbDirectory: "डायरेक्टरी",
      loadingProfile: "प्रोफ़ाइल लोड हो रही है",
      comingSoon: "जल्द आ रहा है",
      comingSoonBody: "बुकिंग और ऑर्डर एक भविष्य के चरण में उपलब्ध होंगे।",
      notFoundTitle: "प्रोवाइडर नहीं मिला",
      notFoundBody:
        "यह प्रोवाइडर डायरेक्टरी में सूचीबद्ध नहीं है या अब सक्रिय नहीं है। केवल सक्रिय और सत्यापित प्रोवाइडर ही यहाँ दिखाए जाते हैं।",
      notFoundCta: "डायरेक्टरी देखें",
      loadError: "यह प्रोवाइडर प्रोफ़ाइल लोड नहीं हो सकी।",
      retry: "फिर कोशिश करें",
    },

    record: {
      title: "मेरा हेल्थ रिकॉर्ड",
      description:
        "आपकी सेहत की पूरी कहानी एक जगह - परामर्श, प्रिस्क्रिप्शन, लैब रिपोर्ट और रोज़ की मेट्रिक्स।",
      summaryLabel: "एक नज़र में",
      today: "आज",
      yesterday: "कल",
      snapshot: {
        all: "सब कुछ",
      },
      snapshotIssued: (count: number) => `${count} जारी`,
      snapshotFlagged: (count: number) => `${count} ध्यान देने वाला`,
      outOfRange: {
        above: "आम रेंज से ऊपर",
        below: "आम रेंज से नीचे",
        footnote: (count: number) =>
          `${count} मान आपकी आम रेंज से बाहर - विवरण के लिए रिपोर्ट खोलें।`,
      },
      accessAccordionHint:
        "नवीनतम 5 एक्सेस देखने के लिए विस्तार करें - पूरा ऑडिट आपके अनुमति लॉग में है।",
      openConsentLog: "अनुमति लॉग खोलें",
      filterGroupLabel: "रिकॉर्ड एंट्री फ़िल्टर करें",
      moreMenuLabel: "और फ़िल्टर",
      filter: {
        all: "सभी",
        consultation: "परामर्श",
        prescription: "प्रिस्क्रिप्शन",
        labReport: "लैब रिपोर्ट",
        metric: "मेट्रिक्स",
        more: "और",
      },
      badge: {
        consultation: "परामर्श",
        prescription: "प्रिस्क्रिप्शन",
        labReport: "लैब रिपोर्ट",
        metric: "मेट्रिक",
        settlement: "सेटलमेंट",
        issued: "जारी हुई",
        active: "सक्रिय",
        delivered: "पहुँच गई",
      },
      filedFromBooking: "बुकिंग से दर्ज",
      issuedBy: (doctor: string) => `${doctor} द्वारा जारी`,
      issuedByNeutral: "आपकी देखभाल टीम द्वारा जारी",
      prescribedBy: "डॉक्टर द्वारा लिखा गया",
      moreItems: (count: number) => `+${count} और`,
      history: {
        status: "स्थिति",
        medicines: "दवाइयाँ",
        file: "फ़ाइल",
        order: "ऑर्डर",
        amount: "राशि",
      },
      empty: {
        title: "अभी कोई एंट्री नहीं",
        body: "आपके परामर्श, प्रिस्क्रिप्शन, लैब रिपोर्ट और मेट्रिक्स यहाँ दिखेंगे जैसे-जैसे आपकी देखभाल होगी।",
      },
      loadError: "आपका रिकॉर्ड लोड नहीं हो सका।",
      accessHistory: {
        heading: "रिकॉर्ड किसने देखा",
        loadError: "एक्सेस इतिहास लोड नहीं हो सका।",
        emptyTitle: "अभी कोई एक्सेस नहीं",
        emptyBody:
          "जब कोई डॉक्टर, लैब या केमिस्ट आपका रिकॉर्ड देखता है, तो वह यहाँ दिखेगा।",
        scopePrefix: "अनुमति का दायरा: ",
        deniedLabel: "अस्वीकृत",
        deniedReasonPrefix: "कारण: ",
      },
      detail: {
        loadError: "यह एंट्री लोड नहीं हो सकी।",
        notFound: "एंट्री नहीं मिली।",
        filedOn: "दर्ज हुई",
        bookingRef: "बुकिंग",
        sourceHeading: "स्रोत",
        verified: "सत्यापित",
        consentHeading: "अनुमति का हवाला",
        consentLine: (lineageRef: string, version: number, date: string) =>
          `यह रिपोर्ट अनुमति #${lineageRef} v${version} के तहत आपके रिकॉर्ड में आई, अनुमति मिली ${date}।`,
        consentLink: "यह अनुमति अनुमति लॉग में देखें",
        resultsHeading: "नतीजे",
        resultsThTest: "जाँच",
        resultsThValue: "मान",
        resultsThRange: "आम रेंज",
        resultsThStatus: "स्थिति",
        resultsNote:
          "मान वैसे ही दिखाए जाते हैं जैसे लैब ने दर्ज किए। आपका डॉक्टर पूरे संदर्भ में पढ़ता है - ऐप नतीजों की स्वयं व्याख्या नहीं करता।",
        resultsStatusInRange: "रेंज में",
        resultsStatusBelowRange: "रेंज से कम",
        resultsStatusAboveRange: "रेंज से ज़्यादा",
        medicine: {
          dose: "मात्रा",
          frequency: "आवृत्ति",
          duration: "अवधि",
        },
        egressHeading: "इस एंट्री को किसने देखा",
        shareEntry: "यह एंट्री साझा करें",
        downloadPdf: "PDF डाउनलोड करें",
      },
    },
    consentLog: {
      title: "अनुमति लॉग",
      description: "आपने जो अनुमति दी या वापस ली - हर एक की अपनी रसीद।",
      pendingHeading: "आपके जवाब की ज़रूरत",
      historyHeading: "पहले की अनुमतियाँ",
      badge: {
        requested: "अनुरोध आया",
        active: "सक्रिय",
        revoked: "वापस ली",
      },
      viewReceipt: "रसीद देखें",
      metaRequested: "अनुरोध",
      metaGranted: "अनुमति मिली",
      receiptRequested: "{date} पर अनुरोध किया गया।",
      receiptGranted: "{date} पर अनुमति दी गई।",
      receiptRevoked:
        "{date} को वापस ले ली गई - आगे का कोई इस्तेमाल तुरंत रुक गया।",
      allow: "अनुमति दें",
      decline: "अभी नहीं",
      revoke: "वापस लें",
      stopForward:
        "वापसी से पहले देखी गई जानकारी मिटती नहीं। इस अनुमति के तहत जो डेटा इस पार्टनर को मिला, वह उनके पास रहता है।",
      revokeConfirm: {
        title: "यह अनुमति वापस लेनी है?",
        body: "साझा करना तुरंत रुक जाएगा - पार्टनर की आगे की पहुँच बंद। जो पहले देखा या भेजा जा चुका है, वह उनकी रिटेंशन ज़िम्मेदारी के तहत उनके पास रहेगा। आप बाद में ऐसी अनुमति फिर दे सकते हैं (वह नए वर्ज़न के रूप में दर्ज होगी)।",
        confirm: "हाँ, वापस लें",
        cancel: "रहने दें",
        done: "अनुमति वापस ले ली गई - आगे की साझेदारी बंद।",
      },
      egress: {
        heading: "आपके रिकॉर्ड से क्या निकला",
        description:
          "जब भी आपके रिकॉर्ड की कोई चीज़ पढ़ी या भेजी गई, यहाँ दर्ज है - कौन, कब, किस अनुमति में।",
        th: {
          when: "कब",
          what: "क्या",
          to: "किसे",
          via: "किस अनुमति में",
        },
      },
      // #653: counterparty-label fallback के दूरे चरण के शब्द - डॉक्टर, लैब,
      // फ़ार्मेसी - और AI इंटेक की ब्रांडेड सेवा का नाम।
      // #654: aiRole कार्ड पर नाम के साथ दिखने वाली भूमिका का शब्द है।
      counterparty: {
        doctor: "डॉक्टर",
        lab: "लैब",
        chemist: "फ़ार्मेसी",
        patient: "मरीज़",
        aiService: "CareSetu AI इंटेक सहायक",
        aiRole: "AI इंटेक सेवा",
      },
      empty: {
        title: "अभी कोई अनुमति इतिहास नहीं",
        body: "जैसे-जैसे आप अपने रिकॉर्ड की पहुँच साझा या प्रतिबंधित करेंगे, अनुमति इंटरैक्शन यहाँ दिखेंगे।",
      },
      loadError: "आपका अनुमति लॉग लोड नहीं हो सका।",
    },

    intake: {
      breadcrumb: "विज़िट शुरू करें",
      title: "बताइए, आपको क्या परेशानी है",
      reassure: "न फ़ॉर्म, न टाइपिंग। इससे डॉक्टर आपको जल्दी समझ पाएँगे।",
      modeVoice: "बोलिए",
      modeVoiceSub: "हिंदी या अंग्रेज़ी में रिकॉर्ड करें",
      modeText: "लिखिए",
      modeTextSub: "अपने लक्षण लिखें",

      voice: {
        title: "अपने लक्षण रिकॉर्ड करें",
        breadcrumb: "वॉइस इंटेक",
        reassure: "सीधे-सीधे बोलिए - हिंदी या अंग्रेज़ी, दोनों चल जाएँगी।",
        statusIdle: "माइक दबाएँ और बताइए आपको क्या परेशानी है",
        statusRecording: "रिकॉर्ड हो रहा है… रोकने के लिए दबाएँ",
        statusPaused: "रुका हुआ - जारी रखने के लिए दबाएँ",
        statusPreview: "अपनी रिकॉर्डिंग सुनें",
        statusPending: "स्ट्रक्चरिंग… कृपया प्रतीक्षा करें",
        statusDone: "रिकॉर्डिंग ले ली गई",
        statusPoor: "साफ़ सुनाई नहीं दिया",
        pause: "विराम",
        resume: "फिर से शुरू",
        stop: "रोकें",
        play: "प्रीव्यू सुनें",
        stopPreview: "प्रीव्यू रोकें",
        recordAgain: "फिर से रिकॉर्ड करें",
        submit: "जमा करें",
        submitting: "स्ट्रक्चरिंग…",
        poorTitle: "हमें साफ़ सुनाई नहीं दिया",
        poorBody:
          "हम ठीक से सुन नहीं पाए। कृपया फिर से रिकॉर्ड करें या टाइप करें।",
        poorRetry: "फिर कोशिश करें",
        poorType: "टाइप करें",
        attemptsExhausted:
          "आपने 3 वॉइस सीमा पूरी कर ली है। कृपया अपने लक्षण टाइप करें।",
        doneBody: "ले ली गई। आपका प्री-सारांश तैयार हो रहा है।",
        next: "अपना प्री-सारांश देखें",
        uploadErrorTitle: "हम आपकी रिकॉर्डिंग नहीं भेज पाए",
        uploadErrorBody:
          "आपकी रिकॉर्डिंग सुरक्षित है। कनेक्शन जाँचकर फिर कोशिश करें।",
        micUnavailableTitle: "हम आपके माइक तक नहीं पहुँच पाए",
        micUnavailableBody: "माइक की अनुमति जाँचकर फिर कोशिश करें।",
      },
      text: {
        title: "अपने लक्षण लिखें",
        breadcrumb: "टेक्स्ट इंटेक",
        reassure:
          "अपने शब्दों में बताइए आपको क्या परेशानी है - हिंदी या अंग्रेज़ी।",
        placeholder: "जैसे- बुख़ार 2 दिन से, सूखी खाँसी, शरीर में दर्द...",
        langHint: "हिंदी और अंग्रेज़ी दोनों चलते हैं",
        emptyTitle: "आगे बढ़ने के लिए लक्षण लिखें",
        emptyBody: "कृपया सबमिट करने से पहले बताइए क्या परेशानी है।",
        voiceAttach: "वॉइस नोट जोड़ें",
        voiceAttachHint:
          "वैकल्पिक - अपने टेक्स्ट के साथ एक वॉइस रिकॉर्डिंग जोड़ें",
        voiceRecording: "रिकॉर्ड हो रहा है… रोकने के लिए दबाएँ",
        voiceStop: "रोकें",
        voicePreview: "वॉइस नोट जुड़ गया",
        voiceTooShortTitle: "आपका वॉइस नोट बहुत छोटा है",
        voiceTooShortBody:
          "नोट को 3 सेकंड से अधिक रखें, हटाएँ, या इसके बजाय अपने लक्षण टाइप करें।",
        voiceRemove: "हटाएँ",
        submit: "जमा करें",
        submitting: "स्ट्रक्चरिंग…",
        doneBody: "ले लिए गए। आपका प्री-सारांश तैयार हो रहा है।",
        next: "अपना प्री-सारांश देखें",
        uploadErrorTitle: "हम आपकी रिकॉर्डिंग नहीं भेज पाए",
        uploadErrorBody:
          "आपकी रिकॉर्डिंग सुरक्षित है। कनेक्शन जाँचकर फिर कोशिश करें।",
        micUnavailableTitle: "हम आपके माइक तक नहीं पहुँच पाए",
        micUnavailableBody: "माइक की अनुमति जाँचकर फिर कोशिश करें।",
      },

      // T18 (#362): प्री-सारांश रिव्यू पेज - ईमानदारी बैनर "AI ड्राफ़्ट -
      // डॉक्टर पुष्टि करेंगे" (ADR-0001), स्ट्रक्चरिंग विश्वास स्तर + संकेतक,
      // और कम-विश्वास ड्राफ़्ट के लिए शांत एम्बर (चेतावनी, लाल नहीं) डॉक्टर
      // जाँच अनिवार्य नोटिस। फ़ील्ड संपादन save-edits रूट से सहेजे जाते हैं
      // और सुधार के रूप में दिखते हैं। परामर्श बुकिंग की ओर जारी रखने का CTA।
      preSummary: {
        breadcrumb: "प्री-सारांश",
        title: "आपका प्री-सारांश",
        description: "हमने जो समझा उस पर एक नज़र। आप कुछ भी सुधार सकते हैं।",
        bannerLine1: "AI ड्राफ़्ट - आपका डॉक्टर इसकी पुष्टि करेगा",
        bannerLine2: "यह निदान नहीं है। आपका डॉक्टर इसकी पुष्टि करेगा।",
        lowBannerLine1: "AI को पूरा भरोसा नहीं है",
        lowBannerLine2: "इस्तेमाल से पहले डॉक्टर को यह जाँचना होगा।",
        lowVerifyLine:
          "यह प्री-सारांश किसी भी नुस्खे से पहले डॉक्टर की जाँच अनिवार्य करेगा।",
        confidence: "स्ट्रक्चरिंग विश्वास स्तर",
        lowTag: "कम विश्वास",
        groupTitle: "हमने जो समझा",
        editBtn: "इस सारांश को संपादित करें",
        confirmBtn: "पुष्टि करें और आगे बढ़ें",
        confirmBtnLow: "परामर्श जारी रखें",
        editNote: "आपके संपादन डॉक्टर को बेहतर समझने में मदद करते हैं।",
        cancelEdit: "रद्द करें",
        saveEdit: "संपादन सहेजें",
        savingEdit: "सहेजा जा रहा है…",
        correctionsTag: "सुधारा गया",
        doneClean: "ऐसे ही उपयोग करें",
        doneLow: "सारांश तैयार। डॉक्टर पुष्टि करेंगे।",
        bookTitle: "इस सारांश के साथ परामर्श बुक करें",
        bookSub: "एक डॉक्टर खोजें जो आपके प्री-सारांश की जाँच कर सके।",
        bookSubLow: "नुस्खे से पहले आपका डॉक्टर इस प्री-सारांश की जाँच करेगा।",
        loading: "आपका प्री-सारांश देखा जा रहा है…",
        emptyTitle: "आपका प्री-सारांश अभी तैयार नहीं है",
        emptyBody:
          "थोड़ी देर बाद फिर देखें - डॉक्टर आपके लक्षणों की समीक्षा करेंगे।",
        loadFailedTitle: "हम आपका प्री-सारांश लोड नहीं कर पाए",
        loadFailedBody: "कनेक्शन जाँचकर फिर कोशिश करें।",
        processingTitle: "आपका सारांश अभी तैयार हो रहा है",
        processingBody:
          "एआई आपका सारांश बना रहा है। इसमें आम तौर पर कुछ सेकंड लगते हैं।",
        processingFailedTitle: "आपका सारांश तैयार होने में बहुत समय लग गया",
        processingFailedBody:
          "हमें आपका प्री-सारांश नहीं मिला। कृपया वापस जाकर फिर से कोशिश करें।",
        degradedTitle: "आपका डॉक्टर इसे सीधे देखेंगे",
        degradedEvidenceTitle: "डॉक्टर क्या देखेंगे",
        degradedVoiceNote: "आपकी रिकॉर्डिंग डॉक्टर के साथ साझा कर दी गई है।",
        degradedBody:
          "इस विज़िट के लिए कोई AI प्री-सारांश नहीं है। आपका डॉक्टर आपके लक्षणों की सीधे समीक्षा करेगा।",
        degradedRefresh:
          "डॉक्टर की कार्रवाई होने पर यह पेज अपने आप अपडेट होगा।",
        degradedStatusLink: "इंटेक स्थिति पर वापस जाएँ",
        saveFailedTitle: "हम आपके संपादन सहेज नहीं पाए",
        saveFailedBody: "कनेक्शन जाँचकर फिर कोशिश करें।",
        fields: {
          chief_complaints: "मुख्य शिकायतें",
          symptoms: "लक्षण",
          duration: "अवधि",
        },
      },

      // T19 (#363): इंटेक स्थिति सूची - चार स्थितियाँ: सहेजा गया /
      // व्यवस्थित हो रहा है / जाँच के लिए तैयार / फिर से रिकॉर्ड करें,
      // बैकएंड मशीन स्थिति मानों पर 1:1 मैप (T02)। बैकएंड से ताज़ा
      // (get_intake / get_pre_summary)। तैयार प्री-सारांश पर जारी रखने का CTA।
      status: {
        breadcrumb: "स्थिति",
        title: "आपकी इंटेक स्थिति",
        description: "देखें आपकी जानकारी कहाँ तक पहुँची",
        refresh: "ताज़ा करें",
        refreshing: "जाँच हो रही है\u2026",
        captured: "सहेजा गया",
        capturedDesc: "आपके लक्षण दर्ज हो गए हैं।",
        structuring: "व्यवस्थित हो रहा है",
        structuringDesc:
          "AI आपकी जानकारी को डॉक्टर के लिए व्यवस्थित कर रहा है।",
        readyForReview: "जाँच के लिए तैयार",
        readyForReviewDesc: "आपकी जानकारी डॉक्टर द्वारा जाँच के लिए तैयार है।",
        rawReviewNote:
          "इस विज़िट के लिए कोई AI प्री-सारांश नहीं है। आपका डॉक्टर आपकी दी गई जानकारी की सीधे समीक्षा करेगा।",
        reRecord: "फिर से रिकॉर्ड करें",
        reRecordDesc:
          "हम आपकी रिकॉर्डिंग ठीक से समझ नहीं पाए। कृपया फिर से रिकॉर्ड करें या लक्षण टाइप करें।",
        failed: "कुछ गड़बड़ हो गई",
        failedDesc:
          "हम आपकी जानकारी प्रोसेस नहीं कर पाए। कृपया नई विज़िट शुरू करें।",
        continue: "परामर्श जारी रखें",
        reRecordAction: "फिर से रिकॉर्ड करें",
        typeInstead: "टाइप करें",
        loading: "आपकी इंटेक स्थिति लोड हो रही है\u2026",
        loadFailedTitle: "हम आपकी स्थिति लोड नहीं कर पाए",
        loadFailedBody: "कनेक्शन जाँचकर फिर कोशिश करें।",
      },
    },

    // doctorConsole.* सतह - PHASE-8.1 T12 (#450): डॉक्टर कंसोल लैंडिंग पेज।
    // तीन सतहें: लाइव Patients और Profile पेजों के प्रवेश कार्ड, संक्षिप्त
    // परामर्श-शुल्क सारांश (संपादक #543 से प्रोफ़ाइल पर है), और समीक्षा कतार
    // (कम विश्वास पहले, पुराने पहले) साथ ही खुले केयर केस, लोड विफलता पर
    // पुनः प्रयास। #544 ने आने वाले मरीज़/प्रोफ़ाइल प्लेसहोल्डरों को वास्तविक
    // प्रवेश कार्डों से बदल दिया। सभी कॉपी द्विभाषी en/hi (REQ-006)।
    doctorConsole: {
      title: "डॉक्टर कंसोल",
      consoleDescription: "आपकी समीक्षा कतार, खुले मामले और प्रोफ़ाइल",
      entryHeading: "यहाँ जाएँ",
      patientsEntryBody: "जिन्होंने आपके साथ रिकॉर्ड साझा किया है",
      profileEntryBody: "प्रैक्टिस की जानकारी, फोटो और परामर्श शुल्क",
      feeHeading: "परामर्श शुल्क",
      feeUnset: "तय नहीं",
      feeUnsetHelp: "मरीज़ आपको बुक कर सकें, इसके लिए शुल्क तय करें।",
      feeEditAction: "प्रोफ़ाइल में बदलें",
      feeLoadFailed: "आपका परामर्श शुल्क लोड नहीं हो सका।",
      queueHeading: "समीक्षा कतार",
      queueEmpty: "समीक्षा के लिए कोई प्री-सारांश नहीं",
      queueEmptyBody: "मरीज़ के विज़िट सबमिट करने पर प्री-सारांश यहाँ आते हैं।",
      patientFallback: "मरीज़",
      photoAlt: (name: string) => `${name} की फोटो`,
      patientAge: (age: number) => `${age} वर्ष`,
      sectionsCount: (n: number) => `${n} अनुभाग`,
      queueItemMeta: (id: number) => `इनटेक #${id}`,
      caseItemMeta: (id: number) => `केस #${id}`,
      verifyChip: "जाँचें",
      confidenceLabel: "विश्वास",
      waitingFor: (time: string) => `${time} से प्रतीक्षा`,
      reviewAction: "समीक्षा करें",
      casesHeading: "खुले मामले",
      casesEmpty: "कोई खुला केयर केस नहीं",
      casesEmptyBody: "आपकी सलाह शुरू करते ही एक केस खुलता है।",
      // #683: प्रति-अनुभाग रीड विफलताएँ। हर अनुभाग का संदेश और पुनःप्रयास
      // अलग है, इसलिए आंशिक व्यवधान "यह अनुभाग लोड नहीं हो सका" पढ़ता है,
      // पूरे पेज का "कंसोल लोड नहीं हो सका" नहीं।
      queueLoadFailed: "समीक्षा कतार लोड नहीं हो सकी।",
      casesLoadFailed: "खुले मामले लोड नहीं हो सके।",
      casesIndexTitle: "मेरे मामले",
      casesIndexDescription: "आपके खुले केयर मामले",
      stagePreSummary: "प्री-सारांश",
      stagePrescriptionPending: "नुस्ख़ा लंबित",
      stageClosed: "बंद",
      // #652: केस कार्ड। सुलभ नाम में मरीज़ का नाम होना चाहिए (US-66), क्योंकि
      // पूरा कार्ड ही एक लिंक है, और मेटा लाइन केस की तारीख बताती है ताकि
      // प्राथमिकता ताज़गी से तय हो (US-6)। समय के शब्द भी यहीं हैं: "पहले"
      // हर भाषा में अलग जुड़ता है, इसलिए एक व्रौपर + तीन इकाइयाँ पूरे वाक्य
      // को अनुवाद-योग्य रखती हैं।
      caseCardA11y: (name: string) => `${name} का केस खोलें`,
      caseUpdatedAgo: (time: string) => `${time} पहले अपडेट किया गया`,
      caseUpdatedJustNow: "अभी अपडेट किया गया",
      timeAgoMinutes: (n: number) => `${n} मिनट`,
      timeAgoHours: (n: number) => `${n} घंटे`,
      timeAgoDays: (n: number) => `${n} दिन`,
      loadFailed: "कंसोल लोड नहीं हो सका।",
      retry: "फिर से कोशिश करें",
      // #678: डैशबोर्ड की शुरुआत करने वाला समय-आधारित अभिवादन और शुल्क सारांश
      // के बगल की प्रोफ़ाइल-स्थिति कार्ड। अभिवादन उसी एक प्रोफ़ाइल रीड से डॉक्टर
      // का अपना नाम लेता है (उपाधि हटाकर पहला नाम); रीड लोड होने तक अभिवादन
      // बिना नाम वाला रूप दिखाता है, खाली शीर्षक या स्केलेटन कभी नहीं। स्थिति
      // कार्ड उसी प्रोजेक्शन को पढ़ता है और जो छूटा है उसे बताता है।
      greetingMorning: "सुप्रभात",
      greetingAfternoon: "शुभ दोपहर",
      greetingEvening: "शुभ संध्या",
      greetingNamed: (greeting: string, name: string) => `${greeting}, ${name}`,
      statusHeading: "प्रोफ़ाइल स्थिति",
      statusChipsLabel: "सत्यापन स्थिति और विशेषज्ञताएँ",
      statusHintUnverified: "आपकी प्रोफ़ाइल अभी सत्यापित नहीं है।",
      statusHintNoAbout: "परिचय जोड़ें ताकि मरीज़ आपको जान सकें।",
      statusHintNoClinic:
        "अपने क्लिनिक का नाम जोड़ें ताकि मरीज़ आपकी प्रैक्टिस ढूँढ सकें।",
      statusComplete: "आपकी प्रोफ़ाइल पूरी है।",
      statusProfileAction: "प्रोफ़ाइल में ठीक करें",
      // #674: नए डॉक्टर के लिए शुरुआत-चेकलिस्ट, जो केवल तब दिखती है जब कोई
      // खुला केस न हो और समीक्षा कतार खाली हो। कदमों की स्थितियाँ प्रोफ़ाइल-
      // स्थिति कार्ड के पूर्णता संकेतों (सत्यापित / शुल्क / परिचय / क्लिनिक
      // नाम) के समान हैं ताकि दोनों सतहें "पूर्ण" के अर्थ पर सहमत हों; हर कदम
      // उस प्रोफ़ाइल अनुभाग से जुड़ता है जहाँ डॉक्टर इसे पूरा करता है।
      checklistHeading: "शुरुआत करें",
      checklistBody:
        "मरीज़ों के आपको खोजने और चुनने से पहले कुछ चीज़ें पूरी करें।",
      checklistStepVerified: "सत्यापन करवाएँ",
      checklistStepFee: "अपना परामर्श शुल्क तय करें",
      checklistStepAbout: "परिचय लिखें",
      checklistStepClinic: "अपने क्लिनिक का नाम जोड़ें",
      checklistDone: "पूर्ण",
      checklistPending: "लंबित",
      // #681: कार्यभार KPI पंक्ति और त्वरित-कार्य पंक्ति। चार में से तीन टाइल
      // मान मौजूदा कॉपी दोबारा इस्तेमाल करते हैं (खुले मामलों और
      // परामर्श-शुल्क शीर्षक, अनिर्धारित-शुल्क शब्द), इसलिए इस ब्लॉक में केवल
      // वे दो स्टैंडबाय टाइल लेबल आते हैं जिनका मौजूदा घर नहीं है, sr-only
      // सेक्शन शीर्षक, त्वरित-कार्य शीर्षक और मेरे-मामले क्रिया बॉडी।
      // त्वरित-कार्य पंक्ति #544 के प्रवेश कार्डों का स्थान लेती है और "मेरे
      // मामले" जोड़ती है, जिसका लेबल casesIndexTitle दोबारा इस्तेमाल करता है।
      kpiHeading: "एक नज़र में",
      kpiAwaitingReview: "समीक्षा हेतु लंबित",
      kpiCurrentPatients: "वर्तमान मरीज़",
      quickActionsHeading: "त्वरित कार्य",
      casesEntryBody: "आपके खुले केयर मामले",
    },

    // doctorProfile.* सतह - PHASE-8.1 (#543): डॉक्टर कंसोल का प्रोफ़ाइल
    // पेज, अन-सून किए गए Profile नेव प्रविष्टि के पीछे का जीवंत पृष्ठ।
    // #542 का निजी प्रोजेक्शन दिखाता और बदलता है - फोटो अपलोड/प्रीव्यू/
    // हटाना, प्रैक्टिस विवरण, अनुभव, भाषाएँ, परिचय, उपलब्धता, प्रमाण
    // स्थिति, सूचना टॉगल - और लैंडिंग से यहाँ आया परामर्श शुल्क संपादक
    // (सेव अब भी अपरिवर्तित PATCH रूट से होता है)। सार्वजनिक डायरेक्टरी
    // प्रविष्टि केवल-पढ़ने का पूर्वावलोकन लिंक रहती है। सभी कॉपी द्विभाषी
    // en/hi (REQ-006)।
    doctorProfile: {
      title: "मेरी प्रोफ़ाइल",
      description: "आपकी प्रैक्टिस की जानकारी, फोटो और परामर्श शुल्क",
      loadFailed: "आपकी प्रोफ़ाइल लोड नहीं हो सकी।",
      photoHeading: "प्रोफ़ाइल फोटो",
      photoHelp: "JPG, PNG या WebP। आपकी फोटो इसी पेज पर निजी रहती है।",
      photoUpload: "फोटो अपलोड करें",
      photoReplace: "फोटो बदलें",
      photoRemove: "फोटो हटाएँ",
      photoFailed: "आपकी फोटो अपडेट नहीं हो सकी।",
      // #615: पहचान बैंड। `photoHeading` अब अपने किसी कार्ड का शीर्षक नहीं है -
      // पिकर बैंड में चला गया है - इसलिए यह नियंत्रण समूह का नाम देता है।

      // #615: पहचान बैंड की चिप पंक्ति को नाम देता है, जो अब दो अलग चीज़ें
      // रखती है - सत्यापन का निर्णय और विशेषज्ञता का चयन। कोई भी मौजूदा
      // लेबल नहीं बैठता: अकेला "विशेषज्ञताएँ" सहायक तकनीकी से निर्णय छिपा
      // देता, और निर्णय का लेबल चयन छिपा देता।
      //
      // यहाँ `clinicNameLabel` इरादे से नहीं है। पहचान बैंड क्लिनिक को डॉक्टर
      // के नाम के ठीक नीचे दिखाता है और वह अब किसी लेबल वाली पंक्ति नहीं
      // है, इसलिए अलग लेबल के पास रखने को कुछ नहीं बचता। इस प्रोजेक्शन पर
      // `practice_name` डॉक्टर का अपना नाम है, इसलिए यह फ़ील्ड यही कहता है।
      identityChipsLabel: "प्रोफ़ाइल की स्थिति और विशेषज्ञताएँ",
      noSpecialtiesYet: "अभी कोई विशेषज्ञता नहीं जोड़ी गई",
      verified: "सत्यापित",
      notVerified: "सत्यापित नहीं",
      // #615: दो ट्रस्ट बैंड। सत्यापित बैंड वह है जो प्लेटफ़ॉर्म ने स्वयं
      // निकाला और जाँचा है; घोषित बैंड वह है जो डॉक्टर ने स्वयं लिखा है, और
      // वह इसे शब्दों में कहता है, न कि अंतर केवल रंग पर छोड़ता है
      // (ui-blueprint §1.6, §9.4)।
      // अवस्था-निष्पक्ष इरादे से। यह CareSetu द्वारा जाँची गई चीज़ों के बैंड का
      // शीर्षक है; यह परिणाम नहीं दावा करता, क्योंकि जिस डॉक्टर का फ़्लैग
      // `false` है वह "CareSetu द्वारा सत्यापित" पढ़कर वही समझेगा जो बैकएंड
      // नहीं कह रहा। परिणाम नीचे एक पंक्ति का काम है, और वही फ़्लैग पढ़ती है
      // जो टिक पढ़ता है - इसलिए शीर्षक अपने ही बच्चे के विरुद्ध कोई दावा नहीं
      // कर सकता।
      verifiedBandTitle: "CareSetu द्वारा जाँची गई",
      verifiedBandHelp:
        "CareSetu आपके प्रमाणों और आपकी सक्रियता स्थिति की जाँच करता है।",
      // #623: the row is labelled by what it renders. It used to read
      // "Activation state" (सक्रियता स्थिति) over the value `verified`, which
      // is a composite of activation state AND every credential's dates - so an
      // Active doctor with one lapsed credential was told their activation state
      // was "Not verified", a claim about activation that was simply false.
      // सत्यापन स्थिति is the honest name for the flag the row actually shows.
      verificationStateLabel: "सत्यापन स्थिति",
      // टिक का अपना सुलभ नाम।
      verifiedTickLabel: "CareSetu ने यह प्रोफ़ाइल सत्यापित किया",
      declaredBandTitle: "आपकी जानकारी",
      declaredBandHelp:
        "ये वही जानकारी है जो आपने लिखी है। CareSetu ने इनकी जाँच नहीं की है।",
      // स्टिकी एंकर-चिप सूचक: लैंडमार्क का सुलभ नाम, साथ ही वे अनुभाग
      // शीर्षक जिनके बीच यह कूदता है और जिन्हें वे अनुभाग दोबारा उपयोग करते हैं।
      sectionIndexLabel: "अनुभाग",
      practiceSectionTitle: "प्रैक्टिस",
      addressSectionTitle: "पता",
      aboutSectionTitle: "परिचय",
      credentialsHeading: "प्रमाण",
      credentialsEmpty: "कोई प्रमाण दर्ज नहीं",
      credentialExpires: (date: string) => `${date} तक वैध`,
      credentialStatus: {
        pending: "समीक्षा बाकी",
        verified: "सत्यापित",
        expired: "मान्यता समाप्त",
        revoked: "निरस्त",
        reverification_failed: "पुनः सत्यापन विफल",
      },
      credentialType: {
        medical_registration: "चिकित्सा पंजीकरण",
        qualification_certificate: "योग्यता प्रमाणपत्र",
      },
      experienceLabel: "अनुभव के वर्ष",
      // #617: भाषाएँ अब अलग-अलग चिप्स का बंद चयन हैं, कॉमा से अलग करने वाला
      // बॉक्स नहीं - इसलिए `languagesHelp` अब "चुनें" कहता है, "कॉमा से अलग
      // करके लिखें" नहीं, क्योंकि वह वाक्य उस एडिटर का वर्णन था जो इस सतह पर
      // अब नहीं है। वह एडिटर उसके साथ ही `languagesPlaceholder` भी चला गया।
      experienceHelp: "पूरे वर्ष, अधिकतम 60",
      languagesLabel: "आप जिन भाषाओं में परामर्श करते हैं",
      languagesHelp: "हर वह भाषा चुनें जिसमें आप मरीज़ों को देखते हैं",
      aboutLabel: "आपके बारे में",
      aboutHelp: "अपने शब्दों में। मरीज़ आपको चुनने से पहले यह पढ़ते हैं।",
      aboutPlaceholder: "मरीज़ों को अपनी प्रैक्टिस के बारे में बताएँ",
      // #617: परामर्श के दिन और परामर्श का समय, जिन्हें #610 ने सेवा हटाए गए
      // मुक्त-पाठ `availability` ब्लॉब से अलग किया। दिन हफ़्ते का बंद चयन हैं;
      // समय मुक्त-पाठ रहता है, और कॉपी बताती है क्यों - प्लेटफ़ॉर्म अपॉइंटमेंट
      // बुक नहीं करता, इसलिए साप्ताहिक टेम्पलेट खातूला एडिटर ऐसा वादा करता जो
      // सर्वर नहीं निभा सकता।
      consultingDaysLabel: "जिन दिनों आप परामर्श करते हैं",
      consultingDaysHelp: "हर वह दिन चुनें जिस दिन आप मरीज़ों को देखते हैं",
      consultingHoursLabel: "परामर्श का समय",
      consultingHoursHelp:
        "अपने शब्दों में। CareSetu अपॉइंटमेंट बुक नहीं करता।",
      consultingHoursPlaceholder: "जैसे सोम-शनि सुबह, शनि शाम 5 बजे के बाद",
      // #617: प्रैक्टिस कार्ड की कॉपी, और अब डॉक्टर के नाम का उल्लेख सिर्फ़ यहीं है।
      // हटाया गया `PracticeFields` इस पंक्ति को `practiceNameLabel` ("पूरा नाम /
      // प्रैक्टिस का नाम") से सजाता था, जो दो पढ़ों के बीच हिजकत करता था और यह कार्ड
      // नहीं कर सकता: यह फ़ील्ड पूरा नाम ही है, और क्लिनिक का नाम इसके ठीक नीचे है।
      practiceSectionHelp:
        "वह नाम और वे देखभाल के प्रकार जो मरीज़ आपको चुनते समय देखते हैं।",
      practiceFullNameLabel: "पूरा नाम",
      practiceFullNameHelp: "वह नाम जो मरीज़ देखते हैं",
      practiceClinicNameLabel: "क्लिनिक का नाम",
      practiceClinicNameHelp:
        "वह इमारत जिसमें आप मरीज़ों को देखते हैं। वैकल्पिक।",
      practiceSpecialtiesLabel: "विशेषज्ञताएँ",
      practiceSpecialtiesHelp:
        "देखभाल का हर प्रकार चुनें जो आप देते हैं। आप एक से अधिक चुन सकते हैं।",
      // #617: तीनों बंद शब्दकोशों के लेबल, सतह के अपने स्लग की बजाय डोमेन के
      // मशीन मान से कुंजीबद्ध। कुंजी वही है जो वायर ले जाता है और जिस पर कॉलम
      // बना है, इसलिए किसी भी लोकेल में लेबल बदलने के लिए न मान बदलना पड़े, न
      // चिप का टेस्ट हुक।
      specialtyLabels: {
        "General Physician": "सामान्य चिकित्सक",
        Pediatrician: "बाल रोग विशेषज्ञ",
        Gynecologist: "स्त्री रोग विशेषज्ञ",
        Dentist: "दंत चिकित्सक",
        "General Surgeon": "सामान्य शल्य चिकित्सक",
        "Orthopedic Surgeon": "हड्डी-जोड़ शल्य चिकित्सक",
        Ophthalmologist: "नेत्र चिकित्सक",
        "ENT Specialist": "कान-नाक-गला विशेषज्ञ",
        Dermatologist: "त्वचा विशेषज्ञ",
        Psychiatrist: "मनोचिकित्सक",
        Cardiologist: "हृदय विशेषज्ञ",
        Neurologist: "तंत्रिका विशेषज्ञ",
        Gastroenterologist: "पाचन-विशेषज्ञ",
        Urologist: "मूत्ररोग विशेषज्ञ",
        Nephrologist: "गुर्दा-विशेषज्ञ",
        Pulmonologist: "फेफड़ा-विशेषज्ञ",
        Endocrinologist: "अंतःस्रावी-विशेषज्ञ",
        Oncologist: "कैंसर-विशेषज्ञ",
        "Ayurvedic Practitioner": "आयुर्वेदिक चिकित्सक",
        "Homeopathy Practitioner": "होम्योपैथी चिकित्सक",
      },
      languageLabels: {
        Assamese: "असमिया",
        Bengali: "बंगाली",
        Bodo: "बोडो",
        Dogri: "डोगरी",
        English: "अंग्रेज़ी",
        Gujarati: "गुजराती",
        Hindi: "हिंदी",
        Kannada: "कन्नड़",
        Kashmiri: "कश्मीरी",
        Konkani: "कोंकणी",
        Maithili: "मैथिली",
        Malayalam: "मलयालम",
        Manipuri: "मणिपुरी",
        Marathi: "मराठी",
        Nepali: "नेपाली",
        Odia: "ओडिया",
        Punjabi: "पंजाबी",
        Sanskrit: "संस्कृत",
        Santali: "संताली",
        Sindhi: "सिंधी",
        Tamil: "तमिल",
        Telugu: "तेलुगु",
        Urdu: "उर्दू",
      },
      dayLabels: {
        Monday: "सोमवार",
        Tuesday: "मंगलवार",
        Wednesday: "बुधवार",
        Thursday: "गुरुवार",
        Friday: "शुक्रवार",
        Saturday: "शनिवार",
        Sunday: "रविवार",
      },
      practiceNameRequired: "अपना नाम दर्ज करें।",
      practiceNameTooLong: "यह नाम बहुत लंबा है।",
      practiceClinicNameTooLong: "यह क्लिनिक का नाम बहुत लंबा है।",
      practiceExperienceInvalid: "0 से 60 के बीच पूरे वर्ष दर्ज करें।",
      practiceSpecialtiesRejected:
        "CareSetu आपकी चुनी हुई विशेषज्ञताओं में से किसी को स्वीकार नहीं कर सका। दोबारा चुनें और सहेजें।",
      practiceSaved: "प्रैक्टिस की जानकारी सहेज ली गई।",
      practiceSaveFailed: "प्रैक्टिस की जानकारी सहेजी नहीं जा सकी।",
      aboutSectionHelp:
        "आपके अपने शब्द, वे भाषाएँ जिनमें आप परामर्श करते हैं, और वे दिन जिनमें आप मरीज़ों को देखते हैं।",
      aboutTooLong: "यह पाठ बहुत लंबा है।",
      aboutSaved: "परिचय अनुभाग सहेज लिया गया।",
      aboutSaveFailed: "परिचय अनुभाग सहेजा नहीं जा सका।",
      languagesRejected:
        "CareSetu आपकी चुनी हुई भाषाओं में से किसी को स्वीकार नहीं कर सका। दोबारा चुनें और सहेजें।",
      consultingDaysRejected:
        "CareSetu आपके चुने दिनों में से किसी को स्वीकार नहीं कर सका। दोबारा चुनें और सहेजें।",
      // #617: सूचना कार्ड की कॉपी। ऊपर `notificationsHeading` अनुभाग और उसके
      // एंकर चिप का शीर्षक है; ये कार्ड के अपने तार हैं।
      notificationsHelp: "चुनें कि CareSetu आपको किस बात की सूचना दे।",
      notificationGroupLabel: "सूचना संबंधी चयन",
      notificationPreferencesRejected:
        "CareSetu इन चयनों में से किसी को स्वीकार नहीं कर सका। फिर से कोशिश करें।",
      notificationsSaved: "सूचना संबंधी चयन सहेज लिए गए।",
      notificationsSaveFailed: "सूचना संबंधी चयन सहेजे नहीं जा सके।",
      // #616: पता कार्ड की कॉपी, जो मुक्त-पाठ वाले `addressLabel` की जगह आई -
      // वह फ़ील्ड उसके साथ ही चला गया, क्योंकि अब पेज पर पते का एक ही एडिटर है
      // और वह यही कार्ड है।
      //
      // दो निगमित पंक्तियाँ (ज़िला, राज्य) लेबल सहित पढ़ने-योग्य हैं और आज ख़ाली
      // दिखती हैं: प्रोफ़ाइल प्रोजेक्शन और पते की राइट का जवाब दोनों पिन कोड पर
      // रुकते हैं, और सेंट्रॉइड तालिका के अपने ज़िला/क्षेत्र कॉलम स्थिति के निर्णय
      // (#603) से गुजरते नहीं, इसलिए क्लाइंट के पास पढ़ने को कुछ नहीं है। लेबल रहते
      // हैं ताकि आकृति पेज पर रहे और अभाव किसी छूटी पंक्ति के रूप में नहीं, एक
      // दिखने वाले ख़ाली मान के रूप में दिखे।
      addressSectionHelp:
        "आपका मानचित्र स्थान CareSetu आपके पिन कोड से निकालता है, इसलिए नक़्शे के निर्देशांक भरने की ज़रूरत नहीं है।",
      addressLineLabel: "इमारत और सड़क",
      addressLineHelp: "इमारत, सड़क और इलाका",
      addressLandmarkLabel: "पहचान की जगह (वैकल्पिक)",
      addressLocalityLabel: "इलाका",
      addressCityLabel: "शहर",
      addressPinLabel: "पिन कोड",
      addressPinHelp: "छह अंक",
      addressDistrictLabel: "ज़िला",
      addressStateLabel: "राज्य",
      addressDerivedHelp:
        "ये CareSetu आपके पिन कोड से भरता है। इन्हें नहीं बदला जा सकता।",
      addressDerivedEmpty: "उपलब्ध नहीं",
      addressPinInvalid: "छह अंकों का पिन कोड दर्ज करें।",
      addressPinUnresolved:
        "CareSetu इस पिन कोड की जगह नहीं बता सकता। छह अंक जाँचें और फिर सहेजें।",
      addressOutsideBelt: (km: string) =>
        `यह पता उस इलाक़े के केंद्र से ${km} किमी दूर है जिसकी सेवा CareSetu करता है। आपका पता सहेज लिया गया है, और आस-पास खोजने वाले मरीज़ आपको आपके इलाक़े के बाहर के परिणाम के रूप में देखेंगे।`,
      invalidSummary: (count: number) =>
        count === 1
          ? "चिह्नित फ़ील्ड जाँचें और फिर सहेजें।"
          : `चिह्नित ${count} फ़ील्ड जाँचें और फिर सहेजें।`,
      unmappedField:
        "CareSetu इनमें से किसी फ़ील्ड की जाँच नहीं कर सका। यह अनुभाग दोबारा देखें और सहेजें।",
      addressSaved: "पता सहेज लिया गया।",
      addressSaveFailed: "आपका पता सहेजा नहीं जा सका।",
      notificationsHeading: "सूचनाएँ",
      notificationLabels: {
        new_consultations: "नई परामर्श",
        record_shared: "आपके साथ साझा किए गए रिकॉर्ड",
        pre_summary_ready: "समीक्षा के लिए तैयार प्री-सारांश",
        case_updates: "केस अपडेट",
        credential_status: "प्रमाण स्थिति में बदलाव",
      },
      save: "बदलाव सहेजें",
      // #617: the whole-form save is gone, so the one sentence every section shared
      // goes with it - see the English branch for why. Each card's own saved and
      // failed sentences sit next to its own section title.
      unsavedChanges: "असहेजे बदलाव",
      publicPreviewHeading: "सार्वजनिक प्रोफ़ाइल",
      publicPreviewHelp:
        "मरीज़ आपको डायरेक्टरी में इसी तरह देखते हैं। यहाँ यह केवल-पढ़ने के लिए है।",
      publicPreviewAction: "सार्वजनिक प्रोफ़ाइल देखें",
      // #618: the live preview's own copy. The bilingual parity rule (§9.2) means
      // these ship in Hindi in the same commit - a doctor flipping the language
      // must not meet an English sentence inside the thing showing them what a
      // patient reads.
      livePreviewHeading: "तत्काल पूर्वावलोकन",
      livePreviewHelp:
        "आपके लिखते ही यह बदलता है। यह टिक CareSetu का है, आपके द्वारा नहीं।",
      livePreviewShow: "दिखाएँ",
      livePreviewHide: "छिपाएँ",
      feeHeading: "परामर्श शुल्क",
      feeHelp:
        "वह शुल्क सेट करें जो मरीज़ आपको चुनने पर देखें। सेट न होने तक खाली रहेगा।",
      feeFieldLabel: "शुल्क (\u20B9)",
      feeFieldPlaceholder: "जैसे 400",
      saveFee: "शुल्क सहेजें",
      clearFee: "शुल्क हटाएँ",
      feeInvalid: "0 या उससे अधिक शुल्क दर्ज करें।",
      feeSaved: "शुल्क सहेजा गया।",
      feeSaveFailed: "शुल्क सहेजा नहीं जा सका।",
    },

    // doctorPatients.* सतह - PHASE-8.1 (#541): डॉक्टर कंसोल का मरीज़ पेज
    // (US-11..US-19)। व्युत्पन्न सूची API से वर्तमान/पूर्व समूह, नाम खोज,
    // अनुमत-क्षेत्र बैज और नवीनतम केस अवस्था; प्रति-मरीज़ विवरण दृश्य में
    // संपर्क/फोटो/परामर्श-इतिहास/स्वास्थ्य-पृष्ठभूमि अनुभाग, जहाँ बिना अनुमति
    // वाला अनुभाग शांत "साझा नहीं" अवस्था दिखाता है - कभी त्रुटि नहीं। अवस्था
    // चिप doctorConsole.stage* और प्रविष्टि-प्रकार लेबल record.badge* से लिए
    // गए हैं। सभी कॉपी द्विभाषी en/hi (REQ-006)।
    doctorPatients: {
      title: "मेरे मरीज़",
      description: "वर्तमान में रिकॉर्ड साझा करने वाले और पूर्व के मरीज़",
      searchPlaceholder: "नाम से खोजें",
      currentHeading: "वर्तमान",
      pastHeading: "पूर्व",
      patientsEmpty: "अभी कोई मरीज़ नहीं",
      currentEmpty: "कोई वर्तमान मरीज़ नहीं",
      pastEmpty: "कोई पूर्व मरीज़ नहीं",
      noResultsTitle: "कोई मरीज़ नहीं मिला",
      noResultsBody: "आपकी खोज से मेल खाता कोई मरीज़ नाम नहीं है।",
      noCaseStage: "कोई खुला मामला नहीं",
      openPatientAction: "खोलें",
      openPatientNamed: (name: string) => `${name} खोलें`,
      loadFailed: "आपके मरीज़ लोड नहीं हो सके।",
      retry: "फिर से कोशिश करें",
      backToPatients: "मरीज़ों पर वापस",
      loadFailedDetail: "यह मरीज़ लोड नहीं हो सका।",
      notSharedTitle: "साझा नहीं",
      notSharedBody: "मरीज़ ने यह अनुभाग आपसे साझा नहीं किया है।",
      contactHeading: "संपर्क",
      ageLabel: "आयु",
      genderLabel: "लिंग",
      areaLabel: "क्षेत्र",
      emergencyContactLabel: "आपातकालीन संपर्क",
      notRecorded: "दर्ज नहीं",
      consultationHistoryHeading: "परामर्श इतिहास",
      consultationHistoryEmpty: "अभी कोई परामर्श नहीं।",
      healthBackgroundHeading: "स्वास्थ्य पृष्ठभूमि",
      healthBackgroundEmpty: "अभी कोई स्वास्थ्य पृष्ठभूमि साझा नहीं।",
      caseWorkspaceHeading: "केस वर्कस्पेस",
      openCaseAction: "मामला खोलें",
      noPhoto: "कोई फोटो नहीं",
      photoAlt: (name: string) => `${name} की फोटो`,
      bloodGroupLabel: "रक्त समूह",
      conditionsLabel: "बीमारियाँ",
      allergiesLabel: "एलर्जी",
      medicationsLabel: "दवाइयाँ",
      immunizationsLabel: "टीके",
      familyHistoryLabel: "पारिवारिक इतिहास",
      noneRecorded: "कोई दर्ज नहीं",
      scopeBadge: {
        consultations: "परामर्श",
        prescriptions: "नुस्ख़े",
        lab_results: "प्रयोगशाला परिणाम",
        metrics: "माप",
        health_background: "स्वास्थ्य पृष्ठभूमि",
        full_record: "पूरा रिकॉर्ड",
      },
    },

    // caseWorkspace.* सतह - PHASE-8.1 T13/T14 (#451/#452): केस वर्कस्पेस।
    // दोनों प्रवेश मार्ग (कतार -> review/[intakeId] और खुले मामले -> cases/[caseId]):
    // केस स्टेज चिप, अनिवार्य समीक्षा आवश्यकता, पूरा प्री-सारांश, मरीज़ का सहमति-प्राप्त
    // स्वास्थ्य इतिहास, एक-क्रिया में समीक्षा+अंतिमकरण, और नुस्ख़ा-लंबित की ओर हैंडशेक।
    // नुस्ख़ा मसौदा (US-18/#452): AI मसौदा अनुरोध, संपादन योग्य rx-आइटम पंक्तियाँ,
    // रिवीज़न सहेजना, और चालू वर्किंग रिवीज़न को पुनः लोड करना। अनुमोदन/अस्वीकृति #453 में।
    caseWorkspace: {
      title: "केस वर्कस्पेस",
      backToConsole: "कंसोल पर वापस",
      stageLabel: "अवस्था",
      forcedReviewChip: "समीक्षा ज़रूरी",
      forcedReviewDetail:
        "इस प्री-सारांश का विश्वास कम है और किसी नुस्ख़े से पहले आपकी समीक्षा ज़रूरी है।",
      summaryHeading: "समीक्षा के लिए प्री-सारांश",
      confidenceLabel: "विश्वास",
      chiefComplaintsLabel: "मुख्य शिकायतें",
      symptomsLabel: "लक्षण",
      durationLabel: "अवधि",
      durationNotSet: "दर्ज नहीं",
      patientEditsLabel: "मरीज़ के संपादन",
      patientEditsNone: "कोई मरीज़ संपादन नहीं",
      reviewStateLabel: "समीक्षा स्थिति",
      reviewStateDraft: "आपकी समीक्षा की प्रतीक्षा",
      reviewStateReviewed: "समीक्षित",
      reviewStateFinal: "अंतिम",
      attributionLabel: "श्रेय",
      reviewedOnLabel: "समीक्षा तिथि",
      notReviewedYet: "अभी श्रेय नहीं",
      historyHeading: "मरीज़ का इतिहास",
      historyConsentNote: "केवल वही जो मरीज़ ने साझा करने की सहमति दी।",
      historyEmpty: "अभी कोई इतिहास नहीं।",
      historyLoadFail: "मरीज़ का इतिहास लोड नहीं हो सका।",
      // PHASE-8.1 #484: केस वर्कस्पेस के भीतरी टैब + मूल इंटेक प्रतिलेख + ऑडियो।
      tabPreSummary: "प्री-सारांश",
      tabHistory: "इतिहास",
      tabPrescription: "नुस्ख़ा",
      // केस स्टेपर चरण लेबल (FEAT-008, PROTO-8)
      consultCompleteStep: "परामर्श पूर्ण",
      rxPendingStep: "नुस्ख़ा लंबित",
      issuedStep: "जारी",
      caseProgressLabel: "केस प्रगति",
      transcriptHeading: "मूल इंटेक",
      transcriptEmpty: "इस इंटेक के लिए कोई प्रतिलेख उपलब्ध नहीं है।",
      transcriptLoadFail: "इंटेक प्रतिलेख लोड नहीं हो सका।",
      audioPlayLabel: "रिकॉर्डिंग चलाएँ",
      audioLoadFail: "रिकॉर्डिंग लोड नहीं हो सकी।",
      loadFailed: "यह केस वर्कस्पेस लोड नहीं हो सका।",
      retry: "फिर कोशिश करें",
      // PHASE-8.1 #547: समीक्षा मार्ग का री-स्टाइल सतह - अपना शीर्षक वाला
      // समीक्षा-एक्शन कार्ड, और शांत "केस नहीं दिख रहा" खाली अवस्था। यह
      // प्रतिलेख केवल अवलोकन बताता है (खुली सूची में कोई केयर केस नहीं), कारण
      // का दावा नहीं: कतार से शुरू समीक्षा में आउटबॉक्स कंज़्यूमर के केस बनाने
      // तक केस नहीं होता, और अंतिम करने के बाद की दोबारा पढ़ी भी खाली आ सकती है।
      reviewActionHeading: "आपकी समीक्षा",
      handshakeHeading: "परामर्श",
      casePendingTitle: "केयर केस नहीं दिख रहा",
      casePendingBody:
        "इस प्री-सारांश का कोई केयर केस अभी आपके खुले मामलों में नहीं है। प्री-सारांश अंतिम होने पर केस बनता है।",
      finalizeAction: "अंतिम करें + समीक्षा का श्रेय",
      finalizeHelp:
        "एक क्रिया से आपकी समीक्षा दर्ज होती है और प्री-सारांश अंतिम हो जाता है।",
      finalizeSuccess: "प्री-सारांश अंतिम हुआ और आपको श्रेय मिला।",
      finalizeFail: "यह प्री-सारांश अंतिम नहीं हो सका।",
      handshakeAction: "परामर्श पूर्ण करें",
      handshakeHelp: "मामले को नुस्ख़ा-लंबित अवस्था में ले जाता है।",
      handshakeFail: "परामर्श पूर्ण नहीं हो सका।",
      handshakeSuccess: "परामर्श पूर्ण - मामला अब नुस्ख़ा-लंबित है।",
      prescriptionPendingCta: "नीचे नुस्ख़ा संपादक तैयार है।",
      // PHASE-8.1 #484: नुस्ख़ा टैब की अवस्था-लॉक - किसी नुस्ख़े से पहले परामर्श
      // पूर्ण होना चाहिए। जन्मा मामला हमेशा अंतिम प्री-सारांश रखता है; बाकी
      // कदम परामर्श-पूर्ण हैंडशेक है, और क्रिया प्री-सारांश टैब पर ले जाती है।
      rxLockTitle: "नुस्ख़ा अभी खुला नहीं",
      rxLockSubtitle: "नुस्ख़ा खोलने के लिए ये दोनों पूरे होने चाहिए:",
      rxLockPreSummary: "प्री-सारांश अंतिम",
      rxLockHandshake: "परामर्श पूर्ण दर्ज",
      rxLockGoToSummary: "सारांश पर जाएँ",
      rxLockMarkComplete: "पूर्ण दर्ज करें",
      rxLockDone: "प्री-सारांश अंतिम",
      rxLockPending: "परामर्श पूर्ण दर्ज",
      rxLockAction: "परामर्श पूर्ण करें",
      prescriptionHeading: "नुस्ख़ा",
      prescriptionHelp:
        "AI मसौदा माँगें, फिर सहेजने से पहले आइटमों को अपने नैदानिक निर्णय के अनुसार संपादित करें।",
      requestDraftAction: "AI मसौदा माँगें",
      requestingDraft: "माँग रहा है",
      requestDraftFail: "AI मसौदा बनाया नहीं जा सका।",
      draftCapReached:
        "इस मामले के लिए AI मसौदा सीमा पूरी हो गई है। मौजूदा मसौदा संपादित करके सहेजें।",
      noDraftYet:
        "अभी कोई नुस्ख़ा मसौदा नहीं है। शुरू करने के लिए नीचे अपना इनपुट जोड़ें।",
      // PHASE-8.1 T6 (#490): खाली अवस्था में डॉक्टर-इनपुट कैप्चर सतह -
      // वॉइस नोट / फोटो / टाइप किया हुआ जोड़ डॉक्टर मीडिया मार्ग से होकर
      // doctor-input पर media_ref भेजते हैं; AI मसौदा गेट और मैनुअल लेखन भी
      // यहीं हैं। अस्वीकृति कोड विशेष संदेशों पर मैप होते हैं (#487)।
      doctorInputHelp:
        "यह नुस्ख़ा बनाने में मदद के लिए वॉइस नोट, फोटो या छोटा टाइप किया हुआ जोड़ साझा करें।",
      voiceNoteAction: "वॉइस नोट",
      photoAction: "फोटो",
      addendumLabel: "टाइप किया हुआ जोड़ (वैकल्पिक)",
      addendumPlaceholder: "जैसे - खुराक नोट या निर्देश",
      addendumSubmit: "जोड़ संलग्न करें",
      inputSubmitting: "अपलोड हो रहा है",
      doctorInputFail: "आपका इनपुट संलग्न नहीं हो सका। फिर कोशिश करें।",
      doctorInputReceived: "इनपुट संलग्न - अब आप AI मसौदा माँग सकते हैं।",
      requestDraftBlocked:
        "AI मसौदा सक्षम करने के लिए वॉइस नोट, फोटो या टाइप किया हुआ जोड़ संलग्न करें।",
      manualAuthoringAction: "खुद नुस्ख़ा लिखें",
      manualAuthoringHelp:
        "नुस्ख़ा आइटम खुद लिखें - AI की ज़रूरत नहीं और मरीज़ की सहमति भी ज़रूरी नहीं।",
      draftConsentDenied:
        "मरीज़ ने AI को अपने रिकॉर्ड देखने की सहमति नहीं दी। खुद नुस्ख़ा लिखें, या मरीज़ से सहमति दिलवाएँ।",
      draftNoDoctorInput:
        "AI मसौदा माँगने से पहले वॉइस नोट, फोटो या टाइप किया हुआ जोड़ संलग्न करें।",
      draftCaseClosed: "यह मामला बंद है, इसलिए नया मसौदा नहीं माँगा जा सकता।",
      draftCaseNotFound:
        "यह मामला नहीं मिल सका। यह बंद हो सकता है या किसी और डॉक्टर को सौंपा गया हो।",
      workingRxLoadFail: "चालू नुस्ख़ा लोड नहीं हो सका।",
      rxItemsLabel: "नुस्ख़े की वस्तुएँ",
      rxNameLabel: "दवा",
      rxDoseLabel: "मात्रा",
      rxDurationLabel: "अवधि",
      rxFrequencyLabel: "आवृत्ति",
      rxEmptyItems: "अभी कोई वस्तु नहीं। नीचे पहली वस्तु जोड़ें।",
      // #657: शून्य-संख्या अस्वीकृति - कौन सा क्षेत्र और क्यों।
      rxDoseBareNumber: "मात्रा में इकाई होनी चाहिए, जैसे 500 मिग्रा।",
      rxFrequencyBareNumber: "आवृत्ति में इकाई होनी चाहिए, जैसे दिन में 3 बार।",
      rxDurationBareNumber: "अवधि में इकाई होनी चाहिए, जैसे 5 दिन।",
      addItemAction: "वस्तु जोड़ें",
      removeItemAction: "हटाएँ",
      saveRevisionAction: "रिवीज़न सहेजें",
      savingRevision: "सहेज रहा है",
      revisionSaved: "रिवीज़न सहेजा गया।",
      saveRevisionFail: "यह रिवीज़न सहेजा नहीं जा सका।",
      sourceLabel: "स्रोत",
      sourceAiDraft: "AI मसौदा",
      sourceManual: "मैनुअल",
      // अनुमोदन/अस्वीकृति/बंद करना (#453, US-19..22): नुस्ख़े पर डॉक्टर का निर्णय
      // और बिना नुस्ख़े के मामला बंद करना।
      rxStatusLabel: "नुस्ख़े की स्थिति",
      rxStatusDraft: "मसौदा",
      rxStatusReviewed: "समीक्षित",
      rxStatusRejected: "अस्वीकृत",
      rxStatusIssued: "जारी हुई",
      rxStatusFulfilled: "पूर्ण हुई",
      decisionHeading: "डॉक्टर का निर्णय",
      editedTracker: (n: number) => `${n} आइटम आपके द्वारा संपादित`,
      // Step 1: Review & approve
      approvalGateTitle: "समीक्षा करें और अनुमोदित करें",
      approvalGateHelp:
        "जारी करने से पहले पुष्टि करें कि आपने हर वस्तु मरीज़ के रिकॉर्ड के अनुसार जाँची है।",
      verificationDeclaration:
        "मैंने यह नुस्ख़ा जाँच लिया है (Maine check kar liya)",
      // Step 2: Confirm issue details
      confirmIssueTitle: "जारी करने का विवरण पुष्टि करें",
      confirmIssueHelp:
        "पुष्टि करने पर, यह नुस्ख़ा मरीज़ को जारी होगा और बदला नहीं जा सकेगा।",
      confirmIssueDeclaration:
        "मैं पुष्टि करता हूँ कि यह नुस्ख़ा सही है और मरीज़ को जारी करने के लिए तैयार है।",
      approveIssueAction: "अनुमोदित करें और जारी करें",
      approvingIssuance: "अनुमोदित हो रहा है",
      approveBlockedHelp:
        "नुस्ख़ा अनुमोदित और जारी करने के लिए दोनों पुष्टियाँ पूरी करें।",
      approveFail: "यह नुस्ख़ा अनुमोदित और जारी नहीं हो सका।",
      issuedHeading: "नुस्ख़ा जारी हुआ",
      issuedImmutableNote: "जारी नुस्ख़ा अंतिम है और बदला नहीं जा सकता।",
      issuedAtLabel: "जारी हुआ",
      issuedAttributedTo: "आपको श्रेय",
      rejectAction: "मसौदा अस्वीकार करें",
      rejectingDraft: "अस्वीकार हो रहा है",
      rejectReasonLabel: "मरीज़ के लिए कारण",
      rejectReasonPlaceholder:
        "सरल भाषा में बताएँ कि यह मसौदा क्यों अनुमोदित नहीं हुआ, ताकि मरीज़ समझ सके।",
      rejectFail: "मसौदा अस्वीकार नहीं हो सका।",
      rejectedHeading: "मसौदा अस्वीकृत",
      rejectedHelp:
        "कारण मरीज़ के लिए दर्ज है। मामला खुला रहता है - आप नया मसौदा माँग सकते हैं या बिना नुस्ख़े के बंद कर सकते हैं।",
      rejectedReasonLabel: "दर्ज कारण",
      closeWithoutRxHeading: "बिना नुस्ख़े के बंद करें",
      closeWithoutRxHelp:
        "जब कोई दवा ज़रूरी न हो तब उपयोग करें। मामला बंद होकर आपकी लंबित सूची से हट जाता है।",
      closeReasonLabel: "बंद करने का कारण",
      closeCaseAction: "मामला बंद करें",
      closingCase: "बंद हो रहा है",
      closeFail: "मामला बंद नहीं हो सका।",
      closeReasons: {
        patientWithdrawn: "मरीज़ ने वापसी ली",
        doctorRejected: "डॉक्टर ने उपचार अस्वीकार किया",
        noShow: "मरीज़ उपस्थित नहीं हुए",
        duplicate: "डुप्लीकेट मुलाक़ात",
      },
    },

    // pick.* सतह - PHASE-8.1 T11 (#449): मरीज़ का डॉक्टर-चुनाव चरण
    // (सुझाया गया विशेषज्ञता, सत्यापित डॉक्टर कार्ड, सहमति शीट, पुष्टि)।
    // सुझाव शुरू-यहाँ से फ़िल्टर है, पूरे चुनाव में बाधा नहीं (US-2/US-3)।
    pick: {
      title: "अपना डॉक्टर चुनें",
      subtitle: "अपना डॉक्टर चुनें जो आपके प्री-सारांश की जाँच करेगा",
      suggestedSpecialtyLabel: "आपके लिए सुझाव",
      suggestionNote: "आप कोई भी सत्यापित डॉक्टर चुन सकते हैं",
      bookCta: "इस डॉक्टर के साथ बुक करें",
      viewProfile: "सत्यापित प्रोफ़ाइल देखें",
      feeNotSet: "फ़ीस निर्धारित नहीं",
      feeLabel: "परामर्श शुल्क",
      credentialsVerified: "प्रमाणपत्र सत्यापित",
      noDoctorsTitle: "कोई डॉक्टर नहीं मिला",
      noDoctorsBody:
        "अभी इस विशेषज्ञता में कोई सत्यापित डॉक्टर उपलब्ध नहीं है।",
      lowConfidenceHint:
        "आपके प्री-सारांश की समीक्षा ज़रूरी है। डॉक्टर चुनने से पहले अपने लक्षण बदल सकते हैं।",
      editSymptoms: "लक्षण बदलें",
      allow: "मंज़ूर करें",
      consentTitle: "अपना प्री-सारांश साझा करना",
      consentScope:
        "यह डॉक्टर आपके लक्षणों का सारांश देखेगा और आपकी देखभाल का मसौदा बनाते समय आपके परामर्श, प्रिस्क्रिप्शन तथा स्वास्थ्य पृष्ठभूमि रिकॉर्ड देख सकता है।",
      consentValidity: "यह पहुँच तब तक मान्य है जब तक आप इसे रद्द नहीं करते।",
      confirmTitle: "डॉक्टर चुन लिया गया",
      confirmBody: "अब आपका प्री-सारांश केवल इसी डॉक्टर को दिखेगा।",
      whatHappensNext: "आगे क्या होगा",
      whatHappensNextItems:
        "डॉक्टर आपके प्री-सारांश की समीक्षा करेंगे। ज़रूरत पड़ने पर वे परामर्श के लिए संपर्क करेंगे। आप अपनी इनटेक स्थिति से ट्रैक कर सकते हैं।",
      loading: "सत्यापित डॉक्टर खोजे जा रहे हैं…",
      recordingChoice: "आपका चुनाव दर्ज किया जा रहा है…",
      genericError: "कुछ गलत हुआ। फिर से प्रयास करें।",
      viewIntakeStatus: "इनटेक स्थिति देखें",
      errorTitle: "डॉक्टर सूची लोड नहीं हो सकी",
      errorBody: "अपना कनेक्शन जाँचें और फिर से प्रयास करें।",
      retry: "फिर से प्रयास करें",
      breadcrumb: "डॉक्टर चुनें",
    },
    findCare: {
      resumeTitle: "एक परामर्श प्रगति पर है",
      resumeBody:
        "आपका प्री-सारांश तैयार है। डॉक्टर चुनना फिर से शुरू करें जो इसकी जाँच करेगा।",
      bookCta: "परामर्श बुक करें",
    },

    operatorBusiness: {
      title: "व्यवसाय",
      description:
        "यह खर्च स्वस्थ है या नहीं, यह कहाँ जा रहा है, एक इकाई की कीमत क्या है और भारी कौन है।",

      period: {
        label: "अवधि",
        today: "आज",
        weekToDate: "सप्ताह आरंभ से",
        monthToDate: "माह आरंभ से",
        showing: (period: string) => `दिखाया जा रहा है: ${period}`,
      },
      window: (period: string, start: string, end: string) =>
        `${period}, ${start} से ${end}`,

      spend: {
        title: "मासिक बजट सीमा के मुकाबले खर्च",
        emptyTitle: "इस अवधि में कोई AI खर्च दर्ज नहीं",
        emptyBody:
          "इस अवधि में कोई AI जॉब नहीं चला, इसलिए दिखाने को खर्च नहीं है।",
        error: "AI खर्च और बजट सीमा लोड नहीं हो सकी।",
        spent: (amount: string) => `${amount} खर्च हुआ`,
        capShare: (share: string, cap: string) => `${cap} सीमा का ${share}`,
        projected: (amount: string) => `माह के अंत तक ${amount} अनुमानित`,
        projectedOverCap: (amount: string) =>
          `माह के अंत तक ${amount} अनुमानित, सीमा से ऊपर`,
        chart: {
          ariaLabel: "मासिक बजट सीमा के मुकाबले AI खर्च, माह-अंत अनुमान के साथ",
          consumed: "खर्च हुआ",
          monthlyCap: "मासिक सीमा",
          projectedMonthEnd: "माह-अंत अनुमान",
          projectedOverCap: "सीमा से ऊपर अनुमान",
          noProjection: "इस अवधि का कोई अनुमान नहीं",
          projectedAt: (amount: string) => `माह-अंत अनुमान ${amount}`,
          projectedAtOverCap: (amount: string) =>
            `माह-अंत अनुमान ${amount}, सीमा से ऊपर`,
          description: (consumed: string, cap: string, projected: string) =>
            `${cap} सीमा के मुकाबले ${consumed} खर्च, ${projected}`,
        },
      },

      breakdown: {
        title: "खर्च कहाँ जा रहा है",
        emptyTitle: "इस अवधि में कार्य प्रकार के हिसाब से कोई AI खर्च नहीं",
        emptyBody:
          "इस अवधि में AI जॉब चले, लेकिन किसी ने भी बिल करने के लिए कार्य प्रकार दर्ज नहीं किया।",
        error: "AI खर्च का ब्योरा लोड नहीं हो सका।",
        takeaway: (
          count: number,
          task: string | null,
          amount: string | null,
        ) =>
          task === null
            ? `${count} कार्य प्रकार`
            : `${count} कार्य प्रकार · सबसे बड़ा ${task}, ${amount}`,
        chart: {
          ariaLabel: "कार्य प्रकार के हिसाब से AI खर्च",
          series: "AI खर्च",
          emptyDescription:
            "इस अवधि में कार्य प्रकार के हिसाब से कोई AI खर्च नहीं।",
          description: (rows: string) =>
            `कार्य प्रकार के हिसाब से AI खर्च: ${rows}`,
        },
      },

      unitCosts: {
        title: "एक इकाई की कीमत क्या है",
        emptyTitle: "दिखाने को कोई इकाई लागत नहीं",
        emptyBody:
          "इस अवधि में कोई इकाई लागत मापी नहीं गई, इसलिए दिखाने को कुछ नहीं है।",
        error: "AI इकाई लागत लोड नहीं हो सकी।",
        takeaway: (jobs: number, completed: number, failed: number) =>
          `${jobs} AI जॉब · ${completed} पूरे · ${failed} असफल`,
        perRequest: "प्रति अनुरोध",
        perCompletedTask: "प्रति पूरा काम",
        perPatient: "प्रति मरीज़",
        perDoctor: "प्रति डॉक्टर",
        costOfPass: "पास की लागत",
      },

      margin: {
        title: "क्या यह कीमतदार है?",
        emptyTitle: "राजस्व अभी दर्ज नहीं",
        emptyBody:
          "प्लेटफ़ॉर्म ने अभी राजस्व दर्ज नहीं किया है, इसलिए मार्जिन नहीं निकाला जा सकता। ऊपर AI माल की लागत फिर भी गिनी जा रही है।",
        error: "AI मार्जिन लोड नहीं हो सका।",
        takeaway: (
          revenue: string,
          costOfGoods: string,
          margin: string | null,
        ) =>
          margin === null
            ? `${revenue} राजस्व · ${costOfGoods} AI माल की लागत`
            : `${revenue} राजस्व · ${costOfGoods} AI माल की लागत · ${margin} सकल मार्जिन`,
        revenue: "राजस्व",
        costOfGoods: "AI माल की लागत",
        headlineMonthCostOfGoods: "इस माह की AI माल की लागत",
        grossMargin: "सकल मार्जिन",
        aiCostPct: "राजस्व में AI लागत का हिस्सा",
        tiersCaptured: "दर्श राजस्व श्रेणियाँ",
        reasons: {
          revenueNotCaptured: "राजस्व दर्ज नहीं",
          revenueZero: "इस अवधि में राजस्व शून्य था",
        },
      },

      actors: {
        title: "भारी कौन है",
        emptyTitle: "इस अवधि में कोई मरीज़ या डॉक्टर जुड़ा नहीं",
        emptyBody: "इस अवधि में किसी मरीज़ या डॉक्टर का AI खर्च जुड़ा नहीं है।",
        error: "AI खर्च का श्रेय लोड नहीं हो सका।",
        takeaway: (patients: number, doctors: number) =>
          `${patients} मरीज़ · ${doctors} डॉक्टर जुड़े`,
        distribution: (median: string, p95: string) =>
          `माध्यिका ${median}, p95 ${p95}`,
        patientsTitle: (distribution: string) =>
          `सबसे भारी मरीज़ (${distribution})`,
        doctorsTitle: (distribution: string) =>
          `सबसे भारी डॉक्टर (${distribution})`,
        jobs: (jobs: number) => `${jobs} जॉब`,
        patients: (patients: number) => `${patients} मरीज़`,
        noDoctorAttributed: "कोई डॉक्टर नहीं जुड़ा",
        noPatientsRecorded: "कोई मरीज़ दर्ज नहीं",
        noActors: "इस अवधि में कोई जुड़ा हुआ नहीं।",
      },

      providers: {
        title: "प्रदाता के हिसाब से लागत",
        emptyTitle: "इस अवधि में प्रदाता के हिसाब से कोई AI खर्च नहीं",
        emptyBody:
          "इस अवधि में किसी AI जॉब ने प्रदाता दर्ज नहीं किया, इसलिए प्रदाता का बिल नहीं है।",
        error: "प्रदाता के हिसाब से AI खर्च लोड नहीं हो सका।",
        takeaway: (
          count: number,
          provider: string | null,
          amount: string | null,
        ) =>
          provider === null
            ? `${count} प्रदाता`
            : `${count} प्रदाता · सबसे बड़ा ${provider}, ${amount}`,
        table: {
          caption: "हर प्रदाता के जॉब, खर्च, टोकन और प्रति हज़ार टोकन लागत।",
        },
      },

      models: {
        title: "मॉडल के हिसाब से लागत",
        emptyTitle: "इस अवधि में मॉडल के हिसाब से कोई AI खर्च नहीं",
        emptyBody:
          "इस अवधि में किसी AI जॉब ने मॉडल दर्ज नहीं किया, इसलिए मॉडल का बिल नहीं है।",
        error: "मॉडल के हिसाब से AI खर्च लोड नहीं हो सका।",
        takeaway: (
          count: number,
          model: string | null,
          amount: string | null,
        ) =>
          model === null
            ? `${count} मॉडल`
            : `${count} मॉडल · सबसे बड़ा ${model}, ${amount}`,
        table: {
          caption:
            "हर मॉडल का प्रदाता, जॉब, खर्च, टोकन और प्रति हज़ार टोकन लागत।",
        },
      },

      tokens: {
        title: "इनपुट बनाम आउटपुट टोकन",
        emptyTitle: "इस अवधि में कोई AI टोकन नहीं",
        emptyBody:
          "इस अवधि में कोई AI जॉब नहीं चला, इसलिए दाम लगाने को टोकन नहीं हैं।",
        error: "AI टोकन लागत लोड नहीं हो सकी।",
        takeaway: (input: string, output: string) =>
          `${input} इनपुट टोकन · ${output} आउटपुट टोकन`,
        inputTokens: "इनपुट टोकन",
        outputTokens: "आउटपुट टोकन",
        perThousandInput: "प्रति 1,000 इनपुट टोकन लागत",
        perThousandOutput: "प्रति 1,000 आउटपुट टोकन लागत",
        chart: {
          ariaLabel: "प्रदाता के हिसाब से AI इनपुट और आउटपुट टोकन",
          input: "इनपुट टोकन",
          output: "आउटपुट टोकन",
          description: (rows: string) =>
            `प्रदाता के हिसाब से इनपुट और आउटपुट टोकन: ${rows}`,
        },
      },

      table: {
        provider: "प्रदाता",
        model: "मॉडल",
        jobs: "जॉब",
        spend: "खर्च",
        inputTokens: "इनपुट टोकन",
        outputTokens: "आउटपुट टोकन",
        perThousandInput: "प्रति 1k इनपुट",
        perThousandOutput: "प्रति 1k आउटपुट",
      },
    },

    operatorSettings: {
      title: "सेटिंग्स",
      description:
        "ऑपरेटर कंसोल की प्रभावी कॉन्फ़िगरेशन, और हर मान कहाँ से आया।",
      permissionDeniedTitle: "अनुमति नहीं है",
      permissionDeniedBody: "आपके पास सेटिंग्स देखने की अनुमति नहीं है।",
      retry: "फिर कोशिश करें",
      sections: {
        ai: "एआई और एलएलएम",
        notifications: "सूचनाएं",
        featureFlags: "फीचर फ्लैग्स",
        users: "उपयोगकर्ता",
        cache: "कैश और रेडिस",
        scaling: "स्केलिंग और परफॉरमेंस",
        observabilityTuning: "ऑब्जर्वेबिलिटी ट्यूनिंग",
      },
      ai: {
        description:
          "AI के लिए लागू प्रभावी मान, उनका स्रोत और रीस्टार्ट की ज़रूरत। बजट, थ्रेशोल्ड, टाइमआउट और फ़ॉलबैक स्विच संपादित किए जा सकते हैं।",
        emptyTitle: "कोई AI सेटिंग नहीं",
        emptyBody: "सेटिंग्स रजिस्ट्री ने कोई AI सेटिंग नहीं लौटाई।",
        error: "प्रभावी AI सेटिंग्स लोड नहीं हो सकीं।",
        errorExpected: "API ने सेटिंग्स अनुरोध अस्वीकार कर दिया।",
        takeaway: (count: number) => `${count} प्रभावी सेटिंग्स`,
        key: "सेटिंग",
        value: "प्रभावी मान",
        source: "स्रोत",
        notReturned: "नहीं दिखाया गया",
        emptyList: "कोई नहीं",
        yes: "हाँ",
        no: "नहीं",
        restartRequired: "रीस्टार्ट ज़रूरी",
        actions: "कार्रवाई",
        readOnly: "केवल पढ़ने योग्य",
        save: "सहेजें",
        saving: "सहेजा जा रहा है...",
        saved: "सहेजा गया",
        saveChanges: "बदलाव सहेजें",
        savingChanges: "सहेजा जा रहा है…",
        savedChanges: "सहेजा गया",
        validationRequired: "एक मान दर्ज करें।",
        validationNumber: "सही संख्या दर्ज करें।",
        saveError:
          "यह सेटिंग सहेजी नहीं जा सकी। कनेक्शन जाँचें और फिर कोशिश करें।",
        saveErrorExpected: "API ने यह मान अस्वीकार कर दिया।",
        historyTitle: "सेटिंग इतिहास",
        historyDescription: "AI सेटिंग का हर बदलाव, नया पहले।",
        historyEmpty: "अभी कोई AI सेटिंग बदलाव नहीं।",
        historyError: "सेटिंग इतिहास लोड नहीं हो सका।",
        historyErrorExpected: "API ने इतिहास अनुरोध अस्वीकार कर दिया।",
        historyRetry: "इतिहास फिर लोड करें",
        historyVersion: "संस्करण",
        historyChangedBy: "किसने बदला",
        historyChangedAt: "कब बदला",
        historyUnknownActor: "सिस्टम",
        traceLabel: "ट्रेस",
        noTrace: "कोई ट्रेस आईडी नहीं: अनुरोध API तक नहीं पहुँचा।",
        sources: {
          database: "डेटाबेस ओवरराइड",
          environment: "एनवायरनमेंट",
          default: "डिफ़ॉल्ट",
        },
        provider: "AI प्रदाता",
        model: "चैट मॉडल",
        asrModel: "ASR मॉडल",
        fallbackProvider: "फ़ॉलबैक प्रदाता",
        fallbackModel: "फ़ॉलबैक मॉडल",
        pricingTable: "मूल्य सारणी",
        baseUrl: "बेस URL (स्वतः-व्युत्पन्न)",
        customModel: "कस्टम मॉडल नाम …",
        customModelOption: "कस्टम मॉडल नाम (नीचे दर्ज करें)",
        customModelMarked: "(कस्टम)",
        usdPer1M: "USD प्रति 1M टोकन",
        usdInput: "इनपुट",
        usdOutput: "आउटपुट",
        pricingPlaceholder: "model:price_in:price_out, एक पंक्ति में एक",
        pricingHint:
          "क़ीमतें प्रति टोकल पैसे में संग्रहीत की जाती हैं। पूर्वावलोकन ₹88.5/USD पर USD प्रति 1M टोकन दिखाता है।",
        apiKeyStatus: "API कुंजी स्थिति",
        apiKeyLabel: "एपीआई कुंजी",
        apiKeyPlaceholder: "एपीआई कुंजी दर्ज करें …",
        keyConfigured: "कॉन्फ़िगर किया गया",
        keyMissing: "कॉन्फ़िगर नहीं",
        keyFromEnv: "पर्यावरण से",
        keyFromDashboard: "डैशबोर्ड से",
        validationCustomPrice:
          "कस्टम मॉडल को सहेजने से पहले एक मूल्य-सारणी प्रविष्टि चाहिए।",
        catalogError: "प्रदाता कैटलॉग लोड नहीं हो सका।",
        catalogEmpty: "कैटलॉग में कोई AI प्रदाता नहीं।",
        bandRefreshed: "रिफ्रेश किया गया",
        bandPricingEntries: (count: number) => `${count} मूल्य प्रविष्टियां`,
      },
      labels: SETTING_LABELS_HI,
      settingLabels: SETTING_LABELS_HI,
      settingsLabels: SETTING_LABELS_HI,
      keyLabels: SETTING_LABELS_HI,
      displayLabels: SETTING_LABELS_HI,
      settingDisplayLabels: SETTING_LABELS_HI,
      notifications: {
        description: "अलर्ट के लिए रूटिंग, प्राप्तकर्ता और डिलीवरी चैनल।",
        body: "कॉन्फ़िगर करें कि अलर्ट कैसे रूट होते हैं, कौन उन्हें प्राप्त करता है, और कौन से चैनल सक्षम हैं।",
        routing: {
          title: "रूटिंग मैट्रिक्स",
          description:
            "हर अलर्ट प्रकार के लिए चुनें कि कौन से चैनल इसे प्राप्त करें। एक से अधिक चैनल चुने जा सकते हैं।",
          alertKind: "अलर्ट प्रकार",
          channels: "चैनल",
          none: "कोई नहीं",
          slack: "स्लैक",
          email: "ईमेल",
          selectChannels: "चैनल चुनें",
        },
        recipients: {
          title: "ईमेल प्राप्तकर्ता",
          description:
            "कॉमा से अलग किए गए ईमेल पते जो अलर्ट सूचनाएँ प्राप्त करते हैं।",
          placeholder: "ops@example.com, oncall@example.com",
          save: "प्राप्तकर्ता सहेजें",
          saving: "सहेजा जा रहा है...",
          saved: "प्राप्तकर्ता सहेजे गए",
          saveError: "प्राप्तकर्ता सहेजे नहीं जा सके",
        },
        channels: {
          title: "डिलीवरी चैनल",
          description:
            "हर डिलीवरी चैनल को सक्षम या अक्षम करें। अक्षम चैनल कोई अलर्ट प्राप्त नहीं करेंगे।",
          slack: {
            label: "स्लैक",
            enabled: "सक्षम",
            disabled: "अक्षम",
            notConfigured:
              "कॉन्फ़िगर नहीं किया गया (SLACK_WEBHOOK_URL सेट करें)",
            testSend: "टेस्ट भेजें",
            testing: "भेजा जा रहा है...",
            testSuccess: "टेस्ट सफलतापूर्वक भेजा गया",
            testFailed: "टेस्ट विफल: {error}",
          },
          email: {
            label: "ईमेल",
            enabled: "सक्षम",
            disabled: "अक्षम",
            notConfigured:
              "कॉन्फ़िगर नहीं किया गया (SMTP क्रेडेंशियल सेट करें)",
            testSend: "टेस्ट भेजें",
            testing: "भेजा जा रहा है...",
            testSuccess: "टेस्ट सफलतापूर्वक भेजा गया",
            testFailed: "टेस्ट विफल: {error}",
          },
        },
        recentDeliveries: {
          title: "हाल के डिलीवरी प्रयास",
          description:
            "हाल के अलर्ट डिलीवरी प्रयास। विफल डिलीवरी को फिर से भेजा जा सकता है।",
          empty: "अभी तक कोई डिलीवरी प्रयास नहीं",
          columns: {
            id: "आईडी",
            alertKind: "अलर्ट प्रकार",
            channel: "चैनल",
            status: "स्थिति",
            attempts: "प्रयास",
            lastAttempt: "अंतिम प्रयास",
            deliveredAt: "डिलीवर किया गया",
            actions: "कार्रवाई",
          },
          status: {
            pending: "लंबित",
            inProgress: "प्रगति में",
            delivered: "डिलीवर किया गया",
            failed: "विफल",
            deadLetter: "डेड लेटर",
          },
          redeliver: "फिर से भेजें",
          redelivering: "फिर से भेजा जा रहा है...",
          redeliverSuccess: "डिलीवरी रीट्राई के लिए कतारबद्ध",
          redeliverFailed: "रीट्राई के लिए कतारबद्ध नहीं किया जा सका",
        },
        error: "सूचना सेटिंग्स लोड नहीं हो सकीं",
        errorExpected: "API ने अनुरोध अस्वीकार कर दिया",
        saveError: "यह सेटिंग सहेजी नहीं जा सकी",
        retry: "फिर कोशिश करें",
      },
      featureFlags: {
        description: "रनटाइम स्विच और बूट-टाइम गेट।",
        body: "रनटाइम फ़्लैग तुरंत प्रभावी होते हैं। रीस्टार्ट-ज़रूरी फ़्लैग बदलने के लिए सेवा रीस्टार्ट चाहिए।",
        title: "फ़ीचर फ़्लैग",
        flagKey: "फ़्लैग कुंजी",
        enabled: "सक्षम",
        type: "प्रकार",
        descriptionLabel: "विवरण",
        lastUpdated: "अंतिम अपडेट",
        runtime: "रनटाइम",
        restartRequired: "रीस्टार्ट ज़रूरी",
        actions: "कार्रवाई",
        readOnly: "केवल पढ़ने योग्य",
        save: "सहेजें",
        saving: "सहेजा जा रहा है...",
        saved: "सहेजा गया",
        restartExplanation:
          "इस फ़्लैग को बदलने के लिए सेवा रीस्टार्ट चाहिए। कॉन्फ़िगरेशन संपादित करें और सेवा रीस्टार्ट करें।",
        toggleOn: "चालू",
        toggleOff: "बंद",
        historyTitle: "फ़्लैग इतिहास",
        historyDescription: "हर फ़ीचर फ़्लैग बदलाव, नया पहले।",
        historyEmpty: "अभी कोई फ़ीचर फ़्लैग बदलाव नहीं।",
        historyError: "फ़्लैग इतिहास लोड नहीं हो सका।",
        historyErrorExpected: "API ने इतिहास अनुरोध अस्वीकार कर दिया।",
        historyRetry: "इतिहास फिर लोड करें",
        historyVersion: "संस्करण",
        historyChangedBy: "किसने बदला",
        historyChangedAt: "कब बदला",
        historyUnknownActor: "सिस्टम",
        editError:
          "यह फ़्लैग सहेजा नहीं जा सका। कनेक्शन जाँचें और फिर कोशिश करें।",
        editErrorExpected: "API ने यह बदलाव अस्वीकार कर दिया।",
      },
      users: {
        description: "ऑपरेटर खाते, टियर और एक्सेस स्थिति।",
        body: "ऑपरेटर खातों को प्रबंधित करें, नए ऑपरेटर आमंत्रित करें, और टियर या एक्सेस स्थिति बदलें।",
        emptyTitle: "कोई ऑपरेटर नहीं",
        emptyBody: "अभी तक किसी ऑपरेटर को आमंत्रित नहीं किया गया है।",
        operatorCount: (n: number) => `${n} ${n === 1 ? "ऑपरेटर" : "ऑपरेटर"}`,
        columns: {
          phone: "फ़ोन",
          tier: "टियर",
          active: "सक्रिय",
          mfa: "MFA",
          created: "जुड़े",
          actions: "कार्रवाई",
        },
        tierAdmin: "एडमिन",
        tierOperator: "ऑपरेटर",
        active: "सक्रिय",
        inactive: "निष्क्रिय",
        mfaEnabled: "सक्षम",
        mfaDisabled: "अक्षम",
        inviteButton: "ऑपरेटर आमंत्रित करें",
        inviteTitle: "नया ऑपरेटर आमंत्रित करें",
        invitePhoneLabel: "फ़ोन नंबर",
        inviteTierLabel: "टियर",
        saveTier: "टियर सहेजें",
        saveActive: "स्थिति सहेजें",
        cancel: "रद्द करें",
        save: "सहेजें",
        saving: "सहेजा जा रहा है...",
        saved: "सहेजा गया",
        inviteError:
          "ऑपरेटर आमंत्रित नहीं किया जा सका। कनेक्शन जाँचें और फिर कोशिश करें।",
        inviteErrorExpected: "API ने यह आमंत्रण अस्वीकार कर दिया।",
        editError:
          "यह बदलाव सहेजा नहीं जा सका। कनेक्शन जाँचें और फिर कोशिश करें।",
        editErrorExpected: "API ने यह बदलाव अस्वीकार कर दिया।",
        historyEvent: "घटना",
        historyTitle: "ऑपरेटर इतिहास",
        historyDescription: "टियर, सक्रिय और आमंत्रण बदलाव ऑडिट लेजर में दर्ज।",
        historyEmpty: "अभी तक कोई ऑपरेटर बदलाव दर्ज नहीं।",
        historyError: "ऑपरेटर इतिहास लोड नहीं हो सका।",
        historyErrorExpected: "API ने इतिहास अनुरोध अस्वीकार कर दिया।",
        historyRetry: "पुनः प्रयास",
        historyVersion: "संस्करण",
        historyChangedBy: "बदला",
        historyChangedAt: "बदला गया",
        historyUnknownActor: "अज्ञात",
      },
    },
    operatorProfile: {
      title: "ऑपरेटर प्रोफ़ाइल",
      description: "आपकी पहचान, खाता और सुरक्षा सेटिंग्स",
      identityHeading: "पहचान",
      accountHeading: "खाता",
      securityHeading: "सुरक्षा",
      nameLabel: "नाम",
      namePlaceholder: "आपका नाम",
      tierLabel: "टियर",
      mfaLabel: "MFA",
      mfaEnabled: "सक्षम",
      mfaDisabled: "अक्षम",
      mfaManage: "MFA प्रबंधित करें",
      phoneLabel: "फ़ोन",
      createdLabel: "बनाया गया",
      photoHeading: "प्रोफ़ाइल फ़ोटो",
      photoHelp: "JPG, PNG या WebP। आपकी फ़ोटो इस पेज तक निजी रहती है।",
      photoUpload: "फ़ोटो अपलोड करें",
      photoReplace: "फ़ोटो बदलें",
      photoRemove: "फ़ोटो हटाएँ",
      photoFailed: "फ़ोटो अपडेट नहीं हो सका।",
      save: "सहेजें",
      saved: "सहेजा गया",
      saveFailed: "सहेजा नहीं जा सका। फिर कोशिश करें।",
      loadFailed: "आपका प्रोफ़ाइल लोड नहीं हो सका।",
      sections: "खंड",
      tierAdmin: "एडमिन",
      tierOperator: "ऑपरेटर",
    },
  },
};

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  FileCheck2,
  FileText,
  Flag,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  Rocket,
  ShieldCheck,
  Sparkles,
  Store,
  X,
} from "lucide-react";

import { useJumuiyaApi } from "@/services/jumuiyaApi.jsx";
import { BIASHARA_TEMPLATE_OPTIONS } from "./businessTemplateRegistry.js";

const BUSINESS_CATEGORIES = [
  "Retail",
  "Wholesale",
  "Food & Beverage",
  "Agriculture",
  "Fashion",
  "Electronics",
  "Beauty & Personal Care",
  "Professional Services",
  "Construction",
  "Transport & Logistics",
  "Education",
  "Health",
  "Other",
];

const BUSINESS_TYPES = [
  "Sole Proprietorship",
  "Partnership",
  "Limited Company",
  "Cooperative",
  "Family Business",
  "Other",
];

const INDUSTRY_TEMPLATES = BIASHARA_TEMPLATE_OPTIONS.map((option) => ({
  ...option,
  label: option.value === "school" ? "School business (Biashara workspace)" : option.label,
}));

const BUSINESS_SCALES = [
  { value: "micro", label: "Micro / Jua Kali — solo or family-run" },
  { value: "small", label: "Small biashara — small team" },
  { value: "growing", label: "Growing company — multiple staff" },
  { value: "enterprise", label: "Enterprise / factory" },
];

function BrandMark() {
  return (
    <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-[15px] border border-sky-300/60 bg-gradient-to-br from-[#0d2f73] via-[#061a46] to-[#05102c] shadow-[0_0_22px_rgba(30,122,255,.28)]">
      <svg viewBox="0 0 64 64" className="h-[51px] w-[51px]" aria-hidden="true">
        <defs>
          <linearGradient id="rc-mark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8bd9ff" />
            <stop offset=".48" stopColor="#3b83ff" />
            <stop offset="1" stopColor="#f5c65b" />
          </linearGradient>
        </defs>
        <path d="M11 8h30c8 0 13 5 13 13 0 7-4 11-10 13l10 14h-12L31 34H22v14H11V8Zm11 10v7h18c2 0 3-1 3-3s-1-4-4-4H22Z" fill="none" stroke="url(#rc-mark)" strokeWidth="5" strokeLinejoin="round" />
        <path d="m24 38 23 19" stroke="#e9bd56" strokeWidth="4.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function RegisteredIllustration() {
  return (
    <div className="relative flex h-[116px] w-[116px] shrink-0 items-center justify-center overflow-hidden rounded-[25px] border border-sky-200/50 bg-gradient-to-br from-[#1b67d5] via-[#15479d] to-[#101b55] shadow-[0_0_23px_rgba(45,135,255,.33)]">
      <div className="absolute -right-5 -top-5 h-20 w-20 rounded-full bg-sky-300/20 blur-2xl" />
      <svg viewBox="0 0 120 120" className="relative h-[104px] w-[104px]" aria-hidden="true">
        <path d="M28 15h43l24 23v59H28a7 7 0 0 1-7-7V22a7 7 0 0 1 7-7Z" fill="#f5f2e9" stroke="#b8d5ff" strokeWidth="2" />
        <path d="M71 15v20a4 4 0 0 0 4 4h20" fill="#e4e9f4" stroke="#b8d5ff" strokeWidth="2" />
        <path d="M37 30h24M37 40h43M37 51h36" stroke="#6b789a" strokeWidth="3" strokeLinecap="round" />
        <path d="M38 70h12l6-10 8 17 7-11h13" fill="none" stroke="#2563b8" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M39 85h34" stroke="#c0cadc" strokeWidth="3" strokeLinecap="round" />
        <circle cx="86" cy="83" r="19" fill="#e7a93f" stroke="#ffd982" strokeWidth="3" />
        <circle cx="86" cy="83" r="12" fill="#f8d27d" stroke="#b97726" strokeWidth="2" />
        <path d="m75 97 1 15 10-7 10 7 1-16" fill="#e6a43c" stroke="#bd782d" strokeWidth="1.5" />
        <path d="m80 83 4 4 8-9" fill="none" stroke="#fff2c9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function NewBusinessIllustration() {
  return (
    <div className="relative flex h-[116px] w-[116px] shrink-0 items-center justify-center overflow-hidden rounded-[25px] border border-fuchsia-200/50 bg-gradient-to-br from-[#743be5] via-[#5523a8] to-[#25175c] shadow-[0_0_25px_rgba(157,72,255,.3)]">
      <div className="absolute -bottom-4 -left-3 h-20 w-20 rounded-full bg-amber-300/30 blur-2xl" />
      <svg viewBox="0 0 120 120" className="relative h-[104px] w-[104px]" aria-hidden="true">
        <path d="M17 55 60 35l43 20v7H17Z" fill="#f8c65d" stroke="#ffdf91" strokeWidth="2" />
        <path d="M22 61h76v39H22z" fill="#fff0ce" stroke="#9b6acb" strokeWidth="2" />
        <path d="M17 55h86v9H17z" fill="#b76be9" stroke="#f5c7ff" strokeWidth="2" />
        <path d="M25 55v9M38 55v9M51 55v9M64 55v9M77 55v9M90 55v9" stroke="#f8e6ff" strokeWidth="2" />
        <path d="M51 76h18v24H51z" fill="#9d72d5" stroke="#6e4aa7" strokeWidth="2" />
        <path d="M29 75h13v12H29zM78 75h13v12H78z" fill="#9ed9ff" stroke="#8b69bb" strokeWidth="2" />
        <path d="M84 22 99 10l-1 17-9 7-8-2Z" fill="#f6f7ff" stroke="#d3c9ff" strokeWidth="2" />
        <path d="m82 30-8 8M96 28l7 5" stroke="#ffd166" strokeWidth="2" strokeLinecap="round" />
        <path d="m88 37-4 10 11-6" fill="#f7a640" />
        <path d="M25 100h72" stroke="#ffd680" strokeWidth="3" strokeLinecap="round" />
        <path d="m13 30 3 5 5 2-5 3-3 5-2-5-5-3 5-2ZM64 15l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" fill="#ffe28b" />
      </svg>
    </div>
  );
}

function GrowthIllustration() {
  return (
    <svg viewBox="0 0 260 92" className="h-[78px] w-full max-w-[260px]" role="img" aria-label="A small market stall growing into a modern company">
      <path d="M8 65 C65 7 112 80 158 32 S225 21 247 7" fill="none" stroke="#d7bb6b" strokeWidth="1.4" strokeDasharray="3 4" opacity=".8" />
      <g transform="translate(3 34)">
        <path d="M2 22h49v27H2z" fill="#6a4222" stroke="#ddb77a" strokeWidth="1" />
        <path d="M-1 18 6 5h42l7 13Z" fill="#efb94f" stroke="#ffe3a2" strokeWidth="1" />
        <path d="M8 18v-8h8v8m2 0v-8h8v8m2 0v-8h8v8m2 0v-8h8v8" fill="none" stroke="#f8e7bd" strokeWidth="2" />
        <path d="M7 24h39v10H7z" fill="#8cc66d" />
        <circle cx="13" cy="27" r="4" fill="#e75245" /><circle cx="24" cy="28" r="4" fill="#efbf43" /><circle cx="36" cy="27" r="4" fill="#72bd58" />
        <path d="M5 49h44" stroke="#eacb8a" strokeWidth="2" />
      </g>
      <g transform="translate(92 24)">
        <path d="M4 32h43v30H4z" fill="#ad8057" stroke="#ecd2a4" strokeWidth="1.2" />
        <path d="M-1 33 25 8l27 25Z" fill="#d29c5f" stroke="#f5d49a" strokeWidth="1.2" />
        <path d="M13 42h11v20H13zM30 41h10v10H30z" fill="#7fc1e7" stroke="#f5e3c1" strokeWidth="1" />
      </g>
      <g transform="translate(172 5)">
        <path d="M5 76V18L34 2l32 16v58Z" fill="#1b4e7c" stroke="#8bd2ff" strokeWidth="1.4" />
        <path d="M34 2v74M5 18h61M14 28h12v10H14zm27 0h13v10H41zM14 46h12v10H14zm27 0h13v10H41z" fill="none" stroke="#a6dfff" strokeWidth="2" />
        <path d="M28 76V61h14v15" fill="#d8b56d" />
      </g>
      <path d="m241 5 4 6 7-1-5 5 2 7-6-4-6 4 2-7-5-5 7 1Z" fill="#f6d37d" />
    </svg>
  );
}

function StepProgress({ step }) {
  return (
    <div className="mt-7 flex items-center gap-5">
      <div className="min-w-0 flex-1">
        <p className="mb-3 text-[12px] font-bold uppercase tracking-[.22em] text-[#8097cf]">Step {step} of 3</p>
        <div className="flex gap-1.5" aria-label={"Step " + step + " of 3"}>
          {[1, 2, 3].map((item) => (
            <span
              key={item}
              className={"h-[9px] flex-1 -skew-x-[24deg] rounded-full border " + (item <= step
                ? "border-[#8ebaff] bg-gradient-to-r from-[#f0c15f] via-[#4b9fff] to-[#2478df] shadow-[0_0_12px_rgba(71,150,255,.38)]"
                : "border-[#173d81] bg-[#06163d]/70")}
            />
          ))}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-serif text-[23px] italic leading-none text-[#edc66f]">Karibu</p>
        <p className="mt-2 text-[12px] text-[#91a5d3]">Let’s get you set up</p>
      </div>
    </div>
  );
}

function FormField({ label, value, onChange, placeholder, type = "text", required = false, icon: Icon }) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-[12px] font-semibold text-[#cbd7f5]">
        {label}{required ? <span className="ml-1 text-[#f2c96b]">*</span> : null}
      </span>
      <span className="relative block">
        {Icon ? <Icon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8299cc]" /> : null}
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          maxLength={type === "email" ? 160 : 200}
          required={required}
          className={"h-[48px] w-full rounded-[13px] border border-[#244579] bg-[#07183d]/90 px-4 text-[14px] text-white outline-none transition placeholder:text-[#667da9] focus:border-[#5cafff] focus:ring-2 focus:ring-[#2389ff]/20 " + (Icon ? "pl-10" : "")}
        />
      </span>
    </label>
  );
}

function SelectField({ label, value, onChange, options, placeholder, required = false }) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-[12px] font-semibold text-[#cbd7f5]">
        {label}{required ? <span className="ml-1 text-[#f2c96b]">*</span> : null}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        className="h-[48px] w-full rounded-[13px] border border-[#244579] bg-[#07183d] px-4 text-[14px] text-white outline-none transition focus:border-[#5cafff] focus:ring-2 focus:ring-[#2389ff]/20"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => {
          const optionValue = typeof option === "string" ? option : option.value;
          const optionLabel = typeof option === "string" ? option : option.label;
          return <option key={optionValue} value={optionValue}>{optionLabel}</option>;
        })}
      </select>
    </label>
  );
}

function ReviewRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/[.08] py-3 last:border-b-0">
      <span className="shrink-0 text-[12px] text-[#8ea4d2]">{label}</span>
      <span className="min-w-0 break-words text-right text-[13px] font-semibold text-[#eef3ff]">{value || "Not provided"}</span>
    </div>
  );
}

export default function BiasharaBusinessOnboarding({
  onCreated,
  initialBusiness = null,
  resubmitting = false,
}) {
  const { createBiasharaBusiness } = useJumuiyaApi();
  const [pathway, setPathway] = useState(() => initialBusiness?.registration_status || "establishing");
  const [step, setStep] = useState(() => (resubmitting ? 2 : 1));
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState(() => ({
    name: initialBusiness?.name || initialBusiness?.business_name || "",
    category: initialBusiness?.category || "",
    industry_template: initialBusiness?.industry_template || "general",
    business_scale: initialBusiness?.business_scale || "micro",
    business_type: initialBusiness?.business_type || "",
    registration_document_type: initialBusiness?.registration_document_type || "brn",
    registration_number: initialBusiness?.registration_number || "",
    phone: initialBusiness?.phone || "",
    email: initialBusiness?.email || "",
    county: initialBusiness?.county || "",
    location: initialBusiness?.location || initialBusiness?.address || "",
    description: initialBusiness?.description || "",
  }));

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setSuccess("");
  };

  const isValid = useMemo(() => {
    const hasCoreDetails = Boolean(
      form.name.trim() &&
      form.category.trim() &&
      form.phone.trim() &&
      form.county.trim() &&
      form.location.trim()
    );
    const hasValidEmail = !form.email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
    const hasRegistrationReference = pathway !== "registered" || (
      ["brn", "certificate_of_incorporation"].includes(form.registration_document_type) &&
      form.registration_number.trim().length >= 3
    );
    return hasCoreDetails && hasValidEmail && hasRegistrationReference;
  }, [form, pathway]);

  const choosePathway = (value) => {
    setPathway(value);
    setError("");
    setSuccess("");
    setStep(2);
  };

  const continueToReview = () => {
    if (!isValid) {
      setError(pathway === "registered" && !form.registration_number.trim()
        ? "Add the registration reference shown on your BRN or certificate."
        : "Complete the required business details before continuing.");
      return;
    }
    setError("");
    setStep(3);
  };

  const handleSubmit = async () => {
    if (!isValid || loading) {
      setError("Please complete the required information before submitting.");
      setStep(2);
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const business = await createBiasharaBusiness({
        name: form.name.trim(),
        category: form.category.trim(),
        industry_template: form.industry_template,
        business_scale: form.business_scale,
        workspace_mode: form.industry_template === "factory" || ["growing", "enterprise"].includes(form.business_scale)
          ? "advanced"
          : "simple",
        business_type: form.business_type.trim(),
        registration_status: pathway,
        registration_document_type: pathway === "registered" ? form.registration_document_type : "",
        registration_number: pathway === "registered" ? form.registration_number.trim() : "",
        phone: form.phone.trim(),
        email: form.email.trim(),
        county: form.county.trim(),
        location: form.location.trim(),
        description: form.description.trim(),
        currency: "KES",
        logo_url: "",
        payment_methods: ["cash", "mpesa"],
        opening_hours: {},
      });

      setSuccess("Your business application has been submitted for verification.");
      if (onCreated) {
        onCreated(business);
      }
    } catch (err) {
      setError(err?.message || "Unable to submit your business application. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const registrationLabel = form.registration_document_type === "certificate_of_incorporation"
    ? "Certificate of Incorporation"
    : "Business Registration Number (BRN)";

  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-[#020a25] text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-28 -top-36 h-[420px] w-[420px] rounded-full border border-[#17417c]/20" />
        <div className="absolute -right-32 top-[22%] h-[440px] w-[440px] rounded-full border border-[#1d4a88]/20" />
        <div className="absolute right-[8%] top-[21%] h-[130px] w-[130px] rounded-full bg-[#2666cf]/10 blur-3xl" />
        <div className="absolute bottom-[17%] left-[5%] h-[160px] w-[160px] rounded-full bg-[#4924a7]/10 blur-3xl" />
        <div className="absolute right-0 top-[15%] h-[280px] w-[140px] opacity-[.12]" style={{ backgroundImage: "radial-gradient(#6e8dcc 1px, transparent 1px)", backgroundSize: "12px 12px" }} />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[760px] px-4 pb-[calc(26px+env(safe-area-inset-bottom))] pt-6 sm:px-7 sm:pt-8">
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark />
            <div className="min-w-0">
              <p className="truncate text-[25px] font-black leading-none tracking-[-.04em] text-[#f6f8ff] sm:text-[29px]">
                Revela<span className="text-[#e9bd5f]">Code</span>
              </p>
              <p className="mt-1 text-[12px] font-medium tracking-wide text-[#8197c7] sm:text-[13px]">Jumuiya Biashara</p>
              <span className="mt-1 block h-[2px] w-[92px] -skew-x-[28deg] bg-gradient-to-r from-[#d6a94f] to-transparent" />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Biashara onboarding help"
              className="flex h-[43px] w-[43px] items-center justify-center rounded-full border border-[#526b9a] bg-[#071536]/75 text-[#dce7ff] transition hover:border-[#8bbfff] hover:bg-[#102653]"
            >
              <CircleHelp size={22} />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setLanguageMenuOpen((value) => !value)}
                aria-expanded={languageMenuOpen}
                className="flex h-[43px] items-center gap-2 rounded-full border border-[#354f7d] bg-[#071536]/75 px-3 text-[13px] font-semibold text-[#e6edff] transition hover:border-[#7e9bcf]"
              >
                <span aria-hidden="true">🇰🇪</span><span>EN</span><ChevronDown size={14} />
              </button>
              {languageMenuOpen ? (
                <div className="absolute right-0 top-[50px] z-30 w-[210px] rounded-2xl border border-[#35527f] bg-[#08183a] p-3 shadow-2xl">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#718ab9]">Language</p>
                  <div className="mt-2 flex items-center justify-between rounded-xl bg-[#122b58] px-3 py-2.5 text-sm text-white">
                    <span>🇰🇪 English</span><Check size={16} className="text-[#e8c56e]" />
                  </div>
                  <p className="mt-2 text-[11px] leading-4 text-[#8da2cd]">More language options will be added here.</p>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <StepProgress step={step} />

        {step === 1 ? (
          <>
            <section className="mt-9">
              <h1 className="text-[46px] font-black leading-[1.02] tracking-[-.055em] text-[#f7f8ff] sm:text-[58px]">Welcome</h1>
              <p className="mt-1 text-[30px] font-extrabold leading-tight tracking-[-.035em] text-[#9db6ee] sm:text-[36px]">
                <span className="text-[#89a7e8]">Jumuiya</span> <span className="text-[#e8c46e]">Biashara</span>
              </p>
              <p className="mt-4 max-w-[550px] text-[16px] leading-[1.55] text-[#d1daf0] sm:text-[18px]">
                Tell us how you’d like to <strong className="font-bold text-white">register</strong> your business to continue.
              </p>
            </section>

            <section className="mt-7 space-y-4" aria-label="Choose your business registration pathway">
              <button
                type="button"
                onClick={() => choosePathway("registered")}
                className="group relative flex min-h-[184px] w-full items-center gap-4 overflow-hidden rounded-[23px] border border-[#3b83e2]/75 bg-gradient-to-br from-[#0b1b49]/95 via-[#081536]/95 to-[#07122f] p-4 text-left shadow-[0_10px_30px_rgba(0,46,132,.19)] transition duration-200 hover:border-[#75b8ff] hover:shadow-[0_0_28px_rgba(40,131,255,.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#64adff] sm:min-h-[202px] sm:gap-6 sm:p-6"
              >
                <div aria-hidden="true" className="pointer-events-none absolute -right-2 top-0 h-full w-[34%] opacity-[.12]">
                  <Building2 className="absolute right-8 top-7 h-28 w-28 text-[#6fa7ff]" strokeWidth={0.8} />
                  <FileText className="absolute bottom-7 right-14 h-16 w-16 text-[#6fa7ff]" strokeWidth={0.8} />
                </div>
                <RegisteredIllustration />
                <div className="relative min-w-0 flex-1 pb-1 pr-1">
                  <h2 className="max-w-[330px] text-[20px] font-extrabold leading-[1.16] tracking-[-.025em] text-white sm:text-[25px]">
                    I Have a<br className="hidden sm:block" /> Registered Business
                  </h2>
                  <p className="mt-2 max-w-[340px] text-[13px] leading-[1.5] text-[#a9badc] sm:text-[15px]">
                    I have a BRN / Certificate of Incorporation and want to onboard my existing business.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#2b4c88]/70 bg-[#102653]/80 px-2.5 py-1.5 text-[11px] font-medium text-[#b8caf0] sm:text-[12px]"><FileText size={14} /> BRN</span>
                    <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#2b4c88]/70 bg-[#102653]/80 px-2.5 py-1.5 text-[11px] font-medium text-[#b8caf0] sm:text-[12px]"><Building2 size={14} /> Certificate</span>
                  </div>
                </div>
                <span className="relative flex h-[54px] w-[54px] shrink-0 items-center justify-center self-end rounded-full border border-[#3187ed] bg-gradient-to-br from-[#1552a4] to-[#08275d] text-white shadow-[0_0_18px_rgba(32,126,255,.25)] transition group-hover:translate-x-1">
                  <ArrowRight size={27} />
                </span>
              </button>

              <button
                type="button"
                onClick={() => choosePathway("establishing")}
                className="group relative flex min-h-[184px] w-full items-center gap-4 overflow-hidden rounded-[23px] border border-[#9562d8]/75 bg-gradient-to-br from-[#23104e]/95 via-[#1a1044]/95 to-[#10123b] p-4 text-left shadow-[0_10px_30px_rgba(87,29,150,.18)] transition duration-200 hover:border-[#d2a0ff] hover:shadow-[0_0_30px_rgba(163,72,255,.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d2a0ff] sm:min-h-[202px] sm:gap-6 sm:p-6"
              >
                <div aria-hidden="true" className="pointer-events-none absolute -right-2 top-0 h-full w-[34%] opacity-[.22]">
                  <Rocket className="absolute right-8 top-7 h-8 w-8 -rotate-12 text-[#b88aff]" />
                  <svg viewBox="0 0 150 170" className="absolute -bottom-2 right-0 h-[145px] w-[130px]" fill="none">
                    <path d="M140 4C94 48 120 77 62 104S22 132 4 166" stroke="#9c70e9" strokeWidth="1.5" strokeDasharray="4 5" />
                    <path d="m131 7 12-4-4 13" stroke="#b994ff" strokeWidth="2" />
                  </svg>
                </div>
                <NewBusinessIllustration />
                <div className="relative min-w-0 flex-1 pb-1 pr-1">
                  <h2 className="max-w-[330px] text-[20px] font-extrabold leading-[1.16] tracking-[-.025em] text-white sm:text-[25px]">
                    I Am Establishing<br className="hidden sm:block" /> a New Business
                  </h2>
                  <p className="mt-2 max-w-[340px] text-[13px] leading-[1.5] text-[#b7afd9] sm:text-[15px]">
                    I am starting fresh and need help to set up my business the right way.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#6949a2]/70 bg-[#31195f]/75 px-2.5 py-1.5 text-[11px] font-medium text-[#e0d4ff] sm:text-[12px]"><Sparkles size={14} /> Guided setup</span>
                    <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#6949a2]/70 bg-[#31195f]/75 px-2.5 py-1.5 text-[11px] font-medium text-[#e0d4ff] sm:text-[12px]"><Flag size={14} /> New idea</span>
                  </div>
                </div>
                <span className="relative flex h-[54px] w-[54px] shrink-0 items-center justify-center self-end rounded-full border border-[#b15bdf] bg-gradient-to-br from-[#a846d6] to-[#51219d] text-white shadow-[0_0_18px_rgba(196,77,243,.25)] transition group-hover:translate-x-1">
                  <ArrowRight size={27} />
                </span>
              </button>
            </section>

            <section className="mt-7 flex items-center gap-3 overflow-hidden rounded-[20px] border border-[#736a71]/75 bg-gradient-to-r from-[#29212c] via-[#131e3c] to-[#0c1d44] px-3 py-3 shadow-[0_7px_25px_rgba(0,0,0,.22)] sm:gap-4 sm:px-5">
              <div className="min-w-0 flex-[1.05]">
                <GrowthIllustration />
                <div className="flex items-center justify-between gap-1 text-[9px] font-semibold text-[#e2e8f7] sm:text-[10px]">
                  <span>Mama Mboga</span><span>Local Shop</span><span>Company</span>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-serif text-[16px] italic leading-[1.25] text-[#e7d5a6] sm:text-[21px]">From <strong className="font-sans font-extrabold text-white">Mama Mboga</strong></p>
                <p className="mt-0.5 font-serif text-[16px] italic leading-[1.25] text-[#edc568] sm:text-[21px]">to <strong className="font-sans font-extrabold text-[#edc568]">Tycoon Company</strong></p>
                <span className="mt-2 block h-[2px] w-20 -skew-x-[28deg] bg-gradient-to-r from-[#e4bd60] to-transparent" />
                <p className="mt-2 text-[9px] leading-4 text-[#91a2c6] sm:text-[11px]">Every big business starts with a step.</p>
              </div>
            </section>

            <div className="mt-10 text-center">
              <p className="text-[10px] font-bold tracking-[.2em] text-[#8297c5] sm:text-[12px]">SECURE <span className="px-1.5 text-[#e9bf62]">•</span> FAST <span className="px-1.5 text-[#e9bf62]">•</span> TRUSTED BY BUSINESSES</p>
            </div>
            <div className="mt-7 flex items-center justify-center gap-2 border-t border-[#1d3158] pt-5 text-[12px] text-[#8fa3ce] sm:text-[14px]">
              <LockKeyhole size={15} className="text-[#dfb85e]" />
              <span>Your information is safe &amp; encrypted</span>
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <section className="mt-8">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  disabled={resubmitting}
                  className="mb-5 inline-flex items-center gap-2 text-[12px] font-semibold text-[#92b3ee] transition hover:text-white disabled:opacity-40"
                >
                  <ArrowLeft size={15} /> Back
                </button>
                <p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#8198cb]">
                  {pathway === "registered" ? "Existing business" : "New business"}
                </p>
                <h1 className="mt-2 text-[31px] font-black leading-tight tracking-[-.04em] text-white sm:text-[38px]">
                  {pathway === "registered" ? "Business registration" : "Let’s build your biashara"}
                </h1>
                <p className="mt-2 max-w-xl text-[14px] leading-6 text-[#aebdde]">
                  {pathway === "registered"
                    ? "Enter your registered business details and the reference from your official registration document."
                    : "Start with the essentials. We’ll create a workspace suited to the size and type of business you are building."}
                </p>
              </div>
              <span className="mt-1 hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#3d629b] bg-[#10295a] text-[#a8c9ff] sm:flex">
                {pathway === "registered" ? <BadgeCheck size={25} /> : <Rocket size={25} />}
              </span>
            </div>

            <div className="rounded-[22px] border border-[#233f70] bg-[#071633]/80 p-4 shadow-[0_15px_40px_rgba(0,0,0,.18)] sm:p-6">
              {pathway === "registered" ? (
                <div className="mb-6 rounded-[16px] border border-[#2b5e9b] bg-[#0c2450]/80 p-4">
                  <p className="text-[12px] font-bold text-[#e2edff]">Registration document</p>
                  <p className="mt-1 text-[11px] leading-5 text-[#8fa8d5]">Choose the document reference you will provide for the administrator’s verification.</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateField("registration_document_type", "brn")}
                      className={"flex min-h-[43px] items-center justify-center gap-2 rounded-xl border px-3 text-[12px] font-bold transition " + (form.registration_document_type === "brn" ? "border-[#6aaaff] bg-[#174782] text-white shadow-[0_0_16px_rgba(69,151,255,.15)]" : "border-[#294777] bg-[#081a3a] text-[#a3b6da]")}
                    >
                      <FileText size={15} /> BRN
                    </button>
                    <button
                      type="button"
                      onClick={() => updateField("registration_document_type", "certificate_of_incorporation")}
                      className={"flex min-h-[43px] items-center justify-center gap-2 rounded-xl border px-3 text-[12px] font-bold transition " + (form.registration_document_type === "certificate_of_incorporation" ? "border-[#6aaaff] bg-[#174782] text-white shadow-[0_0_16px_rgba(69,151,255,.15)]" : "border-[#294777] bg-[#081a3a] text-[#a3b6da]")}
                    >
                      <Building2 size={15} /> Certificate
                    </button>
                  </div>
                  <div className="mt-4">
                    <FormField
                      label={registrationLabel + " reference"}
                      value={form.registration_number}
                      onChange={(value) => updateField("registration_number", value)}
                      placeholder={form.registration_document_type === "brn" ? "Enter your business registration number" : "Enter your certificate number"}
                      required
                      icon={FileCheck2}
                    />
                  </div>
                  <p className="mt-2 text-[10px] leading-4 text-[#829bc6]">Have the original document available for the verification process. Do not enter your personal ID number here.</p>
                </div>
              ) : (
                <div className="mb-6 flex items-start gap-3 rounded-[16px] border border-[#6745a0] bg-[#24154a]/55 p-4">
                  <Sparkles size={19} className="mt-0.5 shrink-0 text-[#d7a6ff]" />
                  <p className="text-[12px] leading-5 text-[#d1c4ed]">No registration certificate yet? That’s okay. Choose the business type and operating setup that best describes what you are starting.</p>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Business name" value={form.name} onChange={(value) => updateField("name", value)} placeholder="e.g. Amina Fresh Market" required />
                <SelectField label="Business category" value={form.category} onChange={(value) => updateField("category", value)} options={BUSINESS_CATEGORIES} placeholder="Select a category" required />
                <SelectField label="Business type" value={form.business_type} onChange={(value) => updateField("business_type", value)} options={BUSINESS_TYPES} placeholder="Select business type" />
                <SelectField label="Industry template" value={form.industry_template} onChange={(value) => updateField("industry_template", value)} options={INDUSTRY_TEMPLATES} placeholder="Choose your industry" required />
                <SelectField label="Business size" value={form.business_scale} onChange={(value) => updateField("business_scale", value)} options={BUSINESS_SCALES} placeholder="Choose business size" required />
                <FormField label="Business phone" value={form.phone} onChange={(value) => updateField("phone", value)} placeholder="07XX XXX XXX" type="tel" required icon={Phone} />
                <FormField label="Business email" value={form.email} onChange={(value) => updateField("email", value)} placeholder="business@example.com" type="email" icon={Mail} />
                <FormField label="County" value={form.county} onChange={(value) => updateField("county", value)} placeholder="e.g. Mombasa" required icon={MapPin} />
                <FormField label="Business location" value={form.location} onChange={(value) => updateField("location", value)} placeholder="e.g. Nyali, Mwembe Tayari" required icon={MapPin} />
                <label className="block sm:col-span-2">
                  <span className="mb-2 block text-[12px] font-semibold text-[#cbd7f5]">What does your business do? <span className="text-[#8299cc]">(optional)</span></span>
                  <textarea
                    value={form.description}
                    onChange={(event) => updateField("description", event.target.value)}
                    rows={3}
                    maxLength={2000}
                    placeholder="Describe your products, services or business idea..."
                    className="w-full resize-y rounded-[13px] border border-[#244579] bg-[#07183d]/90 px-4 py-3 text-[14px] leading-6 text-white outline-none transition placeholder:text-[#667da9] focus:border-[#5cafff] focus:ring-2 focus:ring-[#2389ff]/20"
                  />
                  <span className="mt-1 block text-right text-[10px] text-[#6f87b4]">{form.description.length}/2000</span>
                </label>
              </div>
            </div>

            {error ? <div role="alert" className="mt-4 rounded-xl border border-red-400/40 bg-red-950/40 px-4 py-3 text-[12px] leading-5 text-red-200">{error}</div> : null}

            <button
              type="button"
              onClick={continueToReview}
              className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[15px] border border-[#3989e8] bg-gradient-to-r from-[#1554a6] to-[#12407f] px-5 text-[14px] font-extrabold text-white shadow-[0_9px_25px_rgba(19,87,172,.22)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#70b5ff]"
            >
              Review your details <ArrowRight size={18} />
            </button>
          </section>
        ) : null}

        {step === 3 ? (
          <section className="mt-8">
            <button type="button" onClick={() => setStep(2)} className="mb-5 inline-flex items-center gap-2 text-[12px] font-semibold text-[#92b3ee] transition hover:text-white">
              <ArrowLeft size={15} /> Back to details
            </button>
            <p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#8198cb]">Final step</p>
            <h1 className="mt-2 text-[32px] font-black leading-tight tracking-[-.04em] text-white sm:text-[39px]">Review and submit</h1>
            <p className="mt-2 text-[14px] leading-6 text-[#aebdde]">Check that your details are correct before sending your business application.</p>

            <div className="mt-6 rounded-[22px] border border-[#294778] bg-[#071633]/85 p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-3 border-b border-white/[.09] pb-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#3d629b] bg-[#10295a] text-[#a8c9ff]">
                  {pathway === "registered" ? <BadgeCheck size={22} /> : <Rocket size={22} />}
                </span>
                <div>
                  <p className="text-[14px] font-extrabold text-white">{pathway === "registered" ? "Registered business" : "New business setup"}</p>
                  <p className="mt-1 text-[11px] text-[#8ea4d1]">Your selected onboarding path</p>
                </div>
                <span className="ml-auto rounded-full border border-[#426b9f] bg-[#10294f] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#b9d6ff]">Review</span>
              </div>
              {pathway === "registered" ? (
                <>
                  <ReviewRow label="Document type" value={registrationLabel} />
                  <ReviewRow label="Registration reference" value={form.registration_number} />
                </>
              ) : null}
              <ReviewRow label="Business name" value={form.name} />
              <ReviewRow label="Category" value={form.category} />
              <ReviewRow label="Business type" value={form.business_type} />
              <ReviewRow label="Industry template" value={INDUSTRY_TEMPLATES.find((item) => item.value === form.industry_template)?.label || form.industry_template} />
              <ReviewRow label="Business size" value={BUSINESS_SCALES.find((item) => item.value === form.business_scale)?.label || form.business_scale} />
              <ReviewRow label="Phone" value={form.phone} />
              <ReviewRow label="Email" value={form.email} />
              <ReviewRow label="County" value={form.county} />
              <ReviewRow label="Location" value={form.location} />
              <ReviewRow label="Description" value={form.description} />
            </div>

            <div className="mt-4 rounded-[16px] border border-[#695c32] bg-[#241f15]/70 p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck size={19} className="mt-0.5 shrink-0 text-[#e9c46d]" />
                <div>
                  <p className="text-[12px] font-bold text-[#f1d99c]">Verification comes next</p>
                  <p className="mt-1 text-[11px] leading-5 text-[#c7b98f]">Submitting creates a business application. A platform administrator must verify it before your Biashara workspace is activated. This step does not grant business access.</p>
                </div>
              </div>
            </div>

            {error ? <div role="alert" className="mt-4 rounded-xl border border-red-400/40 bg-red-950/40 px-4 py-3 text-[12px] leading-5 text-red-200">{error}</div> : null}
            {success ? <div role="status" className="mt-4 rounded-xl border border-emerald-400/40 bg-emerald-950/40 px-4 py-3 text-[12px] text-emerald-200">{success}</div> : null}

            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="mt-5 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[15px] border border-[#e0b95f] bg-gradient-to-r from-[#b98633] to-[#e1b95c] px-5 text-[14px] font-extrabold text-[#131b32] shadow-[0_9px_25px_rgba(221,174,76,.2)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
            >
              {loading ? (
                <><span className="h-4 w-4 animate-spin rounded-full border-2 border-[#17213a]/30 border-t-[#17213a]" /> Submitting application…</>
              ) : (
                <>Submit business application <ArrowRight size={18} /></>
              )}
            </button>
            <p className="mt-3 text-center text-[10px] leading-4 text-[#8095bf]">Your information is protected and handled securely by RevelaCode.</p>
          </section>
        ) : null}
      </div>

      {helpOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#000716]/80 p-4 backdrop-blur-sm" role="presentation" onClick={() => setHelpOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="biashara-help-title" className="w-full max-w-[420px] rounded-[22px] border border-[#385888] bg-[#081938] p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#e8c46e]"><CircleHelp size={19} /><span className="text-[11px] font-bold uppercase tracking-[.16em]">Biashara help</span></div>
              <button type="button" onClick={() => setHelpOpen(false)} aria-label="Close help" className="rounded-full p-2 text-[#9db0d5] hover:bg-white/10 hover:text-white"><X size={18} /></button>
            </div>
            <h2 id="biashara-help-title" className="mt-4 text-[22px] font-black text-white">Let’s get your business set up.</h2>
            <p className="mt-2 text-[13px] leading-6 text-[#aebdde]">Choose the registered business path when you have a Business Registration Number or Certificate of Incorporation. Choose the new business path when you are starting fresh. Both paths lead to the same secure Biashara workspace after verification.</p>
            <button type="button" onClick={() => setHelpOpen(false)} className="mt-5 min-h-11 w-full rounded-xl border border-[#4774ad] bg-[#12305e] px-4 text-[13px] font-bold text-white hover:bg-[#183d75]">Got it</button>
          </section>
        </div>
      ) : null}
    </main>
  );
}

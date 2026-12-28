import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  ArrowDownRight,
  BarChart3,
  Bell,
  Box,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Crown,
  Clock3,
  DollarSign,
  FileCheck2,
  Globe,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  UserPlus,
  ReceiptText,
  Smartphone,
  TrendingUp,
  Users,
  WalletCards,
  XCircle,
} from "lucide-react";

import { useJumuiyaApi } from "@/services/jumuiyaApi.jsx";

import BiasharaBusinessOnboarding from "@/Dashboard/Biashara/BiasharaBusinessOnboarding.jsx";
import BiasharaInternalWorkspace from "@/Dashboard/Biashara/BiasharaInternalWorkspace.jsx";
import BiasharaShell from "@/Dashboard/Biashara/BiasharaShell.jsx";
import BiasharaOverview from "@/Dashboard/Biashara/BiasharaOverview.jsx";

/* =========================================================
   HELPERS
========================================================= */

function numberValue(value, fallback = 0) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return fallback;
  }

  const numeric = Number(value);

  return Number.isFinite(numeric) ? numeric : fallback;
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-KE", {
    maximumFractionDigits: 0,
  }).format(numberValue(value));
}

function formatMoney(value, currency = "KES") {
  const safeCurrency = String(currency || "KES")
    .trim()
    .toUpperCase();

  try {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: safeCurrency,
      maximumFractionDigits: 0,
    }).format(numberValue(value));
  } catch {
    return `${safeCurrency} ${formatNumber(value)}`;
  }
}

function formatCompactMoney(value, currency = "KES") {
  const numeric = numberValue(value);

  const safeCurrency = String(currency || "KES")
    .trim()
    .toUpperCase();

  const absolute = Math.abs(numeric);

  if (absolute >= 1_000_000_000) {
    return `${safeCurrency} ${(numeric / 1_000_000_000).toFixed(1)}B`;
  }

  if (absolute >= 1_000_000) {
    return `${safeCurrency} ${(numeric / 1_000_000).toFixed(1)}M`;
  }

  if (absolute >= 1_000) {
    return `${safeCurrency} ${(numeric / 1_000).toFixed(1)}K`;
  }

  return formatMoney(numeric, safeCurrency);
}

function formatDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function statusLabel(status) {
  return String(status || "unknown")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getOrderAmount(order) {
  return numberValue(
    order?.total ??
      order?.amount ??
      order?.grand_total ??
      order?.total_amount ??
      order?.order_total ??
      0,
  );
}

function getOrderCustomer(order) {
  return (
    order?.customer_name ||
    order?.customer?.name ||
    order?.customer?.full_name ||
    order?.buyer_name ||
    (typeof order?.customer === "string"
      ? order.customer
      : null) ||
    "Customer"
  );
}

function getOrderReference(order) {
  return (
    order?.order_number ||
    order?.reference ||
    order?.number ||
    order?.order_id ||
    order?.id ||
    order?._id ||
    "Order"
  );
}

function getSaleAmount(sale) {
  return numberValue(
    sale?.amount ??
      sale?.total ??
      sale?.total_amount ??
      sale?.sale_amount ??
      sale?.grand_total ??
      0,
  );
}

function getProductStock(product) {
  return numberValue(
    product?.stock_quantity ??
      product?.quantity ??
      product?.stock ??
      product?.available_stock ??
      product?.current_stock ??
      0,
  );
}

function isBusinessNotFoundError(error) {
  const message = String(
    error?.message ||
      error?.error ||
      error?.detail ||
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      "",
  ).toLowerCase();

  const status =
    error?.status ??
    error?.statusCode ??
    error?.response?.status ??
    error?.response?.statusCode ??
    null;

  if (status === 404 || status === 204) {
    return true;
  }

  return (
    message.includes("business profile not found") ||
    message.includes("business not found") ||
    message.includes("no business") ||
    message.includes("business does not exist") ||
    message.includes("create your business profile") ||
    message.includes("profile not found")
  );
}

function extractBusiness(payload) {
  if (!payload) {
    return null;
  }

  if (
    payload.business &&
    typeof payload.business === "object" &&
    !Array.isArray(payload.business)
  ) {
    return payload.business;
  }

  if (
    payload.data?.business &&
    typeof payload.data.business === "object" &&
    !Array.isArray(payload.data.business)
  ) {
    return payload.data.business;
  }

  if (
    payload.result?.business &&
    typeof payload.result.business === "object" &&
    !Array.isArray(payload.result.business)
  ) {
    return payload.result.business;
  }

  if (
    typeof payload === "object" &&
    !Array.isArray(payload)
  ) {
    const looksLikeBusiness =
      payload.name ||
      payload.business_name ||
      payload.business_type ||
      payload.category ||
      payload.phone ||
      payload.email ||
      payload.county ||
      payload.location;

    if (looksLikeBusiness) {
      return payload;
    }
  }

  return null;
}

function isVerifiedBusiness(business) {
  return (
    String(business?.verification_status || "").trim().toLowerCase() === "verified" &&
    String(business?.status || "").trim().toLowerCase() === "active"
  );
}

function extractDashboard(payload) {
  if (!payload) {
    return null;
  }

  if (
    payload.dashboard &&
    typeof payload.dashboard === "object" &&
    !Array.isArray(payload.dashboard)
  ) {
    return payload.dashboard;
  }

  if (
    payload.data?.dashboard &&
    typeof payload.data.dashboard === "object" &&
    !Array.isArray(payload.data.dashboard)
  ) {
    return payload.data.dashboard;
  }

  if (
    payload.result?.dashboard &&
    typeof payload.result.dashboard === "object" &&
    !Array.isArray(payload.result.dashboard)
  ) {
    return payload.result.dashboard;
  }

  if (
    typeof payload === "object" &&
    !Array.isArray(payload)
  ) {
    return payload;
  }

  return null;
}

function normalizeArray(value) {
  return Array.isArray(value) ? value : [];
}

function extractBusinesses(payload) {
  const candidate =
    payload?.businesses ??
    payload?.data?.businesses ??
    payload?.data?.data?.businesses ??
    payload?.result?.businesses ??
    payload?.data ??
    payload?.result ??
    payload;
  if (Array.isArray(candidate)) return candidate;
  if (candidate && typeof candidate === "object") {
    const nested = candidate.items || candidate.rows || candidate.business_list;
    if (Array.isArray(nested)) return nested;
  }
  return [];
}

function getDashboardMetrics(dashboard) {
  return (
    dashboard?.metrics ||
    dashboard?.overview ||
    dashboard?.summary ||
    dashboard?.data?.metrics ||
    dashboard?.business_metrics ||
    {}
  );
}

function getDashboardToday(dashboard) {
  return (
    dashboard?.today ||
    dashboard?.today_metrics ||
    dashboard?.daily ||
    dashboard?.data?.today ||
    {}
  );
}

/* =========================================================
   BUSINESS PROFILE COMPLETENESS
========================================================= */

function getProfileCompleteness(business) {
  if (!business) {
    return {
      percentage: 0,
      completed: 0,
      total: 8,
      missing: [],
    };
  }

  const fields = [
    ["Business name", business.name || business.business_name],
    ["Business category", business.category],
    ["Business type", business.business_type],
    ["Phone number", business.phone || business.phone_number],
    ["Email", business.email || business.email_address],
    ["County", business.county],
    ["Location", business.location || business.address],
    ["Description", business.description],
  ];

  const completed = fields.filter(
    ([, value]) =>
      value !== undefined &&
      value !== null &&
      String(value).trim() !== "",
  );

  return {
    percentage: Math.round(
      (completed.length / fields.length) * 100,
    ),
    completed: completed.length,
    total: fields.length,
    missing: fields
      .filter(
        ([, value]) =>
          value === undefined ||
          value === null ||
          String(value).trim() === "",
      )
      .map(([label]) => label),
  };
}

/* =========================================================
   SMALL UI COMPONENTS
========================================================= */

function MetricCard({
  icon: Icon,
  label,
  value,
  supporting,
  iconClassName = "bg-slate-100 text-slate-700",
}) {
  return (
    <div className="group rounded-2xl border border-white bg-white p-3.5 shadow-sm ring-1 ring-slate-100 transition duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-200/70 sm:rounded-[1.5rem] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
            {label}
          </p>

          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {value}
          </p>

          {supporting ? (
            <p className="mt-1 text-xs text-slate-500">
              {supporting}
            </p>
          ) : null}
        </div>

        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ring-black/5 ${iconClassName}`}
        >
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  actionLabel,
  onAction,
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">
            {eyebrow}
          </p>
        ) : null}

        <h2 className="mt-1 text-lg font-bold text-slate-900">
          {title}
        </h2>
      </div>

      {actionLabel ? (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-blue-600 transition hover:text-blue-700"
        >
          {actionLabel}
          <ChevronRight size={16} />
        </button>
      ) : null}
    </div>
  );
}

function EmptyState({
  icon: Icon = Box,
  title,
  text,
  actionLabel,
  onAction,
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">
        <Icon size={20} />
      </div>

      <p className="mt-3 text-sm font-semibold text-slate-800">
        {title}
      </p>

      <p className="mt-1 text-xs leading-5 text-slate-500">
        {text}
      </p>

      {actionLabel ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
        >
          {actionLabel}
          <ChevronRight size={14} />
        </button>
      ) : null}
    </div>
  );
}

function OrderStatusPill({ status }) {
  const normalized = String(status || "")
    .trim()
    .toLowerCase();

  let className = "bg-slate-100 text-slate-600";

  if (
    normalized === "completed" ||
    normalized === "complete" ||
    normalized === "delivered"
  ) {
    className = "bg-emerald-50 text-emerald-700";
  } else if (
    normalized === "pending" ||
    normalized === "confirmed" ||
    normalized === "processing" ||
    normalized === "paid"
  ) {
    className = "bg-amber-50 text-amber-700";
  } else if (
    normalized === "cancelled" ||
    normalized === "canceled" ||
    normalized === "failed" ||
    normalized === "rejected"
  ) {
    className = "bg-red-50 text-red-700";
  }

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${className}`}
    >
      {statusLabel(status)}
    </span>
  );
}

function QuickAction({
  icon: Icon,
  label,
  description,
  onClick,
  dataDemo,
}) {
  return (
    <button
      type="button"
      data-demo={dataDemo}
      onClick={onClick}
      className="group flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md hover:shadow-blue-950/5"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-slate-200/70 transition group-hover:bg-blue-600 group-hover:text-white group-hover:ring-blue-600">
        <Icon size={18} />
      </div>

      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-slate-800">
          {label}
        </span>

        <span className="mt-0.5 block truncate text-[11px] text-slate-400">
          {description || "Open"}
        </span>
      </span>

      <ChevronRight
        size={16}
        className="ml-auto shrink-0 text-slate-300 transition group-hover:text-blue-500"
      />
    </button>
  );
}

function DarkStat({
  label,
  value,
}) {
  return (
    <div className="rounded-2xl bg-white/10 p-3.5">
      <p className="text-xs text-slate-400">
        {label}
      </p>

      <p className="mt-1 text-sm font-bold text-white">
        {value}
      </p>
    </div>
  );
}

function ProfileStat({
  label,
  value,
}) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="text-xs font-medium text-slate-500">
        {label}
      </p>

      <p className="mt-1 truncate text-sm font-semibold text-slate-900">
        {value}
      </p>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="flex min-h-[420px] items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <RefreshCw
            size={22}
            className="animate-spin"
          />
        </div>

        <h2 className="mt-4 text-base font-semibold text-slate-900">
          Loading your business workspace
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Preparing your latest business data...
        </p>
      </div>
    </div>
  );
}

function FatalError({
  message,
  onRetry,
}) {
  return (
    <div className="flex min-h-[420px] items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl bg-white p-7 text-center shadow-sm ring-1 ring-slate-200">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <AlertCircle size={22} />
        </div>

        <h2 className="mt-4 text-lg font-bold text-slate-900">
          Unable to load Biashara
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          {message}
        </p>

        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    </div>
  );
}

/* =========================================================
   BUSINESS PROFILE NOTICE
========================================================= */

function BusinessProfileNotice({
  business,
  completeness,
  onCompleteProfile,
}) {
  const verificationStatus = String(
    business?.verification_status ||
      business?.verification?.status ||
      "not_submitted",
  ).toLowerCase();

  const isVerified =
    verificationStatus === "verified";

  const isPending =
    verificationStatus === "pending" ||
    verificationStatus === "under_review";

  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-4 text-white sm:p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <FileCheck2 size={23} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-blue-100">
                  Business profile
                </span>

                {isVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100">
                    <ShieldCheck size={12} />
                    Verified
                  </span>
                ) : isPending ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100">
                    <Clock3 size={12} />
                    Verification pending
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-blue-50">
                    <Briefcase size={12} />
                    Profile status unavailable
                  </span>
                )}
              </div>

              <h2 className="mt-2 text-xl font-bold">
                Keep your business identity complete
              </h2>

              <p className="mt-1 max-w-2xl text-sm leading-6 text-blue-100">
                Your Biashara workspace is connected to your
                business profile. Complete the core business
                information so your identity, records and future
                verification process remain consistent.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCompleteProfile}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-blue-700 shadow-sm transition hover:bg-blue-50"
          >
            <FileCheck2 size={17} />
            Complete profile
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-semibold text-slate-800">
                Profile completeness
              </p>

              <span className="text-sm font-bold text-blue-600">
                {completeness.percentage}%
              </span>
            </div>

            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-500"
                style={{
                  width: `${completeness.percentage}%`,
                }}
              />
            </div>

            <p className="mt-2 text-xs text-slate-500">
              {completeness.completed} of{" "}
              {completeness.total} core profile fields
              completed.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3">
            <ShieldCheck
              size={17}
              className={
                isVerified
                  ? "text-emerald-600"
                  : "text-slate-400"
              }
            />

            <div>
              <p className="text-[11px] font-medium text-slate-500">
                Verification
              </p>

              <p className="text-sm font-semibold text-slate-800">
                {isVerified
                  ? "Verified business"
                  : isPending
                    ? "Under review"
                    : "Coming soon"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* =========================================================
   BUSINESS VERIFICATION STATE
========================================================= */

function BusinessVerificationState({
  business,
  onRefresh,
  onResubmit,
}) {
  const verificationStatus = String(
    business?.verification_status ||
      (business?.status === "active" ? "pending" : business?.status) ||
      "pending",
  ).trim().toLowerCase();

  const rejected = verificationStatus === "rejected" || business?.status === "rejected";
  const needsInformation = verificationStatus === "needs_information";
  const suspended = business?.status === "suspended";
  const isPending = !rejected && !needsInformation && !suspended;

  const title = suspended
    ? "Business access is suspended"
    : rejected
      ? "Business application not approved"
      : needsInformation
        ? "More information is required"
        : "Your business is awaiting verification";

  const description = suspended
    ? "This business workspace is currently suspended. Contact platform support for next steps."
    : rejected
      ? "The platform administrator did not approve this application. Review the notes below and update the application before resubmitting."
      : needsInformation
        ? "A platform administrator needs additional information before making a decision. Review the request and update your application."
        : "Your details have been submitted. A platform administrator must review and verify the application before your business profile and workspace become available.";

  return (
    <div className="min-h-[70vh] bg-revela-dark px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <section className="overflow-hidden rounded-3xl border border-white/10 bg-revela-card shadow-2xl shadow-black/20">
          <div className="border-b border-white/10 bg-gradient-to-br from-emerald-500/10 via-revela-card to-revela-dark px-5 py-7 sm:px-8 sm:py-9">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-300">
              {suspended ? <AlertCircle size={26} /> : rejected ? <AlertCircle size={26} /> : needsInformation ? <FileCheck2 size={26} /> : <Clock3 size={26} />}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">Biashara verification</p>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                rejected || suspended
                  ? "border-red-300/20 bg-red-400/10 text-red-200"
                  : needsInformation
                    ? "border-amber-300/20 bg-amber-400/10 text-amber-200"
                    : "border-emerald-300/20 bg-emerald-400/10 text-emerald-200"
              }`}>
                {suspended ? "Suspended" : rejected ? "Rejected" : needsInformation ? "Needs information" : "Pending review"}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">{description}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <RefreshCw size={16} />
                Refresh application status
              </button>
              {(rejected || needsInformation) ? (
                <button
                  type="button"
                  onClick={onResubmit}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
                >
                  Update and resubmit
                  <ChevronRight size={16} />
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-8">
            <div className="rounded-2xl border border-white/10 bg-revela-dark/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Submitted business</p>
              <p className="mt-2 break-words text-lg font-bold text-white">{business?.name || business?.business_name || "Business application"}</p>
              <p className="mt-1 text-sm text-slate-400">{[business?.category, business?.business_type].filter(Boolean).join(" · ") || "Business details submitted"}</p>
              <p className="mt-3 text-xs text-slate-500">Submitted {formatDateTime(business?.submitted_at || business?.created_at)}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-revela-dark/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">What happens next?</p>
              <ol className="mt-3 space-y-3 text-sm">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-300" />
                  <span className="text-slate-200">Your business details are saved for review.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  {rejected ? <XCircle size={17} className="mt-0.5 shrink-0 text-red-300" /> : needsInformation ? <AlertCircle size={17} className="mt-0.5 shrink-0 text-amber-300" /> : <Clock3 size={17} className="mt-0.5 shrink-0 text-slate-400" />}
                  <span className="text-slate-200">{rejected ? "Update the required information and resubmit." : needsInformation ? "Provide the requested corrections and resubmit." : suspended ? "Contact platform support for assistance." : "A platform administrator checks the application."}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck size={17} className={`mt-0.5 shrink-0 ${isPending ? "text-slate-500" : "text-emerald-300"}`} />
                  <span className="text-slate-200">After approval, your business profile and workspace unlock.</span>
                </li>
              </ol>
            </div>
            {business?.review_notes ? (
              <div className="sm:col-span-2 rounded-2xl border border-amber-300/20 bg-amber-400/5 p-4">
                <p className="text-sm font-bold text-amber-200">Platform administrator notes</p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">{business.review_notes}</p>
              </div>
            ) : null}
          </div>
        </section>
        <p role="status" aria-live="polite" className="mt-4 text-center text-xs leading-5 text-slate-500">
          The application status is returned by the backend. This page does not grant or simulate approval.
        </p>
      </div>
    </div>
  );
}

/* =========================================================
   NO BUSINESS STATE
========================================================= */

function CreateBusinessState({ onCreated }) {
  return <BiasharaBusinessOnboarding onCreated={onCreated} />;
}

function BiasharaAndroidModule({ icon: Icon, label, detail, iconClass, targetId, onClick }) {
  return (
    <button
      type="button"
      data-demo={targetId}
      onClick={onClick}
      className="group flex min-h-[104px] min-w-0 flex-col items-start justify-between rounded-[19px] border border-slate-200/90 bg-white p-3 text-left shadow-[0_5px_18px_rgba(15,23,42,.045)] transition active:scale-[.98] hover:border-blue-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <span className={"flex h-10 w-10 items-center justify-center rounded-[14px] " + iconClass}>
        <Icon size={20} strokeWidth={2.2} />
      </span>
      <span className="mt-2 block min-w-0 w-full">
        <span className="block text-[12px] font-extrabold leading-4 text-slate-900">{label}</span>
        <span className="mt-1 block truncate text-[10px] leading-4 text-slate-500">{detail}</span>
      </span>
      <ChevronRight size={15} className="absolute hidden" aria-hidden="true" />
    </button>
  );
}

function BiasharaAndroidOverview({
  business,
  currency,
  totalRevenue,
  totalOrders,
  customers,
  netEstimate,
  lowStockCount,
  lowStockProducts,
  error,
  loadingDashboard,
  lastUpdated,
  onRefresh,
  onNavigate,
}) {
  const api = useJumuiyaApi();
  const businessId = String(business?.id || business?._id || "");
  const [setupData, setSetupData] = useState({ products: null, staff: null, customers: null, integrations: null });
  const [setupLoading, setSetupLoading] = useState(true);
  useEffect(() => {
    let active = true;
    if (!businessId) return undefined;
    setSetupLoading(true);
    Promise.allSettled([
      api.getBiasharaProducts({ limit: 1 }),
      api.getBiasharaTeam(businessId),
      api.getBiasharaCustomers({ limit: 1 }),
      api.getBiasharaIntegrationsStatus(businessId),
    ]).then((results) => {
      if (!active) return;
      const unwrap = (result, keys) => {
        if (result.status !== "fulfilled") return null;
        const value = result.value?.data?.data ?? result.value?.data ?? result.value?.result ?? result.value;
        if (Array.isArray(value)) return { total: value.length };
        for (const key of keys) if (Array.isArray(value?.[key])) return { total: Number(value.total ?? value.count ?? value[key].length) };
        return value && typeof value === "object" ? { ...value, total: Number(value.total ?? value.count ?? value.total_count ?? 0) } : { total: 0 };
      };
      setSetupData({
        products: unwrap(results[0], ["products", "items", "rows"]),
        staff: unwrap(results[1], ["members", "team", "employees", "items"]),
        customers: unwrap(results[2], ["customers", "items", "rows"]),
        integrations: results[3].status === "fulfilled" ? (results[3].value?.data?.data ?? results[3].value?.data ?? results[3].value?.result ?? results[3].value) : null,
      });
      setSetupLoading(false);
    });
    return () => { active = false; };
  }, [api, businessId]);

  const productCount = setupData.products?.total ?? null;
  const staffCount = setupData.staff?.total ?? null;
  const customerCount = setupData.customers?.total ?? null;
  const salesCount = Number(dashboard?.metrics?.sales_count ?? dashboard?.metrics?.total_sales_count ?? dashboard?.sales_count ?? dashboard?.total_sales_count ?? (Array.isArray(dashboard?.recent_sales) ? dashboard.recent_sales.length : 0));
  const tillIntegration = (() => {
    const root = setupData.integrations;
    if (!root) return null;
    const candidates = [root.mpesa, root.m_pesa, root.till, root.payments?.mpesa, ...(Array.isArray(root.integrations) ? root.integrations : []), ...(Array.isArray(root.items) ? root.items : [])].filter(Boolean);
    return candidates.find((item) => /mpesa|m-pesa|daraja|till/i.test(String(item.name || item.provider || item.key || item.type || ""))) || null;
  })();
  const tillActive = Boolean(tillIntegration && (tillIntegration.ready === true || tillIntegration.active === true || tillIntegration.enabled === true || ["active", "connected", "verified", "configured", "ready"].includes(String(tillIntegration.status || "").toLowerCase())));
  const setupItems = [
    { key: "products", label: "Add Products", detail: setupLoading ? "Checking product catalogue…" : productCount === null ? "Product records unavailable" : productCount + " product" + (productCount === 1 ? "" : "s") + " added", done: productCount > 0, action: "products", button: productCount > 0 ? "Edit" : "Add", icon: Package, tone: "from-[#0754a8] to-[#062a64]" },
    { key: "staff", label: "Add Staff", detail: setupLoading ? "Checking team records…" : staffCount === null ? "Team records unavailable" : staffCount + " team member" + (staffCount === 1 ? "" : "s") + " added", done: staffCount > 0, optional: business?.workspace_mode === "simple" || ["micro", "small"].includes(String(business?.business_scale || "").toLowerCase()), action: "team", button: staffCount > 0 ? "Edit" : "Add", icon: Users, tone: "from-[#6136d8] to-[#302079]" },
    { key: "till", label: "Set M-Pesa Till", detail: setupLoading ? "Checking payment connection…" : tillActive ? "M-Pesa integration configuration ready" : tillIntegration ? "M-Pesa integration needs attention" : "M-Pesa integration not configured", done: tillActive, action: "integrations", button: tillActive ? "Edit" : "Connect", icon: Smartphone, tone: "from-[#087d4a] to-[#07512f]" },
    { key: "customer", label: "Add First Customer", detail: setupLoading ? "Checking customer records…" : customerCount === null ? "Customer records unavailable" : customerCount > 0 ? customerCount + " customer" + (customerCount === 1 ? "" : "s") + " recorded" : "Add or invite a customer", done: customerCount > 0, action: "customers", button: customerCount > 0 ? "Edit" : "Add", icon: UserPlus, tone: "from-[#a35a16] to-[#71370c]" },
    { key: "sale", label: "Record First Sale", detail: loadingDashboard ? "Checking sales records…" : salesCount > 0 ? salesCount + " recorded sale" + (salesCount === 1 ? "" : "s") : "Record your first real sale", done: salesCount > 0, action: "sales", button: salesCount > 0 ? "View" : "Start", icon: ReceiptText, tone: "from-[#5130bf] to-[#2c1a78]" },
  ];
  const requiredSetupItems = setupItems.filter((item) => !item.optional);
  const completedSetup = requiredSetupItems.filter((item) => item.done).length;
  const setupPercent = Math.round((completedSetup / requiredSetupItems.length) * 100);

  const simpleMode = business?.workspace_mode === "simple" ||
    (!business?.workspace_mode && ["micro", "small"].includes(String(business?.business_scale || "").toLowerCase()));
  const businessName = business?.name || business?.business_name || "Your business";
  const verification = String(
    business?.verification_status || business?.status || "active"
  ).trim().toLowerCase();
  const businessActive = ["verified", "approved", "active", "complete"].includes(verification);
  const modules = [
    { key: "website", label: "Website", detail: "Services & products", icon: Globe, tone: "bg-blue-50 text-blue-600" },
    { key: "orders", label: "Orders", detail: "Manage orders", icon: ShoppingCart, tone: "bg-emerald-50 text-emerald-600" },
    { key: "products", label: "Products & stock", detail: "Inventory control", icon: Box, tone: "bg-orange-50 text-orange-600" },
    { key: "finance", label: "Finance", detail: "Track finances", icon: WalletCards, tone: "bg-indigo-50 text-indigo-600" },
    { key: "automations", label: "Automations", detail: "Automate workflows", icon: Sparkles, tone: "bg-cyan-50 text-cyan-700" },
    { key: "sync", label: "Sync Centre", detail: "Sync your data", icon: RefreshCw, tone: "bg-emerald-50 text-emerald-600" },
    { key: "biashara-analytics", label: "Insights", detail: "Business reports", icon: BarChart3, tone: "bg-violet-50 text-violet-600" },
    { key: "team", label: "Team", detail: "Manage team", icon: Users, tone: "bg-blue-50 text-blue-600" },
    { key: "sales", label: "Sales entry", detail: "Record a sale", icon: DollarSign, tone: "bg-green-50 text-green-600" },
  ].filter((item) => !simpleMode || !["automations", "sync"].includes(item.key));

  return (
    <div data-demo="biashara-overview" className="min-h-full bg-[#030b2b] pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-white">
      <div className="mx-auto w-full max-w-3xl space-y-4 px-3 pb-5 pt-3">
        <section className="relative isolate overflow-hidden rounded-[24px] bg-gradient-to-br from-[#062A58] via-[#064B91] to-[#0877C9] px-4 py-5 text-white shadow-[0_14px_35px_rgba(5,52,105,.22)]">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full border-[24px] border-white/5" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-16 h-52 w-52 rounded-full bg-cyan-300/15 blur-3xl" />
          <div className="relative z-10 flex min-h-[126px] items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white shadow-lg backdrop-blur">
              <Briefcase size={27} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-200">Biashara Hub</p>
              <h1 className="mt-1 text-[25px] font-black leading-[1.08] tracking-tight">Grow your business.</h1>
              <p className="mt-1 text-[15px] font-semibold text-blue-50">Manage smarter.</p>
              <p className="mt-2 max-w-[245px] text-[10px] leading-4 text-blue-100/85">Your sales, stock, customers and operations in one workspace.</p>
            </div>
            <div aria-hidden="true" className="hidden shrink-0 sm:flex h-24 w-24 items-center justify-center rounded-full border border-white/15 bg-white/10">
              <Store size={43} className="text-cyan-100" />
            </div>
          </div>
          <div className="relative z-10 mt-3 flex items-center justify-between gap-2 border-t border-white/15 pt-3">
            <span className="min-w-0 truncate text-[11px] font-semibold text-blue-100">{business?.category || business?.business_type || "Business operations"}</span>
            <button type="button" onClick={() => onNavigate("business-profile")} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-[10px] font-bold text-white ring-1 ring-white/20 transition hover:bg-white/15">
              Business profile <ChevronRight size={13} />
            </button>
          </div>
        </section>

        <section className="relative isolate overflow-hidden rounded-[22px] border border-[#173d82] bg-gradient-to-br from-[#061b4b] via-[#10135d] to-[#3b0c8d] px-4 py-5 text-white shadow-[0_12px_34px_rgba(15,54,190,.22)]">
          <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-20 h-56 w-56 rounded-full border-[22px] border-cyan-300/10" />
          <div className="relative flex items-center justify-between gap-3">
            <div className="min-w-0"><h1 className="text-[25px] font-black tracking-[-.04em] sm:text-[31px]">Setup Your <span className="text-[#19c8f3]">Business</span></h1><p className="mt-2 max-w-[390px] text-[12px] leading-5 text-[#aabbe8]">Karibu! Complete the remaining steps using your real business records.</p></div>
            <div className="flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-full border-[8px] border-[#17c6ed] border-r-[#7144f5] border-b-[#7144f5] bg-[#11134d]/70"><span className="text-center"><strong className="block text-[24px] font-black">{setupPercent}%</strong><small className="text-[9px] text-[#a9b9e9]">Complete</small></span></div>
          </div>
          <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-[#25366f]"><div className="h-full rounded-full bg-gradient-to-r from-[#13d5e9] to-[#8146ff] transition-all" style={{ width: setupPercent + "%" }} /></div>
          <div className="relative mt-2 flex items-center justify-between gap-2 text-[10px] text-[#b6c5ee]"><span>{setupLoading ? "Checking your business setup…" : completedSetup === requiredSetupItems.length ? "Your setup checklist is complete" : (requiredSetupItems.length - completedSetup) + " steps remaining"}</span><span>{completedSetup} of {requiredSetupItems.length} done</span></div>
        </section>

        <section className="overflow-hidden rounded-[19px] border border-[#17366c] bg-[#061438]/90 shadow-[0_8px_24px_rgba(0,0,0,.18)]">
          <div className="flex items-center justify-between px-4 pb-3 pt-4"><h2 className="text-[16px] font-extrabold tracking-tight">Setup Checklist</h2><span className="rounded-lg border border-[#4b3aa2] bg-[#21165b] px-3 py-1.5 text-[11px] font-extrabold text-[#b99aff]">{setupPercent}% <CheckCircle2 className="ml-1 inline" size={12}/></span></div>
          <div className="divide-y divide-[#172d5b]">{setupItems.map((item, index) => { const Icon = item.icon; return <div key={item.key} className="flex min-h-[76px] items-center gap-3 px-3.5 py-3"><span className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 " + (item.done ? "border-[#20d6c8] bg-[#073d59] text-[#29e4d0]" : "border-dashed border-[#3a5d9d] text-[#79a4ed]")}>{item.done ? <CheckCircle2 size={22}/> : <span className="text-[13px] font-bold">{index + 1}</span>}</span><span className={"flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white " + item.tone}><Icon size={21}/></span><span className="min-w-0 flex-1"><strong className="block text-[12px] font-bold text-[#f1f5ff]">{item.label}</strong><small className="mt-1 block truncate text-[10px] text-[#91a7d4]">{item.detail}{item.optional ? " · Optional for this business size" : ""}</small></span><button type="button" onClick={() => onNavigate(item.action)} className={"min-w-[70px] rounded-xl px-3 py-2 text-[11px] font-bold " + (item.done ? "text-[#36cce7]" : "border border-[#35528c] text-[#edf3ff]")}>{item.button} <ChevronRight className="ml-0.5 inline" size={13}/></button></div>; })}</div>
        </section>

        <section className="rounded-[19px] border border-[#17366c] bg-[#061438]/85 p-4 text-white">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-[15px] font-extrabold">Your Business Plan</h2><p className="mt-1 text-[10px] text-[#829bd0]">Plan and billing information from your account.</p></div><Crown size={21} className="text-[#b49aff]"/></div>
          <div className="mt-3 flex items-center justify-between rounded-xl border border-[#263d77] bg-[#0a1d49] p-3"><div className="min-w-0"><strong className="block text-[12px] text-white">{business?.subscription?.plan_name || business?.plan_name || business?.subscription_plan || "Plan information unavailable"}</strong><small className="mt-1 block text-[10px] text-[#8da6d7]">{business?.subscription?.status || business?.subscription_status || "Current business access"}</small></div><button type="button" onClick={() => onNavigate("business-profile")} className="shrink-0 text-[10px] font-bold text-[#39c9ef]">Manage <ChevronRight className="inline" size={13}/></button></div>
          <p className="mt-2 text-[9px] leading-4 text-[#718bb8]">Only published Biashara plans and confirmed account prices should be displayed. No sample prices or inactive offers are shown.</p>
        </section>

        <section className="flex items-center gap-3 rounded-[20px] border border-slate-200/90 bg-white p-3.5 shadow-[0_5px_18px_rgba(15,23,42,.04)]">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blue-50 text-blue-700">
            {business?.logo_url ? (
              <img src={business.logo_url} alt="" className="h-full w-full object-cover" loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} />
            ) : <Store size={23} />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <h2 className="truncate text-[14px] font-extrabold text-slate-900">{businessName}</h2>
              {businessActive ? <CheckCircle2 size={15} className="shrink-0 text-emerald-500" /> : null}
            </div>
            <p className="mt-1 truncate text-[10px] font-medium text-slate-500">{businessActive ? "Business profile active" : "Business verification: " + statusLabel(verification)}</p>
            <p className="mt-0.5 truncate text-[10px] text-slate-400">{[business?.location || business?.address, business?.county].filter(Boolean).join(", ") || "Add your business location"}</p>
          </div>
          <button type="button" onClick={() => onNavigate("business-profile")} aria-label="Edit business profile" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500 hover:bg-blue-50 hover:text-blue-700">
            <ChevronRight size={18} />
          </button>
        </section>

        <section>
          <div className="mb-2.5 flex items-end justify-between px-1">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.17em] text-blue-700">Business tools</p>
              <h2 className="mt-0.5 text-[16px] font-black tracking-tight text-slate-900">Run your business</h2>
            </div>
            <span className="text-[10px] font-semibold text-slate-400">{modules.length} tools</span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {modules.map((item) => (
              <BiasharaAndroidModule
                key={item.key}
                icon={item.icon}
                label={item.label}
                detail={item.detail}
                iconClass={item.tone}
                targetId={"biashara-nav-" + item.key}
                onClick={() => onNavigate(item.key)}
              />
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-[22px] bg-gradient-to-br from-[#061D3B] via-[#082B52] to-[#063E6A] p-4 text-white shadow-[0_10px_28px_rgba(5,35,76,.17)]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 size={19} className="text-amber-300" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-200">Performance</p>
                <h2 className="text-[15px] font-extrabold">Business overview</h2>
              </div>
            </div>
            <span className="rounded-full bg-white/10 px-2.5 py-1.5 text-[9px] font-bold text-blue-100">{String(currency).toUpperCase()}</span>
          </div>
          <div className="grid grid-cols-4 divide-x divide-white/15">
            {[
              { label: "Sales", value: formatCompactMoney(totalRevenue, currency), icon: DollarSign, tone: "text-sky-300" },
              { label: "Orders", value: formatNumber(totalOrders), icon: ShoppingCart, tone: "text-emerald-300" },
              { label: "Customers", value: formatNumber(customers), icon: Users, tone: "text-violet-300" },
              { label: "Net est.", value: formatCompactMoney(netEstimate, currency), icon: TrendingUp, tone: "text-amber-300" },
            ].map((metric) => {
              const Icon = metric.icon;
              return (
                <div key={metric.label} className="min-w-0 px-1.5 text-center first:pl-0 last:pr-0">
                  <Icon size={16} className={"mx-auto " + metric.tone} />
                  <p className="mt-2 truncate text-[12px] font-black tracking-tight sm:text-[14px]">{metric.value}</p>
                  <p className="mt-1 truncate text-[9px] font-medium text-blue-100/80">{metric.label}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
            <span className="text-[10px] text-blue-100/75">Live figures from your business dashboard</span>
            <button type="button" onClick={() => onNavigate("biashara-analytics")} className="inline-flex shrink-0 items-center gap-1 text-[10px] font-extrabold text-cyan-200">Insights <ChevronRight size={13} /></button>
          </div>
        </section>

        <section className={"flex items-center gap-3 rounded-2xl border px-3.5 py-3 " + (lowStockCount > 0 ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50")}>
          <span className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-xl " + (lowStockCount > 0 ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700")}>
            {lowStockCount > 0 ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className={"text-[12px] font-extrabold " + (lowStockCount > 0 ? "text-amber-900" : "text-emerald-900")}>{lowStockCount > 0 ? (lowStockCount + " products need stock attention") : "No low-stock alerts reported"}</p>
            <p className={"mt-0.5 text-[10px] " + (lowStockCount > 0 ? "text-amber-800" : "text-emerald-800")}>{error || (lowStockCount > 0 ? "Review inventory and reorder levels." : "Your latest business figures are shown above.")}</p>
          </div>
          {lowStockCount > 0 ? <button type="button" onClick={() => onNavigate("products")} className="shrink-0 text-[10px] font-extrabold text-amber-800">Review</button> : null}
          {loadingDashboard ? <RefreshCw size={14} className="shrink-0 animate-spin text-slate-400" /> : null}
          {!loadingDashboard && lastUpdated ? <span className="shrink-0 text-[9px] text-slate-400">{formatDate(lastUpdated)}</span> : null}
        </section>

        {lowStockProducts.length > 0 ? (
          <button type="button" onClick={() => onNavigate("products")} className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-left shadow-sm">
            <span className="min-w-0">
              <span className="block text-[11px] font-extrabold text-slate-900">Low-stock items</span>
              <span className="mt-0.5 block truncate text-[10px] text-slate-500">{lowStockProducts.slice(0, 2).map((item) => item.name || item.product_name || "Product").join(" · ")}</span>
            </span>
            <ChevronRight size={16} className="text-slate-400" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/* =========================================================
   MAIN DASHBOARD
========================================================= */

export default function BiasharaDashboard({
  onNavigate,
}) {
  const {
    getBiasharaBusiness,
    getBiasharaDashboard,
    getBiasharaBusinesses,
    setActiveBiasharaBusiness,
  } = useJumuiyaApi();

  const [business, setBusiness] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [switchingBusiness, setSwitchingBusiness] = useState(false);
  const [dashboard, setDashboard] = useState(null);

  const [checkingBusiness, setCheckingBusiness] =
    useState(true);

  const [loadingDashboard, setLoadingDashboard] =
    useState(false);

  const [hasCheckedBusiness, setHasCheckedBusiness] =
    useState(false);

  const [error, setError] = useState("");

  const [lastUpdated, setLastUpdated] =
    useState(null);

  const [activeSection, setActiveSection] = useState("overview");
  const [editingApplication, setEditingApplication] = useState(false);

  const businessRequestRef = useRef(0);
  const dashboardRequestRef = useRef(0);

  const loadBusinesses = useCallback(async () => {
    try {
      const response = await getBiasharaBusinesses();
      const rows = extractBusinesses(response);
      setBusinesses(rows);
      return rows;
    } catch {
      // Keep the selected business usable if discovery is temporarily unavailable.
      setBusinesses((current) => current.length ? current : (business ? [business] : []));
      return [];
    }
  }, [getBiasharaBusinesses, business]);

  /* =======================================================
     NAVIGATION
     All Biashara actions flow through the parent router.
  ======================================================= */

  const navigate = useCallback(
    (route) => {
      if (!route) return;

      const internalRoutes = new Set([
        "overview",
        "products",
        "factory",
        "hr",
        "integrations",
        "services",
        "orders",
        "customers",
        "sales",
        "business-profile",
        "website",
        "biashara-analytics",
        "biashara-intelligence",
        "notifications",
        // These are internal Biashara workspace routes, not global dashboard routes.
        "finance",
        "automations",
        "sync",
        "team",
        "business-switch",
      ]);

      if (internalRoutes.has(route)) {
        setActiveSection(route);
        if (typeof window !== "undefined") {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }

      // Top-level destinations, such as RevelaAI, belong to the parent router.
      if (typeof onNavigate === "function") {
        onNavigate(route);
        return;
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("revelacode:navigate", {
            detail: { route },
          }),
        );
      }
    },
    [onNavigate],
  );

  /* =======================================================
     LOAD DASHBOARD
  ======================================================= */

  const loadDashboard = useCallback(async () => {
    const requestId =
      dashboardRequestRef.current + 1;

    dashboardRequestRef.current = requestId;

    setLoadingDashboard(true);
    setError("");

    try {
      const response =
        await getBiasharaDashboard();

      if (
        dashboardRequestRef.current !==
        requestId
      ) {
        return;
      }

      const normalizedDashboard =
        extractDashboard(response);

      setDashboard(
        normalizedDashboard || null,
      );

      setLastUpdated(new Date());
    } catch (err) {
      if (
        dashboardRequestRef.current !==
        requestId
      ) {
        return;
      }

      setError(
        err?.message ||
          err?.error ||
          "Failed to load Biashara dashboard.",
      );
    } finally {
      if (
        dashboardRequestRef.current ===
        requestId
      ) {
        setLoadingDashboard(false);
      }
    }
  }, [getBiasharaDashboard]);

  /* =======================================================
     INITIAL BUSINESS CHECK
  ======================================================= */

  const checkBusiness = useCallback(
    async () => {
      const requestId =
        businessRequestRef.current + 1;

      businessRequestRef.current =
        requestId;

      setCheckingBusiness(true);
      setError("");
      setHasCheckedBusiness(false);

      try {
        const response =
          await getBiasharaBusiness();

        if (
          businessRequestRef.current !==
          requestId
        ) {
          return;
        }

        const currentBusiness =
          extractBusiness(response);

        setBusiness(
          currentBusiness || null,
        );
      } catch (err) {
        if (
          businessRequestRef.current !==
          requestId
        ) {
          return;
        }

        if (
          isBusinessNotFoundError(err)
        ) {
          setBusiness(null);
          setError("");
        } else {
          setBusiness(null);

          setError(
            err?.message ||
              err?.error ||
              "Unable to check your business account.",
          );
        }
      } finally {
        if (
          businessRequestRef.current ===
          requestId
        ) {
          setCheckingBusiness(false);
          setHasCheckedBusiness(true);
        }
      }
    },
    [getBiasharaBusiness],
  );

  /* =======================================================
     INITIAL LOAD
  ======================================================= */

  useEffect(() => {
    checkBusiness();
  }, [checkBusiness]);

  useEffect(() => {
    if (hasCheckedBusiness && business) loadBusinesses();
    else if (hasCheckedBusiness && !business) setBusinesses([]);
  }, [hasCheckedBusiness, business?.id, business?._id, loadBusinesses]);


  const switchBusiness = useCallback(async (nextBusinessId) => {
    const selectedId = String(nextBusinessId || "").trim();
    const currentId = String(business?.id || business?._id || "");
    if (!selectedId || selectedId === currentId || switchingBusiness) return;

    setSwitchingBusiness(true);
    setError("");
    setDashboard(null);
    setLastUpdated(null);
    setActiveSection("overview");
    businessRequestRef.current += 1;
    dashboardRequestRef.current += 1;

    try {
      await setActiveBiasharaBusiness(selectedId);
      const businessResponse = await getBiasharaBusiness();
      const nextBusiness = extractBusiness(businessResponse);
      if (!nextBusiness) throw new Error("The selected business preference was saved, but its profile could not be reloaded.");
      setBusiness(nextBusiness);
      setBusinesses((current) => current.some((item) => String(item.id || item._id || "") === selectedId)
        ? current
        : [...current, nextBusiness]);

      setLoadingDashboard(true);
      const nextDashboardResponse = await getBiasharaDashboard();
      setDashboard(extractDashboard(nextDashboardResponse) || null);
      setLastUpdated(new Date());
    } catch (switchError) {
      setError(switchError?.message || "The selected business could not be loaded.");
      try {
        const currentResponse = await getBiasharaBusiness();
        const currentBusiness = extractBusiness(currentResponse);
        if (currentBusiness) setBusiness(currentBusiness);
      } catch {
        // Keep the last confirmed profile visible if the current profile cannot be reloaded.
      }
    } finally {
      setLoadingDashboard(false);
      setSwitchingBusiness(false);
    }
  }, [business, switchingBusiness, setActiveBiasharaBusiness, getBiasharaBusiness, getBiasharaDashboard]);

  /* =======================================================
     LOAD DASHBOARD AFTER BUSINESS EXISTS
  ======================================================= */

  useEffect(() => {
    if (
      !hasCheckedBusiness ||
      !isVerifiedBusiness(business)
    ) {
      return;
    }

    loadDashboard();
  }, [
    hasCheckedBusiness,
    business,
    loadDashboard,
  ]);

  /* =======================================================
     DERIVED DATA
  ======================================================= */

  const metrics =
    getDashboardMetrics(dashboard);

  const today =
    getDashboardToday(dashboard);

  const currency =
    dashboard?.currency ||
    metrics?.currency ||
    business?.currency ||
    "KES";

  const topProducts = normalizeArray(
    dashboard?.top_products ??
      dashboard?.topProducts ??
      dashboard?.products_top ??
      dashboard?.data?.top_products,
  );

  const recentOrders = normalizeArray(
    dashboard?.recent_orders ??
      dashboard?.recentOrders ??
      dashboard?.orders_recent ??
      dashboard?.data?.recent_orders,
  );

  const recentSales = normalizeArray(
    dashboard?.recent_sales ??
      dashboard?.recentSales ??
      dashboard?.sales_recent ??
      dashboard?.data?.recent_sales,
  );

  const lowStockProducts =
    normalizeArray(
      dashboard?.low_stock_products ??
        dashboard?.lowStockProducts ??
        dashboard?.low_stock_items ??
        dashboard?.data?.low_stock_products,
    );

  const totalRevenue = numberValue(
    metrics?.sales_total ??
      metrics?.total_sales ??
      metrics?.revenue ??
      metrics?.total_revenue,
  );

  const totalExpenses = numberValue(
    metrics?.expenses_total ??
      metrics?.total_expenses ??
      metrics?.expenses,
  );

  const netEstimate = numberValue(
    metrics?.net_estimate ??
      metrics?.net ??
      metrics?.estimated_profit ??
      metrics?.profit_estimate ??
      totalRevenue - totalExpenses,
  );

  const todaySales = numberValue(
    today?.sales ??
      today?.sales_total ??
      today?.revenue ??
      today?.total_sales,
  );

  const todayOrders = numberValue(
    today?.orders ??
      today?.orders_count ??
      today?.total_orders,
  );

  const pendingOrders = numberValue(
    metrics?.pending_orders ??
      metrics?.pending ??
      metrics?.active_orders,
  );

  const completedOrders = numberValue(
    metrics?.completed_orders ??
      metrics?.completed ??
      metrics?.fulfilled_orders,
  );

  const totalOrders = numberValue(
    metrics?.orders ??
      metrics?.total_orders ??
      metrics?.order_count,
  );

  const customers = numberValue(
    metrics?.customers ??
      metrics?.total_customers ??
      metrics?.customer_count,
  );

  const productsTracked = numberValue(
    metrics?.products ??
      metrics?.total_products ??
      metrics?.product_count,
  );

  const activeProducts = numberValue(
    metrics?.active_products ??
      metrics?.active_product_count ??
      metrics?.products_active ??
      productsTracked,
  );

  const lowStockCount = numberValue(
    metrics?.low_stock ??
      metrics?.low_stock_count ??
      lowStockProducts.length,
  );

  const averageOrderValue =
    numberValue(
      metrics?.average_order_value ??
        metrics?.average_order ??
        metrics?.avg_order_value,
    );

  const completeness = useMemo(
    () => getProfileCompleteness(business),
    [business],
  );

  const revenueRatio = useMemo(() => {
    if (
      totalRevenue <= 0 ||
      !Number.isFinite(totalRevenue)
    ) {
      return 0;
    }

    return Math.min(
      100,
      Math.max(
        0,
        (netEstimate / totalRevenue) * 100,
      ),
    );
  }, [
    totalRevenue,
    netEstimate,
  ]);

  /* =======================================================
     PROFILE ACTION
  ======================================================= */

  const openBusinessProfile =
    useCallback(() => {
      navigate("business-profile");
    }, [navigate]);

  /* =======================================================
     BUSINESS CREATED
  ======================================================= */

  const handleBusinessCreated =
    useCallback(
      (createdBusiness) => {
        const normalizedBusiness =
          extractBusiness(
            createdBusiness,
          ) ||
          createdBusiness ||
          null;

        setBusiness(
          normalizedBusiness,
        );

        setDashboard(null);
        setError("");
        setLastUpdated(null);
        setEditingApplication(false);
        setActiveSection("overview");

        setHasCheckedBusiness(true);
      },
      [],
    );

  /* =======================================================
     RETRY BUSINESS CHECK
  ======================================================= */

  const handleRetryBusiness =
    useCallback(() => {
      setDashboard(null);
      setLastUpdated(null);
      checkBusiness();
    }, [checkBusiness]);

  /* =======================================================
     LOADING
  ======================================================= */

  if (checkingBusiness) {
    return <LoadingScreen />;
  }

  /* =======================================================
     REAL INITIAL ERROR
  ======================================================= */

  if (
    hasCheckedBusiness &&
    error &&
    !business
  ) {
    return (
      <FatalError
        message={error}
        onRetry={handleRetryBusiness}
      />
    );
  }

  /* =======================================================
     NO BUSINESS
  ======================================================= */

  if (
    hasCheckedBusiness &&
    !business
  ) {
    return (
      <>
        <CreateBusinessState onCreated={handleBusinessCreated} />
      </>
    );
  }

  if (business && !isVerifiedBusiness(business)) {
    const status = String(
      business?.verification_status ||
        (business?.status === "active" ? "pending" : business?.status) ||
        "pending",
    ).trim().toLowerCase();
    const canResubmit = status === "rejected" || status === "needs_information";

    if (editingApplication && canResubmit) {
      return (
        <>
          <BiasharaBusinessOnboarding
            initialBusiness={business}
            resubmitting
            onCreated={handleBusinessCreated}
          />
        </>
      );
    }

    return (
      <div className="min-h-screen space-y-4 bg-[#f4f7fb] p-3 sm:p-6">
        <BusinessVerificationState
          business={business}
          onRefresh={handleRetryBusiness}
          onResubmit={() => setEditingApplication(true)}
        />
      </div>
    );
  }

  /* =======================================================
     DASHBOARD INITIAL LOADING
  ======================================================= */

  /* =======================================================
     INTERNAL BIASHARA WORKSPACES
     Internal pages remain inside Biashara instead of being
     incorrectly sent to the global dashboard registry.
  ======================================================= */

  if (business && activeSection !== "overview") {
    return (
      <BiasharaShell
        business={business}
        businesses={businesses}
        switchingBusiness={switchingBusiness}
        onSwitchBusiness={switchBusiness}
        activeSection={activeSection}
        onNavigate={navigate}
        onAppHome={() => onNavigate?.("home")}
        onRefresh={loadDashboard}
      >
        <BiasharaInternalWorkspace
          route={activeSection}
          business={business}
          dashboard={dashboard}
          onBack={() => setActiveSection("overview")}
          onNavigate={navigate}
          onBusinessUpdated={handleBusinessCreated}
          onRefresh={loadDashboard}
        />
      </BiasharaShell>
    );
  }

  if (
    business &&
    loadingDashboard &&
    !dashboard
  ) {
    return <LoadingScreen />;
  }

  /* =======================================================
     DASHBOARD
  ======================================================= */

  return (
    <BiasharaShell
      business={business}
      businesses={businesses}
      switchingBusiness={switchingBusiness}
      onSwitchBusiness={switchBusiness}
      activeSection={activeSection}
      onNavigate={navigate}
      onAppHome={() => onNavigate?.("home")}
      onRefresh={loadDashboard}
    >
      <BiasharaOverview
        business={business}
        dashboard={dashboard}
        currency={currency}
        loadingDashboard={loadingDashboard}
        dashboardError={error}
        lastUpdated={lastUpdated}
        onRefresh={loadDashboard}
        onNavigate={navigate}
      />
    </BiasharaShell>
  );
}


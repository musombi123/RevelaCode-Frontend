import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle, ArrowUpRight, CheckCircle2, Clock3, CreditCard,
  Loader2, RefreshCw, ShieldCheck, Wallet,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext.jsx";

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.VITE_API_URL ||
  "https://revelacode-backend.onrender.com"
).replace(/\/+$/, "");

function money(value, currency = "KES") {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Price not set";
  return new Intl.NumberFormat("en-KE", {
    style: "currency", currency, maximumFractionDigits: 0,
  }).format(amount);
}

function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-KE", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function statusLabel(value) {
  return String(value || "unknown").replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function ElimuSubscriptionBilling({ access, school }) {
  const auth = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");

  const getToken = useCallback(async () => {
    let token = "";
    try {
      if (typeof auth?.getAccessToken === "function") token = await auth.getAccessToken();
    } catch { /* Fall back to the active auth context. */ }
    token = token || auth?.accessToken || auth?.user?.accessToken || auth?.user?.access_token || "";
    if (!token && typeof window !== "undefined") {
      token = window.localStorage.getItem("revelacode_access_token")
        || window.localStorage.getItem("access_token")
        || window.localStorage.getItem("token") || "";
    }
    return String(token || "").replace(/^Bearer\s+/i, "");
  }, [auth]);

  const request = useCallback(async (path, options = {}) => {
    const token = await getToken();
    const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${API_BASE}${path}`, {
      ...options, headers, credentials: "include",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload?.success === false) {
      throw new Error(payload?.message || payload?.error?.message || `Request failed (${response.status})`);
    }
    return payload;
  }, [getToken]);

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const result = await request("/api/revenue/elimu/school-billing");
      setData(result);
      setSelectedPlan((current) => current || result?.plans?.find((plan) => plan.status === "available")?.code || "");
    } catch (err) {
      setError(err.message || "School billing information is unavailable.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [request]);

  useEffect(() => { load(); }, [load]);

  const plans = useMemo(() => (Array.isArray(data?.plans) ? data.plans : [])
    .filter((plan) => plan?.hub === "elimu" && plan?.interval !== "one_time"), [data]);
  const active = data?.subscription;
  const selected = plans.find((plan) => plan.code === selectedPlan);
  const canCheckout = Boolean(data?.checkout_enabled && selected?.status === "available");

  const startCheckout = async (event) => {
    event.preventDefault();
    if (!selected || !canCheckout || submitting) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const result = await request("/api/revenue/checkout", {
        method: "POST",
        headers: { "Idempotency-Key": `elimu-school-${Date.now()}-${Math.random().toString(36).slice(2, 10)}` },
        body: JSON.stringify({ plan_code: selected.code, phone: phone.trim() }),
      });
      const status = result?.checkout?.status || "pending";
      setNotice(result?.message || `M-Pesa checkout created: ${statusLabel(status)}. Access activates only after provider verification.`);
      await load(true);
    } catch (err) {
      setError(err.message || "M-Pesa checkout could not be started.");
      await load(true);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <section className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-3 text-sm text-slate-500"><Loader2 className="animate-spin" size={18} /> Loading institutional billing…</div></section>;
  }

  return (
    <div className="space-y-6">
      {error && <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"><AlertCircle size={18} className="mt-0.5 shrink-0" />{error}</div>}
      {notice && <div role="status" className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"><CheckCircle2 size={18} className="mt-0.5 shrink-0" />{notice}</div>}

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-600 dark:text-indigo-300"><ShieldCheck size={17} /> Institutional account</div>
            <h2 className="mt-2 text-xl font-bold text-slate-950 dark:text-white">{data?.school?.name || school?.name || school?.school_name || "School subscription"}</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">The subscription belongs to this school. The authorised officer making payment is recorded separately from the institution receiving the entitlement.</p>
          </div>
          <button type="button" onClick={() => load(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> Refresh</button>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current plan</p><p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{active?.plan_code ? statusLabel(active.plan_code) : "No active plan"}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Subscription status</p><p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{active ? statusLabel(active.status) : "Free access"}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Valid until</p><p className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{dateLabel(active?.ends_at)}</p></div>
        </div>
        {!data?.billing_enabled && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">Live M-Pesa checkout is currently unavailable. You can review the catalogue, but no payment will be initiated from this page.</p>}
      </section>

      <section className="space-y-4">
        <div><h3 className="text-lg font-bold text-slate-950 dark:text-white">School subscription plans</h3><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Only plans explicitly published for checkout can be purchased. Draft prices are shown as unpublished and cannot be charged.</p></div>
        {plans.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:border-slate-700">No Elimu plans are currently listed.</div> : (
          <div className="grid gap-4 lg:grid-cols-3">
            {plans.map((plan) => {
              const available = plan.status === "available";
              const chosen = selectedPlan === plan.code;
              return <button key={plan.code} type="button" onClick={() => setSelectedPlan(plan.code)} className={`rounded-2xl border p-5 text-left transition ${chosen ? "border-indigo-500 ring-2 ring-indigo-500/20" : "border-slate-200 hover:border-slate-400 dark:border-slate-800"} bg-white dark:bg-slate-900`}>
                <div className="flex items-start justify-between gap-2"><span className="font-semibold text-slate-900 dark:text-white">{plan.name}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${available ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>{available ? "Available" : "Unpublished"}</span></div>
                <p className="mt-4 text-2xl font-bold text-slate-950 dark:text-white">{money(plan.amount, plan.currency)}<span className="ml-1 text-xs font-medium text-slate-500">/ {plan.interval === "month" ? "month" : plan.interval === "term" ? "term" : "year"}</span></p>
                <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">{(plan.features || []).map((feature) => <li key={feature} className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" />{feature}</li>)}</ul>
                {!available && <p className="mt-4 text-xs text-amber-700 dark:text-amber-300">This catalogue entry is not approved for payment.</p>}
              </button>;
            })}
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <div className="flex items-center gap-2"><Wallet size={18} className="text-indigo-600" /><h3 className="text-lg font-bold text-slate-950 dark:text-white">Pay school subscription</h3></div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">An M-Pesa STK prompt is sent to the payer's phone. Payment remains pending until Daraja confirms it independently.</p>
        <form onSubmit={startCheckout} className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">Selected plan<select value={selectedPlan} onChange={(event) => setSelectedPlan(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"><option value="">Choose a plan</option>{plans.map((plan) => <option key={plan.code} value={plan.code}>{plan.name} — {money(plan.amount, plan.currency)} ({statusLabel(plan.status)})</option>)}</select></label>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">M-Pesa phone number<input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" placeholder="07XXXXXXXX" className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm dark:border-slate-700 dark:bg-slate-950" /></label>
          <button type="submit" disabled={!canCheckout || !phone.trim() || submitting} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"><CreditCard size={16} />{submitting ? "Starting…" : "Pay with M-Pesa"}</button>
        </form>
        {!canCheckout && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Checkout activates only when production Daraja is ready and a plan has been formally published. No charge can be made using draft pricing.</p>}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <div className="flex items-center gap-2"><Clock3 size={18} className="text-indigo-600" /><h3 className="text-lg font-bold text-slate-950 dark:text-white">Payment history</h3></div>
        <div className="mt-4 overflow-x-auto">
          {(data?.payment_history || []).length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800/70">No school subscription payments have been recorded yet.</p> : <table className="w-full min-w-[620px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-700"><th className="py-3 pr-4">Plan</th><th className="py-3 pr-4">Amount</th><th className="py-3 pr-4">Status</th><th className="py-3 pr-4">Date</th><th className="py-3">Reference</th></tr></thead><tbody>{data.payment_history.map((item) => <tr key={item.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800"><td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{statusLabel(item.plan_code)}</td><td className="py-3 pr-4">{money(item.amount, item.currency)}</td><td className="py-3 pr-4">{statusLabel(item.status)}</td><td className="py-3 pr-4">{dateLabel(item.created_at)}</td><td className="py-3 text-xs text-slate-500">{item.receipt || item.checkout_request_id || "Awaiting reference"}</td></tr>)}</tbody></table>}
        </div>
      </section>
      <p className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400"><ShieldCheck size={15} className="mt-0.5 shrink-0" />School staff access is governed by active school membership and role permissions. A Principal or authorised billing officer may pay, but the subscription remains owned by the school.</p>
    </div>
  );
}

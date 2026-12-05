import React, { useCallback, useEffect, useState } from "react";
import { CreditCard, Package, RefreshCw, ShieldCheck, Wallet } from "lucide-react";

const panel = "rounded-2xl border border-[#20334B] bg-[#0A1524]";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-cyan-700 px-3 py-2 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/10 disabled:cursor-not-allowed disabled:opacity-40";
const field = "mt-1.5 w-full rounded-lg border border-[#29415F] bg-[#0B1625] px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400/60";
const money = value => Number.isFinite(Number(value)) ? "KES " + Number(value).toLocaleString("en-KE") : "Price not configured";

export default function NexoraBillingCenter({ apiRequest }) {
  const [catalog, setCatalog] = useState(null);
  const [account, setAccount] = useState(null);
  const [phone, setPhone] = useState("");
  const [payment, setPayment] = useState(null);
  const [receipt, setReceipt] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError("");
    const [nextCatalog, nextAccount] = await Promise.all([
      apiRequest("/api/v1/billing/catalog"),
      apiRequest("/api/v1/billing/account"),
    ]);
    setCatalog(nextCatalog);
    setAccount(nextAccount);
    return { nextCatalog, nextAccount };
  }, [apiRequest]);

  useEffect(() => {
    let live = true;
    load().catch(cause => { if (live) setError(cause?.message || "Billing information could not be loaded."); });
    return () => { live = false; };
  }, [load]);

  const run = async (key, action) => {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const result = await action();
      if (result?.message) setNotice(result.message);
      return result;
    } catch (cause) {
      setError(cause?.message || "The billing request failed.");
      return null;
    } finally {
      setBusy("");
    }
  };

  const startCheckout = (productType, productId) => run("checkout:" + productId, async () => {
    const result = await apiRequest("/api/v1/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ product_type: productType, product_id: productId, payer_phone: phone.trim() }),
    });
    setPayment(result);
    setReceipt("");
    setPaymentStatus(result.status || "pending");
    setNotice("Payment reference created. Pay the exact amount and submit the M-PESA receipt for merchant reconciliation.");
    return result;
  });

  const submitReceipt = () => payment && run("claim", async () => {
    const result = await apiRequest("/api/v1/billing/payments/" + payment.payment_id + "/claim", {
      method: "POST",
      body: JSON.stringify({ mpesa_receipt: receipt.trim().toUpperCase(), paid_amount_kes: payment.amount_kes, payer_phone: phone.trim() }),
    });
    setPaymentStatus(result.status || "claimed");
    return { message: result.message || "Receipt submitted for verification." };
  });

  const checkPayment = () => payment && run("check", async () => {
    const result = await apiRequest("/api/v1/billing/payments/" + payment.payment_id);
    setPaymentStatus(result.status || "pending");
    if (result.status === "verified") await load();
    return { message: result.status === "verified" ? "Payment verified. Your purchase is active." : "Payment is still awaiting merchant reconciliation." };
  });

  const subscription = account?.advanced_services;
  const activeSubscription = subscription?.status === "active";
  const bundles = catalog?.export_bundles || [];
  const services = catalog?.advanced_services || [];
  const merchantReady = Boolean(catalog?.payment?.merchant_number_configured);

  return <div className="mx-auto w-full max-w-6xl space-y-4">
    <section className={panel + " p-4 sm:p-5"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="flex items-center gap-2 text-cyan-200"><Wallet size={18}/><span className="text-[10px] font-black tracking-[.18em]">NEXORA COMMERCE</span></div>
          <h2 className="mt-2 text-xl font-black text-white">Export credits & advanced services</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">Own your projects without a monthly lock-in. Purchase export bundles when you are ready to release, and add Advanced Services only when you need them.</p>
        </div>
        <button type="button" className={button} disabled={Boolean(busy)} onClick={() => run("refresh", load)}><RefreshCw size={13}/> Refresh</button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-cyan-900/60 bg-[#07111D] p-4"><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400"><Package size={14}/> Available export credits</div><div className="mt-2 text-3xl font-black tabular-nums text-cyan-200">{account ? Number(account.export_credits || 0).toLocaleString("en-KE") : "—"}</div><p className="mt-1 text-[10px] text-slate-500">One credit per successful platform export. Failed exports are refunded.</p></div>
        <div className="rounded-xl border border-[#29415F] bg-[#07111D] p-4"><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400"><ShieldCheck size={14}/> Advanced Services</div><div className={"mt-2 text-lg font-black " + (activeSubscription ? "text-emerald-300" : "text-slate-200")}>{activeSubscription ? "ACTIVE" : "NOT ACTIVE"}</div><p className="mt-1 text-[10px] text-slate-500">{subscription?.expires_at ? "Expires " + new Date(subscription.expires_at).toLocaleString() : "Optional 30-day access. No automatic renewal."}</p></div>
      </div>
    </section>

    <section className={panel + " p-4 sm:p-5"}>
      <div className="mb-3"><h3 className="text-sm font-black text-white">Export bundles</h3><p className="mt-1 text-[10px] leading-4 text-slate-400">Each export creates one deliverable for one platform. Export the same game again after improvements, or export it for another platform, using another credit.</p></div>
      <div className="grid gap-3 sm:grid-cols-3">
        {bundles.map(bundle => <article key={bundle.id} className="flex flex-col rounded-xl border border-[#29415F] bg-[#07111D] p-4">
          <div className="text-xs font-black text-white">{bundle.name}</div>
          <div className="mt-3 text-3xl font-black text-cyan-200 tabular-nums">{bundle.export_credits}</div><div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">platform exports</div>
          <p className="mt-3 min-h-9 text-[10px] leading-4 text-slate-400">{bundle.description}</p>
          <div className="mt-3 text-lg font-black text-white">{bundle.price_configured ? money(bundle.price_kes) : "Price pending"}</div>
          <button type="button" disabled={Boolean(busy) || !phone.trim() || !bundle.price_configured || !merchantReady} onClick={() => startCheckout("export_bundle", bundle.id)} className="mt-4 min-h-10 rounded-lg bg-cyan-400 px-3 py-2 text-xs font-black text-[#06101A] disabled:cursor-not-allowed disabled:opacity-40">{busy === "checkout:" + bundle.id ? "CREATING…" : "BUY EXPORT BUNDLE"}</button>
        </article>)}
      </div>
    </section>

    <section className={panel + " p-4 sm:p-5"}>
      <div className="mb-3"><h3 className="text-sm font-black text-white">Optional Advanced Services</h3><p className="mt-1 text-[10px] leading-4 text-slate-400">A separate 30-day service pass for advanced game monetization, analytics and publishing integrations. Buying it does not affect project access or export credits.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {services.map(service => <article key={service.id} className="rounded-xl border border-violet-900/50 bg-[#0E1424] p-4">
          <div className="text-xs font-black text-violet-200">{service.name}</div><div className="mt-3 text-2xl font-black text-white">{service.price_configured ? money(service.price_kes) : "Price pending"}</div>
          <div className="mt-1 text-[10px] text-slate-400">{service.period_days} days · manual renewal · no auto-charge</div>
          <p className="mt-3 text-[10px] leading-4 text-slate-400">{service.description}</p>
          <button type="button" disabled={Boolean(busy) || !phone.trim() || !service.price_configured || !merchantReady} onClick={() => startCheckout("advanced_service", service.id)} className="mt-4 min-h-10 w-full rounded-lg border border-violet-600 bg-violet-950/50 px-3 py-2 text-xs font-black text-violet-100 disabled:cursor-not-allowed disabled:opacity-40">{activeSubscription ? "EXTEND ADVANCED SERVICES" : "ACTIVATE ADVANCED SERVICES"}</button>
        </article>)}
      </div>
    </section>

    <section className={panel + " p-4 sm:p-5"}>
      <h3 className="text-sm font-black text-white">M-PESA payment details</h3>
      <label className="mt-3 block text-[10px] font-bold text-slate-400">PAYER PHONE NUMBER<input className={field} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} placeholder="e.g. 07xx xxx xxx"/></label>
      <div className="mt-3 rounded-xl border border-[#29415F] bg-[#07111D] p-3 text-[10px] leading-5 text-slate-400">
        <div className="font-bold text-slate-200">Pochi la Biashara · {catalog?.payment?.merchant_number || "Merchant number not configured"}</div>
        <p>{catalog?.payment?.instructions || "Complete payment and provide the transaction receipt. Purchases are activated only after merchant reconciliation."}</p>
        {!merchantReady && <p className="mt-2 text-amber-200">Checkout is unavailable until the NEXORA merchant number and approved prices are configured on the billing service.</p>}
      </div>
      {payment && <div className="mt-3 rounded-xl border border-cyan-900/60 bg-[#07111D] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-xs text-white">Payment reference · {payment.reference}</b><span className="text-[9px] font-black uppercase text-amber-200">{paymentStatus}</span></div>
        <div className="mt-2 text-xl font-black text-cyan-200">{money(payment.amount_kes)}</div><div className="mt-1 text-[10px] text-slate-400">Pay to {payment.merchant_number}. Expires {payment.expires_at ? new Date(payment.expires_at).toLocaleString() : "in 24 hours"}.</div>
        <ol className="mt-2 list-decimal space-y-1 pl-4 text-[10px] leading-4 text-slate-400">{(payment.instructions || []).map(item => <li key={item}>{item}</li>)}</ol>
        <label className="mt-3 block text-[10px] font-bold text-slate-400">M-PESA RECEIPT CODE<input className={field} value={receipt} onChange={event => setReceipt(event.target.value.toUpperCase())} maxLength={24} placeholder="Enter the transaction code"/></label>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={button} disabled={Boolean(busy) || receipt.trim().length < 8} onClick={submitReceipt}>{busy === "claim" ? "SUBMITTING…" : "SUBMIT RECEIPT"}</button><button type="button" className={button} disabled={Boolean(busy)} onClick={checkPayment}>{busy === "check" ? "CHECKING…" : "CHECK STATUS"}</button></div>
      </div>}
    </section>

    {notice && <div role="status" className="rounded-xl border border-emerald-900/60 bg-emerald-950/20 p-3 text-xs text-emerald-200">{notice}</div>}
    {error && <div role="alert" className="rounded-xl border border-rose-900/60 bg-rose-950/20 p-3 text-xs text-rose-200">{error}</div>}
    <p className="px-1 text-[10px] leading-5 text-slate-500">Your projects remain available even when your export credits or Advanced Services pass run out. Credentials for signing and publisher accounts are configured separately on your local computer and are never submitted to this billing service.</p>
  </div>;
}

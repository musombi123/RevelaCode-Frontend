import React, { useCallback, useEffect, useState } from "react";
import { LockKeyhole, ShieldCheck, Smartphone, Globe, Monitor, Plus, Trash2, Save, RefreshCw, Wallet } from "lucide-react";

const panel = "rounded-2xl border border-[#20334B] bg-[#0A1524] p-4 sm:p-5";
const field = "mt-1.5 w-full rounded-lg border border-[#29415F] bg-[#07111D] px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400/60";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-cyan-700 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-500/10 disabled:cursor-not-allowed disabled:opacity-40";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-cyan-400 px-3 py-2 text-xs font-black text-[#06101A] disabled:cursor-not-allowed disabled:opacity-40";

const DEFAULT_SETTINGS = {
  addons: { analytics: false, rewarded_ads: false, in_app_purchases: false, premium_content: false },
  ads: { provider: "none", app_id: "", android_unit_id: "", ios_unit_id: "", placements: [], test_mode: true },
  player_subscriptions: [],
};

export default function NexoraPublishingSetup({ project, apiRequest, localAgentConnected, onNavigate }) {
  const [targets, setTargets] = useState(["android", "web", "windows"]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [signing, setSigning] = useState(null);
  const [keystore, setKeystore] = useState(null);
  const [keyAlias, setKeyAlias] = useState("");
  const [keystorePassword, setKeystorePassword] = useState("");
  const [account, setAccount] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const projectId = project?.id;

  const load = useCallback(async () => {
    if (!projectId) return;
    setError("");
    const [publishing, monetization, signingStatus, billing] = await Promise.all([
      apiRequest("/api/v1/desktop/projects/" + encodeURIComponent(projectId) + "/publishing"),
      apiRequest("/api/v1/desktop/projects/" + encodeURIComponent(projectId) + "/monetization"),
      apiRequest("/api/v1/desktop/projects/" + encodeURIComponent(projectId) + "/credentials/android-signing"),
      apiRequest("/api/v1/billing/account"),
    ]);
    setTargets(Array.isArray(publishing.targets) ? publishing.targets : ["android", "web", "windows"]);
    setSettings({
      addons: { ...DEFAULT_SETTINGS.addons, ...(monetization.addons || {}) },
      ads: { ...DEFAULT_SETTINGS.ads, ...(monetization.ads || {}) },
      player_subscriptions: Array.isArray(monetization.player_subscriptions) ? monetization.player_subscriptions : [],
    });
    setSigning(signingStatus);
    setAccount(billing);
  }, [apiRequest, projectId]);

  useEffect(() => {
    let live = true;
    if (projectId && localAgentConnected) {
      load().catch(cause => { if (live) setError(cause?.message || "Publishing setup could not be loaded."); });
    }
    return () => { live = false; };
  }, [load, projectId, localAgentConnected]);

  const run = async (key, action, successMessage) => {
    setBusy(key); setError(""); setNotice("");
    try {
      const result = await action();
      if (successMessage) setNotice(successMessage);
      return result;
    } catch (cause) {
      setError(cause?.message || "Publishing setup could not be saved.");
      return null;
    } finally { setBusy(""); }
  };

  const toggleTarget = target => setTargets(current => current.includes(target) ? current.filter(item => item !== target) : [...current, target]);
  const updateAddon = (key, value) => setSettings(current => ({
    ...current,
    addons: { ...current.addons, [key]: value },
    ads: key === "rewarded_ads"
      ? { ...current.ads, provider: value ? "admob" : "none", placements: value ? current.ads.placements : [] }
      : current.ads,
    player_subscriptions: key === "in_app_purchases" && !value ? [] : current.player_subscriptions,
  }));
  const updateAds = (key, value) => setSettings(current => ({ ...current, ads: { ...current.ads, [key]: value } }));
  const updateSubscription = (index, key, value) => setSettings(current => ({
    ...current,
    player_subscriptions: current.player_subscriptions.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item),
  }));
  const addSubscription = () => {
    setSettings(current => ({ ...current, addons: { ...current.addons, in_app_purchases: true },
      player_subscriptions: [...current.player_subscriptions, { product_id: "", display_name: "", billing_period: "monthly", price_label: "" }] }));
  };
  const removeSubscription = index => setSettings(current => ({ ...current, player_subscriptions: current.player_subscriptions.filter((_, itemIndex) => itemIndex !== index) }));

  const saveTargets = () => run("targets", async () => {
    return await apiRequest("/api/v1/desktop/projects/" + encodeURIComponent(projectId) + "/publishing", {
      method: "PUT", body: JSON.stringify({ targets }),
    });
  }, "Release platforms saved to this project.");

  const saveMonetization = () => run("monetization", async () => {
    const response = await apiRequest("/api/v1/desktop/projects/" + encodeURIComponent(projectId) + "/monetization", {
      method: "PUT", body: JSON.stringify(settings),
    });
    setSettings(response.manifest);
    return response;
  }, "Game monetization settings saved to this project on your computer.");

  const saveAndroidSigning = () => run("signing", async () => {
    if (!keystore) throw new Error("Select your Android keystore file first.");
    if (!keyAlias.trim()) throw new Error("Enter the keystore key alias.");
    if (!keystorePassword) throw new Error("Enter the keystore password.");
    const body = new FormData();
    body.append("keystore", keystore);
    body.append("key_alias", keyAlias.trim());
    body.append("keystore_password", keystorePassword);
    const response = await apiRequest("/api/v1/desktop/projects/" + encodeURIComponent(projectId) + "/credentials/android-signing", {
      method: "POST", body,
    });
    setSigning(response);
    setKeystore(null);
    setKeystorePassword("");
    return response;
  }, "Android signing credentials stored locally in the computer's operating-system credential vault.");

  const removeAndroidSigning = () => run("remove-signing", async () => {
    const response = await apiRequest("/api/v1/desktop/projects/" + encodeURIComponent(projectId) + "/credentials/android-signing", { method: "DELETE" });
    setSigning({ configured: false, secrets_returned: false });
    return response;
  }, "Android signing credentials removed from this computer.");

  const hasAdvanced = Boolean(account?.advanced_services?.status === "active");
  const advancedSelected = Object.values(settings.addons || {}).some(Boolean);

  if (!projectId) return <section className={panel}><h2 className="text-sm font-black text-white">Publishing & Monetization Setup</h2><p className="mt-2 text-xs text-slate-400">Open a project first. Publishing credentials and game monetization settings are stored separately for each project.</p></section>;

  return <div className="mx-auto w-full max-w-5xl space-y-4">
    <section className={panel}>
      <div className="flex items-center gap-2 text-cyan-200"><ShieldCheck size={18}/><span className="text-[10px] font-black tracking-[.18em]">RELEASE CONFIGURATION</span></div>
      <h2 className="mt-2 text-xl font-black text-white">Publish your game</h2>
      <p className="mt-1 text-xs leading-5 text-slate-400">Choose the platforms you intend to ship to. The actual builds run on your paired computer, not on a hosted build worker.</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {[["android","Android",Smartphone,"APK / AAB"],["web","Web",Globe,"HTML5 / Web"],["windows","Windows",Monitor,"Desktop build"],["linux","Linux",Monitor,"Desktop build"]].map(([id,label,Icon,description]) =>
          <button key={id} type="button" onClick={() => toggleTarget(id)} aria-pressed={targets.includes(id)}
            className={"flex items-center gap-3 rounded-xl border p-3 text-left " + (targets.includes(id) ? "border-cyan-500/70 bg-cyan-500/10" : "border-[#29415F] bg-[#07111D]")}>
            <Icon size={19} className={targets.includes(id) ? "text-cyan-200" : "text-slate-500"}/>
            <span className="min-w-0"><b className="block text-xs text-white">{label}</b><span className="text-[9px] text-slate-500">{description}</span></span>
            <span className={"ml-auto h-4 w-4 rounded-full border " + (targets.includes(id) ? "border-cyan-300 bg-cyan-300" : "border-slate-600")}/>
          </button>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-[10px] text-slate-500">Each new platform export consumes one export credit after the build completes. Re-exporting an improved version also uses one credit. Project access and editing do not expire.</p><button type="button" disabled={!localAgentConnected || Boolean(busy) || !targets.length} onClick={saveTargets} className={button}>{busy === "targets" ? "SAVING…" : "SAVE RELEASE TARGETS"}</button></div>
    </section>

    {targets.includes("android") && <section className={panel}>
      <div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-emerald-200"><LockKeyhole size={17}/><span className="text-[10px] font-black tracking-wider">ANDROID RELEASE SIGNING</span></div><h3 className="mt-2 text-sm font-black text-white">Secure signing keystore</h3><p className="mt-1 text-[10px] leading-5 text-slate-400">Required for signed Release APKs and AABs. Debug APKs for local testing do not require release signing credentials.</p></div>
        <span className={"rounded-full border px-2 py-1 text-[9px] font-black " + (signing?.configured ? "border-emerald-700 text-emerald-200" : "border-amber-700 text-amber-200")}>{signing?.configured ? "CONFIGURED" : "NOT CONFIGURED"}</span>
      </div>
      {signing?.configured && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-900/60 bg-emerald-950/20 p-3"><div className="min-w-0 text-[10px] text-emerald-100"><b>{signing.keystore_filename || "Android keystore"}</b><span className="block mt-1 text-emerald-300/70">Alias: {signing.key_alias || "Saved"} · Password held in OS credential vault</span></div><button type="button" disabled={Boolean(busy)} onClick={removeAndroidSigning} className="rounded-lg border border-rose-900 px-3 py-2 text-[9px] font-bold text-rose-200 disabled:opacity-40">{busy === "remove-signing" ? "REMOVING…" : "REMOVE"}</button></div>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-[10px] font-bold text-slate-400 sm:col-span-2">KEYSTORE FILE (.JKS / .KEYSTORE)<input type="file" accept=".jks,.keystore" onChange={event => setKeystore(event.target.files?.[0] || null)} className={field}/><span className="mt-1 block font-normal text-slate-500">{keystore?.name || "Select your existing Android signing keystore. The file goes directly to the local agent over loopback."}</span></label>
        <label className="block text-[10px] font-bold text-slate-400">KEY ALIAS<input className={field} autoComplete="off" value={keyAlias} onChange={event => setKeyAlias(event.target.value)} placeholder="Your keystore alias"/></label>
        <label className="block text-[10px] font-bold text-slate-400">KEYSTORE PASSWORD<input className={field} type="password" autoComplete="new-password" value={keystorePassword} onChange={event => setKeystorePassword(event.target.value)} placeholder="Stored in local OS vault"/></label>
      </div>
      <button type="button" disabled={!localAgentConnected || Boolean(busy) || !keystore || !keyAlias.trim() || !keystorePassword} onClick={saveAndroidSigning} className={primary + " mt-3"}>{busy === "signing" ? "SECURING…" : "SAVE SIGNING CREDENTIALS LOCALLY"}</button>
      <p className="mt-3 text-[9px] leading-4 text-slate-500">NEXORA never sends the keystore or password to the cloud. The password is retrieved from Windows Credential Manager, macOS Keychain or Linux Secret Service only when the local Godot export starts. Keep your own encrypted backup of the keystore; losing it can prevent future updates to an app already distributed under that signing identity.</p>
    </section>}

    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-black text-white">How will this game earn revenue?</h3><p className="mt-1 text-[10px] text-slate-400">Configure your own game's revenue model. Revenue goes to your connected publisher/payment accounts.</p></div><div className={"rounded-full border px-2 py-1 text-[9px] font-black " + (hasAdvanced ? "border-emerald-700 text-emerald-200" : "border-violet-800 text-violet-200")}>{hasAdvanced ? "ADVANCED SERVICES ACTIVE" : "OPTIONAL ADVANCED PASS"}</div></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {[
          ["rewarded_ads","Mobile advertisements (AdMob)","Connect your Android AdMob app and ad-unit IDs."],
          ["in_app_purchases","Player purchases and subscriptions","Create your own in-game product and subscription IDs."],
          ["premium_content","Premium levels / content","Use game-side entitlement checks for paid content."],
          ["analytics","Game analytics","Collect the local event schema for your game."],
        ].map(([key,label,desc]) => <label key={key} className="flex cursor-pointer gap-3 rounded-xl border border-[#29415F] bg-[#07111D] p-3"><input type="checkbox" checked={Boolean(settings.addons[key])} onChange={event => updateAddon(key,event.target.checked)} className="mt-0.5 accent-cyan-400"/><span><b className="block text-xs text-slate-100">{label}</b><span className="mt-1 block text-[9px] leading-4 text-slate-500">{desc}</span></span></label>)}
      </div>

      {settings.addons.rewarded_ads && <div className="mt-3 rounded-xl border border-[#29415F] bg-[#07111D] p-3">
        <h4 className="text-xs font-black text-amber-200">AdMob configuration</h4>
        <p className="mt-1 text-[9px] leading-4 text-slate-500">Enter the public application and ad-unit identifiers from your own AdMob account. Start in test mode until the real SDK is integrated and verified.</p>
        <label className="mt-3 block text-[10px] font-bold text-slate-400">ADMOB APP ID<input className={field} value={settings.ads.app_id || ""} onChange={event => updateAds("app_id",event.target.value)} placeholder="ca-app-pub-...~..."/></label>
        <label className="mt-3 block text-[10px] font-bold text-slate-400">ANDROID AD UNIT ID<input className={field} value={settings.ads.android_unit_id || ""} onChange={event => updateAds("android_unit_id",event.target.value)} placeholder="ca-app-pub-.../..."/></label>
        <label className="mt-3 block text-[10px] font-bold text-slate-400">IOS AD UNIT ID (OPTIONAL)<input className={field} value={settings.ads.ios_unit_id || ""} onChange={event => updateAds("ios_unit_id",event.target.value)} placeholder="ca-app-pub-.../..."/></label>
        <div className="mt-3 flex flex-wrap gap-3">{[["rewarded_continue","Rewarded continue"],["rewarded_bonus","Rewarded bonus"],["interstitial_between_levels","Interstitial between levels"],["banner_menu","Menu banner"]].map(([value,label])=><label key={value} className="flex items-center gap-2 text-[10px] text-slate-300"><input type="checkbox" checked={(settings.ads.placements || []).includes(value)} onChange={event => updateAds("placements", event.target.checked ? [...(settings.ads.placements || []),value] : (settings.ads.placements || []).filter(item => item !== value))} className="accent-cyan-400"/>{label}</label>)}</div>
        <label className="mt-3 flex items-center gap-2 text-[10px] text-slate-300"><input type="checkbox" checked={settings.ads.test_mode !== false} onChange={event => updateAds("test_mode",event.target.checked)} className="accent-cyan-400"/>Keep advertising in test mode</label>
      </div>}

      {settings.addons.in_app_purchases && <div className="mt-3 rounded-xl border border-[#29415F] bg-[#07111D] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-xs font-black text-violet-200">Your in-game subscription plans</h4><p className="mt-1 text-[9px] text-slate-500">These are products sold by your game, not Nexora subscriptions. Product IDs must match the store configuration.</p></div><button type="button" onClick={addSubscription} className={button}><Plus size={13}/> Add plan</button></div>
        <div className="mt-3 space-y-2">{settings.player_subscriptions.map((item,index)=><div key={index} className="grid gap-2 rounded-lg border border-slate-800 p-2 sm:grid-cols-2">
          <label className="text-[9px] font-bold text-slate-400">PRODUCT ID<input className={field} value={item.product_id} onChange={event=>updateSubscription(index,"product_id",event.target.value)} placeholder="com.studio.game.premium"/></label>
          <label className="text-[9px] font-bold text-slate-400">DISPLAY NAME<input className={field} value={item.display_name} onChange={event=>updateSubscription(index,"display_name",event.target.value)} placeholder="Premium Player"/></label>
          <label className="text-[9px] font-bold text-slate-400">BILLING PERIOD<select className={field} value={item.billing_period} onChange={event=>updateSubscription(index,"billing_period",event.target.value)}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></select></label>
          <div className="flex items-end gap-2"><label className="min-w-0 flex-1 text-[9px] font-bold text-slate-400">DISPLAY PRICE (OPTIONAL)<input className={field} value={item.price_label || ""} onChange={event=>updateSubscription(index,"price_label",event.target.value)} placeholder="KES 199 / month"/></label><button type="button" aria-label="Remove subscription plan" onClick={()=>removeSubscription(index)} className="mb-0.5 rounded-lg border border-rose-900 p-2 text-rose-200"><Trash2 size={14}/></button></div>
        </div>)}</div>
        {!settings.player_subscriptions.length && <p className="mt-3 rounded-lg border border-dashed border-slate-700 p-3 text-center text-[10px] text-slate-500">No player subscription products yet. Add the plans your game will offer.</p>}
      </div>}

      {advancedSelected && !hasAdvanced && <div className="mt-3 rounded-xl border border-violet-900/60 bg-violet-950/20 p-3 text-[10px] leading-5 text-violet-100"><b>Advanced Services pass required.</b> You can keep working on your game, but advanced monetization, subscription and analytics settings unlock after purchasing the optional 30-day service pass. <button type="button" onClick={()=>onNavigate?.("billing")} className="ml-1 inline-flex items-center gap-1 font-black underline"><Wallet size={12}/> View Billing</button></div>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#20334B] pt-3"><p className="max-w-xl text-[9px] leading-4 text-slate-500">Current manifests are configuration only. Ad SDK, store billing SDK, purchase verification and entitlement runtime must be integrated and tested before enabling real transactions in a published game.</p><button type="button" className={primary} disabled={!localAgentConnected || Boolean(busy) || (advancedSelected && !hasAdvanced)} onClick={saveMonetization}><Save size={13}/>{busy === "monetization" ? "SAVING…" : "SAVE GAME MONETIZATION"}</button></div>
    </section>

    {!localAgentConnected && <div role="status" className="rounded-xl border border-amber-900/60 bg-amber-950/20 p-3 text-xs text-amber-100">Connect your computer to manage project publishing credentials. Your local publishing setup is not uploaded to the cloud.</div>}
    {notice && <div role="status" className="rounded-xl border border-emerald-900/60 bg-emerald-950/20 p-3 text-xs text-emerald-200">{notice}</div>}
    {error && <div role="alert" className="rounded-xl border border-rose-900/60 bg-rose-950/20 p-3 text-xs text-rose-200">{error}</div>}
    <div className="flex justify-end"><button type="button" disabled={!localAgentConnected || Boolean(busy)} onClick={()=>run("refresh",load)} className={button}><RefreshCw size={13}/> Refresh publishing setup</button></div>
  </div>;
}

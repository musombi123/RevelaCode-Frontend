import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, CalendarDays, Camera, CheckCircle2, ChevronDown, Circle,
  Clock3, ImagePlus, Leaf, Loader2, Plus, RefreshCw, Sprout, Tractor,
  Upload, Wheat,
} from "lucide-react";
import { useJumuiyaApi } from "@/services/jumuiyaApi.jsx";
import { useAuth } from "@/context/AuthContext.jsx";
import { REVELAAI_ORIGIN } from "@/config/serviceOrigins.js";

const STAGES = [
  ["land_clearing", "Land clearing"], ["ploughing", "Ploughing"],
  ["harrowing", "Harrowing"], ["planting", "Planting"],
  ["germination", "Germination"], ["weeding", "Weeding"],
  ["fertilising", "Fertilising"], ["pest_monitoring", "Pest monitoring"],
  ["disease_monitoring", "Disease monitoring"], ["flowering", "Flowering"],
  ["fruiting", "Fruiting"], ["maturity", "Maturity"],
  ["harvesting", "Harvesting"], ["post_harvest", "Post-harvest"],
];
const today = () => new Date().toISOString().slice(0, 10);
const idOf = (item) => String(item?.id || item?._id || "");
const unwrap = (value, key) => {
  const data = value?.data ?? value;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.items)) return data.items;
  return [];
};
const stageLabel = (key) => STAGES.find(([value]) => value === key)?.[1] || String(key || "Farm observation").replaceAll("_", " ");

function Field({ label, children }) {
  return <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">{label}<span className="mt-1.5 block">{children}</span></label>;
}
const inputClass = "w-full rounded-xl border border-[#DCE5E1] bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white";

export default function ShambaCropJourneyDashboard() {
  const {
    getFarms, getCrops, getCropJourney, uploadCropStagePhoto,
    getCropJourneyPhoto, createCropTask, updateCropTask, saveCropStageAnalysis,
  } = useJumuiyaApi();
  const [farms, setFarms] = useState([]);
  const [crops, setCrops] = useState([]);
  const [farmId, setFarmId] = useState("");
  const [cropId, setCropId] = useState("");
  const [journey, setJourney] = useState({ stages: [], tasks: [] });
  const [photos, setPhotos] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stageForm, setStageForm] = useState({ stage: "land_clearing", recorded_date: today(), notes: "", file: null });
  const [photoInputKey, setPhotoInputKey] = useState(0);
  const [analysisBusyId, setAnalysisBusyId] = useState("");
  const { getAccessToken, getTokenType } = useAuth();
  const [taskForm, setTaskForm] = useState({ title: "", stage: "ploughing", due_date: "", priority: "normal", description: "" });

  const loadFarms = useCallback(async () => {
    const result = await getFarms();
    const list = unwrap(result, "farms").filter((farm) => farm?.status !== "deleted");
    setFarms(list);
    setFarmId((current) => current && list.some((farm) => idOf(farm) === current) ? current : idOf(list[0]));
  }, [getFarms]);

  const loadCrops = useCallback(async () => {
    if (!farmId) { setCrops([]); setCropId(""); return; }
    const result = await getCrops(farmId);
    const list = unwrap(result, "crops").filter((crop) => !["deleted", "harvested"].includes(String(crop?.status || "").toLowerCase()));
    setCrops(list);
    setCropId((current) => current && list.some((crop) => idOf(crop) === current) ? current : idOf(list[0]));
  }, [farmId, getCrops]);

  const loadJourney = useCallback(async () => {
    if (!farmId || !cropId) { setJourney({ stages: [], tasks: [] }); return; }
    const result = await getCropJourney(farmId, cropId);
    const data = result?.data ?? result;
    setJourney({ stages: Array.isArray(data?.stages) ? data.stages : [], tasks: Array.isArray(data?.tasks) ? data.tasks : [] });
  }, [farmId, cropId, getCropJourney]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true); setError("");
      try { await loadFarms(); }
      catch (err) { if (active) setError(err?.message || "Unable to load your farms."); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [loadFarms]);

  useEffect(() => {
    let active = true;
    if (!farmId) return undefined;
    (async () => {
      try { setError(""); await loadCrops(); }
      catch (err) { if (active) setError(err?.message || "Unable to load crops for this farm."); }
    })();
    return () => { active = false; };
  }, [farmId, loadCrops]);

  useEffect(() => {
    let active = true;
    if (!farmId || !cropId) { setJourney({ stages: [], tasks: [] }); return undefined; }
    (async () => {
      try { setError(""); await loadJourney(); }
      catch (err) { if (active) setError(err?.message || "Unable to load the crop journey. Check farm-rights review and try again."); }
    })();
    return () => { active = false; };
  }, [farmId, cropId, loadJourney]);

  useEffect(() => {
    let active = true;
    const urls = {};
    (async () => {
      const records = journey.stages.filter((record) => record.photo_file_id);
      await Promise.all(records.map(async (record) => {
        try {
          const blob = await getCropJourneyPhoto(farmId, cropId, record.photo_file_id);
          if (active) urls[idOf(record)] = URL.createObjectURL(blob);
        } catch { /* inaccessible media remains represented by its saved record */ }
      }));
      if (active) setPhotos(urls);
      else Object.values(urls).forEach(URL.revokeObjectURL);
    })();
    return () => { active = false; Object.values(urls).forEach(URL.revokeObjectURL); };
  }, [journey.stages, farmId, cropId, getCropJourneyPhoto]);

  const selectedFarm = useMemo(() => farms.find((farm) => idOf(farm) === farmId), [farms, farmId]);
  const selectedCrop = useMemo(() => crops.find((crop) => idOf(crop) === cropId), [crops, cropId]);
  const completedStages = new Set(journey.stages.map((record) => record.stage));
  const nextStage = STAGES.find(([key]) => !completedStages.has(key));

  const runStageAnalysis = async (record, file) => {
    const recordId = idOf(record);
    if (!recordId || !file) throw new Error("The saved photo record or image is unavailable.");
    if (!REVELAAI_ORIGIN) throw new Error("RevelaAI vision service is not configured for this environment.");
    const token = typeof getAccessToken === "function" ? await getAccessToken() : "";
    if (!token) throw new Error("Sign in again to authorize crop-photo analysis.");
    const bitmap = await createImageBitmap(file);
    let imageBlob;
    try {
      const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      imageBlob = await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not prepare the crop image for analysis.")), "image/jpeg", 0.84));
    } finally { bitmap.close?.(); }
    if (imageBlob.size > 4 * 1024 * 1024) throw new Error("This photograph is too large for vision analysis after compression. Please upload a smaller image.");
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
      reader.onerror = () => reject(new Error("Could not read the crop photograph."));
      reader.readAsDataURL(imageBlob);
    });
    const analysisResponse = await fetch(REVELAAI_ORIGIN + "/api/vision/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `${getTokenType?.() || "Bearer"} ${String(token).replace(/^Bearer\\s+/i, "")}`,
      },
      body: JSON.stringify({
        hub: "shamba",
        analysisType: "crop_stage",
        userId: String(record.owner_user_id || ""),
        mimeType: "image/jpeg",
        image: base64,
        prompt: "Assess the visible crop development against the farmer-selected stage. Identify visible growth indicators and stress only where supported. Give practical next field checks. Do not invent measurements or a definitive diagnosis.",
        analysisContext: {
          farm_name: selectedFarm?.name || "",
          county: selectedFarm?.county || "",
          crop_name: selectedCrop?.name || selectedCrop?.crop_name || record.crop_name || "",
          growth_stage: record.stage || stageForm.stage,
          notes: record.notes || stageForm.notes || "",
        },
      }),
    });
    const visionPayload = await analysisResponse.json().catch(() => ({}));
    if (!analysisResponse.ok || visionPayload?.status === "error") {
      throw new Error(visionPayload?.message || visionPayload?.detail || "RevelaAI could not analyze this photograph.");
    }
    const result = visionPayload?.data || visionPayload;
    let analysis = result?.analysis;
    if (!analysis && result?.visionObservation) {
      try { analysis = JSON.parse(result.visionObservation); } catch { /* non-JSON diagnostic is not persisted as structured analysis */ }
    }
    if (!analysis || typeof analysis !== "object") throw new Error("RevelaAI returned no structured crop-stage observations.");
    await saveCropStageAnalysis(farmId, cropId, recordId, {
      analysis_type: "crop_stage",
      analysis,
      provider: result.provider || "RevelaAI",
      model: result.model || "",
    });
  };

  const retryStageAnalysis = async (record) => {
    const recordId = idOf(record);
    setAnalysisBusyId(recordId); setError(""); setNotice("");
    try {
      const blob = await getCropJourneyPhoto(farmId, cropId, record.photo_file_id);
      const file = new File([blob], record.photo_filename || "crop-stage-photo.jpg", { type: blob.type || record.content_type || "image/jpeg" });
      await runStageAnalysis(record, file);
      await loadJourney();
      setNotice("RevelaAI analysis completed and linked to the original crop-stage record.");
    } catch (err) { setError(err?.message || "Crop photo analysis failed. The uploaded record remains saved for retry."); }
    finally { setAnalysisBusyId(""); }
  };

  const saveStage = async (event) => {
    event.preventDefault();
    if (!stageForm.file) { setError("Choose a photo for this crop-stage record."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const uploaded = await uploadCropStagePhoto(farmId, cropId, stageForm);
      const record = uploaded?.data ?? uploaded;
      setStageForm((current) => ({ ...current, notes: "", file: null }));
      setPhotoInputKey((key) => key + 1);
      await loadJourney();
      try {
        setAnalysisBusyId(idOf(record));
        await runStageAnalysis(record, event.currentTarget?.querySelector('input[type="file"]')?.files?.[0] || stageForm.file);
        await loadJourney();
        setNotice("Photo saved. RevelaAI completed its crop-stage assessment and linked the observations to farm history.");
      } catch (analysisError) {
        setNotice("Photo saved securely. AI analysis is pending: " + (analysisError?.message || "vision service unavailable") + ". Retry it from the evidence log.");
      } finally { setAnalysisBusyId(""); }
    } catch (err) { setError(err?.message || "Unable to save the crop-stage record."); }
    finally { setBusy(false); }
  };

  const saveTask = async (event) => {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await createCropTask(farmId, cropId, taskForm);
      setTaskForm({ title: "", stage: nextStage?.[0] || "ploughing", due_date: "", priority: "normal", description: "" });
      await loadJourney();
      setNotice("Farm task saved to the crop's operations record.");
    } catch (err) { setError(err?.message || "Unable to save this crop task."); }
    finally { setBusy(false); }
  };

  const generateChecklist = async () => {
    setBusy(true); setError(""); setNotice("");
    const templates = [
      ["land_clearing", "Clear and inspect the field"],
      ["ploughing", "Plough the field"],
      ["harrowing", "Harrow and prepare seedbed"],
      ["planting", "Plant the crop"],
      ["germination", "Check germination and plant population"],
      ["weeding", "Weed the crop"],
      ["fertilising", "Apply planned fertiliser or manure"],
      ["pest_monitoring", "Inspect for pests"],
      ["disease_monitoring", "Inspect for crop disease"],
      ["flowering", "Monitor flowering"],
      ["fruiting", "Monitor fruit or grain formation"],
      ["maturity", "Check crop maturity"],
      ["harvesting", "Harvest the crop"],
      ["post_harvest", "Dry, sort and store produce"],
    ];
    try {
      for (const [stage, title] of templates) {
        await createCropTask(farmId, cropId, { title, stage, priority: "normal", description: "Standard crop-cycle checklist item. Confirm the actual date and field conditions before marking complete." });
      }
      await loadJourney();
      setNotice("The full crop-cycle checklist has been created. Add due dates to tasks that need calendar reminders.");
    } catch (err) {
      await loadJourney().catch(() => {});
      setError(err?.message || "The checklist could not be completed. Any successfully saved tasks remain in your records.");
    } finally { setBusy(false); }
  };

  const setTaskStatus = async (task, status) => {
    setBusy(true); setError(""); setNotice("");
    try {
      await updateCropTask(farmId, cropId, idOf(task), { status });
      await loadJourney();
      setNotice("Task status updated.");
    } catch (err) { setError(err?.message || "Unable to update this task."); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="mx-auto max-w-6xl p-5"><div className="h-40 animate-pulse rounded-3xl bg-slate-100 dark:bg-slate-900"/></div>;

  return <div className="mx-auto w-full max-w-6xl space-y-5 pb-8">
    <header className="overflow-hidden rounded-[26px] bg-[#103D2D] p-5 text-white shadow-lg sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl"><p className="text-xs font-black uppercase tracking-[.18em] text-emerald-200">Shamba · Production tracking</p><h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Crop Journey & Farm Tasks</h1><p className="mt-2 text-sm leading-6 text-emerald-50/80">Track each crop from land preparation through harvesting. Save dated field observations and photographs so RevelaAI can use the real history of this farm when providing guidance.</p></div>
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-lime-200"><Sprout size={25}/></span>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="rounded-xl bg-white/10 p-3"><p className="text-xs text-emerald-100/75">Stage records</p><p className="mt-1 text-2xl font-black">{journey.stages.length}</p></div>
        <div className="rounded-xl bg-white/10 p-3"><p className="text-xs text-emerald-100/75">Tasks open</p><p className="mt-1 text-2xl font-black">{journey.tasks.filter((task) => !["completed", "cancelled"].includes(task.status)).length}</p></div>
        <div className="col-span-2 rounded-xl bg-white/10 p-3 sm:col-span-1"><p className="text-xs text-emerald-100/75">Next stage to record</p><p className="mt-1 text-base font-black">{nextStage?.[1] || "All stages recorded"}</p></div>
      </div>
    </header>

    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">{error}</div>}
    {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}</div>}

    <section className="grid gap-3 rounded-2xl border border-[#DCE7DE] bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-2">
      <Field label="Farm"><select className={inputClass} value={farmId} onChange={(event) => setFarmId(event.target.value)}><option value="">Choose a farm</option>{farms.map((farm) => <option key={idOf(farm)} value={idOf(farm)}>{farm.name || "Unnamed farm"} · {farm.location || farm.town || farm.county || "Location not recorded"}</option>)}</select></Field>
      <Field label="Crop"><select className={inputClass} value={cropId} onChange={(event) => setCropId(event.target.value)}><option value="">Choose a crop</option>{crops.map((crop) => <option key={idOf(crop)} value={idOf(crop)}>{crop.name || crop.crop_name || "Crop"}</option>)}</select></Field>
      {selectedFarm && <p className="text-xs text-slate-500 dark:text-slate-400 sm:col-span-2">Selected farm: <strong>{selectedFarm.name}</strong>{selectedCrop ? " · Crop: " + (selectedCrop.name || selectedCrop.crop_name) : ""}</p>}
    </section>

    {!farms.length ? <section className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/60 p-6 text-center dark:border-emerald-900 dark:bg-emerald-950/20"><Tractor className="mx-auto text-emerald-700 dark:text-emerald-300" size={30}/><h2 className="mt-3 font-black text-slate-900 dark:text-white">Register your first farm</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Crop journeys belong to a real farm record. Add a farm and crop before recording field progress.</p></section> : !crops.length ? <section className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/60 p-6 text-center dark:border-emerald-900 dark:bg-emerald-950/20"><Leaf className="mx-auto text-emerald-700 dark:text-emerald-300" size={30}/><h2 className="mt-3 font-black text-slate-900 dark:text-white">Add a crop to begin its journey</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Create a crop in Crop Records. The timeline and tasks will then be attached to that crop.</p></section> : <>
      <section className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={saveStage} className="space-y-3 rounded-2xl border border-[#DCE7DE] bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-2"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"><Camera size={19}/></span><div><h2 className="font-black text-slate-900 dark:text-white">Record a crop stage</h2><p className="text-xs text-slate-500">A dated photo becomes part of the crop history.</p></div></div>
          <Field label="Growth / farm stage"><select className={inputClass} value={stageForm.stage} onChange={(event) => setStageForm({ ...stageForm, stage: event.target.value })}>{STAGES.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <Field label="Observation date"><input className={inputClass} type="date" value={stageForm.recorded_date} onChange={(event) => setStageForm({ ...stageForm, recorded_date: event.target.value })} required/></Field>
          <Field label="Upload field photo"><input key={photoInputKey} className={inputClass} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => setStageForm({ ...stageForm, file: event.target.files?.[0] || null })} required/><span className="mt-1 block text-xs font-normal text-slate-500">JPG, PNG or WebP · up to 10 MB. Take a clear photo of the crop or field.</span></Field>
          <Field label="Field notes (optional)"><textarea className={inputClass} rows={3} value={stageForm.notes} onChange={(event) => setStageForm({ ...stageForm, notes: event.target.value })} placeholder="Describe what you observed, inputs used, problems or field conditions."/></Field>
          <button disabled={busy || !farmId || !cropId} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#087F5B] px-4 py-3 text-sm font-black text-white disabled:opacity-50"><Upload size={16}/>{busy ? "Saving record…" : "Save stage photo & record"}</button>
        </form>

        <form onSubmit={saveTask} className="space-y-3 rounded-2xl border border-[#DCE7DE] bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-2"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"><CalendarDays size={19}/></span><div><h2 className="font-black text-slate-900 dark:text-white">Plan a farm task</h2><p className="text-xs text-slate-500">Schedule work and update it when completed.</p></div></div>
          <Field label="Task"><input className={inputClass} value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} placeholder="e.g. Plough the north field" required maxLength={160}/></Field>
          <Field label="Related stage"><select className={inputClass} value={taskForm.stage} onChange={(event) => setTaskForm({ ...taskForm, stage: event.target.value })}>{STAGES.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Due date"><input className={inputClass} type="date" min={today()} value={taskForm.due_date} onChange={(event) => setTaskForm({ ...taskForm, due_date: event.target.value })}/></Field><Field label="Priority"><select className={inputClass} value={taskForm.priority} onChange={(event) => setTaskForm({ ...taskForm, priority: event.target.value })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></Field></div>
          <Field label="Task details (optional)"><textarea className={inputClass} rows={2} value={taskForm.description} onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })} placeholder="Labour, inputs, equipment or instructions."/></Field>
          <button disabled={busy || !farmId || !cropId} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200 disabled:opacity-50"><Plus size={16}/>{busy ? "Saving task…" : "Add farm task"}</button>
        </form>
      </section>

      <section className="rounded-2xl border border-[#DCE7DE] bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-black uppercase tracking-[.14em] text-emerald-700 dark:text-emerald-300">Production history</p><h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">Crop stage timeline</h2></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{journey.stages.length} saved records</span></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{STAGES.map(([key,label],index) => {
          const records = journey.stages.filter((record) => record.stage === key);
          const done = records.length > 0;
          return <div key={key} className={"rounded-xl border p-3 " + (done ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20" : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50")}>
            <div className="flex items-center gap-2"><span className={"flex h-7 w-7 items-center justify-center rounded-full " + (done ? "bg-emerald-700 text-white" : "bg-white text-slate-400 dark:bg-slate-800")} >{done ? <CheckCircle2 size={15}/> : <span className="text-xs font-black">{index + 1}</span>}</span><span className="text-sm font-black text-slate-800 dark:text-slate-100">{label}</span></div>
            {records.length ? <p className="mt-2 text-xs text-emerald-800 dark:text-emerald-200">{records.length} observation{records.length === 1 ? "" : "s"} · latest {new Date(records[0].recorded_at).toLocaleDateString("en-KE")}</p> : <p className="mt-2 text-xs text-slate-400">Not recorded yet</p>}
          </div>;
        })}</div>
      </section>

      <section className="rounded-2xl border border-[#DCE7DE] bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center justify-between gap-2"><div><p className="text-xs font-black uppercase tracking-[.14em] text-emerald-700 dark:text-emerald-300">Evidence log</p><h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">Field photos & observations</h2></div><ImagePlus className="text-emerald-700 dark:text-emerald-300"/></div>
        {journey.stages.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{journey.stages.map((record) => <article key={idOf(record)} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"><div className="aspect-[4/3] bg-slate-100 dark:bg-slate-900">{photos[idOf(record)] ? <img src={photos[idOf(record)]} alt={stageLabel(record.stage) + " crop observation"} className="h-full w-full object-cover"/> : <div className="flex h-full items-center justify-center text-slate-400"><Camera size={28}/></div>}</div><div className="p-3"><p className="font-black text-slate-900 dark:text-white">{stageLabel(record.stage)}</p><p className="mt-1 text-xs text-slate-500">{record.recorded_at ? new Date(record.recorded_at).toLocaleString("en-KE") : "Date not supplied"}</p>{record.notes && <p className="mt-2 text-sm leading-5 text-slate-600 dark:text-slate-300">{record.notes}</p>}<div className="mt-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-emerald-700 dark:text-emerald-300">{record.ai_review_status === "completed" ? "RevelaAI analysis saved · " + (record.ai_analyzed_at ? new Date(record.ai_analyzed_at).toLocaleString("en-KE") : "Reviewed") : record.ai_review_status === "failed" ? "Analysis failed · photo retained" : "Photo saved · AI analysis pending"}</p>{record.ai_review_status !== "completed" && <button type="button" disabled={Boolean(analysisBusyId) || busy} onClick={() => retryStageAnalysis(record)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2.5 py-1.5 text-xs font-bold text-emerald-800 disabled:opacity-50 dark:border-emerald-800 dark:text-emerald-200">{analysisBusyId === idOf(record) ? <Loader2 size={13} className="animate-spin"/> : <RefreshCw size={13}/>} Analyze photo</button>}</div>{record.ai_observation?.summary && <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">{record.ai_observation.summary}</p>}</div></article>)}</div> : <div className="py-8 text-center text-sm text-slate-500"><Camera className="mx-auto mb-2" size={24}/>No crop photos have been recorded for this crop yet.</div>}
      </section>

      <section className="rounded-2xl border border-[#DCE7DE] bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center justify-between"><div><p className="text-xs font-black uppercase tracking-[.14em] text-amber-700 dark:text-amber-300">Work plan</p><h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">Crop tasks</h2></div><Activity className="text-amber-700 dark:text-amber-300"/></div>
        {journey.tasks.length ? <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">{journey.tasks.map((task) => <div key={idOf(task)} className="flex flex-wrap items-center gap-3 py-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"><Clock3 size={16}/></span><div className="min-w-0 flex-1"><p className="text-sm font-black text-slate-900 dark:text-white">{task.title}</p><p className="mt-1 text-xs text-slate-500">{stageLabel(task.stage)}{task.due_date ? " · Due " + task.due_date : ""} · {task.priority || "normal"} priority{task.calendar_event_id ? " · Added to calendar" : ""}</p>{task.description && <p className="mt-1 text-xs text-slate-500">{task.description}</p>}</div><select aria-label={"Update status for " + task.title} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-900 dark:text-white" value={task.status || "pending"} disabled={busy} onChange={(event) => setTaskStatus(task, event.target.value)}><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></div>)}</div> : <div className="py-6 text-center"><p className="text-sm text-slate-500">No farm tasks recorded yet.</p><button type="button" disabled={busy} onClick={generateChecklist} className="mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#123D2F] px-4 py-2.5 text-sm font-black text-white disabled:opacity-50"><Plus size={15}/>{busy ? "Creating checklist…" : "Create standard crop-cycle checklist"}</button><p className="mt-2 text-xs text-slate-400">Adds fieldwork from land clearing and ploughing through post-harvest storage.</p></div>}
      </section>
    </>}
    <footer className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500 dark:bg-slate-900"><InfoIcon/>Photo metadata, stage labels and notes become farm-specific context supplied to RevelaAI. The original image remains securely stored and needs a vision-analysis step before the AI can visually inspect it. Records do not automatically train or fine-tune a model; a photo alone cannot confirm soil chemistry or every disease.</footer>
  </div>;
}

function InfoIcon() {
  return <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-400 text-[10px] font-black">i</span>;
}

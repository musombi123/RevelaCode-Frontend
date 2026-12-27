import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, BarChart3, BookOpen, CalendarClock, CalendarDays, CheckCircle2, ClipboardList, Coins, Leaf, Loader2, MapPin, Plus, RotateCw, Sprout, Tag, Tractor, Wallet, Wheat } from "lucide-react";
import { useJumuiyaApi } from "@/services/jumuiyaApi.jsx";

const money = (value) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(Number(value || 0));
const rows = (value, key) => Array.isArray(value) ? value : Array.isArray(value?.[key]) ? value[key] : [];

export default function ShambaOperationsDashboard({ onNavigate }) {
  const api = useJumuiyaApi();
  const [farms, setFarms] = useState([]);
  const [farmId, setFarmId] = useState("");
  const [overview, setOverview] = useState(null);
  const [section, setSection] = useState("plots");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({});
  const [mediaFiles, setMediaFiles] = useState([]);
  const [mediaGallery, setMediaGallery] = useState([]);
  const [editingPlotId, setEditingPlotId] = useState("");
  const activeFarm = useMemo(() => farms.find((farm) => String(farm.id || farm._id) === farmId), [farms, farmId]);

  const load = useCallback(async (selectedId) => {
    if (!selectedId) return;
    setLoading(true); setError("");
    try { setOverview(await api.getShambaOperationsOverview(selectedId)); }
    catch (err) { setError(err?.message || "Unable to load farm operations."); }
    finally { setLoading(false); }
  }, [api]);

  useEffect(() => {
    let mounted = true;
    api.getFarms().then((result) => {
      if (!mounted) return;
      const list = rows(result, "farms").filter((farm) => farm?.status !== "deleted");
      setFarms(list);
      const first = list[0] && String(list[0].id || list[0]._id);
      if (first) setFarmId(first);
      else setLoading(false);
    }).catch((err) => { if (mounted) { setError(err?.message || "Unable to load farms."); setLoading(false); } });
    return () => { mounted = false; };
  }, [api.getFarms]);

  useEffect(() => { if (farmId) load(farmId); }, [farmId, load]);

  useEffect(() => {
    if (!farmId || !overview || !["animals", "crops", "livestock"].includes(section)) {
      setMediaGallery([]);
      return undefined;
    }
    let active = true;
    const records = section === "animals" ? rows(overview, "animals")
      : section === "crops" ? rows(overview, "crops") : rows(overview, "livestock");
    const entityType = section === "animals" ? "animal" : section === "crops" ? "crop" : "livestock";
    const loadGallery = async () => {
      const entries = await Promise.all(records.map(async (record) => {
        const entityId = record.id || record._id;
        if (!entityId) return [];
        try {
          const files = rows(await api.getShambaRecordMedia(farmId, entityType, entityId));
          return await Promise.all(files.map(async (file) => {
            const previewUrl = file.media_kind === "image" ? String(file.url || "") : "";
            return { ...file, entityType, entityId, recordName: record.name || record.animal_tag || record.crop_name || record.category || "Farm record", previewUrl };
          }));
        } catch { return []; }
      }));
      if (active) setMediaGallery(entries.flat());
    };
    loadGallery();
    return () => {
      active = false;
    };
  }, [farmId, overview, section, api.getShambaRecordMedia, api.getShambaRecordMediaFile]);


  const lists = {
    plots: rows(overview, "plots"),
    crops: rows(overview, "crops"),
    crop_journey: rows(overview, "crop_journey"),
    calendar: rows(overview, "crops").filter((crop) => crop.planting_date || crop.expected_harvest_date).sort((a,b) => String(a.planting_date || a.expected_harvest_date).localeCompare(String(b.planting_date || b.expected_harvest_date))),
    rotation: rows(overview, "crops").filter((crop) => crop.plot_id).sort((a,b) => String(a.planting_date || "").localeCompare(String(b.planting_date || ""))),
    livestock: rows(overview, "livestock"),
    animals: rows(overview, "animals"),
    production: rows(overview, "production"),
    veterinary: rows(overview, "veterinary"),
    reproduction: rows(overview, "reproduction"),
    veterinary_due: rows(overview, "veterinary_due"),
    livestock_performance: rows(overview, "livestock_performance"),
    tasks: rows(overview, "tasks"),
    ledger: rows(overview, "ledger"),
  };
  const summary = overview?.summary || {};
  const productionGroup = lists.livestock.find((group) => String(group.id || group._id) === String(form.group_id || ""));
  const productionTypeOptions = productionGroup?.category === "dairy"
    ? ["milk", "feed", "weight", "mortality", "birth", "breeding"]
    : productionGroup?.category === "poultry"
      ? ["eggs", "feed", "weight", "mortality", "hatch", "vaccination"]
      : ["feed", "weight", "mortality", "birth", "production"];
  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!farmId) return;
    setSaving(true); setError(""); setNotice("");
    try {
      let savedMediaTarget = null;
      let savedMediaType = "";
      if (section === "plots") {
        const payload = {
          ...form,
          area: Number(form.area),
          boundary: form.boundary ? JSON.parse(form.boundary) : null,
        };
        if (form.latitude !== "" && form.latitude != null) payload.latitude = Number(form.latitude);
        else delete payload.latitude;
        if (form.longitude !== "" && form.longitude != null) payload.longitude = Number(form.longitude);
        else delete payload.longitude;
        if (editingPlotId) await api.updateShambaPlot(farmId, editingPlotId, payload);
        else await api.createShambaPlot(farmId, payload);
      }
      if (section === "crops") {
        savedMediaTarget = await api.createCrop(farmId, {
          ...form,
          area: form.area === "" ? null : Number(form.area),
          plot_id: form.plot_id || null,
        });
        savedMediaType = "crop";
      }
      if (section === "crop_journey") {
        if (!form.crop_id) throw new Error("Choose a crop first.");
        await api.recordShambaCropLifecycle(farmId, form.crop_id, { stage: form.stage, recorded_at: form.recorded_at || undefined, notes: form.notes || "" });
      }
      if (section === "livestock") {
        savedMediaTarget = await api.createShambaLivestock(farmId, { ...form, category: form.category || "dairy", count: Number(form.count), daily_production: form.daily_production === "" ? null : Number(form.daily_production) });
        savedMediaType = "livestock";
      }
      if (section === "animals") {
        if (!form.group_id) throw new Error("Choose the livestock group for this animal.");
        savedMediaTarget = await api.createShambaAnimal(farmId, form.group_id, { ...form, weight_kg: form.weight_kg === "" ? null : Number(form.weight_kg) });
        savedMediaType = "animal";
      }
      if (section === "production") {
        if (!form.group_id) throw new Error("Choose a livestock group first.");
        await api.createShambaLivestockProduction(farmId, form.group_id, {
          ...form, record_type: form.record_type || productionTypeOptions[0], quantity: form.quantity === "" ? null : Number(form.quantity),
          animal_count: form.animal_count === "" ? null : Number(form.animal_count),
          cost: form.cost === "" ? null : Number(form.cost),
        });
      }
      if (section === "reproduction") {
        if (!form.group_id || !form.animal_id) throw new Error("Choose a livestock group and an individual animal.");
        const offspring = form.offspring_tag ? [{ animal_tag: form.offspring_tag, name: form.offspring_name || "", sex: form.offspring_sex || "unknown", weight_kg: form.offspring_weight === "" ? null : Number(form.offspring_weight) }] : undefined;
        await api.createShambaReproduction(farmId, form.group_id, { ...form, event_type: form.event_type || "heat_detected", offspring, cost: form.cost === "" ? null : Number(form.cost) });
      }
      if (section === "veterinary") {
        if (!form.group_id) throw new Error("Choose a livestock group first.");
        await api.createShambaVeterinaryRecord(farmId, form.group_id, {
          ...form, record_type: form.record_type || "vaccination", cost: form.cost === "" ? null : Number(form.cost),
        });
      }
      if (section === "tasks") await api.createShambaTask(farmId, { ...form, priority: form.priority || "normal" });
      if (section === "ledger") await api.createShambaLedgerEntry(farmId, { ...form, entry_type: form.entry_type || "expense", amount: Number(form.amount) });
      if (savedMediaTarget && mediaFiles.length) {
        const mediaTargetId = savedMediaTarget?.id || savedMediaTarget?._id || savedMediaTarget?.data?.id || savedMediaTarget?.data?._id;
        if (!mediaTargetId) throw new Error("The farm record was saved, but its identifier was not returned. Upload the attachments from the record profile.");
        for (const file of mediaFiles) await api.uploadShambaRecordMedia(farmId, savedMediaType, mediaTargetId, file);
      }
      setMediaFiles([]);
      setForm({});
      setEditingPlotId("");
      setNotice(section === "plots" && editingPlotId ? "Plot updated successfully." : "Record saved successfully.");
      await load(farmId);
    } catch (err) { setError(err?.message || "The record could not be saved."); }
    finally { setSaving(false); }
  };

  const tabs = [
    ["plots", "Plots", MapPin], ["crops", "Crops", Sprout], ["crop_journey", "Crop lifecycle", Wheat], ["calendar", "Planting calendar", CalendarDays], ["rotation", "Rotation history", RotateCw], ["livestock", "Livestock", Tractor], ["animals", "Individual animals", Tag],
    ["production", "Production", Activity], ["livestock_performance", "Dairy & poultry", BarChart3], ["reproduction", "Breeding & reproduction", Activity], ["veterinary", "Vet book", BookOpen], ["veterinary_due", "Vet due schedule", CalendarClock],
    ["tasks", "Daily tasks", ClipboardList], ["ledger", "Farm finances", Wallet],
  ];
  const config = {
    plots: { title: editingPlotId ? "Edit plot" : "Register a farm plot", fields: [["name","Plot name","text"],["code","Plot code","text"],["area","Area","number"],["area_unit","Area unit","select:acres,hectares,square_metres"],["soil_type","Soil type","text"],["water_source","Water source","text"],["latitude","GPS latitude","number"],["longitude","GPS longitude","number"],["boundary","Plot boundary GeoJSON (optional)","textarea"],["notes","Land notes","textarea"]] },
    calendar: { title: "Planting calendar", fields: [] },
    rotation: { title: "Crop rotation history", fields: [] },
    livestock_performance: { title: "Dairy and poultry performance", fields: [] },
    veterinary_due: { title: "Veterinary due schedule", fields: [] },
    reproduction: { title: "Record breeding and reproductive health", fields: [["group_id","Livestock group","group-select"],["animal_id","Female / breeding animal","animal-select"],["event_type","Reproductive event","select:heat_detected,mating,pregnancy_check,pregnancy_confirmed,pregnancy_negative,expected_delivery,birth,miscarriage,stillbirth,reproductive_treatment,postpartum_check"],["partner_animal_id","Mate / sire (optional)","animal-select"],["occurred_at","Event date","datetime-local"],["expected_delivery_at","Expected delivery date","date"],["confirmation_method","Confirmation method","text"],["result","Result / observation","text"],["provider","Veterinarian / technician","text"],["cost","Cost (KES)","number"],["offspring_tag","Offspring tag (for one birth)","text"],["offspring_name","Offspring name","text"],["offspring_sex","Offspring sex","select:female,male,unknown"],["offspring_weight","Offspring weight (kg)","number"],["notes","Reproductive health notes","textarea"]] },
    crop_journey: { title: "Record crop progress", fields: [["crop_id","Crop","crop-select"],["stage","Lifecycle stage","select:land_clearing,ploughing,harrowing,planting,germination,weeding,fertilising,pest_monitoring,disease_monitoring,flowering,fruiting,maturity,harvesting,post_harvest,completed,failed"],["recorded_at","Recorded at","datetime-local"],["notes","Field observations","textarea"]] },
    crops: { title: "Assign a crop to a plot", fields: [["name","Crop","text"],["variety","Variety","text"],["plot_id","Farm plot","plot-select"],["area","Planted area","number"],["area_unit","Area unit","select:acres,hectares,square_metres"],["planting_date","Planting date","date"],["expected_harvest_date","Expected harvest","date"],["planting_method","Planting method","text"],["seed_quantity","Seed quantity","number"],["seed_unit","Seed unit","select:kg,g,packets"]] },
    animals: { title: "Register an individual animal", fields: [["group_id","Livestock group","group-select"],["animal_tag","Animal tag / ear tag (optional)","text"],["name","Animal name (optional)","text"],["sex","Sex","select:female,male,unknown"],["breed","Breed","text"],["description","Animal description","textarea"],["birth_date","Date of birth","date"],["acquired_on","Date acquired","date"],["weight_kg","Current weight (kg)","number"],["source","Source / supplier","text"],["identification_method","Identification method","select:ear_tag,brand,microchip,visual,none"],["mother_tag","Mother tag","text"],["father_tag","Father tag","text"],["notes","Animal notes","textarea"]] },
    livestock: { title: "Register livestock", fields: [["name","Group or herd name","text"],["category","Type","select:dairy,poultry,goats,sheep,pigs,fish,bees,other"],["breed","Breed","text"],["count","Number of animals","number"],["production_unit","Production unit (litres, eggs)","text"],["daily_production","Average daily production","number"]] },
    production: { title: "Record livestock production", fields: [["group_id","Livestock group","group-select"],["record_type","Record type","select:milk,eggs,feed,weight,mortality,birth,hatch,vaccination"],["quantity","Quantity","number"],["unit","Unit","text"],["animal_id","Individual animal (optional)","animal-select"],["animal_count","Animals covered","number"],["recorded_at","Recorded at","datetime-local"],["cost","Cost (KES)","number"],["notes","Notes","textarea"]] },
    veterinary: { title: "Add veterinary record", fields: [["group_id","Livestock group","group-select"],["record_type","Record type","select:vaccination,treatment,checkup,deworming,disease,injury,breeding,other"],["animal_id","Individual animal (optional)","animal-select"],["occurred_at","Visit / treatment date","datetime-local"],["next_due_at","Next due date","datetime-local"],["diagnosis","Diagnosis","text"],["treatment","Treatment","textarea"],["medicine","Medicine","text"],["provider","Veterinary provider","text"],["cost","Cost (KES)","number"],["outcome","Outcome","text"],["notes","Notes","textarea"]] },
    tasks: { title: "Schedule farm work", fields: [["title","Task","text"],["category","Category","select:planting,irrigation,weeding,fertilising,pest_control,feeding,vaccination,harvesting,general"],["due_date","Due date","date"],["priority","Priority","select:low,normal,high,urgent"],["description","Notes","text"]] },
    ledger: { title: "Record farm money", fields: [["entry_type","Entry type","select:expense,income"],["amount","Amount (KES)","number"],["category","Category","text"],["description","Description","text"]] },
  }[section];

  const submitLabel = section === "plots" ? (editingPlotId ? "Update plot" : "Save plot") : section === "crops" ? "Save crop on plot" : section === "crop_journey" ? "Record crop stage" : section === "livestock" ? "Save livestock group" : section === "animals" ? "Register animal" : section === "production" ? "Save production record" : section === "veterinary" ? "Save veterinary record" : section === "reproduction" ? "Save reproductive event" : section === "tasks" ? "Create task" : "Save transaction";
  const title = tabs.find(([key]) => key === section)?.[1] || "Farm operations";

  return <div className="mx-auto w-full max-w-6xl space-y-5 p-3 sm:p-6">
    <button type="button" onClick={() => onNavigate?.("shamba")} className="text-xs font-black text-emerald-800 hover:underline dark:text-emerald-300">← Back to Shamba overview</button>
    <header className="rounded-3xl bg-gradient-to-br from-[#123D2F] to-[#1D6545] p-5 text-white sm:p-7">
      <p className="text-xs font-black uppercase tracking-[.18em] text-emerald-200">Shamba · Farmer Operating System</p>
      <h1 className="mt-2 text-2xl font-black sm:text-3xl">Run your farm from one place.</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50">Manage land, livestock, daily work and farm cashflow. These records belong to your selected farm.</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="text-xs font-bold text-emerald-100" htmlFor="shamba-os-farm">Active farm</label>
        <select id="shamba-os-farm" value={farmId} onChange={(e) => setFarmId(e.target.value)} className="min-h-10 min-w-[220px] rounded-xl border border-white/20 bg-white px-3 text-sm font-bold text-slate-900">
          {farms.map((farm) => <option key={farm.id || farm._id} value={farm.id || farm._id}>{farm.name || "Unnamed farm"}</option>)}
        </select>
      </div>
    </header>

    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
    {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

    {!farms.length && !loading ? <div className="rounded-2xl border border-dashed p-8 text-center"><Tractor className="mx-auto text-emerald-700" size={30}/><h2 className="mt-3 font-black">Create your farm first</h2><p className="mt-1 text-sm text-slate-500">Farm operations need a farm record to attach plots, livestock and transactions.</p><button onClick={() => onNavigate?.("shamba/farms")} className="mt-4 rounded-xl bg-[#123D2F] px-4 py-2 text-sm font-bold text-white">Open My Farms</button></div> : <>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[[MapPin,"Plots",summary.plot_count || 0],[Tractor,"Livestock groups",summary.livestock_groups || 0],[ClipboardList,"Open tasks",summary.open_tasks || 0],[CalendarClock,"Vet follow-ups",rows(overview,"veterinary_due").filter((item) => item.due_status === "overdue" || item.due_status === "due_soon").length],[Coins,"Net cashflow",money(summary.net_cashflow)]] .map(([Icon,label,value]) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"><Icon size={18} className="text-emerald-700"/><p className="mt-3 text-xl font-black text-slate-900 dark:text-white">{value}</p><p className="text-xs font-semibold text-slate-500">{label}</p></article>)}
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]">
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            {tabs.map(([key,label,Icon]) => <button key={key} onClick={() => { setSection(key); setForm({}); setEditingPlotId(""); }} className={"inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-black " + (section === key ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900")}><Icon size={15}/>{label}</button>)}
          </div>
          <div className="mt-4 flex items-center justify-between gap-2"><h2 className="font-black text-slate-900 dark:text-white">{title}</h2><span className="text-xs text-slate-400">{lists[section].length} records</span></div>
          {["animals", "crops", "livestock"].includes(section) && mediaGallery.length > 0 && <section className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 dark:border-emerald-900 dark:bg-emerald-950/20">
            <h3 className="text-xs font-black uppercase tracking-wide text-emerald-900 dark:text-emerald-200">Farm record gallery</h3>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {mediaGallery.map((file) => <article key={file.file_id} className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                {file.previewUrl ? <img src={file.previewUrl} alt={file.recordName + " farm attachment"} className="h-28 w-full object-cover"/> : file.media_kind === "video" ? <video src={file.url} controls preload="metadata" className="h-28 w-full bg-black object-contain"/> : <div className="flex h-20 items-center justify-center text-xs font-bold text-slate-400">PDF / document</div>}
                <div className="p-2"><p className="truncate text-xs font-bold">{file.recordName}</p><p className="truncate text-[10px] text-slate-500">{file.filename} · {file.media_kind}</p>{["image","video"].includes(file.media_kind) && <><button type="button" onClick={async () => { const caption = window.prompt("Write the caption that will accompany this farm photo/video on Community Hub:"); if (caption === null) return; if (!caption.trim()) { setError("A caption is required before publishing."); return; } try { const result = await api.shareShambaMediaToCommunity(farmId, file.file_id, caption.trim()); setNotice(result?.message || result?.data?.message || "Farm media published to Community Hub."); } catch (err) { setError(err?.message || "Unable to publish farm media to Community Hub."); } }} className="mt-2 w-full rounded-lg border border-emerald-700 px-2 py-2 text-[10px] font-black text-emerald-800 dark:text-emerald-300">Share to Community Hub</button><button type="button" onClick={async () => { try { const result = await api.getShambaRejuDownload(farmId, file.file_id); const url = result?.download_url || result?.data?.download_url; if (!url) throw new Error("Branded download is unavailable."); window.open(url, "_blank", "noopener,noreferrer"); } catch (err) { setError(err?.message || "Unable to prepare ReJu download."); } }} className="mt-2 w-full rounded-lg bg-[#123D2F] px-2 py-2 text-[10px] font-black text-white">Download with ReJu watermark</button></>}</div>
              </article>)}
            </div>
          </section>}
          {loading ? <div className="flex justify-center py-10"><Loader2 className="animate-spin text-emerald-700"/></div> : lists[section].length ? <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {lists[section].map((item) => <article key={item.id || item._id} className="py-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{item.name || item.title || item.crop_name || item.category || item.description || item.stage}</p><p className="mt-1 text-xs text-slate-500">{section === "plots" ? (item.area + " " + (item.area_unit || "acres") + (item.soil_type ? " · " + item.soil_type : "") + " · " + lists.crops.filter((crop) => String(crop.plot_id || "") === String(item.id || item._id)).length + " crops") : section === "crop_journey" ? ((item.crop_name || "Crop") + " · " + String(item.stage || "").replaceAll("_"," ") + " · " + (item.recorded_at || "")) : section === "calendar" ? ("Planting: " + (item.planting_date || "not set") + " · Expected harvest: " + (item.expected_harvest_date || "not set")) : section === "livestock_performance" ? (item.category + " · " + item.group_name + " · " + item.record_type + ": " + item.total_quantity + " " + (item.unit || "units") + " · " + item.record_count + " records") : section === "veterinary_due" ? (item.record_type + " · " + (item.group_name || "Livestock") + " · due " + (item.next_due_at || "date unavailable") + " · " + item.due_status) : section === "rotation" ? ((lists.plots.find((plot) => String(plot.id || plot._id) === String(item.plot_id))?.name || "Plot") + " · " + (item.planting_date || "date not recorded") + " · " + (item.status || "active")) : section === "crops" ? ((item.variety ? item.variety + " · " : "") + "Plot: " + (lists.plots.find((plot) => String(plot.id || plot._id) === String(item.plot_id || ""))?.name || "Unassigned") + (item.planting_date ? " · planted " + item.planting_date : "")) : section === "livestock" ? (item.count + " · " + item.category + (item.daily_production ? " · " + item.daily_production + " " + (item.production_unit || "") + "/day" : "")) : section === "animals" ? ((item.animal_tag || "No tag") + " · " + item.species + " · " + item.sex + " · " + (item.breed || "Breed not recorded") + " · " + (item.status || "active") + (item.weight_kg ? " · " + item.weight_kg + " kg" : "")) : section === "production" ? (item.record_type + " · " + (item.quantity ?? "—") + " " + (item.unit || "") + " · " + (item.recorded_at || "")) : section === "veterinary" ? (item.record_type + " · " + (item.diagnosis || item.treatment || "Veterinary record") + " · " + (item.occurred_at || "")) : section === "tasks" ? ((item.due_date || "No due date") + " · " + item.priority + " · " + item.status) : (item.entry_type + " · " + item.category + " · " + money(item.amount))}</p>{section === "animals" && item.description && <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">{item.description}</p>}{section === "animals" && <p className="mt-1 text-[11px] text-slate-500">{lists.production.filter((record) => String(record.animal_id || "") === String(item.id || item._id)).length} individual production records · {lists.veterinary.filter((record) => String(record.animal_id || "") === String(item.id || item._id)).length} veterinary records · {lists.reproduction.filter((record) => String(record.animal_id || "") === String(item.id || item._id)).length} reproductive events</p>}</div>{section === "plots" && <div className="flex shrink-0 gap-2"><button type="button" onClick={() => { setEditingPlotId(String(item.id || item._id)); setForm({ name: item.name || "", code: item.code || "", area: String(item.area || ""), area_unit: item.area_unit || "acres", soil_type: item.soil_type || "", water_source: item.water_source || "", latitude: item.latitude == null ? "" : String(item.latitude), longitude: item.longitude == null ? "" : String(item.longitude), boundary: item.boundary ? JSON.stringify(item.boundary) : "", notes: item.notes || "" }); }} className="rounded-lg border px-2 py-1 text-xs font-bold text-emerald-700">Edit</button><button type="button" onClick={async () => { if (!window.confirm("Archive this plot? Existing crop records will remain linked.")) return; try { await api.archiveShambaPlot(farmId, item.id || item._id); await load(farmId); } catch (err) { setError(err?.message || "Plot could not be archived."); } }} className="rounded-lg border px-2 py-1 text-xs font-bold text-slate-500">Archive</button></div>}{section === "tasks" && item.status === "pending" && <button onClick={async () => { try { await api.updateShambaTask(farmId, item.id || item._id, "completed"); await load(farmId); } catch (err) { setError(err?.message || "Task update failed."); } }} className="shrink-0 rounded-lg border px-2 py-1 text-xs font-bold text-emerald-700"><CheckCircle2 size={14}/></button>}</div></article>)}
          </div> : <div className="py-10 text-center text-sm text-slate-500">No {title.toLowerCase()} recorded for this farm yet.</div>}
        </section>

        {(["calendar", "rotation", "livestock_performance", "veterinary_due"].includes(section)) ? <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"><div className="flex items-center gap-2"><span className="rounded-xl bg-emerald-100 p-2 text-emerald-800"><CalendarDays size={17}/></span><div><h2 className="font-black text-slate-900 dark:text-white">{section === "calendar" ? "Crop schedule" : section === "rotation" ? "Plot rotation history" : section === "livestock_performance" ? "Production performance" : "Upcoming veterinary care"}</h2><p className="text-xs text-slate-500">Based on records saved for {activeFarm?.name || "your farm"}.</p></div></div><p className="mt-4 text-sm leading-6 text-slate-600 dark:text-slate-300">{section === "calendar" ? "This calendar view lists crops with planting or expected harvest dates. Update crop dates in the Crops workspace; completed and overdue dates remain visible for traceability." : section === "rotation" ? "This view groups recorded crop cycles by plot in planting-date order. It is a historical record, not an automated agronomic recommendation; consult local crop rotation guidance before choosing the next crop." : section === "livestock_performance" ? "Totals are calculated from saved livestock production records, grouped by animal category, herd and production type. Record milk, eggs, feed, weight and other supported events in Production." : "Due dates come from veterinary records. Overdue and next-seven-day items are identified from the recorded next appointment date. Create or update a Vet Book entry to schedule follow-up."}</p><button type="button" onClick={() => { setSection(section === "livestock_performance" ? "production" : section === "veterinary_due" ? "veterinary" : "crops"); setForm({}); }} className="mt-4 min-h-10 w-full rounded-xl bg-[#123D2F] px-3 text-xs font-black text-white">{section === "livestock_performance" ? "Record production" : section === "veterinary_due" ? "Add veterinary record" : "Manage crop records"}</button></aside> : <form onSubmit={submit} className="h-fit rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-2"><span className="rounded-xl bg-emerald-100 p-2 text-emerald-800"><Plus size={17}/></span><div><h2 className="font-black text-slate-900 dark:text-white">{config.title}</h2><p className="text-xs text-slate-500">Saved against {activeFarm?.name || "your farm"}</p></div></div>
          <div className="mt-4 space-y-3">
            {config.fields.map(([key,label,type]) => <label key={key} className="block text-xs font-bold text-slate-600 dark:text-slate-300">{label}
              {type === "crop-select" ? <select required value={form[key] || ""} onChange={(e) => setField(key,e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"><option value="">Choose crop</option>{lists.crops.filter((crop) => !["deleted","harvested"].includes(String(crop.status || "").toLowerCase())).map((crop) => <option key={crop.id || crop._id} value={crop.id || crop._id}>{crop.name || crop.crop_name} · {crop.variety || "No variety"}</option>)}</select> : type === "group-select" ? <select required value={form[key] || ""} onChange={(e) => setField(key,e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"><option value="">Choose livestock group</option>{lists.livestock.map((group) => <option key={group.id || group._id} value={group.id || group._id}>{group.name} · {group.category}</option>)}</select> : type === "animal-select" ? <select value={form[key] || ""} onChange={(e) => setField(key,e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"><option value="">Group-level record (no individual)</option>{lists.animals.filter((animal) => !form.group_id || String(animal.group_id) === String(form.group_id)).map((animal) => <option key={animal.id || animal._id} value={animal.id || animal._id}>{animal.animal_tag} · {animal.name || animal.breed || animal.species}</option>)}</select> : type === "plot-select" ? <select required value={form[key] || ""} onChange={(e) => setField(key,e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"><option value="">Choose a plot</option>{lists.plots.filter((plot) => !["archived","deleted"].includes(plot.status)).map((plot) => <option key={plot.id || plot._id} value={plot.id || plot._id}>{plot.name} · {plot.area} {plot.area_unit}</option>)}</select> : type.startsWith("select:") ? <select required={["area_unit","category","entry_type","priority","record_type","stage"].includes(key)} value={form[key] || (key === "record_type" && section === "production" ? productionTypeOptions[0] : type.split(":")[1].split(",")[0])} onChange={(e) => setField(key,e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">{(key === "record_type" && section === "production" ? productionTypeOptions : type.split(":")[1].split(",")).map((option) => <option key={option} value={option}>{option.replaceAll("_"," ")}</option>)}</select> : type === "textarea" ? <textarea rows={key === "boundary" ? 4 : 3} value={form[key] || ""} onChange={(e) => setField(key,e.target.value)} placeholder={key === "boundary" ? '{"type":"Polygon","coordinates":[[[longitude,latitude],...]]}' : ""} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"/> : <input required={["name","area","count","title","entry_type","amount","category","recorded_at","occurred_at"].includes(key)} type={type} step={type === "number" ? "any" : undefined} value={form[key] || ""} onChange={(e) => setField(key,e.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"/>}
            </label>)}
          </div>
          {["animals", "crops", "livestock"].includes(section) && <label className="mt-4 block rounded-xl border border-dashed border-emerald-400 bg-emerald-50/50 p-3 text-xs font-bold text-slate-700 dark:bg-emerald-950/20 dark:text-slate-200">
            Photos and supporting documents
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,application/pdf" capture="environment" multiple onChange={(event) => setMediaFiles(Array.from(event.target.files || []).slice(0, 12))} className="mt-2 block w-full text-xs"/>
            <span className="mt-1 block text-[11px] font-normal text-slate-500">Capture photos or select videos from your gallery. Up to 12 files; videos up to 50 MB each. New uploads use authenticated private storage. Older attachments may still use legacy public delivery until migrated.</span>
            {mediaFiles.length > 0 && <span className="mt-1 block text-[11px] text-emerald-800 dark:text-emerald-300">{mediaFiles.length} attachment(s) selected.</span>}
          </label>}
          {section === "plots" && <button type="button" onClick={() => { if (!navigator.geolocation) { setError("GPS is not available on this device."); return; } navigator.geolocation.getCurrentPosition((position) => { setField("latitude", String(position.coords.latitude)); setField("longitude", String(position.coords.longitude)); setNotice("GPS coordinates captured. Save the plot to keep them."); }, (gpsError) => setError(gpsError.message || "Unable to capture GPS coordinates."), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); }} className="mt-3 min-h-10 w-full rounded-xl border border-emerald-700 px-3 text-xs font-black text-emerald-800 dark:text-emerald-300"><MapPin size={14} className="mr-2 inline"/>Capture current GPS location</button>}
          {section === "plots" && editingPlotId && <button type="button" onClick={() => { setEditingPlotId(""); setForm({}); }} className="mt-2 min-h-9 w-full rounded-xl border px-3 text-xs font-bold text-slate-500">Cancel editing</button>}
          <button disabled={saving || !farmId} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#123D2F] px-4 text-sm font-black text-white disabled:opacity-50">{saving ? <Loader2 size={16} className="animate-spin"/> : <Plus size={16}/>} {submitLabel}</button>
        </form>}
      </div>
    </>}
  </div>;
}

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ClipboardList, Loader2, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { useElimuApi } from "@/services/elimuApi.jsx";

function parseLines(value) {
  return String(value || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

function parseLevelMap(value, levels, label) {
  const rows = new Map();
  for (const line of parseLines(value)) {
    const separator = line.indexOf(":");
    if (separator < 1) throw new Error(`Each ${label} line must use "Class level: item 1, item 2".`);
    const level = line.slice(0, separator).trim();
    const values = line.slice(separator + 1).split(",").map((item) => item.trim()).filter(Boolean);
    const matched = levels.find((item) => item.toLowerCase() === level.toLowerCase());
    if (!matched) throw new Error(`"${level}" is not listed under class levels.`);
    if (!values.length) throw new Error(`Add at least one ${label} for ${matched}.`);
    rows.set(matched, values);
  }
  for (const level of levels) {
    if (!rows.has(level)) throw new Error(`Add ${label} for ${level}.`);
  }
  return Object.fromEntries(levels.map((level) => [level, rows.get(level)]));
}

function serializeMap(value) {
  return Object.entries(value || {}).map(([level, items]) => `${level}: ${(items || []).join(", ")}`).join("\n");
}

export default function ElimuSchoolSetupPanel({ onNavigate }) {
  const api = useElimuApi();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [setup, setSetup] = useState(null);
  const [levels, setLevels] = useState("");
  const [streams, setStreams] = useState("");
  const [courses, setCourses] = useState("");
  const [academicYear, setAcademicYear] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.getSchoolSetup();
      const data = response?.data || response;
      const config = data?.academic_setup || {};
      setSetup(data);
      setLevels((config.levels || []).join("\n"));
      setStreams(serializeMap(config.streams_by_level));
      setCourses(serializeMap(config.courses_by_level));
      setAcademicYear(config.academic_year || "");
    } catch (requestError) {
      setError(requestError?.message || "Could not load the school setup status.");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { void load(); }, [load]);

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    let classLevels;
    let streamsByLevel;
    let coursesByLevel;
    try {
      classLevels = parseLines(levels);
      if (!classLevels.length) throw new Error("Add every class level offered by the school.");
      streamsByLevel = parseLevelMap(streams, classLevels, "streams");
      coursesByLevel = parseLevelMap(courses, classLevels, "courses or subjects");
    } catch (validationError) {
      setError(validationError.message);
      return;
    }

    if (!setup?.principal_invited) {
      setError("Invite the school Principal from Staff & access before saving the academic structure.");
      return;
    }

    setSaving(true);
    try {
      const response = await api.saveSchoolAcademicStructure({
        levels: classLevels,
        streams_by_level: streamsByLevel,
        courses_by_level: coursesByLevel,
        academic_year: academicYear.trim(),
      });
      const data = response?.data || response;
      setSetup(data);
      setNotice(`Academic structure saved. ${Number(data?.created_class_stream_records) || 0} class-stream records were created; existing records were retained.`);
      await load();
    } catch (requestError) {
      setError(requestError?.message || "Could not save the academic structure.");
    } finally {
      setSaving(false);
    }
  };

  const complete = Boolean(setup?.complete);

  return (
    <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-900/60 dark:bg-slate-950 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"><ClipboardList size={21} /></span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-300">School establishment</p>
            <h2 className="mt-1 text-lg font-bold text-slate-950 dark:text-white">Configure the academic structure first</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">Invite the Principal, then define every class level, its streams and the courses or subjects offered before registering learners or importing results.</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${complete ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200" : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"}`}>
          {complete ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
          {complete ? "Structure configured" : "Setup required"}
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          ["1", "Invite Principal", "Staff & access"],
          ["2", "Add class levels", "All levels offered"],
          ["3", "Add streams and courses", "Per class level"],
        ].map(([number, title, detail]) => (
          <div key={number} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <p className="text-xs font-bold text-blue-700 dark:text-blue-300">STEP {number}</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
            <p className="mt-1 text-xs text-slate-500">{detail}</p>
          </div>
        ))}
      </div>

      {!setup?.principal_invited && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Principal invitation is required before this structure can be saved. Invite the Principal first; the backend verifies the invitation.</p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => onNavigate?.("elimu/staff")} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"><ShieldCheck size={16} /> Invite Principal / manage staff</button>
        <button type="button" onClick={() => void load()} disabled={loading || saving} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"><RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh setup</button>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}</p>}

      {loading ? (
        <div className="mt-5 flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Loading saved school structure…</div>
      ) : (
        <form onSubmit={save} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">All class levels offered <span className="font-normal text-slate-500">(one per line)</span></label>
            <textarea value={levels} onChange={(event) => setLevels(event.target.value)} rows={4} placeholder={"Grade 1\nGrade 2\nGrade 3\nGrade 7"} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-blue-950" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">Streams for each class <span className="font-normal text-slate-500">(one class per line)</span></label>
            <textarea value={streams} onChange={(event) => setStreams(event.target.value)} rows={4} placeholder={"Grade 1: North, South\nGrade 2: East, West"} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-blue-950" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">Courses / subjects offered per class <span className="font-normal text-slate-500">(one class per line)</span></label>
            <textarea value={courses} onChange={(event) => setCourses(event.target.value)} rows={4} placeholder={"Grade 1: English, Kiswahili, Mathematics\nGrade 2: English, Kiswahili, Mathematics"} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-blue-950" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">Academic year <span className="font-normal text-slate-500">(optional)</span></label>
            <input value={academicYear} onChange={(event) => setAcademicYear(event.target.value)} placeholder="2027" className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving || !setup?.principal_invited} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save academic structure</button>
            {complete && <span className="text-xs text-emerald-700 dark:text-emerald-300">Saved configuration is available to the school workspace.</span>}
          </div>
        </form>
      )}
    </section>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, ClipboardList, Loader2, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { useElimuApi } from "@/services/elimuApi.jsx";

const DEFAULT_LEVELS = {
  ecd: ["PP1", "PP2"],
  primary: ["Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6"],
  junior_secondary: ["Grade 7", "Grade 8", "Grade 9"],
  senior_secondary: ["Grade 10", "Grade 11", "Grade 12"],
};

function inferSections(levels = []) {
  const normalized = new Set((levels || []).map((level) => String(level).toLowerCase()));
  return Object.entries(DEFAULT_LEVELS)
    .filter(([, sectionLevels]) => sectionLevels.every((level) => normalized.has(level.toLowerCase())))
    .map(([section]) => section);
}

function defaultCourses(level, options = []) {
  const lower = level.toLowerCase();
  const preferred = lower.startsWith("pp")
    ? ["Language Activities", "Mathematical Activities", "Environmental Activities", "Psychomotor and Creative Activities", "Religious Education Activities", "Indigenous Language Activities"]
    : Number(lower.replace("grade ", "")) <= 3
      ? ["English", "Kiswahili", "Mathematics", "Environmental Activities", "Social Studies", "Creative Arts"]
      : Number(lower.replace("grade ", "")) <= 6
        ? ["English", "Kiswahili", "Mathematics", "Science and Technology", "Social Studies", "Creative Arts"]
        : Number(lower.replace("grade ", "")) <= 9
          ? ["English", "Kiswahili / Kenyan Sign Language", "Mathematics", "Integrated Science", "Health Education", "Pre-Technical and Pre-Career Education", "Social Studies", "Christian Religious Education", "Business Studies", "Agriculture", "Life Skills Education", "Sports and Physical Education"]
          : ["English", "Kiswahili / Kenyan Sign Language", "Core Mathematics", "Community Service Learning (CSL)"];
  return preferred.filter((item) => options.includes(item));
}

function parseCommaList(value) {
  return [...new Set(String(value || "").split(",").map((item) => item.trim()).filter(Boolean))];
}

export default function ElimuSchoolSetupPanel({ onNavigate }) {
  const api = useElimuApi();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [setup, setSetup] = useState(null);
  const [sections, setSections] = useState([]);
  const [streamsByLevel, setStreamsByLevel] = useState({});
  const [coursesByLevel, setCoursesByLevel] = useState({});
  const [pathways, setPathways] = useState([]);
  const [academicYear, setAcademicYear] = useState("");
  const [customCourseDraft, setCustomCourseDraft] = useState({});
  const [openCourseLevel, setOpenCourseLevel] = useState(null);

  const catalog = setup?.catalog || {};
  const sectionDefinitions = catalog.sections?.length
    ? catalog.sections
    : Object.entries(DEFAULT_LEVELS).map(([id, levels]) => ({ id, label: id, levels }));
  const levels = useMemo(() => {
    const generated = sectionDefinitions.filter((section) => sections.includes(section.id)).flatMap((section) => section.levels || []);
    const existing = setup?.academic_setup?.levels || [];
    const generatedKeys = new Set(generated.map((level) => String(level).toLowerCase()));
    const customExisting = existing.filter((level) => !generatedKeys.has(String(level).toLowerCase()));
    return [...generated, ...customExisting];
  }, [sectionDefinitions, sections, setup?.academic_setup?.levels]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.getSchoolSetup();
      const data = response?.data || response;
      const config = data?.academic_setup || {};
      setSetup(data);
      const initialSections = config.sections?.length ? config.sections : inferSections(config.levels || []);
      const initialLevels = data?.catalog?.sections?.filter((section) => initialSections.includes(section.id)).flatMap((section) => section.levels || []) || config.levels || [];
      const initialCourses = { ...(config.courses_by_level || {}) };
      for (const level of initialLevels) {
        if (!Object.prototype.hasOwnProperty.call(initialCourses, level)) {
          initialCourses[level] = defaultCourses(level, data?.catalog?.courses_by_level?.[level] || []);
        }
      }
      setSections(initialSections);
      setStreamsByLevel(Object.fromEntries(Object.entries(config.streams_by_level || {}).map(([level, items]) => [level, Array.isArray(items) ? items.join(", ") : String(items || "")])));
      setCoursesByLevel(initialCourses);
      setPathways(config.pathways || []);
      setAcademicYear(config.academic_year || "");
    } catch (requestError) {
      setError(requestError?.message || "Could not load the school setup status.");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { void load(); }, [load]);

  const toggleSection = (sectionId) => {
    const adding = !sections.includes(sectionId);
    const nextSections = adding ? [...sections, sectionId] : sections.filter((item) => item !== sectionId);
    setSections(nextSections);
    if (adding) {
      const definition = sectionDefinitions.find((section) => section.id === sectionId);
      setCoursesByLevel((current) => {
        const next = { ...current };
        for (const level of definition?.levels || []) {
          if (!Object.prototype.hasOwnProperty.call(next, level)) {
            next[level] = defaultCourses(level, catalog.courses_by_level?.[level] || []);
          }
        }
        return next;
      });
    }
  };

  const toggleCourse = (level, course) => {
    setCoursesByLevel((current) => {
      const selected = current[level] || [];
      return {
        ...current,
        [level]: selected.includes(course)
          ? selected.filter((item) => item !== course)
          : [...selected, course],
      };
    });
  };

  const addCustomCourse = (level) => {
    const value = String(customCourseDraft[level] || "").trim();
    if (!value) return;
    setCoursesByLevel((current) => ({
      ...current,
      [level]: [...new Set([...(current[level] || []), value])],
    }));
    setCustomCourseDraft((current) => ({ ...current, [level]: "" }));
  };

  const togglePathway = (pathwayId) => {
    const selected = pathways.includes(pathwayId)
      ? pathways.filter((item) => item !== pathwayId)
      : [...pathways, pathwayId];
    setPathways(selected);
    const pathwayOptions = (catalog.senior_pathways || []).filter((item) => selected.includes(item.id));
    const pathwayCourses = [...new Set(pathwayOptions.flatMap((item) => item.courses || []))];
    setCoursesByLevel((current) => {
      const next = { ...current };
      for (const level of ["Grade 10", "Grade 11", "Grade 12"]) {
        const existing = next[level] || [];
        next[level] = [...new Set([...existing, ...pathwayCourses])];
      }
      return next;
    });
  };

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!sections.length && !levels.length) {
      setError("Select at least one school section to continue.");
      return;
    }
    const streams = {};
    const courses = {};
    for (const level of levels) {
      streams[level] = parseCommaList(streamsByLevel[level]);
      courses[level] = coursesByLevel[level] || [];
      if (!streams[level].length) {
        setError(`Add at least one stream for ${level}.`);
        return;
      }
      if (!courses[level].length) {
        setError(`Choose at least one course or learning area for ${level}.`);
        return;
      }
    }
    if (!setup?.principal_invited) {
      setError("The school must have an appointed or invited Principal before its academic structure can be saved.");
      return;
    }

    setSaving(true);
    try {
      const response = await api.saveSchoolAcademicStructure({
        sections,
        pathways,
        levels,
        streams_by_level: streams,
        courses_by_level: courses,
        academic_year: academicYear.trim(),
      });
      const data = response?.data || response;
      setSetup(data);
      const reconciliation = data?.learner_reconciliation_result || {};
      setNotice(`Academic structure saved. ${Number(data?.created_class_stream_records) || 0} new class-stream records created; ${Number(reconciliation.linked_by_exact_match) || 0} existing learners linked by exact class/stream match. ${Number(reconciliation.needs_manual_review) || 0} learners still need manual review.`);
      await load();
    } catch (requestError) {
      setError(requestError?.message || "Could not save the academic structure.");
    } finally {
      setSaving(false);
    }
  };

  const complete = Boolean(setup?.complete);
  const reconciliation = setup?.learner_reconciliation || {};
  const isSeniorSelected = sections.includes("senior_secondary");

  return (
    <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-blue-900/60 dark:bg-slate-950 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"><ClipboardList size={21} /></span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-300">School establishment</p>
            <h2 className="mt-1 text-lg font-bold text-slate-950 dark:text-white">Set up your school sections</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">Choose the sections your school operates. RevelaCode will generate the class levels and curriculum options; you only add streams and select the learning areas you offer.</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${complete ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200" : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"}`}>
          {complete ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
          {complete ? "Structure configured" : "Setup required"}
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {sectionDefinitions.map((section) => (
          <label key={section.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${sections.includes(section.id) ? "border-blue-500 bg-blue-50/70 dark:border-blue-700 dark:bg-blue-950/30" : "border-slate-200 hover:border-slate-300 dark:border-slate-800"}`}>
            <input type="checkbox" checked={sections.includes(section.id)} onChange={() => toggleSection(section.id)} className="mt-1 h-4 w-4 accent-blue-700" />
            <span>
              <span className="block text-sm font-semibold text-slate-900 dark:text-white">{section.label}</span>
              <span className="mt-1 block text-xs text-slate-500">{(section.levels || []).join(" · ")}</span>
            </span>
          </label>
        ))}
      </div>

      {!setup?.principal_invited && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          No active or pending Principal appointment is recorded for this school. Invite or appoint the Principal first; an existing active Principal account will be recognized automatically.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => onNavigate?.("elimu/staff")} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"><ShieldCheck size={16} /> Manage school leadership</button>
        <button type="button" onClick={() => void load()} disabled={loading || saving} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"><RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh setup</button>
      </div>

      {reconciliation.total_learners > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-800 dark:bg-slate-900/60">
          <p className="font-semibold text-slate-900 dark:text-white">Existing learner records found: {reconciliation.total_learners}</p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">They will be preserved. After class levels and streams are configured, we can reconcile each learner's existing class details without creating duplicate learners or guessing their placement.</p>
          {Number(reconciliation.learners_without_class) > 0 && <p className="mt-1 text-amber-700 dark:text-amber-300">{reconciliation.learners_without_class} learner records are not yet linked to a class record.</p>}
        </div>
      )}

      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}</p>}

      {loading ? (
        <div className="mt-5 flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Loading saved school structure…</div>
      ) : (
        <form onSubmit={save} className="mt-5 space-y-5">
          {isSeniorSelected && (catalog.senior_pathways || []).length > 0 && (
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Senior secondary pathways</h3>
              <p className="mt-1 text-xs text-slate-500">Select the pathways your school offers. Their subject options will be added to Grades 10–12; you can still customize each grade below.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {catalog.senior_pathways.map((pathway) => (
                  <label key={pathway.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
                    <input type="checkbox" checked={pathways.includes(pathway.id)} onChange={() => togglePathway(pathway.id)} className="h-4 w-4 accent-blue-700" />
                    <span className="font-medium text-slate-800 dark:text-slate-100">{pathway.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Classes, streams and courses</h3>
                <p className="mt-1 text-xs text-slate-500">Class levels are generated from your selected sections. Open each level to add streams and choose the subjects offered.</p>
              </div>
              <span className="text-xs text-slate-500">{levels.length} class levels</span>
            </div>
            {levels.map((level) => {
              const options = catalog.courses_by_level?.[level] || [];
              const selected = coursesByLevel[level] || (setup?.academic_setup?.courses_by_level?.[level] || []);
              const streamValue = streamsByLevel[level] ?? (setup?.academic_setup?.streams_by_level?.[level] || []).join(", ");
              return (
                <details key={level} className="mb-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800" open={levels.length <= 3}>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <span>{level}</span>
                    <span className="text-xs font-normal text-slate-500">{parseCommaList(streamValue).length} streams · {selected.length} selected learning areas</span>
                  </summary>
                  <div className="mt-3">
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Streams for {level}</label>
                    <input value={streamValue} onChange={(event) => setStreamsByLevel((current) => ({ ...current, [level]: event.target.value }))} placeholder="e.g. East, West, North" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                    <div className="mt-3">
                      <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">Courses / subjects / learning areas</p>
                      <button
                        type="button"
                        aria-expanded={openCourseLevel === level}
                        aria-controls={`course-options-${level.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                        onClick={() => setOpenCourseLevel((current) => current === level ? null : level)}
                        className="flex min-h-10 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm font-medium text-slate-800 hover:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <span>{selected.length ? `${selected.length} learning areas selected` : "Choose learning areas"}</span>
                        <span aria-hidden="true">{openCourseLevel === level ? "−" : "+"}</span>
                      </button>
                      {openCourseLevel === level && (
                        <div id={`course-options-${level.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} className="mt-2 max-h-72 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950">
                          {options.length ? options.map((course) => (
                            <label key={course} className="flex items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                              <input type="checkbox" checked={selected.includes(course)} onChange={() => toggleCourse(level, course)} className="mt-0.5 h-3.5 w-3.5 accent-blue-700" />
                              <span>{course}</span>
                            </label>
                          )) : (
                            <p className="text-xs text-amber-700">No preset list is available. Add the learning areas offered by your school below.</p>
                          )}
                          <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-800 sm:flex-row">
                            <input value={customCourseDraft[level] || ""} onChange={(event) => setCustomCourseDraft((current) => ({ ...current, [level]: event.target.value }))} placeholder="Add another subject or learning area" className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
                            <button type="button" onClick={() => addCustomCourse(level)} className="min-h-9 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">Add subject</button>
                          </div>
                        </div>
                      )}
                      {selected.filter((course) => !options.includes(course)).length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {selected.filter((course) => !options.includes(course)).map((course) => (
                            <span key={course} className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-800 dark:bg-blue-950/40 dark:text-blue-200">
                              {course}
                              <button type="button" aria-label={`Remove ${course}`} onClick={() => toggleCourse(level, course)} className="font-bold">×</button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </details>
              );
            })}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">Academic year <span className="font-normal text-slate-500">(optional)</span></label>
            <input value={academicYear} onChange={(event) => setAcademicYear(event.target.value)} placeholder="2027" className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving || !setup?.principal_invited || !levels.length} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save academic structure</button>
            {complete && <span className="text-xs text-emerald-700 dark:text-emerald-300">Saved configuration is available to the school workspace.</span>}
          </div>
        </form>
      )}
    </section>
  );
}

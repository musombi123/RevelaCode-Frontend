import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, Bell, CalendarDays, Check, ChevronLeft, ChevronRight,
  Clock3, MapPin, MoreHorizontal, Pencil, Plus, RefreshCw, Trash2, X,
} from "lucide-react";
import useJumuiyaApi from "@/services/jumuiyaApi.jsx";

const CATEGORIES = [
  { value: "personal", label: "Personal", color: "violet" },
  { value: "faith", label: "Faith", color: "amber" },
  { value: "education", label: "Elimu", color: "blue" },
  { value: "biashara", label: "Biashara", color: "emerald" },
  { value: "shamba", label: "Shamba", color: "lime" },
  { value: "community", label: "Community", color: "cyan" },
  { value: "other", label: "Other", color: "slate" },
];
const REMINDERS = [
  { value: 0, label: "No reminder" }, { value: 5, label: "5 minutes before" },
  { value: 10, label: "10 minutes before" }, { value: 15, label: "15 minutes before" },
  { value: 30, label: "30 minutes before" }, { value: 60, label: "1 hour before" },
  { value: 1440, label: "1 day before" },
];
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const INPUT = "mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white";

function unwrapEvents(value) {
  const options = [value?.events, value?.data?.events, value?.items, value?.data?.items, value?.results, value?.data, value];
  return options.find(Array.isArray) || [];
}
function pad(value) { return String(value).padStart(2, "0"); }
function dateKey(date) { return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()); }
function toLocalInput(value) {
  const date = value ? new Date(value) : new Date();
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
}
function addDays(date, amount) { const next = new Date(date); next.setDate(next.getDate() + amount); return next; }
function startOfWeek(date) { const next = new Date(date); next.setHours(0,0,0,0); next.setDate(next.getDate() - ((next.getDay() + 6) % 7)); return next; }
function startOfMonth(date) { return new Date(date.getFullYear(), date.getMonth(), 1); }
function endOfMonth(date) { return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999); }
function eventStart(event) { return new Date(event.start_at || event.startAt); }
function eventEnd(event) { return new Date(event.end_at || event.endAt); }
function dateLabel(value, options = { weekday: "short", day: "numeric", month: "short" }) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en-KE", options).format(date);
}
function timeLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Time unavailable" : new Intl.DateTimeFormat("en-KE", { hour: "2-digit", minute: "2-digit" }).format(date);
}
function categoryOf(value) { return CATEGORIES.find((item) => item.value === value) || CATEGORIES[0]; }
function categoryClasses(value) {
  const color = categoryOf(value).color;
  return ({
    violet: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/50 dark:text-violet-300",
    amber: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300",
    blue: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300",
    lime: "border-lime-200 bg-lime-50 text-lime-800 dark:border-lime-900 dark:bg-lime-950/50 dark:text-lime-300",
    cyan: "border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/50 dark:text-cyan-300",
    slate: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
  })[color];
}
function initialForm(date = new Date()) {
  const start = new Date(date);
  start.setHours(Math.max(8, start.getHours() + 1), 0, 0, 0);
  const end = new Date(start); end.setHours(end.getHours() + 1);
  return { title: "", description: "", category: "personal", start_at: toLocalInput(start), end_at: toLocalInput(end), all_day: false, location: "", reminder_minutes: 10, status: "scheduled" };
}
function eventToForm(event) {
  return {
    title: event.title || "", description: event.description || "", category: event.category || "personal",
    start_at: toLocalInput(event.start_at), end_at: toLocalInput(event.end_at),
    all_day: Boolean(event.all_day), location: event.location || "",
    reminder_minutes: Number(event.reminder_minutes ?? 10), status: event.status || "scheduled",
  };
}

function EventForm({ value, busy, onChange, onClose, onSubmit, onDelete }) {
  const set = (key, next) => onChange((current) => ({ ...current, [key]: next }));
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form onSubmit={onSubmit} className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:rounded-3xl sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">Calendar & scheduling</p><h2 className="mt-1 text-xl font-black text-slate-900 dark:text-white">{value.id ? "Edit event" : "Create event"}</h2></div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close"><X size={20}/></button>
        </div>
        <div className="space-y-4">
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Event title<input className={INPUT} value={value.title} onChange={(e) => set("title", e.target.value)} maxLength={160} required placeholder="e.g. Project review meeting"/></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Category<select className={INPUT} value={value.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Reminder<select className={INPUT} value={value.reminder_minutes} onChange={(e) => set("reminder_minutes", Number(e.target.value))}>{REMINDERS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Starts<input className={INPUT} type="datetime-local" value={value.start_at} onChange={(e) => set("start_at", e.target.value)} required/></label>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Ends<input className={INPUT} type="datetime-local" value={value.end_at} onChange={(e) => set("end_at", e.target.value)} required/></label>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300"><input type="checkbox" checked={value.all_day} onChange={(e) => set("all_day", e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-indigo-600"/> All-day event</label>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Event status<select className={INPUT} value={value.status || "scheduled"} onChange={(e) => set("status", e.target.value)}><option value="scheduled">Scheduled</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Location (optional)<input className={INPUT} value={value.location} onChange={(e) => set("location", e.target.value)} maxLength={240} placeholder="Where will it happen?"/></label>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Description<textarea className={INPUT + " min-h-24 resize-y"} value={value.description} onChange={(e) => set("description", e.target.value)} maxLength={4000} placeholder="Add notes, agenda or preparation details."/></label>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          {value.id ? <button type="button" disabled={busy} onClick={onDelete} className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:hover:bg-rose-950/30"><Trash2 size={16}/> Delete</button> : <span/>}
          <div className="ml-auto flex gap-2"><button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">Cancel</button><button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60">{busy ? <RefreshCw size={16} className="animate-spin"/> : <Check size={16}/>} {value.id ? "Save changes" : "Save event"}</button></div>
        </div>
      </form>
    </div>
  );
}

export default function CalendarDashboard() {
  const api = useJumuiyaApi();
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [view, setView] = useState("month");
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [form, setForm] = useState(null);

  const range = useMemo(() => {
    if (view === "day") {
      const start = new Date(selectedDate); start.setHours(0,0,0,0);
      const end = new Date(selectedDate); end.setHours(23,59,59,999);
      return { from: start.toISOString(), to: end.toISOString() };
    }
    if (view === "week") {
      const start = startOfWeek(selectedDate);
      const end = addDays(start, 7); end.setMilliseconds(-1);
      return { from: start.toISOString(), to: end.toISOString() };
    }
    if (view === "agenda") {
      const start = new Date(); start.setHours(0,0,0,0);
      const end = addDays(start, 90);
      return { from: start.toISOString(), to: end.toISOString() };
    }
    const first = startOfWeek(startOfMonth(cursor));
    const last = addDays(startOfWeek(addDays(endOfMonth(cursor), 1)), 0);
    last.setDate(last.getDate() + 6); last.setHours(23,59,59,999);
    return { from: first.toISOString(), to: last.toISOString() };
  }, [cursor, selectedDate, view]);

  const loadEvents = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await api.getCalendarEvents({ ...range, category: categoryFilter === "all" ? "" : categoryFilter, limit: 500 });
      setEvents(unwrapEvents(result));
    } catch (loadError) {
      setError(loadError?.message || "Calendar could not be loaded. Please try again.");
    } finally { setLoading(false); }
  }, [api, range, categoryFilter]);

  useEffect(() => { loadEvents(); }, [loadEvents]);
  useEffect(() => {
    const timer = window.setInterval(() => { loadEvents(); }, 60_000);
    return () => window.clearInterval(timer);
  }, [loadEvents]);

  const visibleEvents = useMemo(() => events.filter((event) => categoryFilter === "all" || event.category === categoryFilter), [events, categoryFilter]);
  const eventsByDay = useMemo(() => {
    const grouped = {};
    visibleEvents.forEach((event) => {
      const key = dateKey(eventStart(event));
      (grouped[key] ||= []).push(event);
    });
    Object.values(grouped).forEach((items) => items.sort((a,b) => eventStart(a)-eventStart(b)));
    return grouped;
  }, [visibleEvents]);
  const selectedEvents = useMemo(() => visibleEvents.filter((event) => dateKey(eventStart(event)) === dateKey(selectedDate)).sort((a,b) => eventStart(a)-eventStart(b)), [visibleEvents, selectedDate]);

  const monthCells = useMemo(() => {
    const first = startOfWeek(startOfMonth(cursor));
    return Array.from({ length: 42 }, (_, index) => addDays(first, index));
  }, [cursor]);
  const weekDays = useMemo(() => {
    const first = startOfWeek(selectedDate);
    return Array.from({ length: 7 }, (_, index) => addDays(first, index));
  }, [selectedDate]);

  const move = (direction) => {
    if (view === "day") setSelectedDate((current) => addDays(current, direction));
    else if (view === "week") setSelectedDate((current) => addDays(current, direction * 7));
    else if (view === "month") setCursor((current) => new Date(current.getFullYear(), current.getMonth() + direction, 1));
    else setSelectedDate((current) => addDays(current, direction * 30));
  };
  const openNew = (date = selectedDate) => { setNotice(""); setError(""); setForm(initialForm(date)); };
  const saveEvent = async (submitEvent) => {
    submitEvent.preventDefault();
    if (new Date(form.end_at) <= new Date(form.start_at)) { setError("The end time must be after the start time."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const payload = { ...form, start_at: new Date(form.start_at).toISOString(), end_at: new Date(form.end_at).toISOString(), reminder_minutes: Number(form.reminder_minutes) };
      if (form.id) await api.updateCalendarEvent(form.id, payload);
      else await api.createCalendarEvent(payload);
      setForm(null); setNotice(form.id ? "Event updated." : "Event added to your calendar.");
      await loadEvents();
    } catch (saveError) { setError(saveError?.message || "The event could not be saved."); }
    finally { setBusy(false); }
  };
  const deleteEvent = async () => {
    if (!form?.id) return;
    setBusy(true); setError("");
    try { await api.deleteCalendarEvent(form.id); setForm(null); setNotice("Event deleted."); await loadEvents(); }
    catch (deleteError) { setError(deleteError?.message || "The event could not be deleted."); }
    finally { setBusy(false); }
  };

  const heading = view === "month"
    ? new Intl.DateTimeFormat("en-KE", { month: "long", year: "numeric" }).format(cursor)
    : view === "agenda" ? "Upcoming schedule" : view === "week"
      ? dateLabel(weekDays[0], { day: "numeric", month: "short" }) + " – " + dateLabel(weekDays[6], { day: "numeric", month: "short", year: "numeric" })
      : dateLabel(selectedDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const renderEvent = (event, compact = false) => {
    const category = categoryOf(event.category);
    return <button key={event.id} type="button" onClick={() => setForm({ ...eventToForm(event), id: event.id })} className={"w-full min-w-0 rounded-xl border px-3 py-2 text-left transition hover:-translate-y-0.5 hover:shadow-sm " + categoryClasses(event.category)}>
      <div className="flex items-start justify-between gap-2"><span className="min-w-0 truncate text-xs font-extrabold">{event.title}</span>{event.status === "completed" ? <Check size={13}/> : null}</div>
      {!compact ? <p className="mt-1 text-[11px] opacity-80">{event.all_day ? "All day" : timeLabel(event.start_at)}{event.location ? " · " + event.location : ""}</p> : null}
      {compact ? <p className="mt-0.5 truncate text-[10px] opacity-80">{timeLabel(event.start_at)} · {category.label}</p> : null}
    </button>;
  };

  return (
    <div className="min-h-full bg-slate-50 px-3 py-5 text-slate-900 dark:bg-slate-950 dark:text-white sm:px-5 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400"><CalendarDays size={15}/> RevelaCode workspace</div><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Calendar & Scheduling</h1><p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">Plan your commitments and keep every hub's schedule organised in one place.</p></div>
          <button type="button" onClick={() => openNew(selectedDate)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700"><Plus size={18}/> New event</button>
        </header>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs font-semibold text-slate-500">Events in this view</p><p className="mt-1 text-2xl font-black">{visibleEvents.length}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs font-semibold text-slate-500">Scheduled</p><p className="mt-1 text-2xl font-black">{visibleEvents.filter((item) => item.status === "scheduled").length}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs font-semibold text-slate-500">Completed</p><p className="mt-1 text-2xl font-black">{visibleEvents.filter((item) => item.status === "completed").length}</p></div>
        </div>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2"><button type="button" onClick={() => move(-1)} className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Previous"><ChevronLeft size={18}/></button><button type="button" onClick={() => move(1)} className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Next"><ChevronRight size={18}/></button><h2 className="ml-1 text-lg font-black sm:text-xl">{heading}</h2><button type="button" onClick={() => { const now = new Date(); setCursor(now); setSelectedDate(now); }} className="ml-1 rounded-lg px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50">Today</button></div>
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Filter category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-950"><option value="all">All categories</option>{CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
                <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">{["month","week","day","agenda"].map((item) => <button key={item} type="button" onClick={() => setView(item)} className={"rounded-lg px-2.5 py-2 text-xs font-bold capitalize transition " + (view === item ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-white" : "text-slate-500 hover:text-slate-900 dark:text-slate-400")}>{item}</button>)}</div>
                <button type="button" onClick={loadEvents} disabled={loading} className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Refresh"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/></button>
              </div>
            </div>
            {error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">{error}</div> : null}
            {notice ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">{notice}</div> : null}
          </div>

          {view === "month" ? <div className="p-2 sm:p-4">
            <div className="grid grid-cols-7">{DAY_NAMES.map((day) => <div key={day} className="px-1 py-3 text-center text-[10px] font-black uppercase tracking-wide text-slate-400 sm:text-xs">{day}</div>)}</div>
            <div className="grid grid-cols-7 overflow-hidden rounded-2xl border-l border-t border-slate-100 dark:border-slate-800">{monthCells.map((day) => {
              const key = dateKey(day), items = eventsByDay[key] || [], inMonth = day.getMonth() === cursor.getMonth(), selected = key === dateKey(selectedDate), today = key === dateKey(new Date());
              return <button key={key} type="button" onClick={() => { setSelectedDate(day); if (!inMonth) setCursor(new Date(day.getFullYear(), day.getMonth(), 1)); }} onDoubleClick={() => openNew(day)} className={"min-h-[78px] border-b border-r border-slate-100 p-1 text-left transition hover:bg-indigo-50/60 dark:border-slate-800 dark:hover:bg-indigo-950/20 sm:min-h-[112px] sm:p-2 " + (!inMonth ? "bg-slate-50/70 dark:bg-slate-950/60 " : "") + (selected ? "bg-indigo-50/70 ring-2 ring-inset ring-indigo-500 dark:bg-indigo-950/30 " : "")}>
                <span className={"flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold " + (today ? "bg-indigo-600 text-white" : inMonth ? "text-slate-700 dark:text-slate-200" : "text-slate-300 dark:text-slate-600")}>{day.getDate()}</span>
                <div className="mt-1 space-y-1">{items.slice(0,2).map((event) => <div key={event.id} className={"truncate rounded-md border px-1 py-0.5 text-[9px] font-bold sm:text-[10px] " + categoryClasses(event.category)}>{event.title}</div>)}{items.length > 2 ? <p className="px-1 text-[9px] font-bold text-slate-500">+{items.length-2} more</p> : null}</div>
              </button>;
            })}</div>
            <div className="mt-4 rounded-2xl bg-slate-50 p-3 dark:bg-slate-950/70 sm:p-4"><div className="mb-3 flex items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wide text-slate-400">Selected day</p><h3 className="mt-0.5 font-extrabold">{dateLabel(selectedDate, { weekday: "long", day: "numeric", month: "long" })}</h3></div><button type="button" onClick={() => openNew(selectedDate)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white"><Plus size={14}/> Add</button></div>{selectedEvents.length ? <div className="grid gap-2 sm:grid-cols-2">{selectedEvents.map((event) => renderEvent(event))}</div> : <p className="py-4 text-center text-sm text-slate-500">Nothing scheduled for this day.</p>}</div>
          </div> : null}

          {view === "week" ? <div className="grid gap-2 p-3 sm:grid-cols-7 sm:p-4">{weekDays.map((day) => { const key = dateKey(day), items = eventsByDay[key] || []; return <button type="button" key={key} onClick={() => setSelectedDate(day)} className={"min-h-36 rounded-2xl border p-2 text-left " + (key === dateKey(selectedDate) ? "border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/30" : "border-slate-100 dark:border-slate-800")}><p className="text-xs font-bold text-slate-500">{DAY_NAMES[(day.getDay()+6)%7]} <span className="ml-1 text-base text-slate-900 dark:text-white">{day.getDate()}</span></p><div className="mt-2 space-y-1">{items.slice(0,4).map((event) => renderEvent(event, true))}{items.length > 4 ? <p className="text-[10px] text-slate-500">+{items.length-4} more</p> : null}</div></button>; })}</div> : null}

          {view === "day" ? <div className="space-y-3 p-4"><div className="flex items-center justify-between"><h3 className="font-extrabold">{dateLabel(selectedDate, { weekday: "long", day: "numeric", month: "long" })}</h3><button type="button" onClick={() => openNew(selectedDate)} className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white"><Plus size={14} className="mr-1 inline"/> Add event</button></div>{selectedEvents.length ? selectedEvents.map((event) => renderEvent(event)) : <EmptySchedule onAdd={() => openNew(selectedDate)}/>}</div> : null}

          {view === "agenda" ? <div className="space-y-3 p-4">{visibleEvents.length ? visibleEvents.slice().sort((a,b) => eventStart(a)-eventStart(b)).map((event) => <div key={event.id} className="flex gap-3 rounded-2xl border border-slate-100 p-3 dark:border-slate-800"><div className="w-16 shrink-0 text-center"><p className="text-[10px] font-bold uppercase text-slate-400">{dateLabel(event.start_at,{month:"short"})}</p><p className="text-2xl font-black">{eventStart(event).getDate()}</p><p className="text-[10px] text-slate-500">{timeLabel(event.start_at)}</p></div><div className="min-w-0 flex-1">{renderEvent(event)}{event.description ? <p className="mt-2 line-clamp-2 text-xs text-slate-500">{event.description}</p> : null}</div></div>) : <EmptySchedule onAdd={() => openNew(new Date())}/>}</div> : null}
          {loading ? <div className="border-t border-slate-100 px-4 py-3 text-center text-xs font-semibold text-slate-400 dark:border-slate-800">Syncing your calendar…</div> : null}
        </section>
        <p className="text-center text-xs text-slate-400">Events are saved to your authenticated RevelaCode account. Times are displayed in your device's local timezone.</p>
      </div>
      {form ? <EventForm value={form} busy={busy} onChange={setForm} onClose={() => setForm(null)} onSubmit={saveEvent} onDelete={deleteEvent}/> : null}
    </div>
  );
}

function EmptySchedule({ onAdd }) {
  return <div className="rounded-2xl border border-dashed border-slate-200 px-5 py-10 text-center dark:border-slate-800"><CalendarDays className="mx-auto text-slate-400" size={28}/><h3 className="mt-3 font-extrabold">Your schedule is clear</h3><p className="mt-1 text-sm text-slate-500">Create an event to reserve time for something important.</p><button type="button" onClick={onAdd} className="mt-4 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white"><Plus size={15} className="mr-1 inline"/> Create event</button></div>;
}

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, BrainCircuit, Clock3, Compass,
  Languages, Link2, Network, Search, Sparkles, Wifi, WifiOff
} from "lucide-react";
import { readReferentialLocal, writeReferentialLocal } from "../../services/referentialOfflineStore.js";

const API = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_REVELACODE_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  "https://revelacode-backend.onrender.com"
).replace(/\/+$/, "");

const TIMELINE_SEQUENCE = [
  { id: "daniel-2", label: "Kingdoms in the image", reference: "Daniel 2:31–45", note: "A sequence of kingdoms and a stone that becomes a mountain." },
  { id: "daniel-7", label: "Beasts and judgment", reference: "Daniel 7:1–28", note: "Four beasts, a heavenly court and an everlasting kingdom." },
  { id: "daniel-8", label: "Ram, goat and sanctuary", reference: "Daniel 8:1–27", note: "A vision interpreted in the chapter, including sanctuary language." },
  { id: "daniel-9", label: "The seventy weeks", reference: "Daniel 9:20–27", note: "A time prophecy whose chronology depends on stated interpretive assumptions." },
  { id: "revelation-12", label: "The conflict vision", reference: "Revelation 12:1–17", note: "The woman, child, dragon and continuing conflict." },
  { id: "revelation-13", label: "Beasts and worship", reference: "Revelation 13:1–18", note: "Authority, worship, coercion and symbolic imagery." },
  { id: "revelation-14", label: "The three angels' messages", reference: "Revelation 14:6–12", note: "The everlasting gospel, worship, warning and endurance." },
  { id: "revelation-17", label: "The woman and the waters", reference: "Revelation 17:1–18", note: "A symbolic vision with several explanations supplied by the angel." },
  { id: "revelation-21", label: "The new creation", reference: "Revelation 21:1–8", note: "The vision of a renewed creation and the end of death." },
];

const MODULES = [
  { id: "rootword", title: "RootWord Explorer", detail: "Hebrew, Aramaic and Greek word studies.", icon: Languages, tag: "Original languages" },
  { id: "timeline", title: "Prophetic Timeline", detail: "Trace prophetic passages and their connections.", icon: Clock3, tag: "Prophecy" },
  { id: "connections", title: "Scripture Connections", detail: "Follow passages, themes and cross-references.", icon: Network, tag: "Knowledge graph" },
  { id: "themes", title: "Thematic Investigator", detail: "Explore a theme across the biblical narrative.", icon: Compass, tag: "Deep study" },
];

function normalizeRootwords(payload) {
  const candidate = payload?.results ?? payload?.rootwords ?? payload?.words ?? payload?.data ?? [];
  if (Array.isArray(candidate)) return candidate;
  if (candidate && typeof candidate === "object") return [candidate];
  return [];
}

export default function ReferentialDiscoveryHub({ nodes = [], onOpenBible, onAskAI }) {
  const [panel, setPanel] = useState("discover");
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine !== false);
  const [query, setQuery] = useState("");
  const [rootwords, setRootwords] = useState([]);
  const [rootwordLoading, setRootwordLoading] = useState(false);
  const [rootwordError, setRootwordError] = useState("");
  const [selectedNode, setSelectedNode] = useState(null);
  const [themeQuery, setThemeQuery] = useState("");

  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const searchableNodes = useMemo(() => nodes.map(node => ({
    ...node,
    searchText: [node.title, node.reference, node.category, node.summary, ...(node.textFocus || [])].join(" ").toLowerCase(),
  })), [nodes]);

  const relatedNodes = useMemo(() => {
    if (!selectedNode) return [];
    const ids = new Set(selectedNode.connects || []);
    return searchableNodes.filter(node => ids.has(node.id));
  }, [selectedNode, searchableNodes]);

  const filteredThemes = useMemo(() => {
    const q = themeQuery.trim().toLowerCase();
    if (!q) return searchableNodes.slice(0, 8);
    return searchableNodes.filter(node => node.searchText.includes(q)).slice(0, 12);
  }, [searchableNodes, themeQuery]);

  const searchRootword = async event => {
    event?.preventDefault?.();
    const term = query.trim();
    if (!term) return;
    setRootwordLoading(true);
    setRootwordError("");
    setRootwords([]);
    let cachedResults = [];
    const cacheKey = "rootword:" + term.toLowerCase();
    try {
      const cached = await readReferentialLocal(cacheKey);
      if (Array.isArray(cached)) {
        cachedResults = cached;
        if (cached.length) setRootwords(cached);
      }
      if (!online) {
        if (!Array.isArray(cached) || !cached.length) setRootwordError("This word has not been saved on this device yet. Connect once to download its research record.");
        setRootwordLoading(false);
        return;
      }
      const response = await fetch(`${API}/api/study/rootword?word=${encodeURIComponent(term)}&limit=25`, {
        headers: { Accept: "application/json" },
        credentials: "include",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message || payload?.error || "RootWord lookup failed.");
      const results = normalizeRootwords(payload);
      setRootwords(results);
      await writeReferentialLocal(cacheKey, results);
      if (!results.length) setRootwordError("No lexical records found for this search yet.");
    } catch (error) {
      if (!cachedResults.length) setRootwordError(error?.message || "Unable to search right now.");
    } finally {
      setRootwordLoading(false);
    }
  };

  const openModule = id => {
    setPanel(id);
    setSelectedNode(null);
    setRootwordError("");
  };

  const card = "rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition dark:border-slate-800 dark:bg-slate-900";
  const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

  return <section className="space-y-4">
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[0.65rem] font-black uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-300">RevelaCode Faith · Research</p>
        <h2 className="mt-1 text-xl font-black tracking-tight text-slate-950 dark:text-white">Referential Discovery</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Explore the words, patterns, prophecies and connections behind Scripture.</p>
      </div>
      <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[0.65rem] font-bold ${online ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`}>
        {online ? <Wifi size={13}/> : <WifiOff size={13}/>}
        {online ? "Online · local cache" : "Offline mode"}
      </span>
    </div>

    {panel === "discover" ? <>
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-5 text-white shadow-lg">
        <div className="flex items-center gap-2 text-indigo-200"><Sparkles size={16}/><span className="text-[0.65rem] font-black uppercase tracking-[0.18em]">Start an investigation</span></div>
        <h3 className="mt-3 max-w-xl text-2xl font-black leading-tight">One passage can open an entire world of discovery.</h3>
        <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100/80">Move from a word to its meaning, from a prophecy to its context, and from one verse to a network of related passages.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className={button + " bg-white text-slate-950"} onClick={() => openModule("rootword")}><Languages size={15}/> Explore a word</button>
          <button className={button + " border border-white/25 bg-white/10 text-white"} onClick={() => openModule("timeline")}><Clock3 size={15}/> Open timeline</button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {MODULES.map(({ id, title, detail, icon: Icon, tag }) => <button key={id} type="button" onClick={() => openModule(id)} className={card + " group hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-700"}>
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"><Icon size={20}/></span>
            <ArrowRight size={17} className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-indigo-600"/>
          </div>
          <p className="mt-3 text-sm font-black text-slate-900 dark:text-white">{title}</p>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{detail}</p>
          <p className="mt-3 text-[0.62rem] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-300">{tag}</p>
        </button>)}
      </div>
      <div className={card + " flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"}>
        <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"><BrainCircuit size={19}/></span><div><p className="text-sm font-black text-slate-900 dark:text-white">AI-assisted investigation</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Ask for an explanation with passage context. AI responses require a connection; saved research remains available offline.</p></div></div>
        <button type="button" className={button + " shrink-0 bg-indigo-600 text-white"} onClick={() => onAskAI?.("Help me investigate a biblical question. Separate what the text explicitly says, historical context, established interpretations and your inferences. Cite the passages used.")}>Ask AI <ArrowRight size={14}/></button>
      </div>
    </> : <>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setPanel("discover")} aria-label="Back to discovery" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700"><ArrowLeft size={17}/></button>
        <h3 className="text-base font-black text-slate-900 dark:text-white">{MODULES.find(item => item.id === panel)?.title || "Discovery"}</h3>
      </div>

      {panel === "rootword" && <div className={card + " space-y-3"}>
        <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Search the existing RevelaCode lexical catalogue. Results you open online are saved to this device for later offline study.</p>
        <form onSubmit={searchRootword} className="flex gap-2">
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search logos, agape, hesed..." className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-base outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
          <button type="submit" disabled={rootwordLoading || !query.trim()} className={button + " bg-indigo-600 text-white disabled:opacity-50"}><Search size={16}/>{rootwordLoading ? "Searching" : "Search"}</button>
        </form>
        {rootwordError && <p role="status" className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">{rootwordError}</p>}
        {rootwords.map((item, index) => <article key={item.id || item._id || item.strong_number || item.word || index} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2"><h4 className="text-base font-black text-slate-900 dark:text-white">{item.word || item.term || "Lexical entry"}</h4>{item.language && <span className="rounded-full bg-indigo-50 px-2 py-1 text-[0.62rem] font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">{item.language}</span>}{item.strong_number && <span className="text-[0.65rem] font-semibold text-slate-500">{item.strong_number}</span>}</div>
          {item.transliteration && <p className="mt-1 text-sm italic text-slate-600 dark:text-slate-300">{item.transliteration}</p>}
          <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-200">{item.meaning || item.definition || "No definition has been entered for this lexical record."}</p>
          {Array.isArray(item.scriptures) && item.scriptures.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{item.scriptures.map(ref => <button key={ref} onClick={() => onOpenBible?.(ref)} className="rounded-full bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-indigo-700 dark:bg-slate-800 dark:text-indigo-300">{ref}</button>)}</div>}
          {Array.isArray(item.notes) && item.notes.length > 0 && <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{item.notes.join(" · ")}</p>}
        </article>)}
      </div>}

      {panel === "timeline" && <div className={card + " space-y-4"}>
        <div className="rounded-xl bg-indigo-50 p-3 text-xs leading-5 text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">This is a study sequence connecting prophetic passages, not a claim that every passage has a settled historical date. Interpretations and chronology assumptions must be examined separately.</div>
        <div className="relative space-y-3 before:absolute before:bottom-4 before:left-[17px] before:top-4 before:w-px before:bg-indigo-200 dark:before:bg-indigo-900">{TIMELINE_SEQUENCE.map((event, index) => {
          const node = nodes.find(item => item.id === event.id);
          return <button key={event.id} type="button" onClick={() => { setSelectedNode(node || null); setPanel("connections"); }} className="relative flex w-full items-start gap-3 text-left">
            <span className="z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-indigo-200 bg-white text-xs font-black text-indigo-700 dark:border-indigo-800 dark:bg-slate-950 dark:text-indigo-300">{index + 1}</span>
            <span className="min-w-0 flex-1 rounded-xl border border-slate-200 p-3 dark:border-slate-800"><span className="block text-[0.62rem] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-300">{event.reference}</span><span className="mt-1 block text-sm font-black text-slate-900 dark:text-white">{event.label}</span><span className="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">{event.note}</span></span>
          </button>;
        })}</div>
      </div>}

      {panel === "connections" && <div className={card + " space-y-3"}>
        <div className="flex gap-2"><input value={themeQuery} onChange={event => setThemeQuery(event.target.value)} placeholder="Find Daniel, sanctuary, Revelation..." className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-base dark:border-slate-700 dark:bg-slate-950"/><span className="flex items-center text-slate-400"><Search size={17}/></span></div>
        {selectedNode && <div className="rounded-xl bg-indigo-50 p-3 dark:bg-indigo-950/40"><p className="text-xs font-black text-indigo-700 dark:text-indigo-300">{selectedNode.reference}</p><h4 className="mt-1 text-sm font-black text-slate-900 dark:text-white">{selectedNode.title}</h4><p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{selectedNode.summary}</p><button type="button" onClick={() => onAskAI?.("Investigate " + selectedNode.reference + " (" + selectedNode.title + "). Explain direct textual connections, historical context, and distinguish SDA interpretations from other views.")} className={button + " mt-2 bg-indigo-600 text-white"}><Sparkles size={14}/> Investigate with AI</button></div>}
        <div className="space-y-2">{(selectedNode ? relatedNodes : filteredThemes).map(node => <button key={node.id} type="button" onClick={() => setSelectedNode(node)} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left dark:border-slate-800"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-indigo-700 dark:bg-slate-800 dark:text-indigo-300"><Link2 size={17}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-bold text-slate-900 dark:text-white">{node.title}</span><span className="block text-xs text-slate-500 dark:text-slate-400">{node.reference} · {node.category}</span></span><ArrowRight size={15} className="text-slate-400"/></button>)}</div>
        {selectedNode && <button type="button" onClick={() => setSelectedNode(null)} className={button + " border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"}>Show all connections</button>}
      </div>}

      {panel === "themes" && <div className={card + " space-y-3"}>
        <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">Begin with an existing curated Atlas topic. The next research phase will add richer topic dossiers, source comparisons and verified cross-reference datasets.</p>
        <div className="flex gap-2"><input value={themeQuery} onChange={event => setThemeQuery(event.target.value)} placeholder="Search a theme or passage..." className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-base dark:border-slate-700 dark:bg-slate-950"/><Search size={17} className="mt-3 text-slate-400"/></div>
        {filteredThemes.map(node => <article key={node.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><p className="text-[0.62rem] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-300">{node.category} · {node.reference}</p><h4 className="mt-1 text-sm font-black text-slate-900 dark:text-white">{node.title}</h4><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{node.summary}</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => onOpenBible?.(node.reference)} className={button + " bg-indigo-600 text-white"}><BookOpen size={14}/> Open passage</button><button type="button" onClick={() => onAskAI?.("Create an evidence-grounded study of " + node.title + " (" + node.reference + "). Separate the passage, context, interpretation and application.")} className={button + " border border-slate-200 dark:border-slate-700"}><BrainCircuit size={14}/> Ask AI</button></div></article>)}
      </div>}
    </>}
  </section>;
}

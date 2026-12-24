import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, Briefcase, CalendarDays, CheckCircle2, ChevronRight, Clock3,
  Compass, Filter, GraduationCap, HeartHandshake, MapPin, MessageCircle,
  RefreshCw, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles,
  Store, Tag, Users, UserRound, X,
} from "lucide-react";
import { getCommunityMediaItems } from "@/Dashboard/Community/CommunityMediaCards.jsx";
import { useJumuiyaApi } from "@/services/jumuiyaApi.jsx";

const DISCOVERY_INTENTS = [
  { value: "buy", label: "Buy", detail: "Madafu & more", icon: ShoppingBag, tone: "from-orange-400 to-pink-600", shadow: "shadow-pink-950/20" },
  { value: "sell", label: "Sell", detail: "Reach buyers", icon: Tag, tone: "from-emerald-500 to-teal-400", shadow: "shadow-teal-950/20" },
  { value: "learn", label: "Learn", detail: "Skills & courses", icon: GraduationCap, tone: "from-violet-600 to-blue-500", shadow: "shadow-blue-950/20" },
  { value: "help", label: "Help", detail: "Give & get support", icon: HeartHandshake, tone: "from-pink-500 to-rose-400", shadow: "shadow-rose-950/20" },
  { value: "hire", label: "Hire", detail: "Talents nearby", icon: Briefcase, tone: "from-blue-500 to-cyan-400", shadow: "shadow-cyan-950/20" },
  { value: "attend", label: "Events", detail: "What's happening", icon: CalendarDays, tone: "from-amber-500 to-orange-500", shadow: "shadow-orange-950/20" },
];

function textValue(value, fallback = "") {
  return String(value ?? fallback).trim();
}

function getResultType(post) {
  return textValue(post?.type || post?.post_type || post?.category, "community")
    .toLowerCase().replace(/[_-]+/g, " ");
}
function getResultHub(post) {
  return textValue(post?.hub || post?.source_hub || post?.target_hub, "community").toLowerCase();
}
function getResultTitle(post) {
  return textValue(post?.title || post?.subject || post?.name, "Community update");
}
function getResultBody(post) {
  return textValue(post?.body || post?.content || post?.text || post?.description);
}
function getResultAuthor(post) {
  return textValue(post?.author?.name || post?.author?.full_name || post?.author_name || post?.business_name || post?.owner_name || post?.username, "Community member");
}
function getResultLocation(post) {
  return textValue(post?.location || post?.place || post?.area || post?.city || post?.county || post?.region);
}
function getResultDate(value) {
  if (!value) return "Recently shared";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently shared";
  const elapsed = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(elapsed / 60000);
  const hours = Math.floor(elapsed / 3600000);
  const days = Math.floor(elapsed / 86400000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes + "m ago";
  if (hours < 24) return hours + "h ago";
  if (days < 7) return days + "d ago";
  return date.toLocaleDateString("en-KE", { day: "numeric", month: "short" });
}
function initials(name) {
  return textValue(name, "Member").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}
function extractRows(value, keys = []) {
  if (Array.isArray(value)) return value;
  for (const key of keys) if (Array.isArray(value?.[key])) return value[key];
  if (Array.isArray(value?.data)) return value.data;
  for (const key of keys) if (Array.isArray(value?.data?.[key])) return value.data[key];
  return [];
}
function getListingImage(listing) {
  return listing?.image_url || listing?.photo_url || listing?.cover_image_url ||
    listing?.thumbnail_url || listing?.image?.url || listing?.media?.[0]?.url || "";
}
function getListingSeller(listing) {
  return textValue(listing?.business_name || listing?.seller?.name || listing?.seller_name || listing?.owner_name, "Community seller");
}
function formatListingPrice(listing) {
  const price = Number(listing?.price);
  if (!Number.isFinite(price)) return "Ask for price";
  if (price === 0) return "Free / exchange";
  return (listing?.currency || "KES").toUpperCase() + " " + new Intl.NumberFormat("en-KE", { maximumFractionDigits: 2 }).format(price);
}
function resultIcon(type) {
  if (/job|work|opportun|hire/.test(type)) return Briefcase;
  if (/event|attend/.test(type)) return CalendarDays;
  if (/learn|school|education|course/.test(type)) return GraduationCap;
  if (/business|market|offer|service|sell/.test(type)) return Store;
  if (/help|request|question/.test(type)) return HeartHandshake;
  if (/group|network|people|member/.test(type)) return Users;
  return Compass;
}

function DiscoveryResultCard({ post, onOpen }) {
  const title = getResultTitle(post);
  const description = getResultBody(post);
  const author = getResultAuthor(post);
  const location = getResultLocation(post);
  const type = getResultType(post);
  const hub = getResultHub(post);
  const Icon = resultIcon(type);
  const avatar = post?.author?.avatar_url || post?.author?.avatar || post?.avatar_url || post?.business_logo || "";
  const media = getCommunityMediaItems(post);
  const image = media?.[0]?.url || media?.[0]?.src || post?.image_url || post?.cover_image_url || post?.photo_url || "";
  const reason = post?.discovery?.reason || post?._discovery_reason || post?.match_reason || "";
  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-white/[0.09] bg-[#0c1a35] shadow-[0_10px_26px_rgba(0,0,0,.16)] transition hover:-translate-y-0.5 hover:border-cyan-300/30">
      {image ? <button type="button" onClick={onOpen} className="relative block aspect-[16/8] w-full overflow-hidden bg-[#102a4b] text-left"><img src={image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]" /><span className="absolute inset-0 bg-gradient-to-t from-[#061226]/75 via-transparent to-transparent" /><span className="absolute left-3 top-3 rounded-full border border-white/15 bg-[#07172e]/85 px-2.5 py-1 text-[9px] font-black capitalize text-white">{type}</span></button> : null}
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {avatar ? <img src={avatar} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full border border-white/10 object-cover" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan-300/15 bg-cyan-300/10 text-[10px] font-black text-cyan-100">{initials(author)}</span>}
            <span className="min-w-0"><span className="block truncate text-[11px] font-black text-white">{author}</span><span className="mt-0.5 flex items-center gap-1.5 text-[9px] text-slate-400"><Clock3 size={10} />{getResultDate(post?.created_at || post?.createdAt || post?.published_at)}</span></span>
          </div>
          <span className="shrink-0 rounded-full border border-cyan-300/15 bg-cyan-300/[0.08] px-2.5 py-1 text-[9px] font-extrabold capitalize text-cyan-200">{hub}</span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.12em] text-slate-400"><Icon size={12} className="text-cyan-300" />{type}</div>
        <h3 className="mt-1.5 line-clamp-2 break-words text-[15px] font-black leading-5 text-white">{title}</h3>
        {description ? <p className="mt-2 line-clamp-3 whitespace-pre-wrap break-words text-xs leading-[1.6] text-slate-300">{description}</p> : null}
        {reason ? <div className="mt-3 flex items-start gap-2 rounded-xl border border-cyan-300/10 bg-cyan-300/[0.05] px-3 py-2.5 text-[10px] leading-4 text-cyan-100/80"><Sparkles size={12} className="mt-0.5 shrink-0 text-cyan-300" /><span>{reason}</span></div> : null}
        {location ? <p className="mt-3 flex items-center gap-1.5 text-[10px] font-semibold text-slate-400"><MapPin size={12} className="text-cyan-300" />{location}</p> : null}
        <button type="button" onClick={onOpen} className="mt-4 inline-flex min-h-10 w-full items-center justify-between gap-2 rounded-xl bg-cyan-300 px-3.5 py-2.5 text-left text-[11px] font-black text-[#08213c] transition hover:bg-cyan-200">{type === "person" ? "View member directory" : post?.entity_type === "product" || post?.source?.type === "listing" ? "Browse marketplace" : "View details"}<ArrowRight size={14} /></button>
      </div>
    </article>
  );
}

function MemberCard({ member, onOpen }) {
  const name = textValue(member?.name || member?.full_name || member?.display_name, "RevelaCode member");
  const avatar = member?.avatar_url || member?.avatar || member?.profile_image || "";
  const joined = member?.joined_at ? getResultDate(member.joined_at) : "";
  return (
    <article className="min-w-0 rounded-[18px] border border-white/[0.09] bg-[#0d1c38] p-3 shadow-[0_8px_20px_rgba(0,0,0,.14)]">
      <div className="flex items-center gap-2.5">
        {avatar ? <img src={avatar} alt="" loading="lazy" className="h-12 w-12 rounded-[13px] object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-[13px] bg-gradient-to-br from-blue-500 to-teal-400 text-sm font-black text-white">{initials(name)}</span>}
        <div className="min-w-0"><p className="truncate text-[11px] font-black text-white">{name}</p><p className="mt-1 text-[9px] text-slate-400">{joined ? "Joined " + joined : "Jumuiya member"}</p></div>
      </div>
      <button type="button" onClick={onOpen} className="mt-3 min-h-8 w-full rounded-full border border-cyan-300/25 bg-cyan-300/10 px-3 py-2 text-[10px] font-black text-cyan-100 transition hover:bg-cyan-300 hover:text-[#08213c]">View member directory</button>
    </article>
  );
}

function ListingCard({ listing, onOpen }) {
  const image = getListingImage(listing);
  const title = textValue(listing?.title, "Community listing");
  const seller = getListingSeller(listing);
  const location = textValue(listing?.location);
  const category = textValue(listing?.category, "Marketplace").replace(/[_-]+/g, " ");
  return (
    <article className="group min-w-0 overflow-hidden rounded-[18px] border border-white/[0.09] bg-[#0d1c38] shadow-[0_8px_20px_rgba(0,0,0,.14)]">
      <div className="relative h-[104px] overflow-hidden bg-gradient-to-br from-[#12345d] to-[#087e87]">
        {image ? <img src={image} alt={title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" /> : <div className="grid h-full place-items-center text-cyan-100"><Store size={30} /></div>}
        <span className="absolute bottom-2 left-2 rounded-full border border-white/20 bg-[#07172e]/85 px-2.5 py-1 text-[9px] font-bold capitalize text-white">{category}</span>
      </div>
      <div className="p-3">
        <p className="truncate text-[11px] font-black text-white">{seller}</p>
        <h3 className="mt-1 line-clamp-1 text-[12px] font-bold text-slate-100">{title}</h3>
        <div className="mt-2 flex items-center justify-between gap-2 text-[9px] text-slate-400">
          <span className="truncate">{location ? <><MapPin size={10} className="mr-1 inline text-cyan-300" />{location}</> : "Marketplace listing"}</span>
          <strong className="shrink-0 text-cyan-200">{formatListingPrice(listing)}</strong>
        </div>
        <button type="button" onClick={onOpen} className="mt-3 inline-flex min-h-8 w-full items-center justify-center gap-1 rounded-full border border-white/10 bg-white/[0.04] text-[10px] font-black text-cyan-100 hover:bg-cyan-300 hover:text-[#08213c]">Browse marketplace<ArrowRight size={12} /></button>
      </div>
    </article>
  );
}

export default function CommunityDiscoverWorkspace({
  posts = [],
  loading = false,
  error = "",
  refreshing = false,
  query = "",
  intent = "",
  submittedQuery = "",
  submittedIntent = "",
  intents = [],
  onQueryChange,
  onIntentChange,
  onSubmit,
  onSelectIntent,
  onRefresh,
  onOpenPost,
  onNavigate,
}) {
  const { getCommunityMembers, getMarketplaceListings } = useJumuiyaApi();
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersError, setMembersError] = useState("");
  const [listings, setListings] = useState([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [listingsError, setListingsError] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setMembersLoading(true);
    getCommunityMembers({ page: 1, limit: 8, search: submittedQuery })
      .then((response) => {
        if (!active) return;
        setMembers(extractRows(response, ["items", "members", "results"]));
        setMembersError("");
      })
      .catch((requestError) => {
        if (!active) return;
        setMembers([]);
        setMembersError(requestError?.message || "Member directory is temporarily unavailable.");
      })
      .finally(() => { if (active) setMembersLoading(false); });
    return () => { active = false; };
  }, [getCommunityMembers, submittedQuery]);

  useEffect(() => {
    let active = true;
    setListingsLoading(true);
    getMarketplaceListings({ hub: "biashara" })
      .then((response) => {
        if (!active) return;
        setListings(extractRows(response, ["listings", "items", "results"]).slice(0, 6));
        setListingsError("");
      })
      .catch((requestError) => {
        if (!active) return;
        setListings([]);
        setListingsError(requestError?.message || "Marketplace listings are temporarily unavailable.");
      })
      .finally(() => { if (active) setListingsLoading(false); });
    return () => { active = false; };
  }, [getMarketplaceListings]);

  const activeIntent = submittedIntent || intent;
  const currentIntent = intents.find((item) => item.value === activeIntent);
  const resultCount = posts.length;
  const hubs = useMemo(() => new Set(posts.map(getResultHub).filter(Boolean)), [posts]);
  const visibleListings = useMemo(() => {
    const normalizedQuery = textValue(submittedQuery).toLowerCase();
    if (!normalizedQuery) return listings;
    return listings.filter((listing) => [
      listing?.title, listing?.description, listing?.category, listing?.location,
      listing?.business_name, listing?.seller?.name, listing?.seller_name,
    ].some((value) => textValue(value).toLowerCase().includes(normalizedQuery)));
  }, [listings, submittedQuery]);
  const hasSearch = Boolean(submittedQuery || submittedIntent);

  return (
    <div className="min-w-0 space-y-5 pb-28 text-white">
      <section className="rounded-[20px] border border-white/[0.09] bg-[#0b1b38] p-3 shadow-[0_10px_28px_rgba(0,0,0,.18)]">
        <form onSubmit={onSubmit} className="flex min-w-0 items-center gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search Jumuiya discovery</span>
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-cyan-200" />
            <input type="search" value={query} onChange={(event) => onQueryChange?.(event.target.value)} maxLength={100} placeholder="Search people, groups, posts or topics..." className="min-h-[48px] w-full rounded-xl border border-white/[0.08] bg-[#102447] pl-10 pr-3 text-xs text-white outline-none placeholder:text-slate-400 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/15" />
          </label>
          <button type="button" aria-label="Toggle discovery filters" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((value) => !value)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-blue-500 text-[#08213c] shadow-lg shadow-cyan-950/25"><SlidersHorizontal size={18} /></button>
          <button type="submit" className="sr-only">Search</button>
        </form>
        {filtersOpen ? <div className="mt-3 grid gap-2 border-t border-white/[0.08] pt-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <label className="flex min-h-10 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#07172e] px-3"><Filter size={14} className="text-cyan-300" /><select aria-label="Filter discovery by intention" value={intent} onChange={(event) => onIntentChange?.(event.target.value)} className="min-w-0 flex-1 bg-transparent text-xs text-slate-100 outline-none"><option value="" className="bg-[#0d1729]">All intentions</option>{intents.filter((item) => item.value).map((item) => <option key={item.value} value={item.value} className="bg-[#0d1729]">{item.label}</option>)}</select></label>
          <button type="button" onClick={() => { onQueryChange?.(""); onIntentChange?.(""); onSelectIntent?.(""); }} className="min-h-10 rounded-xl border border-white/10 px-3 text-[10px] font-bold text-slate-300">Clear filters</button>
        </div> : null}
      </section>

      <section className="relative isolate min-h-[300px] overflow-hidden rounded-[25px] border border-blue-300/15 bg-gradient-to-br from-[#071a42] via-[#123c89] to-[#087c87] p-5 shadow-[0_16px_36px_rgba(0,0,0,.26)] sm:min-h-[320px] sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border-[26px] border-cyan-100/[0.08]" />
        <div className="pointer-events-none absolute -bottom-24 right-[12%] h-64 w-64 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="pointer-events-none absolute left-[48%] top-[-30%] h-72 w-72 rounded-full border border-blue-100/10 shadow-[0_0_80px_rgba(51,122,255,.3)]" />
        <div className="relative z-10 grid h-full gap-5 md:grid-cols-[minmax(0,1fr)_minmax(180px,.75fr)] md:items-center">
          <div className="max-w-[570px]">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-100/20 bg-cyan-100/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.18em] text-cyan-100 backdrop-blur"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_0_4px_rgba(52,211,153,.12)]" />Jumuiya · Discovery</span>
            <h1 className="mt-4 max-w-[540px] text-[29px] font-black leading-[1.08] tracking-tight sm:text-[38px]">Find the <span className="text-cyan-300">people, ideas</span> and opportunities that move you forward.</h1>
            <p className="mt-3 max-w-[490px] text-xs leading-5 text-blue-50/85 sm:text-[13px]">Explore real community connections across Kenya. Search with a purpose, discover useful matches and take the next step.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => onNavigate?.("community-people")} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-2 text-[9px] font-bold text-white"><Users size={12} />People & networks</button>
              <button type="button" onClick={() => onNavigate?.("community-marketplace")} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-2 text-[9px] font-bold text-white"><Store size={12} />Local businesses</button>
              <button type="button" onClick={() => onSelectIntent?.("work")} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-2 text-[9px] font-bold text-white"><Sparkles size={12} />Skills & opportunities</button>
            </div>
          </div>
          <div className="relative mx-auto flex h-[190px] w-full max-w-[270px] items-center justify-center md:h-[220px]">
            <div className="absolute h-40 w-40 rounded-full border border-cyan-100/20 bg-cyan-300/10 shadow-[0_0_55px_rgba(40,214,224,.2)]" />
            <div className="absolute h-28 w-28 rounded-full border border-white/15 bg-blue-300/10" />
            {members.slice(0, 4).map((member, index) => {
              const name = textValue(member?.name, "Member");
              const avatar = member?.avatar_url || member?.avatar || member?.profile_image;
              const placements = ["left-2 top-5", "right-2 top-1", "left-8 bottom-0", "right-8 bottom-3"];
              return <div key={member?.id || name + index} className={"absolute " + placements[index] + " grid h-[76px] w-[76px] place-items-center overflow-hidden rounded-full border-[3px] border-cyan-200/80 bg-gradient-to-br from-blue-500 to-teal-400 shadow-xl shadow-blue-950/30"}>{avatar ? <img src={avatar} alt={name} className="h-full w-full object-cover" /> : <span className="text-lg font-black text-white">{initials(name)}</span>}</div>;
            })}
            {!members.length && !membersLoading ? <div className="absolute grid h-24 w-24 place-items-center rounded-full border border-cyan-100/30 bg-white/10 text-cyan-100"><Users size={38} /></div> : null}
            <span className="absolute bottom-1 right-0 rounded-full border border-white/20 bg-[#07172e]/85 px-3 py-2 text-[9px] font-bold text-cyan-100 backdrop-blur"><Sparkles size={11} className="mr-1 inline" />Discover together</span>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3"><h2 className="text-[17px] font-black tracking-tight text-white">What are you looking for?</h2><button type="button" onClick={() => setFiltersOpen(true)} className="inline-flex items-center gap-1 text-[11px] font-black text-cyan-300">See all<ChevronRight size={15} /></button></div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {DISCOVERY_INTENTS.map((tile) => { const Icon = tile.icon; return <button key={tile.value} type="button" onClick={() => onSelectIntent?.(tile.value)} className={"group relative flex min-h-[112px] min-w-0 flex-col justify-between overflow-hidden rounded-[17px] bg-gradient-to-br " + tile.tone + " p-3.5 text-left shadow-lg " + tile.shadow + " transition hover:-translate-y-1"}><span className="absolute -right-5 -top-7 h-24 w-24 rounded-full border border-white/20 bg-white/[0.08]" /><span className="relative grid h-9 w-9 place-items-center rounded-full border border-white/20 bg-white/20 text-white shadow-inner"><Icon size={17} /></span><span className="relative block"><span className="block text-[13px] font-black text-white">{tile.label}</span><span className="mt-0.5 block truncate text-[9px] font-medium text-white/80">{tile.detail}</span></span></button>; })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-[17px] font-black tracking-tight text-white">People to discover</h2><p className="mt-0.5 text-[10px] text-slate-400">Verified, active RevelaCode members</p></div><button type="button" onClick={() => onNavigate?.("community-people")} className="inline-flex items-center gap-1 text-[11px] font-black text-cyan-300">See all<ChevronRight size={15} /></button></div>
        {membersLoading ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[1,2,3,4].map((item) => <div key={item} className="h-[116px] animate-pulse rounded-[18px] border border-white/10 bg-[#0d1c38]" />)}</div> : members.length ? <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">{members.slice(0,4).map((member) => <MemberCard key={member?.id || member?.name} member={member} onOpen={() => onNavigate?.("community-people")} />)}</div> : <div className="rounded-[18px] border border-white/10 bg-[#0d1c38] px-4 py-5 text-center"><Users size={22} className="mx-auto text-cyan-300" /><p className="mt-2 text-xs font-bold text-white">{membersError ? "Member directory unavailable" : "No members to display yet"}</p><p className="mt-1 text-[10px] text-slate-400">{membersError || "Active member profiles will appear here when available."}</p><button type="button" onClick={() => onNavigate?.("community-people")} className="mt-3 text-[10px] font-black text-cyan-300">Open member directory<ArrowRight size={11} className="ml-1 inline" /></button></div>}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-[17px] font-black tracking-tight text-white">Marketplace picks</h2><p className="mt-0.5 text-[10px] text-slate-400">Active Biashara listings from the marketplace</p></div><button type="button" onClick={() => onNavigate?.("community-marketplace")} className="inline-flex items-center gap-1 text-[11px] font-black text-cyan-300">See all<ChevronRight size={15} /></button></div>
        {listingsLoading ? <div className="grid grid-cols-2 gap-2.5">{[1,2].map((item) => <div key={item} className="h-[190px] animate-pulse rounded-[18px] border border-white/10 bg-[#0d1c38]" />)}</div> : visibleListings.length ? <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">{visibleListings.slice(0,3).map((listing, index) => <ListingCard key={listing?.id || listing?._id || listing?.listing_id || index} listing={listing} onOpen={() => onNavigate?.("community-marketplace")} />)}</div> : <div className="rounded-[18px] border border-white/10 bg-[#0d1c38] px-4 py-5 text-center"><Store size={22} className="mx-auto text-cyan-300" /><p className="mt-2 text-xs font-bold text-white">{listingsError ? "Marketplace unavailable" : submittedQuery ? "No matching marketplace listings" : "No active listings yet"}</p><p className="mt-1 text-[10px] text-slate-400">{listingsError || (submittedQuery ? "Try another keyword or clear your search to see active listings." : "New active Biashara listings will appear here.")}</p><button type="button" onClick={() => onNavigate?.("community-marketplace")} className="mt-3 text-[10px] font-black text-cyan-300">Explore marketplace<ArrowRight size={11} className="ml-1 inline" /></button></div>}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-cyan-300">Live community discovery</p><h2 className="mt-1 text-lg font-black tracking-tight text-white">{hasSearch ? "Your discovery results" : "Ideas and opportunities"}</h2><p className="mt-1 text-xs text-slate-400">{loading ? "Searching the community…" : resultCount + " " + (resultCount === 1 ? "result" : "results")}{currentIntent ? " · " + currentIntent.label : ""}{submittedQuery ? " · “" + submittedQuery + "”" : ""}</p></div><button type="button" onClick={onRefresh} disabled={loading || refreshing} className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-white/[0.1] px-3 py-2 text-[10px] font-bold text-slate-300 transition hover:border-cyan-400/40 hover:bg-white/[0.04] disabled:opacity-50"><RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />Refresh</button></div>
        {error ? <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] px-4 py-3 text-xs text-rose-200"><span>{error}</span><button type="button" onClick={onRefresh} className="shrink-0 font-black text-rose-100 underline">Retry</button></div> : null}
        {loading ? <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{[1,2,3,4].map((item) => <div key={item} className="animate-pulse rounded-[20px] border border-white/10 bg-[#0c1a35] p-4"><div className="h-10 w-36 rounded-xl bg-[#172a43]" /><div className="mt-4 h-4 w-3/4 rounded bg-[#172a43]" /><div className="mt-3 h-3 w-full rounded bg-[#172a43]" /></div>)}</div> : posts.length ? <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 2xl:grid-cols-3">{posts.map((post, index) => <DiscoveryResultCard key={post?.id || post?._id || post?.post_id || "discovery-" + index} post={post} onOpen={() => onOpenPost?.(post)} />)}</div> : <div className="flex min-h-[190px] flex-col items-center justify-center rounded-[22px] border border-dashed border-white/[0.12] bg-[#0d1729] px-5 py-8 text-center"><span className="grid h-14 w-14 place-items-center rounded-2xl border border-cyan-300/15 bg-cyan-300/10 text-cyan-100"><Compass size={25} /></span><h3 className="mt-3 text-sm font-black text-white">{hasSearch ? "No matches found yet" : "Start with a search or a category"}</h3><p className="mt-2 max-w-md text-[11px] leading-5 text-slate-400">{hasSearch ? "Try another keyword or intention. Only results returned by the live Community service appear here." : "Search people, groups, posts and opportunities, or choose what you are looking for above."}</p><button type="button" onClick={() => { onQueryChange?.(""); onIntentChange?.(""); onSelectIntent?.(""); }} className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-xl bg-cyan-300 px-4 py-2 text-[10px] font-black text-[#08213c]">Reset discovery<X size={12} /></button></div>}
      </section>

      <section className="rounded-[20px] border border-cyan-500/15 bg-gradient-to-br from-[#0b2346] to-[#0b354b] p-4 sm:p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-cyan-100"><ShieldCheck size={18} /></span><span><span className="block text-xs font-black text-white">Discover with confidence</span><span className="mt-1 block max-w-[600px] text-[10px] leading-4 text-blue-100/75">Member results come from the authenticated directory. Review listing details carefully before sharing personal information or making arrangements.</span></span></div><button type="button" onClick={() => onNavigate?.("community-people")} className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-[10px] font-black text-cyan-100 transition hover:bg-white/[0.06]">Member directory<ChevronRight size={13} /></button></div></section>
    </div>
  );
}

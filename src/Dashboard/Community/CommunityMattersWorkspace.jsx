// src/Dashboard/Community/CommunityMattersWorkspace.jsx
// Persistent Jumuiya direct conversations. All records and mutations are
// supplied by the authenticated Community API; no sample chats are generated.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleDot,
  Clock3,
  MessageCircle,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from "lucide-react";
import { createCommunityMattersAdapter } from "@/Dashboard/Community/mattersAdapter.js";

const MATTER_STAGES = [
  { value: "open", label: "Open" },
  { value: "agreed", label: "Agreed" },
  { value: "done", label: "Done" },
];

function matterId(item) {
  return item?.id || item?._id || item?.matter_id || null;
}

function matterStatus(item) {
  const value = String(item?.status || "open").trim().toLowerCase();
  return MATTER_STAGES.some((stage) => stage.value === value) ? value : "open";
}

function participantOf(item) {
  return item?.counterparty || item?.other_participant || item?.participant || {};
}

function participantName(item) {
  const participant = participantOf(item);
  return participant?.name || participant?.full_name || participant?.username ||
    item?.title || "Community member";
}

function participantAvatar(item) {
  const participant = participantOf(item);
  return participant?.avatar_url || participant?.avatar || participant?.profile_image || "";
}

function initials(value) {
  return String(value || "JM").trim().split(/\\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "JM";
}

function lastMessage(item) {
  return item?.last_message || item?.lastMessage || "Your conversation is ready. Send a message.";
}

function dateValue(item) {
  return item?.last_message_at || item?.updated_at || item?.created_at || item?.createdAt || null;
}

function formatChatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay) return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  if (date.getFullYear() === now.getFullYear()) return date.toLocaleDateString([], { month: "short", day: "numeric" });
  return date.toLocaleDateString([], { month: "short", day: "numeric", year: "2-digit" });
}

function messageBody(message) {
  return message?.body || message?.text || message?.content || "";
}

function rowsFrom(response, key) {
  let payload = response?.data ?? response;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) break;
    if (payload.data && typeof payload.data === "object") { payload = payload.data; continue; }
    if (payload.result && typeof payload.result === "object") { payload = payload.result; continue; }
    break;
  }
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.[key])) return payload[key];
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
}

function StagePill({ stage, active, disabled, onClick }) {
  const styles = {
    open: active ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-300 shadow-[0_0_18px_rgba(6,182,212,.12)]" : "border-white/10 bg-[#10213a] text-slate-400",
    agreed: active ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300 shadow-[0_0_18px_rgba(16,185,129,.12)]" : "border-white/10 bg-[#10213a] text-slate-400",
    done: active ? "border-violet-400/50 bg-violet-500/20 text-violet-200 shadow-[0_0_18px_rgba(139,92,246,.18)]" : "border-white/10 bg-[#10213a] text-slate-400",
  };
  const Icon = stage === "open" ? CircleDot : stage === "agreed" ? CheckCircle2 : Check;
  return (
    <button type="button" disabled={disabled} onClick={onClick} aria-pressed={active}
      className={"inline-flex min-h-11 items-center justify-center gap-2 rounded-[17px] border px-3 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-40 " + styles[stage]}>
      <Icon size={15} />{stage[0].toUpperCase() + stage.slice(1)}
    </button>
  );
}

function PersonAvatar({ matter, size = "large" }) {
  const name = participantName(matter);
  const avatar = participantAvatar(matter);
  const sizeClass = size === "small" ? "h-9 w-9 text-xs" : "h-[76px] w-[76px] text-xl";
  return (
    <span className={"relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#24354e] font-black text-cyan-100 " + sizeClass}>
      {avatar ? <img src={avatar} alt={name} className="h-full w-full object-cover" loading="lazy" /> : initials(name)}
      {participantOf(matter)?.is_online === true || participantOf(matter)?.online === true ? (
        <i className="absolute bottom-0 right-0 h-4 w-4 rounded-full border-2 border-[#0b1830] bg-emerald-400" />
      ) : null}
    </span>
  );
}

export default function CommunityMattersWorkspace({ api, currentUserId, onNavigate }) {
  const adapter = useMemo(() => createCommunityMattersAdapter(api), [api]);
  const [matters, setMatters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("open");
  const [showAll, setShowAll] = useState(false);
  const [selectedMatter, setSelectedMatter] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [members, setMembers] = useState([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberId, setMemberId] = useState("");
  const [membersLoading, setMembersLoading] = useState(false);

  const loadMatters = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const result = await adapter.list();
      if (!result.supported) throw new Error(result.message || "Community chats are unavailable.");
      if (result.message) throw new Error(result.message);
      setMatters(result.items || []);
      setSelectedMatter((current) => current
        ? (result.items || []).find((item) => String(matterId(item)) === String(matterId(current))) || null
        : null);
    } catch (err) {
      setError(err?.message || "Conversations could not be loaded. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [adapter]);

  useEffect(() => { void loadMatters(); }, [loadMatters]);

  useEffect(() => {
    let active = true;
    if (!selectedMatter) { setMessages([]); return () => { active = false; }; }
    if (!adapter.capabilities.messages) {
      setMessages([]);
      setError("Message history is not available from the connected Community API.");
      return () => { active = false; };
    }
    setMessagesLoading(true);
    adapter.messages(matterId(selectedMatter)).then((result) => {
      if (!active) return;
      if (result.supported) setMessages(result.items || []);
      else setError(result.message || "Messages could not be loaded.");
    }).catch((err) => { if (active) setError(err?.message || "Messages could not be loaded."); })
      .finally(() => { if (active) setMessagesLoading(false); });
    return () => { active = false; };
  }, [adapter, selectedMatter]);

  const counts = useMemo(() => ({
    open: matters.filter((item) => matterStatus(item) === "open").length,
    agreed: matters.filter((item) => matterStatus(item) === "agreed").length,
    done: matters.filter((item) => matterStatus(item) === "done").length,
  }), [matters]);

  const visibleMatters = useMemo(() => {
    const term = query.trim().toLowerCase();
    return matters.filter((item) => {
      const status = matterStatus(item);
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (!term) return true;
      return [participantName(item), item?.title, item?.last_message, item?.linked_post?.title]
        .some((value) => String(value || "").toLowerCase().includes(term));
    }).sort((a, b) => new Date(dateValue(b) || 0).getTime() - new Date(dateValue(a) || 0).getTime());
  }, [matters, query, statusFilter]);

  const loadMembers = useCallback(async (search = "") => {
    if (typeof api?.getCommunityMembers !== "function") {
      setError("The Community member directory is not available in this session.");
      return;
    }
    setMembersLoading(true);
    setError("");
    try {
      const response = await api.getCommunityMembers({ page: 1, limit: 100, search });
      const found = rowsFrom(response, "items").filter((member) =>
        member?.id && String(member.id) !== String(currentUserId || "")
      );
      setMembers(found);
      setMemberId((current) => found.some((member) => String(member.id) === String(current)) ? current : String(found[0]?.id || ""));
    } catch (err) {
      setError(err?.message || "Community members could not be loaded.");
      setMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, [api, currentUserId]);

  const openNewChat = () => {
    setNewChatOpen(true);
    setMemberSearch("");
    void loadMembers("");
  };

  const createConversation = async (event) => {
    event.preventDefault();
    if (!memberId || busy) return;
    setBusy(true);
    setError("");
    try {
      const created = await adapter.create(memberId);
      const id = matterId(created);
      const refreshed = await adapter.list();
      const found = (refreshed.items || []).find((item) => String(matterId(item)) === String(id)) || created;
      setMatters((refreshed.items || []).some((item) => String(matterId(item)) === String(id))
        ? refreshed.items
        : [found, ...(refreshed.items || [])]);
      setSelectedMatter(found);
      setMessages([]);
      setNewChatOpen(false);
      setStatusFilter("all");
    } catch (err) {
      setError(err?.message || "The conversation could not be created.");
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !selectedMatter || busy) return;
    setBusy(true);
    setError("");
    try {
      await adapter.sendMessage(matterId(selectedMatter), body);
      setDraft("");
      const [messageResult, matterResult] = await Promise.all([
        adapter.messages(matterId(selectedMatter)),
        adapter.list(),
      ]);
      setMessages(messageResult.items || []);
      setMatters(matterResult.items || []);
      setSelectedMatter((matterResult.items || []).find((item) => String(matterId(item)) === String(matterId(selectedMatter))) || selectedMatter);
    } catch (err) {
      setError(err?.message || "Your message could not be sent.");
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (matter, status) => {
    if (!adapter.capabilities.status || busy || matterStatus(matter) === status) return;
    setBusy(true);
    setError("");
    try {
      await adapter.updateStatus(matterId(matter), status);
      const result = await adapter.list();
      setMatters(result.items || []);
      setSelectedMatter((current) => current && String(matterId(current)) === String(matterId(matter))
        ? (result.items || []).find((item) => String(matterId(item)) === String(matterId(matter))) || current
        : current);
    } catch (err) {
      setError(err?.message || "The conversation status could not be updated.");
    } finally {
      setBusy(false);
    }
  };

  const activeStatus = selectedMatter ? matterStatus(selectedMatter) : "open";

  if (selectedMatter) {
    const participant = participantOf(selectedMatter);
    return (
      <section className="min-w-0 text-white">
        <div className="mb-5 flex items-center gap-3">
          <button type="button" onClick={() => { setSelectedMatter(null); setError(""); }} aria-label="Back to chats"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-[#0d1b33] text-slate-200">
            <ArrowLeft size={20} />
          </button>
          <PersonAvatar matter={selectedMatter} size="small" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-black">{participantName(selectedMatter)}</h1>
            <p className="text-xs text-slate-400">{participant?.is_online || participant?.online ? "Online" : "Jumuiya conversation"}</p>
          </div>
          <button type="button" onClick={() => void loadMatters(true)} aria-label="Refresh conversation" className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#0d1b33] text-slate-300"><RefreshCw size={16} /></button>
        </div>
        <div className="mb-4 rounded-[22px] border border-white/[0.09] bg-[#0d1a30] p-4">
          <p className="mb-3 text-[10px] font-black uppercase tracking-[.18em] text-cyan-300">Conversation progress</p>
          <div className="flex flex-wrap gap-2">
            {MATTER_STAGES.map((stage) => (
              <StagePill key={stage.value} stage={stage.value} active={activeStatus === stage.value} disabled={busy}
                onClick={() => void changeStatus(selectedMatter, stage.value)} />
            ))}
          </div>
        </div>
        <div className="flex min-h-[48vh] flex-col gap-3 rounded-[24px] border border-white/[0.08] bg-[#09162b] p-4">
          {messagesLoading ? <p className="m-auto text-sm text-slate-400">Loading messages…</p> : messages.length ? messages.map((message, index) => {
            const sender = String(message?.sender_user_id || message?.author_user_id || "");
            const mine = Boolean(currentUserId) && sender === String(currentUserId);
            return (
              <div key={message?.id || message?._id || index} className={"max-w-[86%] rounded-2xl border px-4 py-3 text-sm leading-6 " + (mine ? "ml-auto border-cyan-400/30 bg-cyan-500/15 text-white" : "border-white/10 bg-[#13233c] text-slate-100")}>
                <p className="whitespace-pre-wrap break-words">{messageBody(message)}</p>
                <p className="mt-1 text-right text-[10px] text-slate-400">{formatChatTime(message?.created_at)}</p>
              </div>
            );
          }) : <div className="m-auto max-w-xs py-8 text-center"><MessageCircle size={30} className="mx-auto text-cyan-300" /><h2 className="mt-3 font-bold">Start the conversation</h2><p className="mt-1 text-xs leading-5 text-slate-400">Send a message to begin. Your messages are stored in your Jumuiya conversation.</p></div>}
        </div>
        <form onSubmit={sendMessage} className="mt-3 flex items-end gap-2 rounded-[22px] border border-white/10 bg-[#0d1a30] p-2">
          <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={1} maxLength={3000}
            placeholder="Write a message…" disabled={!adapter.capabilities.sendMessage || busy}
            className="min-h-12 min-w-0 flex-1 resize-y bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500 disabled:opacity-50" />
          <button type="submit" disabled={!draft.trim() || busy || !adapter.capabilities.sendMessage}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#08b9d2] text-[#042238] disabled:opacity-40" aria-label="Send message">
            {busy ? <RefreshCw size={18} className="animate-spin" /> : <Send size={19} />}
          </button>
        </form>
        {error ? <p role="alert" className="mt-3 rounded-xl border border-rose-400/20 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">{error}</p> : null}
      </section>
    );
  }

  return (
    <section className="min-w-0 pb-32 text-white">
      <div className="mb-5 flex items-center gap-3 rounded-[22px] border border-white/[0.09] bg-[#0d1a30] p-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-300/30 bg-cyan-500/10 text-cyan-300"><MessageCircle size={24} /></div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-300">Jumuiya</p>
          <h1 className="text-[21px] font-black leading-tight tracking-tight">Chats</h1>
        </div>
        <button type="button" onClick={() => void loadMatters(true)} disabled={refreshing} aria-label="Refresh chats" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-[#101f38] text-slate-300 disabled:opacity-50"><RefreshCw size={17} className={refreshing ? "animate-spin" : ""} /></button>
        <button type="button" onClick={openNewChat} className="flex h-11 shrink-0 items-center gap-2 rounded-2xl bg-[#08b9d2] px-3 text-xs font-black text-[#032239]"><Plus size={17} /> New</button>
      </div>

      <label className="mb-5 flex min-h-[66px] items-center gap-3 rounded-[20px] border border-white/[0.10] bg-[#071326] px-5 shadow-[0_12px_35px_rgba(0,0,0,.18)]">
        <Search size={23} className="shrink-0 text-slate-200" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations…" aria-label="Search conversations"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-slate-500" />
        <SlidersHorizontal size={22} className="shrink-0 text-cyan-400" />
      </label>

      <div className="mb-7 grid grid-cols-3 rounded-[24px] border border-white/[0.09] bg-[#0d1a30] p-2">
        {MATTER_STAGES.map((stage) => (
          <button key={stage.value} type="button" onClick={() => { setStatusFilter(stage.value); setShowAll(false); }}
            aria-pressed={statusFilter === stage.value}
            className={"flex min-h-[62px] items-center justify-center gap-2 rounded-[19px] px-2 text-sm font-black transition " + (statusFilter === stage.value ? stage.value === "open" ? "bg-gradient-to-r from-cyan-400 to-teal-400 text-[#042239] shadow-[0_8px_24px_rgba(6,182,212,.2)]" : stage.value === "agreed" ? "bg-gradient-to-r from-emerald-500/90 to-teal-500/90 text-white" : "bg-gradient-to-r from-violet-500 to-indigo-500 text-white" : "text-slate-400")}>
            {stage.label}<span className={"rounded-xl px-2 py-1 text-xs " + (statusFilter === stage.value ? "bg-white/85 text-[#08243b]" : "bg-[#1b2c47] text-slate-200")}>{counts[stage.value]}</span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-center justify-between gap-3 px-1">
        <div>
          <h2 className="text-[16px] font-bold text-slate-300">Matters in progress</h2>
          <p className="mt-1 text-[11px] text-slate-500">{visibleMatters.length} {statusFilter === "all" ? "conversations" : statusFilter + " conversations"}</p>
        </div>
        <button type="button" onClick={() => { setStatusFilter("all"); setShowAll(true); }} className="inline-flex items-center gap-1 text-sm font-bold text-cyan-400">View all <ChevronRight size={18} /></button>
      </div>

      {error ? <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-rose-400/25 bg-rose-950/30 px-4 py-3 text-xs text-rose-200"><span>{error}</span><button type="button" onClick={() => void loadMatters()} className="font-black underline">Retry</button></div> : null}

      {newChatOpen ? (
        <form onSubmit={createConversation} className="mb-5 rounded-[22px] border border-cyan-400/25 bg-[#0d1a30] p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="font-black">Start a conversation</h2><p className="mt-1 text-xs text-slate-400">Choose a registered Jumuiya member.</p></div><button type="button" onClick={() => setNewChatOpen(false)} aria-label="Close new conversation" className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10"><X size={16} /></button></div>
          <input value={memberSearch} onChange={(event) => { setMemberSearch(event.target.value); void loadMembers(event.target.value); }} placeholder="Search members…" className="mb-3 min-h-11 w-full rounded-xl border border-white/10 bg-[#071326] px-3 text-sm text-white outline-none placeholder:text-slate-500" />
          <div className="max-h-52 space-y-1 overflow-y-auto">
            {membersLoading ? <p className="p-3 text-xs text-slate-400">Loading members…</p> : members.map((member) => (
              <button key={member.id} type="button" onClick={() => setMemberId(String(member.id))} className={"flex w-full items-center gap-3 rounded-xl p-2.5 text-left " + (String(memberId) === String(member.id) ? "bg-cyan-500/15 ring-1 ring-cyan-400/40" : "hover:bg-white/5")}>
                <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#24354e] text-xs font-black">{member.avatar_url ? <img src={member.avatar_url} alt="" className="h-full w-full object-cover" /> : initials(member.name)}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{member.name}</span>
                {String(memberId) === String(member.id) ? <CheckCircle2 size={17} className="text-cyan-300" /> : null}
              </button>
            ))}
            {!membersLoading && !members.length ? <p className="p-3 text-xs text-slate-400">No other members found.</p> : null}
          </div>
          <button type="submit" disabled={!memberId || busy || membersLoading} className="mt-4 min-h-12 w-full rounded-xl bg-[#08b9d2] px-4 text-sm font-black text-[#032239] disabled:opacity-40">{busy ? "Opening…" : "Open conversation"}</button>
        </form>
      ) : null}

      {loading ? (
        <div className="space-y-4" aria-label="Loading conversations">{[0, 1, 2].map((item) => <div key={item} className="h-[230px] animate-pulse rounded-[24px] border border-white/[0.07] bg-[#0d1a30]" />)}</div>
      ) : visibleMatters.length ? (
        <div className="space-y-4">
          {visibleMatters.map((matter) => {
            const status = matterStatus(matter);
            const unread = Number(matter?.unread_count ?? matter?.unreadCount ?? 0);
            const time = formatChatTime(dateValue(matter));
            return (
              <article key={matterId(matter)} className="rounded-[25px] border border-white/[0.09] bg-[#0d1a30] p-4 shadow-[0_12px_32px_rgba(0,0,0,.22)] sm:p-5">
                <button type="button" onClick={() => { setSelectedMatter(matter); setError(""); }} className="flex w-full min-w-0 items-start gap-3 text-left">
                  <PersonAvatar matter={matter} />
                  <span className="min-w-0 flex-1 pt-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[18px] font-black leading-6 text-white">{participantName(matter)}</span>
                      {participantOf(matter)?.verified || participantOf(matter)?.is_verified ? <ShieldCheck size={17} className="shrink-0 fill-cyan-400 text-cyan-950" /> : null}
                    </span>
                    <span className="mt-2 block line-clamp-2 text-[15px] leading-6 text-slate-400">{lastMessage(matter)}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-3 pt-1">
                    <span className="text-xs text-slate-400">{time}</span>
                    {unread > 0 ? <span className="flex h-9 min-w-9 items-center justify-center rounded-full bg-[#08b9d2] px-2 text-sm font-black text-[#032239]">{unread}</span> : matter?.last_message_at ? <CheckCheck size={19} className="text-slate-500" /> : null}
                  </span>
                </button>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {MATTER_STAGES.map((stage, index) => (
                    <React.Fragment key={stage.value}>
                      <StagePill stage={stage.value} active={status === stage.value} disabled={busy || !adapter.capabilities.status}
                        onClick={() => void changeStatus(matter, stage.value)} />
                      {index < MATTER_STAGES.length - 1 ? <ChevronRight size={16} className="shrink-0 text-slate-500" /> : null}
                    </React.Fragment>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-[25px] border border-dashed border-white/10 bg-[#0d1a30] px-6 py-12 text-center">
          <MessageCircle size={34} className="mx-auto text-cyan-300" />
          <h3 className="mt-4 text-base font-black">{query ? "No matching conversations" : "No conversations here yet"}</h3>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-400">{query ? "Try another name or message." : "Start a conversation with a registered Jumuiya member. Your real chats will appear here."}</p>
          {!query ? <button type="button" onClick={openNewChat} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#08b9d2] px-4 text-sm font-black text-[#032239]"><Plus size={16} /> New conversation</button> : null}
        </div>
      )}
    </section>
  );
}

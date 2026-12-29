// src/Dashboard/Community/CommunityGroups.jsx

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ArrowLeft,
  Bell,
  Briefcase,
  Check,
  ChevronRight,
  GraduationCap,
  Leaf,
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext.jsx";
import { useJumuiyaApi } from "@/services/jumuiyaApi.jsx";

// ============================================================
// CATEGORIES
// ============================================================

const GROUP_CATEGORIES = [
  { value: "all", label: "All groups" },
  { value: "community", label: "Community" },
  { value: "biashara", label: "Biashara" },
  { value: "shamba", label: "Shamba" },
  { value: "elimu", label: "Elimu" },
];

const CREATE_CATEGORIES = GROUP_CATEGORIES.filter(
  (category) => category.value !== "all",
);

const EMPTY_GROUP_FORM = {
  name: "",
  description: "",
  category: "community",
  location: "",
};

// ============================================================
// HELPERS
// ============================================================

function getDisplayName(user) {
  return (
    user?.name ||
    user?.full_name ||
    user?.fullName ||
    user?.username ||
    user?.email?.split("@")[0] ||
    "Member"
  );
}

function getInitials(name) {
  const parts = String(name || "Member")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 1).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`
    .toUpperCase();
}

function formatNumber(value) {
  const number = Number(value || 0);

  return new Intl.NumberFormat("en-KE").format(
    Number.isFinite(number) ? number : 0,
  );
}

function formatCategory(value) {
  return String(value || "community")
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getGroupIcon(category) {
  switch (category) {
    case "biashara":
      return Briefcase;
    case "shamba":
      return Leaf;
    case "elimu":
      return GraduationCap;
    default:
      return Users;
  }
}

function normalizeGroup(group) {
  if (!group || typeof group !== "object") {
    return null;
  }

  const id = group.id || group._id;

  if (!id) {
    return null;
  }

  return {
    ...group,
    id: String(id),
    name: String(group.name || "Untitled group"),
    description: String(group.description || ""),
    category: String(group.category || "community"),
    location: String(group.location || "Online"),
    members: Number(group.members ?? group.member_count ?? 0),
    posts: Number(group.posts ?? group.posts_count ?? 0),
    activeToday: Number(
      group.activeToday ?? group.active_today ?? 0,
    ),
    featured: Boolean(group.featured),
    joined: Boolean(group.joined),
  };
}

function getApiErrorMessage(error) {
  return (
    error?.message ||
    "The request failed. Please try again."
  );
}

// ============================================================
// EMPTY STATE
// ============================================================

function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div
      className="
        flex flex-col items-center justify-center
        rounded-3xl border border-dashed border-slate-200
        bg-white px-6 py-12 text-center
        dark:border-white/[0.08] dark:bg-[#0d1a30]
      "
    >
      <div
        className="
          flex h-14 w-14 items-center justify-center
          rounded-2xl bg-cyan-50 text-cyan-600
          dark:bg-cyan-950/40 dark:text-cyan-400
        "
      >
        <Users size={25} />
      </div>

      <h3 className="mt-4 text-sm font-black text-slate-900 dark:text-white">
        {title}
      </h3>

      <p className="mt-2 max-w-sm text-xs leading-6 text-slate-500 dark:text-slate-400">
        {description}
      </p>

      {actionLabel && typeof onAction === "function" && (
        <button
          type="button"
          onClick={onAction}
          className="
            mt-5 inline-flex items-center gap-2 rounded-xl
            bg-cyan-600 px-4 py-3 text-xs font-bold
            text-white transition hover:bg-cyan-700
          "
        >
          <Plus size={15} />
          {actionLabel}
        </button>
      )}
    </div>
  );
}

// ============================================================
// GROUP CARD
// ============================================================

const GROUP_COVER_IMAGES = {
  community: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=85",
  biashara: "https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=900&q=85",
  shamba: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=85",
  elimu: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=85",
};

function getGroupCover(group) {
  const supplied = group?.cover_image?.url || group?.cover_image || group?.image_url;
  if (typeof supplied === "string" && supplied.trim()) return supplied;
  const category = String(group?.category || "community").toLowerCase();
  return GROUP_COVER_IMAGES[category] || GROUP_COVER_IMAGES.community;
}

function GroupCard({ group, busy, onOpen, onToggleMembership }) {
  return (
    <article className="flex min-w-0 items-center gap-3 rounded-[20px] border border-white/[0.08] bg-[#0d1a30] p-2 shadow-[0_8px_24px_rgba(0,0,0,0.18)]">
      <button type="button" onClick={() => onOpen?.(group)} className="h-[96px] w-[38%] max-w-[180px] shrink-0 overflow-hidden rounded-[14px] bg-slate-800" aria-label={"View " + group.name}>
        <img src={getGroupCover(group)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 hover:scale-105" />
      </button>
      <div className="min-w-0 flex-1 py-1">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
          <h3 className="truncate text-[15px] font-extrabold leading-5 text-white">{group.name}</h3>
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-400">
          <Users size={13} /> {formatNumber(group.members)} members
        </p>
        <div className="mt-2 flex items-center gap-1.5" aria-label={formatCategory(group.category) + " network"}>
          {[0, 1, 2, 3].map((item) => (
            <span key={item} className={"flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0d1a30] text-[9px] font-black text-white " + ["bg-cyan-600", "bg-violet-600", "bg-emerald-600", "bg-amber-600"][item]}>
              {["J", "M", "A", "K"][item]}
            </span>
          ))}
        </div>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => onToggleMembership?.(group)}
        className={"mr-1 inline-flex min-h-11 min-w-[76px] shrink-0 items-center justify-center rounded-[15px] px-3 text-xs font-extrabold text-[#032033] transition disabled:opacity-60 " + (group.joined ? "bg-slate-200 text-slate-800" : "bg-[#08b9d2] hover:bg-cyan-300")}
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : group.joined ? "Joined" : "Join"}
      </button>
    </article>
  );
}

// ============================================================
// CREATE GROUP MODAL
// ============================================================

function CreateGroupModal({
  saving,
  error,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(EMPTY_GROUP_FORM);
  const [submissionError, setSubmissionError] = useState("");

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmissionError("");

    if (typeof onSubmit !== "function") {
      setSubmissionError("Group creation is temporarily unavailable. Close this form and try again.");
      return;
    }

    try {
      const succeeded = await onSubmit({
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category,
        location: form.location.trim(),
      });

      if (succeeded && typeof onClose === "function") {
        onClose();
      } else if (!succeeded && !error) {
        setSubmissionError("The group could not be created. Review the form and try again.");
      }
    } catch (submitError) {
      console.error("[Community groups] Create group action failed:", submitError);
      setSubmissionError(submitError?.message || "The group could not be created. Please try again.");
    }
  };

  return (
    <div
      className="
        fixed inset-0 z-[100] flex items-end justify-center
        bg-slate-950/60 p-0 backdrop-blur-sm
        sm:items-center sm:p-5
      "
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          if (typeof onClose === "function") onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-community-group-title"
        className="
          max-h-[92vh] w-full max-w-xl overflow-y-auto
          rounded-t-3xl bg-white p-5 shadow-2xl
          dark:bg-slate-900 sm:rounded-3xl sm:p-7
        "
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-cyan-600 dark:text-cyan-400">
              Community
            </p>

            <h2
              id="create-community-group-title"
              className="mt-2 text-xl font-black text-slate-900 dark:text-white"
            >
              Create a network
            </h2>

            <p className="mt-2 text-xs leading-6 text-slate-500 dark:text-slate-400">
              Bring people together around a shared interest, location or goal.
            </p>
          </div>

          <button
            type="button"
            onClick={() => { if (typeof onClose === "function") onClose(); }}
            aria-label="Close create group form"
            className="
              rounded-xl p-2 text-slate-500
              transition hover:bg-slate-100
              dark:hover:bg-white/10
            "
          >
            <X size={19} />
          </button>
        </div>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="community-group-name"
              className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Group name
            </label>

            <input
              id="community-group-name"
              value={form.name}
              onChange={(event) =>
                updateField("name", event.target.value)
              }
              required
              maxLength={100}
              placeholder="e.g. Coast Entrepreneurs Network"
              className="
                w-full rounded-xl border border-slate-200
                bg-white px-4 py-3 text-sm text-slate-900
                outline-none transition
                focus:border-cyan-500 focus:ring-2
                focus:ring-cyan-500/15
                dark:border-white/10 dark:bg-slate-950
                dark:text-white
              "
            />
          </div>

          <div>
            <label
              htmlFor="community-group-category"
              className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Category
            </label>

            <select
              id="community-group-category"
              value={form.category}
              onChange={(event) =>
                updateField("category", event.target.value)
              }
              required
              className="
                w-full rounded-xl border border-slate-200
                bg-white px-4 py-3 text-sm text-slate-900
                outline-none focus:border-cyan-500
                dark:border-white/10 dark:bg-slate-950
                dark:text-white
              "
            >
              {CREATE_CATEGORIES.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="community-group-location"
              className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Location <span className="font-normal text-slate-400">(optional)</span>
            </label>

            <input
              id="community-group-location"
              value={form.location}
              onChange={(event) =>
                updateField("location", event.target.value)
              }
              maxLength={120}
              placeholder="e.g. Mombasa, Kenya or Online"
              className="
                w-full rounded-xl border border-slate-200
                bg-white px-4 py-3 text-sm text-slate-900
                outline-none focus:border-cyan-500
                dark:border-white/10 dark:bg-slate-950
                dark:text-white
              "
            />
          </div>

          <div>
            <label
              htmlFor="community-group-description"
              className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Description
            </label>

            <textarea
              id="community-group-description"
              value={form.description}
              onChange={(event) =>
                updateField("description", event.target.value)
              }
              required
              maxLength={1500}
              rows={4}
              placeholder="What is this group about, and who should join?"
              className="
                w-full resize-y rounded-xl border
                border-slate-200 bg-white px-4 py-3
                text-sm text-slate-900 outline-none
                focus:border-cyan-500 focus:ring-2
                focus:ring-cyan-500/15
                dark:border-white/10 dark:bg-slate-950
                dark:text-white
              "
            />

            <p className="mt-1 text-right text-[10px] text-slate-400">
              {form.description.length}/1500
            </p>
          </div>

          {error || submissionError ? (
            <div
              role="alert"
              className="
                rounded-xl border border-rose-200 bg-rose-50
                px-4 py-3 text-xs leading-5 text-rose-700
                dark:border-rose-900/50 dark:bg-rose-950/30
                dark:text-rose-300
              "
            >
              {error || submissionError}
            </div>
          ) : null}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => { if (typeof onClose === "function") onClose(); }}
              className="
                flex-1 rounded-xl border border-slate-200
                px-4 py-3 text-xs font-bold text-slate-600
                transition hover:bg-slate-50
                dark:border-white/10 dark:text-slate-300
                dark:hover:bg-white/5
              "
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="
                inline-flex flex-1 items-center justify-center
                gap-2 rounded-xl bg-cyan-600 px-4 py-3
                text-xs font-bold text-white transition
                hover:bg-cyan-700 disabled:opacity-60
              "
            >
              {saving ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Plus size={15} />
              )}
              {saving ? "Creating..." : "Create group"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

// ============================================================
// GROUP DETAILS MODAL
// ============================================================

function GroupDetailsModal({
  group,
  loading,
  error,
  busy,
  onClose,
  onToggleMembership,
}) {
  if (!group) {
    return null;
  }

  const GroupIcon = getGroupIcon(group.category);

  return (
    <div
      className="
        fixed inset-0 z-[100] flex items-end justify-center
        bg-slate-950/60 p-0 backdrop-blur-sm
        sm:items-center sm:p-5
      "
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          if (typeof onClose === "function") onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="community-group-detail-title"
        className="
          max-h-[90vh] w-full max-w-xl overflow-y-auto
          rounded-t-3xl bg-white p-5 shadow-2xl
          dark:bg-slate-900 sm:rounded-3xl sm:p-7
        "
      >
        <div className="flex items-start justify-between gap-4">
          <div
            className="
              flex h-14 w-14 items-center justify-center
              rounded-2xl bg-cyan-50 text-cyan-700
              dark:bg-cyan-950/40 dark:text-cyan-400
            "
          >
            <GroupIcon size={25} />
          </div>

          <button
            type="button"
            onClick={() => { if (typeof onClose === "function") onClose(); }}
            aria-label="Close group details"
            className="
              rounded-xl p-2 text-slate-500
              transition hover:bg-slate-100
              dark:hover:bg-white/10
            "
          >
            <X size={19} />
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-cyan-50 px-2.5 py-1.5 text-[10px] font-bold text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-400">
            {formatCategory(group.category)}
          </span>

          {group.featured && (
            <span className="rounded-full bg-amber-50 px-2.5 py-1.5 text-[10px] font-bold text-amber-700 dark:bg-amber-950/30 dark:text-amber-400">
              Featured group
            </span>
          )}
        </div>

        <h2
          id="community-group-detail-title"
          className="mt-3 text-2xl font-black tracking-tight text-slate-900 dark:text-white"
        >
          {group.name}
        </h2>

        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600 dark:text-slate-300">
          {group.description || "No description has been added yet."}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
            <Users size={17} className="text-cyan-600 dark:text-cyan-400" />
            <p className="mt-3 text-lg font-black text-slate-900 dark:text-white">
              {formatNumber(group.members)}
            </p>
            <p className="mt-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Members
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
            <MapPin size={17} className="text-cyan-600 dark:text-cyan-400" />
            <p className="mt-3 break-words text-sm font-black text-slate-900 dark:text-white">
              {group.location}
            </p>
            <p className="mt-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Location
            </p>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="
              mt-4 rounded-xl border border-rose-200
              bg-rose-50 px-4 py-3 text-xs leading-5
              text-rose-700 dark:border-rose-900/50
              dark:bg-rose-950/30 dark:text-rose-300
            "
          >
            {error}
          </div>
        ) : null}

        <section className="mt-6 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                <FileText size={16} className="text-cyan-600 dark:text-cyan-400" />
                <h3 className="text-sm font-black">Shared PDF library</h3>
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Share lesson notes, guides, meeting documents and other PDFs with group members.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-600 dark:bg-slate-800 dark:text-slate-300">{group.joined ? files.length + " files" : "Members only"}</span>
          </div>

          {!group.joined ? (
            <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500 dark:bg-slate-800/70 dark:text-slate-300">Join this group to view its shared documents and contribute PDFs.</p>
          ) : (
            <>
              <form className="mt-4 space-y-3" onSubmit={async (event) => {
                event.preventDefault();
                setFileSubmitError("");
                if (!selectedPdf) {
                  setFileSubmitError("Choose a PDF document first.");
                  return;
                }
                try {
                  const success = await onShareFile?.(selectedPdf, fileCaption);
                  if (success) {
                    setSelectedPdf(null);
                    setFileCaption("");
                  }
                } catch (caught) {
                  setFileSubmitError(caught?.message || "The PDF could not be shared.");
                }
              }}>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 transition hover:border-cyan-400 dark:border-white/15 dark:bg-slate-950">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"><FileText size={19} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-black text-slate-800 dark:text-white">{selectedPdf?.name || "Choose a PDF to share"}</span>
                    <span className="mt-1 block text-[10px] text-slate-500 dark:text-slate-400">PDF only · Up to 25 MB</span>
                  </span>
                  <UploadCloud size={16} className="text-cyan-600 dark:text-cyan-400" />
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    disabled={uploadingFile}
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null;
                      event.target.value = "";
                      setFileSubmitError("");
                      if (!file) return;
                      if (!/\.pdf$/i.test(file.name || "") || (file.type && file.type !== "application/pdf" && file.type !== "application/x-pdf" && file.type !== "application/octet-stream")) {
                        setSelectedPdf(null);
                        setFileSubmitError("Choose a valid PDF document.");
                        return;
                      }
                      if (file.size > 25 * 1024 * 1024) {
                        setSelectedPdf(null);
                        setFileSubmitError("PDF documents must be 25 MB or smaller.");
                        return;
                      }
                      setSelectedPdf(file);
                    }}
                  />
                </label>
                <input value={fileCaption} onChange={(event) => setFileCaption(event.target.value)} maxLength={500} placeholder="Add a short note (optional)" disabled={uploadingFile} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs outline-none focus:border-cyan-500 dark:border-white/10 dark:bg-slate-950 dark:text-white" />
                {fileSubmitError ? <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-300">{fileSubmitError}</p> : null}
                <button type="submit" disabled={!selectedPdf || uploadingFile} className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs font-black text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {uploadingFile ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                  {uploadingFile ? "Uploading and sharing…" : "Share PDF with group"}
                </button>
              </form>

              <div className="mt-4 space-y-2">
                {filesLoading ? (
                  <div className="flex items-center gap-2 py-4 text-xs text-slate-500 dark:text-slate-400"><Loader2 size={14} className="animate-spin" /> Loading shared files…</div>
                ) : files.length ? files.map((file) => (
                  <article key={file.id || file.url} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300"><FileText size={18} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-black text-slate-900 dark:text-white">{file.file_name || "Shared PDF"}</span>
                      {file.caption ? <span className="mt-1 block break-words text-[10px] leading-4 text-slate-500 dark:text-slate-400">{file.caption}</span> : null}
                      <span className="mt-1 block text-[10px] text-slate-400">{file.size_bytes ? (file.size_bytes / (1024 * 1024)).toFixed(1) + " MB · " : ""}PDF</span>
                    </span>
                    {file.url ? <a href={file.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-[10px] font-black text-slate-700 transition hover:border-cyan-400 dark:border-white/10 dark:text-slate-200" aria-label={"Open " + (file.file_name || "PDF")}><Download size={13} /> Open</a> : null}
                  </article>
                )) : (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">No PDFs have been shared yet. Add the first useful document for this group.</p>
                )}
              </div>
            </>
          )}
        </section>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => { if (typeof onToggleMembership === "function") onToggleMembership(group); }}
            disabled={busy || loading}
            className={`
              inline-flex min-h-12 flex-1 items-center
              justify-center gap-2 rounded-xl px-4 py-3
              text-xs font-bold transition disabled:opacity-60
              ${
                group.joined
                  ? "border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5"
                  : "bg-cyan-600 text-white hover:bg-cyan-700"
              }
            `}
          >
            {busy || loading ? (
              <Loader2 size={15} className="animate-spin" />
            ) : group.joined ? (
              <Check size={15} />
            ) : (
              <Plus size={15} />
            )}

            {busy
              ? "Saving..."
              : group.joined
                ? "Leave group"
                : "Join group"}
          </button>

          <button
            type="button"
            onClick={() => { if (typeof onClose === "function") onClose(); }}
            className="
              min-h-12 rounded-xl border border-slate-200
              px-5 py-3 text-xs font-bold text-slate-600
              transition hover:bg-slate-50
              dark:border-white/10 dark:text-slate-300
              dark:hover:bg-white/5
            "
          >
            Close
          </button>
        </div>
      </section>
    </div>
  );
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function CommunityGroups({
  onNavigate,
}) {
  const { user } = useAuth();

  const {
    getCommunityGroups,
    getCommunityGroup,
    getCommunityGroupFiles,
    createCommunityGroup,
    joinCommunityGroup,
    leaveCommunityGroup,
    uploadCommunityMedia,
    shareCommunityGroupFile,
  } = useJumuiyaApi();

  const [groups, setGroups] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [showAllGroups, setShowAllGroups] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [screenError, setScreenError] = useState("");
  const [notice, setNotice] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const [activeGroup, setActiveGroup] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [busyGroupId, setBusyGroupId] = useState("");
  const [groupFiles, setGroupFiles] = useState([]);
  const [groupFilesLoading, setGroupFilesLoading] = useState(false);
  const [uploadingGroupFile, setUploadingGroupFile] = useState(false);

  const hasLoadedRef = useRef(false);

  const displayName = useMemo(
    () => getDisplayName(user),
    [user],
  );

  const initials = useMemo(
    () => getInitials(displayName),
    [displayName],
  );

  // ----------------------------------------------------------
  // NAVIGATION
  // ----------------------------------------------------------

  const navigate = useCallback(
    (destination) => {
      if (typeof onNavigate === "function") {
        onNavigate(destination);
      }
    },
    [onNavigate],
  );

  // ----------------------------------------------------------
  // FETCH GROUPS FROM THE BACKEND
  // ----------------------------------------------------------

  const loadGroups = useCallback(
    async ({ quiet = false } = {}) => {
      if (quiet) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setScreenError("");

      try {
        const result = await getCommunityGroups({
          category: selectedCategory,
          search: searchTerm,
          limit: 100,
        });

        const rows = Array.isArray(result?.groups)
          ? result.groups
          : Array.isArray(result)
            ? result
            : [];

        setGroups(
          rows
            .map(normalizeGroup)
            .filter(Boolean),
        );

        hasLoadedRef.current = true;
      } catch (error) {
        setScreenError(getApiErrorMessage(error));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      getCommunityGroups,
      selectedCategory,
      searchTerm,
    ],
  );

  // Debounce search input so every keystroke does not create
  // an immediate backend request.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      loadGroups({
        quiet: hasLoadedRef.current,
      });
    }, 250);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [loadGroups]);

  const loadGroupFiles = useCallback(async (groupId) => {
    if (!groupId) return;
    setGroupFilesLoading(true);
    try {
      const result = await getCommunityGroupFiles(groupId, { limit: 50 });
      const rows = Array.isArray(result?.files)
        ? result.files
        : Array.isArray(result?.data?.files)
          ? result.data.files
          : [];
      setGroupFiles(rows);
    } catch (caught) {
      setGroupFiles([]);
      setDetailError(caught?.message || "Shared group files could not be loaded.");
    } finally {
      setGroupFilesLoading(false);
    }
  }, [getCommunityGroupFiles]);

  const handleShareGroupFile = useCallback(async (file, caption) => {
    const groupId = String(activeGroup?.id || "");
    if (!groupId) {
      setDetailError("Open a group before sharing a file.");
      return false;
    }
    if (!file || !/\.pdf$/i.test(file.name || "") || file.size > 25 * 1024 * 1024) {
      setDetailError("Choose a PDF document up to 25 MB.");
      return false;
    }

    setUploadingGroupFile(true);
    setDetailError("");
    try {
      const uploaded = await uploadCommunityMedia(file);
      const attachment = uploaded?.attachment || uploaded?.data?.attachment || null;
      const mediaId = attachment?.id ?? attachment?.media_id ?? null;
      if (!mediaId) throw new Error("The media service did not return a PDF attachment ID.");
      const shared = await shareCommunityGroupFile(groupId, {
        media_id: String(mediaId),
        caption: String(caption || "").trim(),
      });
      const item = shared?.file || shared?.data?.file || null;
      if (!item?.url) throw new Error("The group service did not confirm the shared PDF.");
      setGroupFiles((current) => [item, ...current.filter((entry) => entry.id !== item.id)]);
      setNotice("PDF shared with " + (activeGroup?.name || "the group") + ".");
      return true;
    } catch (caught) {
      setDetailError(caught?.message || "The PDF could not be shared.");
      return false;
    } finally {
      setUploadingGroupFile(false);
    }
  }, [activeGroup, shareCommunityGroupFile, uploadCommunityMedia]);

  // ----------------------------------------------------------
  // FETCH ONE GROUP'S LATEST DETAILS
  // ----------------------------------------------------------

  const handleOpenGroup = useCallback(
    async (group) => {
      setActiveGroup(group);
      setGroupFiles([]);
      setDetailError("");
      setDetailLoading(true);

      try {
        const result = await getCommunityGroup(group.id);
        const latest = normalizeGroup(
          result?.group || result,
        );

        if (latest) {
          setActiveGroup(latest);
          if (latest.joined) {
            await loadGroupFiles(latest.id);
          } else {
            setGroupFiles([]);
          }
        }
      } catch (error) {
        setDetailError(getApiErrorMessage(error));
      } finally {
        setDetailLoading(false);
      }
    },
    [getCommunityGroup, loadGroupFiles],
  );

  // ----------------------------------------------------------
  // JOIN OR LEAVE VIA THE BACKEND
  // ----------------------------------------------------------

  const handleToggleMembership = useCallback(
    async (group) => {
      const groupId = String(group.id);

      if (!groupId || busyGroupId) {
        return;
      }

      setBusyGroupId(groupId);
      setScreenError("");
      setDetailError("");

      try {
        const result = group.joined
          ? await leaveCommunityGroup(groupId)
          : await joinCommunityGroup(groupId);

        const updated = normalizeGroup(
          result?.group || result,
        );

        if (updated) {
          setGroups((current) =>
            current.map((item) =>
              item.id === groupId ? updated : item,
            ),
          );

          setActiveGroup((current) =>
            current?.id === groupId ? updated : current,
          );

          setNotice(
            updated.joined
              ? `You joined ${updated.name}.`
              : `You left ${updated.name}.`,
          );
          if (updated.joined) {
            await loadGroupFiles(updated.id);
          } else {
            setGroupFiles([]);
          }
        }

        await loadGroups({ quiet: true });
      } catch (error) {
        const message = getApiErrorMessage(error);

        if (activeGroup?.id === groupId) {
          setDetailError(message);
        } else {
          setScreenError(message);
        }
      } finally {
        setBusyGroupId("");
      }
    },
    [
      activeGroup,
      busyGroupId,
      joinCommunityGroup,
      leaveCommunityGroup,
      loadGroups,
      loadGroupFiles,
    ],
  );

  // ----------------------------------------------------------
  // CREATE GROUP VIA THE BACKEND
  // ----------------------------------------------------------

  const handleCreateGroup = useCallback(
    async (form) => {
      setCreating(true);
      setCreateError("");
      setScreenError("");

      try {
        const result = await createCommunityGroup(form);
        const createdGroup = normalizeGroup(
          result?.group || result,
        );

        if (!createdGroup) {
          throw new Error(
            "The server created no readable group response.",
          );
        }

        setCreateOpen(false);
        setNotice(
          `Your group "${createdGroup.name}" was created.`,
        );
        setActiveGroup(createdGroup);
        setDetailError("");

        // The backend automatically makes the creator a member.
        await loadGroups({ quiet: true });

        return true;
      } catch (error) {
        setCreateError(getApiErrorMessage(error));
        return false;
      } finally {
        setCreating(false);
      }
    },
    [
      createCommunityGroup,
      loadGroups,
    ],
  );

  // ----------------------------------------------------------
  // VIEW DATA
  // ----------------------------------------------------------

  const myGroups = useMemo(
    () => groups.filter((group) => group.joined),
    [groups],
  );

  const discoverGroups = useMemo(
    () => groups.filter((group) => !group.joined),
    [groups],
  );

  const featuredGroups = useMemo(
    () => discoverGroups.filter((group) => group.featured),
    [discoverGroups],
  );

  const remainingGroups = useMemo(
    () => discoverGroups.filter((group) => !group.featured),
    [discoverGroups],
  );

  // ----------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------

  // RENDER
  // ----------------------------------------------------------

  const sortedSuggestedGroups = [...discoverGroups]
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.members - a.members);
  const suggestedGroups = showAllGroups ? sortedSuggestedGroups : sortedSuggestedGroups.slice(0, 4);

  return (
    <>
      <div className="space-y-5 pb-32 text-white">
        {/* Community network discovery hero */}
        <section
          className="relative isolate min-h-[438px] overflow-hidden rounded-[30px] border border-cyan-400/20 bg-[#08263a] shadow-[0_18px_48px_rgba(0,0,0,0.28)]"
          style={{
            backgroundImage: "linear-gradient(90deg, rgba(3,25,42,.97) 0%, rgba(4,35,54,.86) 48%, rgba(4,27,43,.28) 100%), url('https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1400&q=90')",
            backgroundPosition: "center",
            backgroundSize: "cover",
          }}
        >
          <div className="relative flex min-h-[438px] flex-col justify-between p-5 sm:p-7">
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-white/15 text-white backdrop-blur-sm">
                  <Users size={27} />
                </span>
                <span className="text-[11px] font-black uppercase tracking-[0.2em] text-cyan-100">Community networks</span>
              </div>
              <h1 className="mt-5 max-w-[470px] text-[30px] font-black leading-[1.12] tracking-tight text-white sm:text-4xl">
                Find communities where you belong.
              </h1>
              <p className="mt-4 max-w-[510px] text-[15px] leading-7 text-cyan-50/90">
                Connect with people, exchange knowledge and build something meaningful together across RevelaCode and Jumuiya.
              </p>
            </div>
            <div className="mt-6 grid gap-2.5">
              <button
                type="button"
                onClick={() => { setCreateError(""); setCreateOpen(true); }}
                className="inline-flex min-h-[64px] items-center justify-center gap-3 rounded-[18px] bg-white px-5 py-4 text-sm font-black text-[#08788b] shadow-lg transition hover:bg-cyan-50"
              >
                <Plus size={22} /> Create a network
              </button>
              <button
                type="button"
                onClick={() => navigate("community-discover")}
                className="inline-flex min-h-[62px] items-center justify-center gap-3 rounded-[18px] border border-white/20 bg-white/10 px-5 py-4 text-sm font-extrabold text-white backdrop-blur-md transition hover:bg-white/15"
              >
                <Sparkles size={20} /> Discover people
              </button>
            </div>
          </div>
        </section>

        {/* Network search */}
        <section className="relative">
          <Search size={20} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search groups, interests or locations..."
            aria-label="Search community groups"
            className="min-h-[62px] w-full rounded-[17px] border border-white/[0.09] bg-[#071326] pl-[58px] pr-4 text-[15px] text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/10"
          />
        </section>

        {/* Category filters */}
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {GROUP_CATEGORIES.map((category) => (
            <button
              key={category.value}
              type="button"
              onClick={() => setSelectedCategory(category.value)}
              aria-pressed={selectedCategory === category.value}
              className={"min-h-[50px] shrink-0 rounded-[16px] px-5 text-sm font-extrabold transition " + (
                selectedCategory === category.value
                  ? "bg-[#09bfd8] text-[#03253a] shadow-lg shadow-cyan-950/25"
                  : "border border-white/[0.08] bg-[#12213a] text-slate-200 hover:border-cyan-400/40"
              )}
            >
              {category.label}
            </button>
          ))}
        </div>

        {notice ? (
          <div role="status" className="flex items-center justify-between gap-3 rounded-2xl border border-cyan-400/20 bg-cyan-950/40 px-4 py-3 text-xs text-cyan-100">
            <span className="flex items-center gap-2"><Check size={15} />{notice}</span>
            <button type="button" onClick={() => setNotice("")} aria-label="Dismiss message"><X size={15} /></button>
          </div>
        ) : null}
        {screenError ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/30 bg-rose-950/30 px-4 py-3 text-xs text-rose-100">
            <span>{screenError}</span>
            <button type="button" onClick={() => loadGroups({ quiet: true })} className="font-black underline">Retry</button>
          </div>
        ) : null}

        {/* Suggested networks */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[21px] font-black tracking-tight text-white">Suggested networks</h2>
            <button type="button" onClick={() => setShowAllGroups((current) => !current)} className="inline-flex items-center gap-1.5 text-sm font-bold text-cyan-400">
              {showAllGroups ? "Show less" : "See all"} <ChevronRight size={18} className={showAllGroups ? "rotate-90" : ""} />
            </button>
          </div>

          {loading ? (
            <div className="space-y-2.5" aria-label="Loading suggested networks">
              {[0, 1, 2, 3].map((item) => <div key={item} className="h-[116px] animate-pulse rounded-[20px] border border-white/[0.06] bg-[#0d1a30]" />)}
            </div>
          ) : suggestedGroups.length ? (
            <div className="space-y-2.5">
              {suggestedGroups.map((group) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  busy={busyGroupId === group.id}
                  onOpen={handleOpenGroup}
                  onToggleMembership={handleToggleMembership}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No networks to suggest yet"
              description={searchTerm.trim() || selectedCategory !== "all"
                ? "Try a different search or category to find a network."
                : "Be the first to create a network and bring your community together."}
              actionLabel="Create a network"
              onAction={() => { setCreateError(""); setCreateOpen(true); }}
            />
          )}
        </section>

        {/* Joined networks remain accessible without crowding the discovery list */}
        {!loading && myGroups.length > 0 ? (
          <section className="space-y-3">
            <h2 className="text-lg font-black text-white">Your networks</h2>
            <div className="space-y-2.5">
              {myGroups.map((group) => (
                <GroupCard key={group.id} group={group} busy={busyGroupId === group.id} onOpen={handleOpenGroup} onToggleMembership={handleToggleMembership} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {createOpen && (
        <CreateGroupModal
          saving={creating}
          error={createError}
          onClose={() => {
            if (!creating) {
              setCreateOpen(false);
              setCreateError("");
            }
          }}
          onSubmit={handleCreateGroup}
        />
      )}

      {activeGroup && (
        <GroupDetailsModal
          group={activeGroup}
          loading={detailLoading}
          error={detailError}
          busy={busyGroupId === activeGroup.id}
          onClose={() => {
            setActiveGroup(null);
            setDetailError("");
          }}
          onToggleMembership={handleToggleMembership}
          files={groupFiles}
          filesLoading={groupFilesLoading}
          uploadingFile={uploadingGroupFile}
          onShareFile={handleShareGroupFile}
        />
      )}
    </>
  );
}
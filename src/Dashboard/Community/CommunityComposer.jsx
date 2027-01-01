import React, { useEffect, useMemo, useState } from "react";
import { Bookmark, Briefcase, Bell, Check, CheckCircle2, ChevronDown, GraduationCap, HelpCircle, Compass, Globe, Heart, Home, ImagePlus, Leaf, LifeBuoy, Link2, MapPin, Megaphone, Menu, MessageCircle, MoreHorizontal, Play, Plus, Send, Share2, Sparkles, Users, User, Video, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext.jsx";
import { useJumuiyaApi } from "@/services/jumuiyaApi.jsx";
import "./CommunityHubDashboard.css";

// ============================================================
// CONFIG
// ============================================================

const POST_CATEGORIES = [
  {
    value: "general",
    label: "General",
    description: "Share something useful with the community.",
    icon: MessageCircle,
  },
  {
    value: "discussion",
    label: "Discussion",
    description: "Start a conversation and invite opinions.",
    icon: Users,
  },
  {
    value: "question",
    label: "Question",
    description: "Ask the community for answers or guidance.",
    icon: MessageCircle,
  },
  {
    value: "announcement",
    label: "Announcement",
    description: "Share important news or updates.",
    icon: Megaphone,
  },
  {
    value: "advertisement",
    label: "Advertisement",
    description: "Promote a product or service in the Community hub.",
    icon: Megaphone,
  },
  {
    value: "opportunity",
    label: "Opportunity",
    description: "Share jobs, business or other opportunities.",
    icon: Sparkles,
  },
  {
    value: "help",
    label: "Help",
    description: "Ask for support from the community.",
    icon: Users,
  },
];

const HUBS = [
  {
    value: "community",
    label: "Community",
    description: "General community conversations.",
    icon: Users,
  },
  {
    value: "biashara",
    label: "Biashara",
    description: "Business, jobs and opportunities.",
    icon: Briefcase,
  },
  {
    value: "shamba",
    label: "Shamba",
    description: "Farming and agriculture.",
    icon: Leaf,
  },
  {
    value: "elimu",
    label: "Elimu",
    description: "Education and learning.",
    icon: GraduationCap,
  },
];

// ============================================================
// HELPERS
// ============================================================

function getDisplayName(user) {
  if (!user) return "Member";

  return (
    user.name ||
    user.full_name ||
    user.fullName ||
    user.username ||
    user.email?.split("@")[0] ||
    "Member"
  );
}

function getInitials(name) {
  if (!name) return "M";

  const parts = name.trim().split(/\s+/);

  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }

  return `${parts[0].charAt(0)}${parts[
    parts.length - 1
  ].charAt(0)}`.toUpperCase();
}

// ============================================================
// COMPONENT
// ============================================================

export default function CommunityComposer({
  onNavigate,
  initialPost = null,
  initialCategory = "general",
  shareDraft = null,
}) {
  const { user } = useAuth();

  const {
    createCommunityPost,
    updateCommunityPost,
    uploadCommunityMedia,
  } = useJumuiyaApi();

  const initialCategoryChoice = useMemo(() => {
    const supported = new Set(POST_CATEGORIES.map((item) => item.value));
    const existingPostCategory = [
      initialPost?.type,
      initialPost?.post_type,
      initialPost?.category,
    ].map((value) => String(value || "").toLowerCase())
      .find((value) => supported.has(value));

    if (initialPost) return existingPostCategory || "general";

    const requestedCategory = String(initialCategory || "general").toLowerCase();
    return supported.has(requestedCategory) ? requestedCategory : "general";
  }, [initialPost, initialCategory]);

  // ==========================================================
  // FORM STATE
  // ==========================================================

  const [postTitle, setPostTitle] =
    useState(() => String(shareDraft?.title || initialPost?.title || initialPost?.subject || ""));

  const [postBody, setPostBody] =
    useState(() => String(shareDraft?.body || initialPost?.body || initialPost?.content || initialPost?.text || ""));

  const [postCategory, setPostCategory] =
    useState(initialCategoryChoice);

  const [postHub, setPostHub] =
    useState(() => String(shareDraft?.hub || initialPost?.hub || initialPost?.source_hub || "community"));
  const [visibility, setVisibility] = useState(() => String(initialPost?.visibility || "public"));
  const [showVisibilityMenu, setShowVisibilityMenu] = useState(false);
  const [showLocationInput, setShowLocationInput] = useState(Boolean(initialPost?.location));
  const [showLinkInput, setShowLinkInput] = useState(Boolean(shareDraft?.sourceUrl || initialPost?.action?.target));

  const [postLocation, setPostLocation] =
    useState(() => String(initialPost?.location || ""));

  const [posting, setPosting] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [showCategoryMenu, setShowCategoryMenu] =
    useState(false);

  const [showHubMenu, setShowHubMenu] =
    useState(false);

  // The supported Community API accepts up to four uploaded media IDs per post.
  const [attachmentFiles, setAttachmentFiles] = useState([]);
  const [attachmentPreviews, setAttachmentPreviews] = useState([]);

  useEffect(() => {
    const previews = attachmentFiles.map((file) => ({
      file,
      url: typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : "",
      isVideo: file.type.startsWith("video/"),
    }));
    setAttachmentPreviews(previews);

    return () => {
      previews.forEach((preview) => {
        if (preview.url && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
          URL.revokeObjectURL(preview.url);
        }
      });
    };
  }, [attachmentFiles]);

  const [externalLink, setExternalLink] =
    useState(() => String(shareDraft?.sourceUrl || initialPost?.action?.target || ""));

  // ==========================================================
  // USER DATA
  // ==========================================================

  const displayName = useMemo(
    () => getDisplayName(user),
    [user]
  );

  const initials = useMemo(
    () => getInitials(displayName),
    [displayName]
  );

  const selectedCategory = useMemo(
    () =>
      POST_CATEGORIES.find(
        (item) =>
          item.value === postCategory
      ) ||
      POST_CATEGORIES[0],
    [postCategory]
  );

  const selectedHub = useMemo(
    () =>
      HUBS.find(
        (item) =>
          item.value === postHub
      ) ||
      HUBS[0],
    [postHub]
  );

  // ==========================================================
  // NAVIGATION
  // ==========================================================

  const goBack = () => {
    if (typeof onNavigate === "function") {
      onNavigate("community-feed");
      return;
    }

    window.history.back();
  };

  const openDashboard = () => {
    if (typeof onNavigate === "function") {
      onNavigate("community");
    }
  };

  // ==========================================================
  // FORM SUBMISSION
  // ==========================================================

  const submitPost = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const body =
      postBody.trim();

    const title = postTitle.trim() || body.split(/\r?\n/)[0].slice(0, 90) || "Community update";

    const location =
      postLocation.trim();

    let action = initialPost?.action && typeof initialPost.action === "object" ? initialPost.action : {};

    if (externalLink.trim()) {
      let candidate = externalLink.trim();

      if (!/^[a-z][a-z\\d+.-]*:/i.test(candidate)) {
        candidate = `https://${candidate}`;
      }

      try {
        const parsed = new URL(candidate);

        if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname) {
          throw new Error("Only standard web links are supported.");
        }

        action = {
          type: "external_link",
          label: "Open link",
          target: parsed.toString(),
        };
      } catch {
        setError("Enter a valid website link beginning with https:// or http://.");
        return;
      }
    }

    if (!body) {
      setError(
        "Please write something to share with the community."
      );
      return;
    }

    if (title.length > 180) {
      setError(
        "Your title must be 180 characters or fewer."
      );
      return;
    }

    if (body.length > 10000) {
      setError(
        "Your post must be 10,000 characters or fewer."
      );
      return;
    }

    try {
      setPosting(true);

      const attachments = [];

      if (initialPost && attachmentFiles.length) {
        throw new Error("Attachments cannot be replaced by the current post-update contract. Remove the new files and save the text changes, or publish a new post.");
      }

      if (attachmentFiles.length > 4) {
        throw new Error("A post can contain no more than four photos or videos.");
      }

      // Upload sequentially to keep mobile bandwidth and server load predictable.
      for (const file of attachmentFiles) {
        const uploadResult = await uploadCommunityMedia(file);
        const uploadedAttachment =
          uploadResult?.attachment ||
          uploadResult?.data?.attachment ||
          null;
        const mediaId = uploadedAttachment?.id ?? uploadedAttachment?.media_id ?? null;

        if (!mediaId) {
          throw new Error(
            `Media upload for "${file.name}" did not return a valid attachment ID. Please try again.`
          );
        }

        attachments.push({ media_id: String(mediaId) });
      }

      const normalizedPostType = {
        general: "discussion",
        discussion: "discussion",
        question: "question",
        announcement: "announcement",
        advertisement: "advertisement",
        opportunity: "opportunity",
        help: "help",
      }[postCategory] || "discussion";

      const preserveOriginalCategory = Boolean(
        initialPost && postCategory === initialCategoryChoice && initialPost.category
      );
      const payload = {
        title,
        body,
        category: preserveOriginalCategory ? String(initialPost.category) : (postCategory || "general"),
        type: initialPost && postCategory === initialCategoryChoice
          ? (initialPost.type || initialPost.post_type || normalizedPostType)
          : normalizedPostType,
        hub: postCategory === "advertisement" ? "community" : (postHub || "community"),
        location,
        visibility: visibility === "community" ? "community" : "public",
        action,
      };

      if (initialPost) {
        const postId = initialPost.id ?? initialPost._id ?? initialPost.post_id ?? initialPost.postId;
        if (postId === undefined || postId === null || !String(postId).trim()) {
          throw new Error("The post ID is missing. Refresh Community and try editing again.");
        }
        await updateCommunityPost(postId, payload);
      } else {
        await createCommunityPost({ ...payload, attachments });
      }

      setSuccess(
        initialPost ? "Your post has been updated successfully." : "Your post has been published successfully."
      );

      setPostTitle("");
      setPostBody("");
      setPostCategory("general");
      setPostHub("community");
      setPostLocation("");
      setAttachmentFiles([]);
      setExternalLink("");

      window.setTimeout(() => {
        if (
          typeof onNavigate ===
          "function"
        ) {
          onNavigate("community-feed");
        }
      }, 700);
    } catch (err) {
      console.error(
        "Community post creation failed:",
        err
      );

      setError(
        err?.message ||
          "Unable to publish your post. Please try again."
      );
    } finally {
      setPosting(false);
    }
  };

  // ==========================================================
  // ATTACHMENT UI
  // ==========================================================

  const handleAttachment = (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    if (initialPost) {
      setError("The current post-update contract cannot replace attachments. Publish a new post to share new media.");
      event.target.value = "";
      return;
    }

    if (attachmentFiles.length + files.length > 4) {
      setError("Choose up to four photos or videos per post.");
      event.target.value = "";
      return;
    }

    const imageExtensions = new Set(["jpg", "jpeg", "png", "webp", "gif"]);
    const videoExtensions = new Set(["mp4", "mov", "m4v", "webm"]);
    for (const file of files) {
      const extension = String(file.name.split(".").pop() || "").toLowerCase();
      const isImage = imageExtensions.has(extension);
      const isVideo = videoExtensions.has(extension);

      if (!isImage && !isVideo) {
        setError(`"${file.name}" is not a supported image or video. Use JPG, PNG, WEBP, GIF, MP4, MOV, M4V or WEBM.`);
        event.target.value = "";
        return;
      }

      const maxBytes = isVideo ? 50 * 1024 * 1024 : 12 * 1024 * 1024;
      if (file.size <= 0 || file.size > maxBytes) {
        setError(
          isVideo
            ? `"${file.name}" is too large. Videos must be no larger than 50 MB each.`
            : `"${file.name}" is too large. Images must be no larger than 12 MB each.`
        );
        event.target.value = "";
        return;
      }
    }

    setError("");
    setAttachmentFiles((current) => {
      const seen = new Set(current.map((file) => `${file.name}:${file.size}:${file.lastModified}`));
      const uniqueFiles = files.filter((file) => {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return [...current, ...uniqueFiles].slice(0, 4);
    });
    event.target.value = "";
  };

  const removeAttachment = (index) => {
    setAttachmentFiles((current) => current.filter((_, currentIndex) => currentIndex !== index));
    setError("");
  };

  // ==========================================================
  // RENDER
  // ==========================================================

  const avatarUrl = user?.avatar_url || user?.avatar || user?.profile_image || user?.profileImage || "";
  const verified = Boolean(user?.verified || user?.is_verified || user?.email_verified);
  const previewTitle = postTitle.trim() || postBody.trim().split(/\r?\n/)[0]?.slice(0, 90) || "Your post title will appear here";
  const visibleCategories = [
    { value: "general", label: "General Discussion", icon: MessageCircle, tone: "cyan" },
    { value: "question", label: "Question", icon: HelpCircle, tone: "violet" },
    { value: "announcement", label: "Announcement", icon: Megaphone, tone: "amber" },
    { value: "opportunity", label: "Opportunity", icon: Briefcase, tone: "green" },
    { value: "help", label: "Help", icon: LifeBuoy, tone: "pink" },
  ];

  return (
    <main data-community-composer-v2="true" className="rc-composer-screen min-h-screen w-full overflow-x-hidden text-slate-100">
      <div className="rc-composer-shell mx-auto flex min-h-screen w-full max-w-3xl flex-col">
        <header className="rc-composer-topbar sticky top-0 z-30 flex items-center justify-between px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div data-demo="community-back-feed" className="rc-composer-brand-mark flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"><Users size={22}/></div>
            <div><div className="text-[11px] font-black tracking-[0.24em] text-cyan-300">JUMUIYA</div><div className="mt-1 text-base font-extrabold text-white">{initialPost ? "Edit a post" : "Create a post"}</div></div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Notifications" onClick={() => onNavigate?.("community-notifications")} className="rc-composer-icon-button relative"><Bell size={21}/><span className="rc-composer-notification-dot"/></button>
            <button type="button" aria-label="Community menu" onClick={() => onNavigate?.("community-home")} className="rc-composer-icon-button"><Menu size={22}/></button>
          </div>
        </header>

        <form onSubmit={submitPost} className="flex flex-1 flex-col">
          <section className="rc-composer-editor px-5 pb-5 pt-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="rc-composer-avatar h-[68px] w-[68px] shrink-0 overflow-hidden rounded-full">{avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover"/> : <span>{initials}</span>}</div>
                <div className="min-w-0">
                  <div className="text-sm text-slate-400">Posting as</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-lg font-extrabold text-white"><span className="truncate">{displayName}</span>{verified ? <CheckCircle2 size={18} className="shrink-0 fill-cyan-400 text-slate-950"/> : null}</div>
                  <button type="button" onClick={() => setShowHubMenu(v => !v)} className="mt-1 inline-flex max-w-full items-center gap-1.5 text-sm text-slate-400"><span className="truncate">in JUMUIYA {selectedHub.label}</span><span className="h-1.5 w-1.5 rounded-full bg-cyan-400"/><ChevronDown size={13}/></button>
                </div>
              </div>
              <div className="relative shrink-0">
                <button type="button" onClick={() => setShowVisibilityMenu(v => !v)} className="rc-composer-audience inline-flex items-center gap-2 rounded-2xl px-3 py-3 text-sm font-bold"><Globe size={18}/>{visibility === "community" ? "Community" : "Public"}<ChevronDown size={15}/></button>
                {showVisibilityMenu ? <div className="rc-composer-menu absolute right-0 top-full z-40 mt-2 w-48 rounded-2xl p-1.5 shadow-2xl">
                  {[{value:"public",label:"Public",detail:"Anyone can view",icon:Globe},{value:"community",label:"Community",detail:"Jumuiya members",icon:Users}].map(option => {const Icon=option.icon;return <button key={option.value} type="button" onClick={() => {setVisibility(option.value);setShowVisibilityMenu(false);}} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/10"><Icon size={18} className="text-cyan-300"/><span className="flex-1"><b className="block text-sm text-white">{option.label}</b><small className="text-[11px] text-slate-400">{option.detail}</small></span>{visibility===option.value?<Check size={16} className="text-cyan-300"/>:null}</button>;})}
                </div> : null}
              </div>
            </div>

            {showHubMenu ? <div className="rc-composer-hub-menu mt-4 flex flex-wrap gap-2 rounded-2xl p-3">{HUBS.map(hub => {const Icon=hub.icon;return <button key={hub.value} type="button" onClick={() => {setPostHub(hub.value);setShowHubMenu(false);}} className={postHub===hub.value?"rounded-xl border border-cyan-400 bg-cyan-400/15 px-3 py-2 text-xs font-bold text-cyan-200":"rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-slate-300"}><Icon size={14} className="mr-1 inline"/>{hub.label}</button>;})}</div>:null}
            {shareDraft ? <div className="mt-5 rounded-xl border border-cyan-400/20 bg-cyan-400/5 px-3 py-2.5 text-xs text-cyan-100">Shared from {shareDraft.sourceHubLabel || "another RevelaCode hub"}. Review before publishing.</div>:null}

            <label htmlFor="jumuiya-post-body" className="sr-only">What's happening in your community?</label>
            <textarea data-demo="community-composer-title" id="jumuiya-post-body" value={postBody} onChange={e=>setPostBody(e.target.value)} maxLength={500} placeholder="What's happening in your community?" className="rc-composer-textarea mt-7 min-h-[245px] w-full resize-y bg-transparent text-[27px] font-medium leading-[1.28] tracking-[-0.035em] text-white outline-none placeholder:text-slate-400"/>
            <div className="mt-3 flex items-center justify-end gap-3 text-xs text-slate-400"><span>{postBody.length} / 500</span><Sparkles size={17}/></div>

            {attachmentPreviews.length ? <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{attachmentPreviews.map((p,i)=><div key={p.file.name+p.file.lastModified} className="rc-composer-attachment relative overflow-hidden rounded-xl">{p.isVideo?<video src={p.url} className="h-28 w-full object-cover" muted/>:<img src={p.url} alt={p.file.name} className="h-28 w-full object-cover"/>}<button type="button" onClick={()=>removeAttachment(i)} aria-label={"Remove "+p.file.name} className="absolute right-2 top-2 rounded-full bg-slate-950/80 p-1.5 text-white"><X size={14}/></button></div>)}</div>:null}
            {showLocationInput ? <div className="mt-4 flex items-center gap-2"><MapPin size={18} className="text-orange-400"/><input value={postLocation} onChange={e=>setPostLocation(e.target.value)} maxLength={200} placeholder="Add a location" className="rc-composer-inline-input min-w-0 flex-1 rounded-xl px-3 py-2.5 text-sm text-white"/><button type="button" onClick={()=>{setPostLocation("");setShowLocationInput(false);}} aria-label="Remove location"><X size={16}/></button></div>:null}
            {showLinkInput ? <div className="mt-3 flex items-center gap-2"><Link2 size={18} className="text-cyan-300"/><input value={externalLink} onChange={e=>setExternalLink(e.target.value)} placeholder="Paste a website link" className="rc-composer-inline-input min-w-0 flex-1 rounded-xl px-3 py-2.5 text-sm text-white"/><button type="button" onClick={()=>{setExternalLink("");setShowLinkInput(false);}} aria-label="Remove link"><X size={16}/></button></div>:null}
            {error?<div role="alert" className="mt-4 rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</div>:null}
            {success?<div role="status" className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{success}</div>:null}
          </section>

          <section className="rc-composer-options border-t px-5 py-5">
            <div className="mb-4 flex items-center gap-2 text-sm font-extrabold text-white">Post type <span className="font-medium text-slate-400">Optional</span></div>
            <div className="rc-composer-category-grid grid grid-cols-5 gap-2">{visibleCategories.map(category=>{const Icon=category.icon;const active=postCategory===category.value||(category.value==="general"&&postCategory==="discussion");return <button key={category.value} type="button" onClick={()=>setPostCategory(category.value)} aria-pressed={active} className={"rc-composer-category rc-composer-category-" + category.tone + (active ? " is-active" : "") + " flex min-h-[94px] min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border px-1.5 py-3 text-center"}><Icon size={25}/><span className="text-[11px] font-semibold leading-tight">{category.label}</span></button>;})}</div>
          </section>

          <section className="rc-composer-media-actions flex flex-wrap gap-2 border-t px-5 py-5">
            <input id="jumuiya-photo-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={handleAttachment}/>
            <input id="jumuiya-video-input" type="file" accept="video/mp4,video/quicktime,video/webm" multiple hidden onChange={handleAttachment}/>
            <button type="button" onClick={()=>document.getElementById("jumuiya-photo-input")?.click()} className="rc-composer-media-button photo"><ImagePlus size={20}/>Photo</button>
            <button type="button" onClick={()=>document.getElementById("jumuiya-video-input")?.click()} className="rc-composer-media-button video"><Video size={20}/>Video</button>
            <button type="button" onClick={()=>setShowLinkInput(v=>!v)} className="rc-composer-media-button link"><Link2 size={20}/>Link</button>
            <button type="button" onClick={()=>setShowLocationInput(v=>!v)} className="rc-composer-media-button location"><MapPin size={20}/>Location</button>
          </section>

          <section className="rc-composer-preview-section px-5 pb-5 pt-3">
            <div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2 text-base font-extrabold text-white">Live preview <span className="h-2 w-2 rounded-full bg-cyan-400"/></div><span className="text-sm font-semibold text-cyan-300">Preview</span></div>
            <article className="rc-composer-preview-card overflow-hidden rounded-[23px]">
              <div className="p-5"><div className="flex items-center gap-3">
                <div className="rc-composer-avatar h-[58px] w-[58px] shrink-0 overflow-hidden rounded-full">{avatarUrl?<img src={avatarUrl} alt="" className="h-full w-full object-cover"/>:<span>{initials}</span>}</div>
                <div className="min-w-0 flex-1"><div className="flex items-center gap-1.5 text-base font-extrabold text-white"><span className="truncate">{displayName}</span>{verified?<CheckCircle2 size={17} className="fill-cyan-400 text-slate-950"/>:null}</div><div className="mt-0.5 text-sm text-slate-400">• Just now</div></div><MoreHorizontal size={22} className="text-slate-500"/>
              </div>
              <h2 className="mt-5 text-lg font-bold leading-7 text-white">{previewTitle}</h2>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-400">{postBody.trim()||"Your community post preview will show here as you write..."}</p>
              {attachmentPreviews.length?<div className="mt-4 grid grid-cols-2 gap-2">{attachmentPreviews.slice(0,4).map((p,i)=>p.isVideo?<div key={i} className="relative overflow-hidden rounded-xl"><video src={p.url} muted className="h-28 w-full object-cover"/><Play size={24} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white"/></div>:<img key={i} src={p.url} alt="" className="h-28 w-full rounded-xl object-cover"/>)}</div>:null}
              </div>
              <div className="rc-composer-preview-actions flex items-center justify-between border-t px-5 py-4"><div className="flex items-center gap-5 text-slate-400"><Heart size={23}/><MessageCircle size={23}/><Share2 size={23}/></div><Bookmark size={23} className="text-slate-400"/></div>
            </article>
          </section>

          <section className="px-5 pb-7 pt-1">
            <button data-demo="community-create-post" type="submit" disabled={posting||!postBody.trim()} className="rc-composer-publish-button flex w-full items-center justify-center gap-3 rounded-[22px] px-6 py-5 text-lg font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-55"><Send size={25} fill="currentColor"/>{posting?"Publishing...":initialPost?"Save Changes":"Publish Post"}</button>
            <p className="mt-3 text-center text-xs text-slate-400">Be respectful. Your post will be visible to {visibility==="community"?"Jumuiya members":"the public"}.</p>
          </section>
        </form>

        <nav className="rc-composer-bottom-nav sticky bottom-0 z-30 mx-3 mb-3 grid grid-cols-5 items-center rounded-[22px] px-2 py-2">
          {[{label:"Home",icon:Home,page:"community-home"},{label:"Discover",icon:Compass,page:"community-discover"},{label:"Create",icon:Plus,page:"community-create",active:true},{label:"Chats",icon:MessageCircle,page:"community-chats"},{label:"My space",icon:User,page:"community-me"}].map(item=>{const Icon=item.icon;return <button key={item.label} data-demo={item.page === "community-chats" ? "community-chat-nav" : undefined} type="button" onClick={()=>{if(!item.active)onNavigate?.(item.page);}} aria-current={item.active?"page":undefined} className={item.active?"flex min-w-0 flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium rc-composer-bottom-active":"flex min-w-0 flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium text-slate-400"}><span className={item.active?"rc-composer-create-orb":""}><Icon size={item.active?25:22}/></span><span>{item.label}</span></button>;})}
        </nav>
      </div>
    </main>
  );
}

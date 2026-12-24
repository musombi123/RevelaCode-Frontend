// src/components/MainDashboardV2.jsx

import React, {
  useState,
  useEffect,
  useRef,
  Suspense,
  useCallback,
} from "react";

import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { motion, AnimatePresence } from "framer-motion";

import {
  Bot,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  Minus,
  Maximize2,
  Sparkles,
  Home,
  BookOpen,
  GraduationCap,
  Leaf,
  ShoppingCart,
  Users,
  ShieldCheck,
  WalletCards,
  UserCircle,
} from "lucide-react";

import { DASHBOARDS } from "./dashboardConfig.jsx";
import Loading from "./common/Loading.jsx";
import AvatarMenu from "./accounts/AvatarMenu.jsx";
import Notifications from "./accounts/Notifications.jsx";
import SystemHomeNotifications from "./SystemHomeNotifications.jsx";
import NetworkStatusBanner from "./NetworkStatusBanner.jsx";
import ConnectionStatusBanner from "./ConnectionStatusBanner.jsx";
import SDAQuarterlyBackgroundSync from "./faith/SDAQuarterlyBackgroundSync.jsx";
import { ErrorBoundary } from "./common/ErrorBoundary.jsx";
import StartModal from "./StartModal.jsx";
import PlansModal from "@/premium/PlansModal.jsx";

import { useTheme } from "@/components/hooks/useTheme.jsx";
import { useAuth } from "@/context/AuthContext.jsx";
import {
  offlineScopeForUser,
  readOfflineSession,
  recordOfflineActivity,
  saveOfflineSession,
} from "@/services/offlineHubSync.js";

const HUBS_WITH_OWN_MOBILE_NAV = new Set(["community", "shamba", "biashara", "faith"]);

function RevelaAIIcon({ size = 32, className = "" }) {
  return (
    <>
      <img
        src="/revelaai-icon.svg"
        alt=""
        width={size}
        height={size}
        className={`dark:hidden ${className}`}
      />
      <img
        src="/revelaai-icon-dark.svg"
        alt=""
        width={size}
        height={size}
        className={`hidden dark:block ${className}`}
      />
    </>
  );
}

/* =========================================================
   Fullscreen AI Assistant
========================================================= */

function FullscreenAIAssistant({
  open,
  onClose,
  aiElement,
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="
            fixed
            inset-0
            z-[10050]
            flex
            h-[100dvh]
            flex-col
            bg-app
            text-fg
          "
          style={{ height: "var(--revelaai-visual-viewport-height, 100dvh)" }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* =================================================
              AI HEADER
          ================================================= */}

          <header
            data-demo="fullscreen-mode-bar"
            data-theme-surface="header"
            className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-line bg-header px-3 text-fg sm:px-4"
          >
            <div
              className="
                flex
                min-w-0
                items-center
                gap-2
                sm:gap-3
              "
            >
              <div className="flex items-center gap-2">
                <RevelaAIIcon size={21} />
                <h3 className="font-bold text-fg">RevelaAI</h3>
              </div>

            </div>

            <button
              type="button"
              onClick={onClose}
              data-demo="fullscreen-mode-close"
              className="flex h-9 w-9 min-h-9 min-w-9 items-center justify-center rounded-lg text-fg-secondary transition hover:bg-surface-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              title="Close AI"
              aria-label="Close AI"
            >
              <X size={17} />
            </button>
          </header>

          {/* =================================================
              AI CONTENT
          ================================================= */}

          <div className="min-h-0 flex-1 overflow-hidden">
            <Suspense fallback={<Loading />}>
              <ErrorBoundary>
                {aiElement ? (
                  React.cloneElement(aiElement)
                ) : (
                  <div
                    className="
                      m-4
                      rounded-2xl
                      border
                      border-line
                      bg-surface
                      p-6
                      shadow-lg
                    "
                  >
                    <h4
                      className="
                        font-semibold
                        text-fg
                      "
                    >
                      AI Dashboard Not Found
                    </h4>

                    <p
                      className="
                        mt-2
                        text-sm
                        leading-6
                        text-fg-secondary
                      "
                    >
                      Make sure you have a dashboard
                      with key{" "}
                      <code
                        className="
                          rounded
                          bg-surface-2
                          px-1
                          py-0.5
                          text-fg
                        "
                      >
                        ai
                      </code>{" "}
                      inside{" "}
                      <code
                        className="
                          rounded
                          bg-surface-2
                          px-1
                          py-0.5
                          
                        "
                      >
                        DASHBOARDS
                      </code>
                      .
                    </p>
                  </div>
                )}
              </ErrorBoundary>
            </Suspense>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* =========================================================
   Main Dashboard Shell
========================================================= */

export default function MainDashboardV2({ initialDashboardKey = null } = {}) {
  /*
   * IMPORTANT:
   *
   * MainDashboardV2 is the APPLICATION SHELL.
   *
   * It should NOT be registered as a dashboard inside
   * dashboardConfig.jsx.
   *
   * dashboardConfig.jsx contains the actual dashboards:
   *
   *   home
   *   bible
   *   study
   *   biashara
   *   shamba
   *   elimu
   *   community
   *   ai
   *   etc.
   */

  const defaultDashboard = "home";
  const initialDashboard = DASHBOARDS.some(
    (dashboard) => dashboard.key === initialDashboardKey,
  )
    ? initialDashboardKey
    : defaultDashboard;

  const [activeView, setActiveView] = useState(() => {
    if (initialDashboardKey) return initialDashboard;
    try {
      return window.localStorage.getItem("revelacode_ai_priority") === "true" ? "ai" : initialDashboard;
    } catch {
      return initialDashboard;
    }
  });
  const [sessionRestoreAttempted, setSessionRestoreAttempted] = useState(false);
  const sessionLoadedScopeRef = useRef("");

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const [mobileCategoryOpen, setMobileCategoryOpen] = useState(null);

  // Router hooks must be initialized before callbacks/effects that capture them.
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [aiFullscreenOpen, setAIFullscreenOpen] = useState(() => {
    if (initialDashboardKey) return false;
    try {
      return window.localStorage.getItem("revelacode_ai_priority") === "true";
    } catch {
      return false;
    }
  });
  const aiReturnViewRef = useRef((() => {
    if (initialDashboardKey) return initialDashboard;
    try {
      const saved = window.localStorage.getItem("revelacode_last_non_ai_hub");
      return DASHBOARDS.some((item) => item.key === saved && saved !== "ai") ? saved : initialDashboard;
    } catch {
      return initialDashboard;
    }
  })());
  const recordAIWorkspaceUse = useCallback(() => {
    try {
      const previous = Number(window.localStorage.getItem("revelacode_ai_open_count") || 0);
      const next = Math.min(1000, previous + 1);
      window.localStorage.setItem("revelacode_ai_open_count", String(next));
      if (next >= 3) window.localStorage.setItem("revelacode_ai_priority", "true");
    } catch { /* AI remains available when browser storage is restricted. */ }
  }, []);
  const openAIWorkspace = useCallback((handoff = null) => {
    aiReturnViewRef.current = activeView === "ai" ? "faith" : activeView;
    if (handoff && typeof handoff === "object") {
      setFaithAIHandoff(handoff);
      try { sessionStorage.setItem("revelacode_faith_ai_handoff", JSON.stringify(handoff)); } catch { /* React state and router state remain available. */ }
      navigate(location.pathname + location.search + location.hash, {
        replace: true,
        state: { ...(location.state || {}), faithAIHandoff: handoff, openFaithAI: true },
      });
    } else {
      recordAIWorkspaceUse();
    }
    setAIFullscreenOpen(true);
  }, [activeView, recordAIWorkspaceUse, navigate, location.pathname, location.search, location.hash, location.state]);

  useEffect(() => {
    const handoff = location.state?.faithAIHandoff;
    if (!handoff || location.state?.openFaithAI !== true) return;
    setFaithAIHandoff(handoff);
    const handoffContextType = String(handoff?.contextType || "faith").toLowerCase();
    const opensFaithWorkspace = ["faith", "scripture", "bible"].includes(handoffContextType);
    if (opensFaithWorkspace) {
      setActiveView("faith");
      aiReturnViewRef.current = "faith";
    }
    recordAIWorkspaceUse();
    setAIFullscreenOpen(true);
    try { sessionStorage.setItem("revelacode_faith_ai_handoff", JSON.stringify(handoff)); } catch { /* The React state still carries the draft. */ }
    navigate(location.pathname + location.search + location.hash, {
      replace: true,
      state: { ...(location.state || {}), faithAIHandoff: null, openFaithAI: false },
    });
  }, [location.key]);
  const closeAIWorkspace = useCallback(() => {
    setAIFullscreenOpen(false);
    try {
      window.localStorage.setItem("revelacode_ai_priority", "false");
      window.localStorage.setItem("revelacode_ai_open_count", "0");
    } catch { /* Ignore storage failure. */ }
    if (activeView === "ai") setActiveView(aiReturnViewRef.current || "home");
  }, [activeView]);

  const [faithAIHandoff, setFaithAIHandoff] = useState(null);
  const [aiWidgetOpen, setAIWidgetOpen] = useState(false);
  const [aiWidgetMinimized, setAIWidgetMinimized] = useState(false);

  const [showStartModal, setShowStartModal] =
    useState(false);

  const [showPremiumPlans, setShowPremiumPlans] = useState(false);
  const [premiumRequestedPlanCode, setPremiumRequestedPlanCode] = useState("");
  const pendingPremiumPlanCode = useRef("");
  const [resumePremiumAfterLogin, setResumePremiumAfterLogin] = useState(false);

  const { theme, resolvedTheme, setTheme } = useTheme();

  const { user, isGuest, logout, isAuthenticated } =
    useAuth();
  const offlineScope = isAuthenticated ? offlineScopeForUser(user) : "";
  const currentSearch = searchParams.toString();


  // Restore the last active hub only when a direct hub link did not request
  // a different workspace. IndexedDB survives tab closure and app restarts.
  useEffect(() => {
    let cancelled = false;
    sessionLoadedScopeRef.current = "";
    setSessionRestoreAttempted(false);

    if (!offlineScope) {
      setSessionRestoreAttempted(true);
      return () => { cancelled = true; };
    }

    readOfflineSession(offlineScope).then((savedSession) => {
      if (cancelled) return;
      const explicitHub = Boolean(initialDashboardKey || new URLSearchParams(currentSearch).get("hub"));
      if (!explicitHub && savedSession?.activeHub && DASHBOARDS.some((dashboard) => dashboard.key === savedSession.activeHub)) {
        setActiveView(savedSession.activeHub);
      }
      if (
        savedSession &&
        savedSession.pathname === window.location.pathname &&
        savedSession.search === window.location.search &&
        Number.isFinite(Number(savedSession.scrollY)) &&
        Number(savedSession.scrollY) > 0
      ) {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (!cancelled) window.scrollTo({ top: Number(savedSession.scrollY), behavior: "auto" });
          });
        });
      }
      sessionLoadedScopeRef.current = offlineScope;
      setSessionRestoreAttempted(true);
    }).catch(() => {
      if (!cancelled) {
        sessionLoadedScopeRef.current = offlineScope;
        setSessionRestoreAttempted(true);
      }
    });

    return () => { cancelled = true; };
  }, [offlineScope, initialDashboardKey, currentSearch]);

  // Save the location and active hub during use, on scroll, and when the
  // browser closes. Do not overwrite the saved session before it is restored.
  useEffect(() => {
    if (!offlineScope || !sessionRestoreAttempted || sessionLoadedScopeRef.current !== offlineScope) return undefined;

    let timer = null;
    const persist = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        saveOfflineSession(offlineScope, {
          activeHub: activeView,
          pathname: window.location.pathname,
          search: window.location.search,
          scrollY: window.scrollY,
        });
      }, 300);
    };
    const persistNow = () => {
      if (timer) window.clearTimeout(timer);
      saveOfflineSession(offlineScope, {
        activeHub: activeView,
        pathname: window.location.pathname,
        search: window.location.search,
        scrollY: window.scrollY,
      });
    };

    persistNow();
    window.addEventListener("scroll", persist, { passive: true });
    window.addEventListener("pagehide", persistNow);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener("scroll", persist);
      window.removeEventListener("pagehide", persistNow);
    };
  }, [offlineScope, activeView, currentSearch, sessionRestoreAttempted]);

  // Keep a small local activity trail so the reopened dashboard can explain
  // which workspace was last being used, even before the network is back.
  useEffect(() => {
    if (!offlineScope || !sessionRestoreAttempted || sessionLoadedScopeRef.current !== offlineScope) return;
    const dashboard = DASHBOARDS.find((item) => item.key === activeView);
    recordOfflineActivity(offlineScope, {
      kind: "hub_opened",
      title: (dashboard?.title || activeView) + " opened",
      detail: "Workspace position and recent local changes are saved on this device.",
    });
  }, [offlineScope, activeView, sessionRestoreAttempted]);

  /* =========================================================
     Sidebar Scroll Lock
  ========================================================= */

  useEffect(() => {
    if (!sidebarOpen) {
      document.body.style.overflow = "";
      return;
    }

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = "";
    };
  }, [sidebarOpen]);

  /* =========================================================
     Navigation
  ========================================================= */

  const handleNavigate = useCallback((view) => {
    if (!view) {
      return;
    }

    if (view === "ai") {
      try {
        if (localStorage.getItem("revelacode_ai_workspace_priority") === "true") {
          setActiveView("ai");
          setAIFullscreenOpen(true);
          setSidebarOpen(false);
          setMobileCategoryOpen(null);
          return;
        }
      } catch { /* Navigation remains available when browser storage is restricted. */ }
    }

    setActiveView(view);
    setSidebarOpen(false);
    setMobileCategoryOpen(null);
  }, []);

  useEffect(() => {
    const recordAIUsage = () => {
      try {
        const interactions = Number(localStorage.getItem("revelacode_ai_workspace_interactions") || 0) + 1;
        localStorage.setItem("revelacode_ai_workspace_interactions", String(interactions));
        if (interactions >= 8) localStorage.setItem("revelacode_ai_workspace_priority", "true");
      } catch { /* AI workspace remains accessible without usage preference storage. */ }
    };
    window.addEventListener("revelacode:ai-interaction", recordAIUsage);
    return () => window.removeEventListener("revelacode:ai-interaction", recordAIUsage);
  }, []);

  useEffect(() => {
    const openPremium = (event) => {
      setPremiumRequestedPlanCode(String(event?.detail?.planCode || ""));
      setShowPremiumPlans(true);
    };
    window.addEventListener("revelacode:premium-open", openPremium);
    return () => window.removeEventListener("revelacode:premium-open", openPremium);
  }, []);

  // Public pricing links can open the exact plan inside the authenticated app.
  // Remove the one-shot query parameters after reading them so closing the modal
  // or navigating between hubs does not reopen it unexpectedly.
  useEffect(() => {
    if (searchParams.get("premium") !== "1") return;
    setPremiumRequestedPlanCode(String(searchParams.get("plan") || ""));
    setShowPremiumPlans(true);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("premium");
    nextParams.delete("plan");
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (
      resumePremiumAfterLogin &&
      user &&
      String(user.role || "").toLowerCase() !== "guest" &&
      !showStartModal
    ) {
      setPremiumRequestedPlanCode(pendingPremiumPlanCode.current);
      setShowPremiumPlans(true);
      setResumePremiumAfterLogin(false);
      pendingPremiumPlanCode.current = "";
    }
  }, [resumePremiumAfterLogin, user, showStartModal]);

  /* =========================================================
     Start / Authentication Modal
  ========================================================= */

  useEffect(() => {
    // Guests have deliberately completed the entry flow and must be allowed
    // into public workspaces. Non-guest users need a verified JWT; no user
    // (or a cached identity without a valid session) must see the entry modal.
    setShowStartModal(!user || (!isGuest && !isAuthenticated));
  }, [user, isGuest, isAuthenticated]);

  const handleStartComplete = useCallback(() => {
    setShowStartModal(false);
  }, []);

  // Keep the floating AI utility out of the sign-in/onboarding layer.
  useEffect(() => {
    if (showStartModal || !user || activeView === "community") {
      setAIWidgetOpen(false);
      setAIWidgetMinimized(false);
    }
  }, [showStartModal, user, activeView]);

  /* =========================================================
     Direct Hub Links
  ========================================================= */

  useEffect(() => {
    const requestedHub = String(searchParams.get("hub") || "")
      .trim()
      .toLowerCase();

    if (!requestedHub) return;

    const requestedDashboard = DASHBOARDS.find(
      (dashboard) => dashboard.key === requestedHub
    );

    if (!requestedDashboard) return;

    if (
      isGuest &&
      (requestedDashboard.restricted ||
        ["accounts", "profile", "settings", "payments"].includes(requestedHub))
    ) {
      setActiveView("home");
      setSidebarOpen(false);
      return;
    }

    setActiveView(requestedHub);
    setSidebarOpen(false);
  }, [searchParams, isGuest]);

  /* =========================================================
     Verse URL Handling
  ========================================================= */

  useEffect(() => {
    const verse =
      searchParams.get("verse");

    if (!verse) {
      return;
    }

    setActiveView("bible");
    setSidebarOpen(false);
  }, [searchParams]);

  /* =========================================================
     Keyboard Shortcuts
  ========================================================= */

  useEffect(() => {
    const handler = (event) => {
      /*
       * Ctrl + K
       * Open / close RevelaAI fullscreen.
       */

      if (
        event.ctrlKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();

        setAIFullscreenOpen(
          (current) => !current
        );

        return;
      }

      /*
       * Escape
       * Close overlays.
       */

      if (event.key === "Escape") {
        setAIFullscreenOpen(false);
        setSidebarOpen(false);
      }
    };

    window.addEventListener(
      "keydown",
      handler
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handler
      );
    };
  }, []);

  /* =========================================================
     Active Dashboard
  ========================================================= */

  const activeDashboard =
    DASHBOARDS.find(
      (dashboard) =>
        dashboard.key === activeView
    ) ||
    DASHBOARDS.find(
      (dashboard) =>
        dashboard.key === defaultDashboard
    );

  const activeComponent =
    activeDashboard?.element;

  /* =========================================================
     AI Dashboard
  ========================================================= */

  const aiDashboardElement =
    DASHBOARDS.find(
      (dashboard) =>
        dashboard.key === "ai"
    )?.element;

  const activeHubKey = activeView;
  const activeHubTitle = activeDashboard?.title || "RevelaCode";
  const isAndroidApp =
    (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") ||
    import.meta.env.VITE_ANDROID_APP === "true";
  const isAndroidHome = isAndroidApp && activeView === "home";

  // Native Android owns scrolling inside the app shell, not the WebView body.
  // This prevents the page itself from stealing touch gestures from hub panes.
  useEffect(() => {
    if (!isAndroidApp) return undefined;
    const root = document.documentElement;
    root.dataset.revelacodeNativeApp = "true";
    return () => { delete root.dataset.revelacodeNativeApp; };
  }, [isAndroidApp]);
  const dashboardContentRef = useRef(null);
  const lastHomeBackAtRef = useRef(0);
  const [androidBackPrompt, setAndroidBackPrompt] = useState("");

  // Use the visual viewport height in Android WebView so the content pane
  // recalculates when the keyboard opens, closes, or the browser chrome moves.
  useEffect(() => {
    const updateAppViewportHeight = () => {
      const height = window.visualViewport?.height || window.innerHeight;
      if (Number.isFinite(height) && height > 0) {
        document.documentElement.style.setProperty(
          "--revelacode-app-viewport-height",
          Math.round(height) + "px"
        );
      }
    };

    updateAppViewportHeight();
    window.addEventListener("resize", updateAppViewportHeight);
    window.visualViewport?.addEventListener("resize", updateAppViewportHeight);
    window.visualViewport?.addEventListener("scroll", updateAppViewportHeight);
    return () => {
      window.removeEventListener("resize", updateAppViewportHeight);
      window.visualViewport?.removeEventListener("resize", updateAppViewportHeight);
      window.visualViewport?.removeEventListener("scroll", updateAppViewportHeight);
    };
  }, []);

  // Native Back is owned by the application shell. Hub-level Back listeners
  // are intentionally not registered, so the same behavior applies from every
  // nested Faith, Shamba, Community, Biashara and Elimu workspace.
  useEffect(() => {
    if (!isAndroidApp) return undefined;

    let active = true;
    let nativeListener = null;

    const handleAndroidBack = () => {
      if (document.querySelector("[data-demo-overlay-root]")) return;

      const focused = document.activeElement;
      if (focused && (["INPUT", "TEXTAREA", "SELECT"].includes(focused.tagName) || focused.isContentEditable)) {
        focused.blur?.();
        return;
      }

      if (sidebarOpen) {
        setSidebarOpen(false);
        return;
      }
      if (mobileCategoryOpen) {
        setMobileCategoryOpen(null);
        return;
      }
      if (showPremiumPlans) {
        setShowPremiumPlans(false);
        return;
      }
      if (aiWidgetOpen) {
        setAIWidgetOpen(false);
        setAIWidgetMinimized(false);
        return;
      }

      if (aiFullscreenOpen) {
        setAIFullscreenOpen(false);
        setActiveView("home");
      } else if (activeView !== "home") {
        setActiveView("home");
      } else {
        const now = Date.now();
        if (now - lastHomeBackAtRef.current < 2200) {
          CapacitorApp.exitApp().catch(() => {});
        } else {
          lastHomeBackAtRef.current = now;
          setAndroidBackPrompt("Press back again to exit");
          window.setTimeout(() => setAndroidBackPrompt(""), 1900);
        }
        return;
      }

      setAndroidBackPrompt("");
      setSidebarOpen(false);
      setMobileCategoryOpen(null);
      dashboardContentRef.current?.scrollTo({ top: 0, behavior: "auto" });

      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete("hub");
      nextParams.delete("verse");
      if (nextParams.toString() !== searchParams.toString()) {
        setSearchParams(nextParams, { replace: true });
      }
    };

    CapacitorApp.addListener("backButton", handleAndroidBack)
      .then((listener) => {
        if (!active) listener.remove();
        else nativeListener = listener;
      })
      .catch((error) => console.warn("[RevelaCode] Android Back listener could not start.", error));

    return () => {
      active = false;
      nativeListener?.remove?.();
    };
  }, [
    isAndroidApp,
    sidebarOpen,
    mobileCategoryOpen,
    showPremiumPlans,
    aiWidgetOpen,
    aiFullscreenOpen,
    activeView,
    searchParams,
    setSearchParams,
  ]);

  useEffect(() => {
    dashboardContentRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [activeView]);

  // Hub dashboards own their workspace headers. Keep the shell header
  // for Home and utility/section screens to avoid stacked header bars.
  const hubViewsWithOwnHeader = new Set([
    "ai",
    "faith",
    "education",
    "shamba",
    "biashara",
    "community",
    "payments",
    "humanizer",
  ]);
  const showShellHeader = !hubViewsWithOwnHeader.has(activeView);

  const openAIWidget = useCallback(() => {
    recordAIWorkspaceUse();
    setAIWidgetOpen(true);
    setAIWidgetMinimized(false);
  }, [recordAIWorkspaceUse]);

  const closeAIWidget = useCallback(() => {
    setAIWidgetOpen(false);
    setAIWidgetMinimized(false);
    try {
      window.localStorage.setItem("revelacode_ai_priority", "false");
      window.localStorage.setItem("revelacode_ai_open_count", "0");
    } catch { /* Ignore storage failure. */ }
  }, []);

  const maximizeAIWidget = useCallback(() => {
    setAIWidgetOpen(false);
    setAIWidgetMinimized(false);
    openAIWorkspace();
  }, [openAIWorkspace]);

  /* =========================================================
     Navigation Entries
  ========================================================= */

  const visibleDashboards =
    DASHBOARDS
      .filter(
        (dashboard) =>
          !dashboard.hidden
      )
      .filter((dashboard) => {
        /*
         * Guests should not see the accounts
         * dashboard in the main navigation.
         */

        // Keep identity, personal preferences, account security, and
        // payments out of an anonymous guest session.
        if (
          isGuest &&
          (dashboard.restricted ||
            ["accounts", "profile", "settings", "payments"].includes(dashboard.key))
        ) {
          return false;
        }

        return true;
      });

  const navigationGroupSpecs = [
    { key: "start", label: "Start", keys: ["home", "ai"] },
    { key: "writing", label: "Writing tools", keys: ["humanizer"] },
    { key: "learn", label: "Learn & Security", keys: ["faith", "education", "security-academy"] },
    { key: "grow", label: "Work & Grow", keys: ["biashara", "shamba"] },
    { key: "community", label: "Community & Services", keys: ["community", "payments"] },
    { key: "account", label: "Account & Settings", keys: ["profile", "settings", "accounts"] },
  ];

  const navigationGroups = navigationGroupSpecs
    .map((group) => ({
      ...group,
      dashboards: group.keys
        .map((key) => visibleDashboards.find((dashboard) => dashboard.key === key))
        .filter(Boolean),
    }))
    .filter((group) => group.dashboards.length > 0);

  const groupedDashboardKeys = new Set(navigationGroupSpecs.flatMap((group) => group.keys));
  const additionalDashboards = visibleDashboards.filter((dashboard) => !groupedDashboardKeys.has(dashboard.key));

/* =========================================================
BIASHARA INTERNAL SECTIONS
========================================================= */

const BIASHARA_SECTIONS = {
  OVERVIEW: "overview",
  PRODUCTS: "products",
  ORDERS: "orders",
  CUSTOMERS: "customers",
  SALES: "sales",
  ANALYTICS: "biashara-analytics",
  INTELLIGENCE: "biashara-intelligence",
  BUSINESS_PROFILE: "business-profile",
  NOTIFICATIONS: "notifications",
};

const BIASHARA_SECTION_KEYS = new Set(
  Object.values(BIASHARA_SECTIONS)
);

  /* =========================================================
     Render
  ========================================================= */

  return (
    <>
      {/* =====================================================
          START / AUTH MODAL
      ===================================================== */}

      <AnimatePresence>
        {showStartModal && (
          <StartModal
            onComplete={
              handleStartComplete
            }
          />
        )}
      </AnimatePresence>

      <PlansModal
        open={showPremiumPlans}
        initialPlanCode={premiumRequestedPlanCode}
        onClose={() => {
          setShowPremiumPlans(false);
          setPremiumRequestedPlanCode("");
        }}
        onRequireLogin={(planCode) => {
          pendingPremiumPlanCode.current = String(planCode || "");
          setShowPremiumPlans(false);
          setResumePremiumAfterLogin(true);
          setShowStartModal(true);
        }}
        onPlanActivated={(hub) => {
          setShowPremiumPlans(false);
          setPremiumRequestedPlanCode("");
          const destination = ({
            biashara: "biashara",
            shamba: "shamba",
            elimu: "education",
            smart_ai: "ai",
            faith: "faith",
            community: "community",
            marketplace: "community",
          })[String(hub || "").toLowerCase()] || "home";
          handleNavigate(destination);
        }}
      />

      {/* =====================================================
          FULLSCREEN AI
      ===================================================== */}

      <FullscreenAIAssistant
        open={aiFullscreenOpen}
        onClose={closeAIWorkspace}
        aiElement={
          aiDashboardElement
            ? React.cloneElement(aiDashboardElement, { activeHub: activeHubKey, initialHandoff: faithAIHandoff })
            : null
        }
      />

      {/* =====================================================
          APP SHELL
      ===================================================== */}

      <div
        className="relative flex min-h-0 min-w-0 h-[var(--revelacode-app-viewport-height,100dvh)] overflow-hidden bg-slate-50 transition-colors dark:bg-slate-950"
      >
        {/* ===================================================
            SIDEBAR
        =================================================== */}

        <AnimatePresence>
          {sidebarOpen && (
            <>
              {/* =================================================
                  MOBILE OVERLAY
              ================================================= */}

              <motion.button
                type="button"
                aria-label="Close navigation"
                className="
                  fixed
                  inset-0
                  z-[60]
                  cursor-default
                  bg-black/40
                  lg:hidden
                "
                initial={{
                  opacity: 0,
                }}
                animate={{
                  opacity: 1,
                }}
                exit={{
                  opacity: 0,
                }}
                transition={{
                  duration: 0.2,
                }}
                onClick={() =>
                  setSidebarOpen(false)
                }
              />

              {/* =================================================
                  DRAWER
              ================================================= */}

              <motion.aside
                initial={{
                  x: "-100%",
                }}
                animate={{
                  x: 0,
                }}
                exit={{
                  x: "-100%",
                }}
                transition={{
                  type: "spring",
                  stiffness: 320,
                  damping: 30,
                  mass: 0.8,
                }}
                className="
                  fixed
                  inset-y-0
                  left-0
                  z-[70]
                  flex
                  w-[min(18rem,88vw)]
                  flex-col
                  pt-[env(safe-area-inset-top)]
                  pb-[env(safe-area-inset-bottom)]
                  overflow-hidden
                  border-r
                  border-slate-200
                  bg-white
                  text-slate-900
                  shadow-2xl
                  dark:border-slate-800
                  dark:bg-slate-950
                  dark:text-white
                  lg:relative
                  lg:z-30
                "
              >
                {/* =================================================
                    DRAWER HEADER
                ================================================= */}

                <div
                  className="
                    flex
                    h-16
                    shrink-0
                    items-center
                    justify-between
                    border-b
                    border-slate-200
                    px-4
                    dark:border-slate-800
                  "
                >
                  <div
                    className="
                      flex
                      min-w-0
                      items-center
                      gap-3
                    "
                  >
                    <div
                      className="
                        flex
                        h-10
                        w-10
                        shrink-0
                        items-center
                        justify-center
                        rounded-xl
                        bg-gradient-to-br
                        from-indigo-600
                        via-purple-600
                        to-pink-600
                        text-sm
                        font-black
                        text-white
                        shadow-lg
                      "
                    >
                      R
                    </div>

                    <div className="min-w-0">
                      <p
                        className="
                          truncate
                          text-sm
                          font-bold
                        "
                      >
                        RevelaCode
                      </p>

                      <p
                        className="
                          truncate
                          text-[11px]
                          text-slate-500
                          dark:text-slate-400
                        "
                      >
                        AI-Powered Technology Ecosystem
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSidebarOpen(false)
                    }
                    className="
                      rounded-xl
                      p-2
                      text-slate-500
                      transition
                      hover:bg-slate-100
                      hover:text-slate-900
                      dark:text-slate-400
                      dark:hover:bg-slate-800
                      dark:hover:text-white
                      lg:hidden
                    "
                    aria-label="Close sidebar"
                  >
                    <X size={19} />
                  </button>
                </div>

                {/* =================================================
                    NAVIGATION
                ================================================= */}

                <nav
                  className="
                    flex-1
                    overflow-y-auto
                    overscroll-contain
                    px-3
                    py-4
                  "
                >
                  <div className="mb-3 px-2">
                    <p
                      className="
                        text-[10px]
                        font-bold
                        uppercase
                        tracking-[0.16em]
                        text-slate-400
                      "
                    >
                      Workspace
                    </p>
                  </div>

                  <div className="space-y-3">
                    {navigationGroups.map((group) => (
                      <section key={group.key} className="space-y-1.5">
                        <p className="px-2 text-[9px] font-extrabold uppercase tracking-[0.15em] text-slate-400">
                          {group.label}
                        </p>
                        <div className="space-y-0.5">
                          {group.dashboards.map(({ key, label, icon: Icon, color }) => {
                            const active = activeView === key;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => handleNavigate(key)}
                                aria-current={active ? "page" : undefined}
                                className={`group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-semibold transition-colors sm:gap-3 sm:px-3 sm:py-2.5 sm:text-sm ${
                                  active
                                    ? "bg-slate-100 text-slate-950 shadow-sm dark:bg-slate-900 dark:text-white"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-900/70 dark:hover:text-white"
                                }`}
                              >
                                {active ? (
                                  <span className={`absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b ${color || "from-indigo-500 to-purple-500"}`} />
                                ) : null}
                                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition sm:h-9 sm:w-9 ${
                                  active
                                    ? `bg-gradient-to-br ${color || "from-indigo-500 to-purple-500"} text-white shadow-sm`
                                    : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:group-hover:bg-slate-800"
                                }`}>
                                  {Icon ? <Icon size={16} /> : <span className="text-xs">•</span>}
                                </span>
                                <span className="min-w-0 flex-1 truncate">{label}</span>
                                {active ? <span className="text-[10px] text-slate-400" aria-hidden="true">●</span> : null}
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                    {additionalDashboards.length ? (
                      <section className="space-y-1.5">
                        <p className="px-2 text-[9px] font-extrabold uppercase tracking-[0.15em] text-slate-400">More</p>
                        <div className="space-y-0.5">
                          {additionalDashboards.map(({ key, label, icon: Icon }) => (
                            <button key={key} type="button" onClick={() => handleNavigate(key)} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-semibold text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-900/70">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-900 dark:text-slate-400">{Icon ? <Icon size={16} /> : null}</span>
                              <span className="truncate">{label}</span>
                            </button>
                          ))}
                        </div>
                      </section>
                    ) : null}
                  </div>
                </nav>

                {/* =================================================
                    SIDEBAR FOOTER
                ================================================= */}

                <div
                  className="
                    shrink-0
                    border-t
                    border-slate-200
                    p-3
                    dark:border-slate-800
                  "
                >
                  {/* User */}

                  <div
                    className="
                      mb-3
                      rounded-xl
                      bg-slate-50
                      p-3
                      dark:bg-slate-900
                    "
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="
                          flex
                          h-9
                          w-9
                          shrink-0
                          items-center
                          justify-center
                          rounded-full
                          overflow-hidden
                          bg-gradient-to-br
                          from-slate-700
                          to-slate-900
                          text-xs
                          font-bold
                          text-white
                          dark:from-slate-200
                          dark:to-white
                          dark:text-slate-900
                        "
                      >
                        {user?.avatar_url || user?.avatarUrl || user?.avatar || user?.profile_image || user?.profileImage || user?.profile_picture || user?.profilePicture || user?.profile_picture_url || user?.profilePictureUrl || user?.photo_url || user?.photoUrl || user?.picture || user?.profile?.avatar_url || user?.profile?.avatar || user?.profile?.profile_image ? (
                          <img src={user?.avatar_url || user?.avatarUrl || user?.avatar || user?.profile_image || user?.profileImage || user?.profile_picture || user?.profilePicture || user?.profile_picture_url || user?.profilePictureUrl || user?.photo_url || user?.photoUrl || user?.picture || user?.profile?.avatar_url || user?.profile?.avatar || user?.profile?.profile_image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          (user?.fullName || user?.full_name || user?.name || user?.display_name || user?.contact || "G").charAt(0).toUpperCase()
                        )}
                      </div>

                      <div className="min-w-0">
                        <p
                          className="
                            truncate
                            text-[11px]
                            text-slate-500
                            dark:text-slate-400
                          "
                        >
                          {isGuest
                            ? "Guest Session"
                            : user?.role ||
                              "Account"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Footer Actions */}

                  <div className="grid grid-cols-2 gap-2">
                    {/* Theme */}

                    <button
                      type="button"
                      onClick={() => {
                        const nextTheme = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
                        setTheme(nextTheme);
                      }}
                      className="
                        flex
                        items-center
                        justify-center
                        gap-2
                        rounded-xl
                        border
                        border-slate-200
                        px-3
                        py-2.5
                        text-xs
                        font-semibold
                        text-slate-700
                        transition
                        hover:bg-slate-100
                        dark:border-slate-800
                        dark:text-slate-300
                        dark:hover:bg-slate-900
                      "
                      aria-label="Toggle theme"
                    >
                      {theme === "system" ? (
                        <>
                          {resolvedTheme === "dark" ? <Moon size={15} /> : <Sun size={15} />}
                          System
                        </>
                      ) : theme === "dark" ? (
                        <>
                          <Moon size={15} />
                          Dark
                        </>
                      ) : (
                        <>
                          <Sun size={15} />
                          Light
                        </>
                      )}
                    </button>

                    {/* Logout */}

                    <button
                      type="button"
                      onClick={logout}
                      className="
                        flex
                        items-center
                        justify-center
                        gap-2
                        rounded-xl
                        border
                        border-red-200
                        px-3
                        py-2.5
                        text-xs
                        font-semibold
                        text-red-600
                        transition
                        hover:bg-red-50
                        dark:border-red-900/50
                        dark:text-red-400
                        dark:hover:bg-red-950/30
                      "
                    >
                      <LogOut size={15} />
                      Logout
                    </button>
                  </div>
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* ===================================================
            MAIN AREA
        =================================================== */}

        <main
          className="
            relative
            flex
            min-h-0
            min-w-0
            h-full
            flex-1
            flex-col
            overflow-hidden
          "
        >
          {/* =================================================
              HEADER
          ================================================= */}

          {showShellHeader && (
          <header
            data-dashboard={activeView}
            className="
              sticky
              top-0
              z-40
              shrink-0
              border-b
              border-slate-200
              bg-white
              dark:border-slate-800
              dark:bg-slate-950
            "
          >
            <div
              className="rc-home-shell-header-inner relative
                flex
                min-h-16
                items-center
                justify-between
                gap-3
                px-3
                sm:px-4
                lg:px-6
              "
            >
              {/* LEFT */}

              <div
                className="
                  flex
                  min-w-0
                  items-center
                  gap-2
                "
              >
                {/* Sidebar Button */}

                <button
                  type="button"
                  onClick={() =>
                    setSidebarOpen(
                      (open) => !open
                    )
                  }
                  className="
                    flex
                    h-11
                    w-11
                    shrink-0
                    items-center
                    justify-center
                    rounded-xl
                    border
                    border-slate-200
                    bg-white
                    text-slate-700
                    shadow-sm
                    transition-all
                    duration-200
                    hover:bg-slate-50
                    hover:shadow-md
                    active:scale-95
                    focus:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-blue-500
                    dark:border-slate-800
                    dark:bg-slate-900
                    dark:text-slate-200
                    dark:hover:bg-slate-800
                  "
                  aria-label={
                    sidebarOpen
                      ? "Close menu"
                      : "Open menu"
                  }
                  title={
                    sidebarOpen
                      ? "Close sidebar"
                      : "Open sidebar"
                  }
                >
                  {sidebarOpen ? (
                    <X size={20} />
                  ) : (
                    <Menu size={20} />
                  )}
                </button>

                <img
                  src="/Logo.png"
                  alt="RevelaCode"
                  className="h-8 w-8 shrink-0 rounded-lg object-contain"
                />

                {/* Dashboard Title */}

                <div className="rc-home-shell-title min-w-0">
                  <h2
                    className="
                      truncate
                      text-sm
                      font-bold
                      text-slate-900
                      dark:text-white
                      sm:text-base
                      lg:text-lg
                    "
                  >
                    {activeView === "home" ? "REVELACODE" : activeDashboard?.title || "RevelaCode"}
                  </h2>
                </div>
              </div>

              {activeView === "home" ? <span className="rc-home-wordmark" aria-label="RevelaCode"><img src="/Logo.png" alt="" />REVELACODE</span> : null}

              {/* RIGHT */}

              <div
                className="
                  flex
                  shrink-0
                  items-center
                  gap-1.5
                  sm:gap-2
                "
              >
                {/* Notifications */}

                <Notifications onNavigate={handleNavigate} />

                {/* Avatar */}

                <div
                  className="rc-home-avatar-frame
                    flex
                    h-10
                    items-center
                    justify-center
                    rounded-xl
                    border
                    border-slate-200
                    bg-white
                    px-1
                    shadow-sm
                    dark:border-slate-800
                    dark:bg-slate-900
                  "
                >
                  <AvatarMenu user={user} />
                </div>

                {/* Guest Login */}

                {isGuest && (
                  <button
                    type="button"
                    onClick={() =>
                      setShowStartModal(true)
                    }
                    className="
                        inline-flex
                        rounded-xl
                        bg-indigo-600
                      px-3
                      py-2
                      text-xs
                      font-bold
                      text-white
                      transition
                      hover:bg-indigo-700
                      sm:inline-flex
                    "
                  >
                    Login
                  </button>
                )}
              </div>
            </div>
          </header>
          )}

          {!showShellHeader && !sidebarOpen && (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open workspace navigation"
              title="Open workspace navigation"
              className="fixed bottom-6 left-4 z-[90] hidden h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-slate-700 shadow-lg backdrop-blur transition hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800 lg:inline-flex"
            >
              <Menu size={19} />
            </button>
          )}

          <NetworkStatusBanner />

          {/* =================================================
              DASHBOARD CONTENT
          ================================================= */}

          <section
            ref={dashboardContentRef}
            data-app-scroll-root="true"
            id="revelacode-dashboard-content"
            className={activeView === "faith"
              ? "faith-dashboard-host min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain bg-transparent p-0 dark:bg-transparent"
              : (activeView === "home" ? "rc-home-dashboard-content " : "") + (isAndroidApp
                ? isAndroidHome
                  ? "min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain bg-slate-100 px-2 pt-2 pb-[calc(5.5rem+env(safe-area-inset-bottom))] dark:bg-slate-950"
                  : "min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain bg-slate-100 px-3 pt-3 pb-24 dark:bg-slate-950"
                : "min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain bg-slate-100 px-3 pt-3 pb-24 dark:bg-slate-950 sm:px-4 sm:py-4 lg:px-6 lg:py-6 lg:pb-6")}
            style={{ height: 0, minHeight: 0, ...(isAndroidApp ? { WebkitOverflowScrolling: "touch", touchAction: "pan-y", overscrollBehaviorY: "contain" } : {}) }}
          >
            <ConnectionStatusBanner />
            <SDAQuarterlyBackgroundSync />

            {isGuest && !isAndroidHome && activeView !== "home" && activeView !== "faith" && (
              <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-bold">You’re exploring RevelaCode as a guest</p>
                  <p className="mt-1 text-xs leading-5 text-emerald-800 dark:text-emerald-200">Browse the platform hubs and public features. Sign in or create an account when you need personal account tools or work saved to your account.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStartModal(true)}
                  className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                >
                  Sign in / Create account
                </button>
              </div>
            )}
            <Suspense fallback={<Loading />}>
              <ErrorBoundary>
                {activeComponent ? (
                  React.cloneElement(
                    activeComponent,
                    {
                      user,
                      isGuest,
                      onNavigate:
                        handleNavigate,
                      onOpenAI: openAIWorkspace,
                      onRequestSignIn: () =>
                        setShowStartModal(true),
                    }
                  )
                ) : (
                  <div
                    className="
                      rounded-2xl
                      border
                      border-gray-200
                      bg-white
                      p-6
                      shadow-sm
                      dark:border-gray-800
                      dark:bg-gray-900
                    "
                  >
                    <h3
                      className="
                        font-bold
                        text-gray-900
                        dark:text-white
                      "
                    >
                      Dashboard unavailable
                    </h3>

                    <p
                      className="
                        mt-2
                        text-sm
                        text-gray-600
                        dark:text-gray-300
                      "
                    >
                      The selected dashboard
                      could not be loaded.
                    </p>
                  </div>
                )}
              </ErrorBoundary>
            </Suspense>
            {activeView === "home" && (
              <SystemHomeNotifications onNavigate={handleNavigate} />
            )}
          </section>

          {/* Compact Android navigation: related hubs are grouped behind Learn and Grow. */}
          {!sidebarOpen && !HUBS_WITH_OWN_MOBILE_NAV.has(activeView) && (
            <>
              {mobileCategoryOpen ? (
                <section
                  aria-label={mobileCategoryOpen === "learn" ? "Learning and faith hubs" : "Business and agriculture hubs"}
                  className="fixed left-2 right-2 z-[85] mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl shadow-slate-950/15 dark:border-slate-700 dark:bg-slate-900"
                  style={{ bottom: "calc(4.25rem + env(safe-area-inset-bottom))" }}
                >
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xs font-black text-slate-900 dark:text-white">
                        {mobileCategoryOpen === "learn" ? "Learn & Faith" : "Work & Grow"}
                      </h2>
                      <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                        {mobileCategoryOpen === "learn" ? "Choose your learning space" : "Choose a livelihood space"}
                      </p>
                    </div>
                    <button type="button" onClick={() => setMobileCategoryOpen(null)} aria-label="Close hub categories" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <X size={16} />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(mobileCategoryOpen === "learn"
                      ? [
                          { key: "faith", label: "Faith & Scripture", Icon: BookOpen, detail: "Bible study and faith" },
                          { key: "education", label: "Elimu", Icon: GraduationCap, detail: "Schools and learning" },
                          { key: "security-academy", label: "Security Academy", Icon: ShieldCheck, detail: "Reverse engineering and defense" },
                        ]
                      : [
                          { key: "biashara", label: "Biashara", Icon: ShoppingCart, detail: "Sales and business" },
                          { key: "shamba", label: "Shamba", Icon: Leaf, detail: "Farms and crops" },
                        ]
                    ).map(({ key, label, Icon, detail }) => {
                      const active = activeView === key;
                      return (
                        <button key={key} type="button" onClick={() => handleNavigate(key)} aria-current={active ? "page" : undefined} className={`flex min-w-0 items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                          active
                            ? "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        }`}>
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"><Icon size={18} /></span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-extrabold">{label}</span>
                            <span className="mt-0.5 block truncate text-[10px] text-slate-500 dark:text-slate-400">{detail}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {androidBackPrompt && (
                <div role="status" className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-[120] -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xl">
                  {androidBackPrompt}
                </div>
              )}
              <nav
                data-dashboard={activeView}
                aria-label="Main workspace navigation"
                className="fixed inset-x-0 bottom-0 z-[80] border-t border-slate-200/90 bg-white/95 px-2 pt-1.5 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95 lg:hidden"
              >
                {activeView === "home" ? (
                  <div className="rc-home-2027-bottom-nav mx-auto grid max-w-xl grid-cols-5 gap-1">
                    <button type="button" onClick={() => handleNavigate("home")} aria-current="page" className="rc-home-nav-item is-active">
                      <Home size={21} /><span>Home</span>
                    </button>
                    <button type="button" onClick={() => { setMobileCategoryOpen(null); setSidebarOpen(true); }} aria-label="Open all hubs" className="rc-home-nav-item">
                      <BookOpen size={21} /><span>Hubs</span>
                    </button>
                    <button type="button" onClick={() => { setMobileCategoryOpen(null); openAIWorkspace(); }} aria-label="Open RevelaAI" className="rc-home-nav-item rc-home-nav-ai">
                      <span><Sparkles size={21} /></span><span>AI</span>
                    </button>
                    <button type="button" onClick={() => handleNavigate("payments")} className="rc-home-nav-item">
                      <WalletCards size={21} /><span>Wallet</span>
                    </button>
                    <button type="button" onClick={() => handleNavigate("profile")} className="rc-home-nav-item">
                      <UserCircle size={21} /><span>Profile</span>
                    </button>
                  </div>
                ) : (
                  <div className="mx-auto grid max-w-xl grid-cols-5 gap-1">
                    <button type="button" onClick={() => handleNavigate("home")} aria-current={activeView === "home" ? "page" : undefined} className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold transition active:scale-95 ${activeView === "home" ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300" : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"}`}>
                      <Home size={18} /><span>Home</span>
                    </button>
                    <button type="button" onClick={() => setMobileCategoryOpen((current) => current === "learn" ? null : "learn")} aria-expanded={mobileCategoryOpen === "learn"} aria-label="Open Learn and Faith hubs" className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold transition active:scale-95 ${["faith", "education"].includes(activeView) || mobileCategoryOpen === "learn" ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300" : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"}`}>
                      <BookOpen size={18} /><span>Learn</span>
                    </button>
                    <button type="button" onClick={() => setMobileCategoryOpen((current) => current === "grow" ? null : "grow")} aria-expanded={mobileCategoryOpen === "grow"} aria-label="Open Work and Grow hubs" className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold transition active:scale-95 ${["biashara", "shamba"].includes(activeView) || mobileCategoryOpen === "grow" ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300" : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"}`}>
                      <Leaf size={18} /><span>Work</span>
                    </button>
                    <button type="button" onClick={() => handleNavigate("community")} aria-current={activeView === "community" ? "page" : undefined} className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold transition active:scale-95 ${activeView === "community" ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300" : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"}`}>
                      <Users size={18} /><span>Community</span>
                    </button>
                    <button type="button" onClick={() => { setMobileCategoryOpen(null); setSidebarOpen(true); }} aria-label="Open all navigation options" className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold text-slate-500 transition active:scale-95 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900">
                      <Menu size={18} /><span>More</span>
                    </button>
                  </div>
                )}
              </nav>
            </>
          )}

          {/* Context-aware floating RevelaAI widget */}
          <AnimatePresence>
            {aiWidgetOpen && !showStartModal && Boolean(user) && activeView !== "community" && activeView !== "shamba" && (
              <motion.section
                key="revela-ai-floating-widget"
                initial={{ opacity: 0, y: 18, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                aria-label="RevelaAI floating assistant"
                className={[
                  "fixed right-3 z-[9997] flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl shadow-slate-950/20 dark:border-gray-700 dark:bg-gray-950 dark:shadow-black/40 sm:right-6",
                  aiWidgetMinimized
                    ? "bottom-[5.25rem] w-[min(20rem,calc(100vw-1.5rem))]"
                    : "bottom-[5.25rem] h-[min(42rem,calc(100dvh-7rem))] w-[min(27rem,calc(100vw-1.5rem))] sm:bottom-24 sm:h-[min(42rem,calc(100dvh-8rem))]",
                ].join(" ")}
              >
                <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 dark:border-gray-800 dark:bg-gray-900 sm:px-4">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      <RevelaAIIcon size={25} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-extrabold text-gray-950 dark:text-white">RevelaAI</h2>
                      <p className="flex min-w-0 items-center gap-1.5 truncate text-[10px] text-gray-500 dark:text-gray-400">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                        <span className="truncate">Workspace: {activeHubTitle}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => setAIWidgetMinimized((value) => !value)} className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white" title={aiWidgetMinimized ? "Restore assistant" : "Minimize assistant"} aria-label={aiWidgetMinimized ? "Restore assistant" : "Minimize assistant"}>
                      {aiWidgetMinimized ? <Maximize2 size={16} /> : <Minus size={16} />}
                    </button>
                    {!aiWidgetMinimized && (
                      <button type="button" onClick={maximizeAIWidget} className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white" title="Maximize assistant" aria-label="Maximize assistant">
                        <Maximize2 size={16} />
                      </button>
                    )}
                    <button type="button" onClick={closeAIWidget} className="rounded-lg p-2 text-gray-500 transition hover:bg-red-50 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-gray-400 dark:hover:bg-red-950/50 dark:hover:text-red-300" title="Close assistant" aria-label="Close assistant">
                      <X size={17} />
                    </button>
                  </div>
                </header>
                {!aiWidgetMinimized && (
                  <div className="min-h-0 flex-1 overflow-hidden bg-white dark:bg-gray-950">
                    <Suspense fallback={<Loading />}>
                      <ErrorBoundary>
                        {aiDashboardElement
                          ? React.cloneElement(aiDashboardElement, { activeHub: activeHubKey, compactMode: true })
                          : <div className="p-5 text-sm text-gray-600 dark:text-gray-300">RevelaAI is unavailable right now.</div>}
                      </ErrorBoundary>
                    </Suspense>
                  </div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {!showStartModal && user && activeView !== "community" && activeView !== "shamba" && (
          <button
            type="button"
            onClick={openAIWidget}
            className="fixed bottom-20 right-3 z-[9996] flex h-14 w-14 items-center justify-center rounded-2xl border border-gray-200 bg-white shadow-xl shadow-slate-950/15 transition hover:-translate-y-1 hover:shadow-2xl active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:border-gray-700 dark:bg-gray-900 dark:focus-visible:ring-offset-gray-950 sm:bottom-20 sm:right-6 lg:bottom-6"
            title={"RevelaAI Assistant — " + activeHubTitle + " (Ctrl + K)"}
            aria-label={"Open RevelaAI Assistant for " + activeHubTitle}
          >
            <RevelaAIIcon size={34} />
            <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-gray-900" />
          </button>
          )}
        </main>
      </div>
    </>
  );
}


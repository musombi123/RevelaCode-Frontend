import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowRight, ArrowUpRight, Bell, BookOpen, Box, Building2,
  CalendarDays, CheckCircle2, ChevronRight, ChevronDown, Clock3, Globe, Headphones,
  Package, RefreshCw, Search, Settings, ShieldCheck, ShoppingCart,
  Sparkles, Users, WalletCards, Zap, UserPlus, Receipt, TrendingUp, Banknote, MapPin, Gem, Plus, BarChart3, BadgeCheck, Smartphone,
} from "lucide-react";
import { useJumuiyaApi } from "@/services/jumuiyaApi.jsx";
import { getBiasharaTemplate } from "./businessTemplateRegistry.js";
import { useTheme } from "@/components/hooks/useTheme.jsx";
import { useAuth } from "@/context/AuthContext.jsx";
import "./biashara-overview.css";

const ROUTE_META = {
  overview: { label: "Business Overview", detail: "Live business performance", icon: Activity, tone: "blue" },
  sales: { label: "Sales & Orders", detail: "Record and review sales", icon: ShoppingCart, tone: "blue" },
  orders: { label: "Orders", detail: "Manage order fulfilment", icon: ClipboardListIcon, tone: "blue" },
  products: { label: "Stock & Inventory", detail: "Products and stock levels", icon: Box, tone: "green" },
  finance: { label: "Finance", detail: "Invoices and allocations", icon: WalletCards, tone: "gold" },
  team: { label: "Team & HR", detail: "People and access", icon: Users, tone: "purple" },
  hr: { label: "Team & HR", detail: "Staff and attendance", icon: Users, tone: "purple" },
  website: { label: "Website", detail: "Manage your storefront", icon: Globe, tone: "blue" },
  automations: { label: "Automations", detail: "Workflow rule setup", icon: Zap, tone: "gold" },
  sync: { label: "Sync Centre", detail: "Review sync requests", icon: RefreshCw, tone: "green" },
  "biashara-analytics": { label: "Insights", detail: "Business performance", icon: Activity, tone: "purple" },
  "biashara-intelligence": { label: "Intelligence", detail: "Forecasts from recorded data", icon: Sparkles, tone: "purple" },
  factory: { label: "Production & Factory", detail: "Production and quality", icon: Package, tone: "green" },
  services: { label: "Services", detail: "Services and pricing", icon: Building2, tone: "gold" },
  customers: { label: "Customers", detail: "Customer records", icon: Users, tone: "blue" },
};

function unwrapRows(response, key) {
  if (Array.isArray(response)) return response;
  const value = response?.data?.data ?? response?.data ?? response?.result ?? response;
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.[key])) return value[key];
  if (Array.isArray(value?.items)) return value.items;
  return [];
}

function metricValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}

function money(value, currency) {
  if (value === null || value === undefined) return "—";
  try {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: String(currency || "KES").toUpperCase(),
      maximumFractionDigits: 0,
    }).format(Number(value));
  } catch {
    return String(currency || "KES").toUpperCase() + " " + Number(value).toLocaleString("en-KE");
  }
}

function number(value) {
  return value === null || value === undefined ? "—" : new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(Number(value));
}

function relativeTime(value) {
  if (!value) return "Time unavailable";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Time unavailable";
  const delta = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(delta / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes + " min ago";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + " hr ago";
  const days = Math.floor(hours / 24);
  return days + " day" + (days === 1 ? "" : "s") + " ago";
}

function dateTime(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function idOf(item) {
  return String(item?.id || item?._id || item?.order_id || item?.sale_id || item?.reference || "");
}

function activityRows(sales, orders) {
  const fromSales = sales.map((item, index) => ({
    id: "sale:" + (idOf(item) || index),
    title: "Sale recorded",
    detail: item.reference || item.sale_number || item.sale_id || "Recorded sale",
    value: item.amount ?? item.total ?? item.total_amount ?? null,
    time: item.created_at || item.createdAt || item.sold_at || item.sale_date,
    type: "sale",
  }));
  const fromOrders = orders.map((item, index) => ({
    id: "order:" + (idOf(item) || index),
    title: "Order " + String(item.status || "updated").replace(/_/g, " "),
    detail: item.order_number || item.reference || item.id || "Customer order",
    value: item.total_amount ?? item.total ?? null,
    time: item.created_at || item.createdAt || item.updated_at,
    type: "order",
  }));
  return [...fromSales, ...fromOrders]
    .filter((item) => item.time)
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 5);
}

// Avoid inventing a menu component for the route registry's order shortcut.
function ClipboardListIcon(props) {
  return <ShoppingCart {...props} />;
}

export default function BiasharaIntelligenceDashboard({
  business,
  dashboard,
  currency = "KES",
  loadingDashboard = false,
  dashboardError = "",
  lastUpdated,
  onRefresh,
  onNavigate,
}) {
  const api = useJumuiyaApi();
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();
  const [homeSetup, setHomeSetup] = useState({ products: null, staff: null, customers: null, mpesa: null, loading: true });
  const [moneyPeriod, setMoneyPeriod] = useState("today");
  const [showQuickActions, setShowQuickActions] = useState(false);
  const businessId = String(business?.id || business?._id || "");
  const [inventoryProducts, setInventoryProducts] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  useEffect(() => {
    let active = true;
    if (!business?.id && !business?._id) return undefined;
    const businessId = String(business.id || business._id);
    const totalOf = (response, keys) => {
      const value = response?.data?.data ?? response?.data ?? response?.result ?? response;
      if (Array.isArray(value)) return value.length;
      for (const key of keys) {
        if (Array.isArray(value?.[key])) return Number(value.total ?? value.count ?? value[key].length);
      }
      const total = value?.total ?? value?.count ?? value?.total_count ?? value?.pagination?.total;
      return Number.isFinite(Number(total)) ? Number(total) : null;
    };
    Promise.allSettled([
      api.getBiasharaProducts({ limit: 1 }),
      api.getBiasharaTeam(businessId),
      api.getBiasharaCustomers({ limit: 1 }),
      api.getBiasharaIntegrationsStatus(businessId),
    ]).then((results) => {
      if (!active) return;
      const integrationRoot = results[3].status === "fulfilled"
        ? (results[3].value?.data?.data ?? results[3].value?.data ?? results[3].value?.result ?? results[3].value)
        : null;
      const integrations = integrationRoot ? [
        integrationRoot.mpesa, integrationRoot.m_pesa, integrationRoot.till,
        integrationRoot.payments?.mpesa,
        ...(Array.isArray(integrationRoot.integrations) ? integrationRoot.integrations : []),
        ...(Array.isArray(integrationRoot.items) ? integrationRoot.items : []),
      ].filter(Boolean) : [];
      const mpesa = integrations.find((item) => /mpesa|m-pesa|daraja|till/i.test(String(item.name || item.provider || item.key || item.type || ""))) || integrationRoot?.mpesa || integrationRoot?.m_pesa || integrationRoot?.till || null;
      const mpesaReady = Boolean(mpesa && (
        mpesa.ready === true || mpesa.active === true || mpesa.enabled === true ||
        ["active", "connected", "verified", "configured", "ready"].includes(String(mpesa.status || "").toLowerCase())
      ));
      setHomeSetup({
        products: results[0].status === "fulfilled" ? totalOf(results[0].value, ["products", "items", "rows"]) : null,
        staff: results[1].status === "fulfilled" ? totalOf(results[1].value, ["members", "team", "employees", "items"]) : null,
        customers: results[2].status === "fulfilled" ? totalOf(results[2].value, ["customers", "items", "rows"]) : null,
        mpesa: results[3].status === "fulfilled" ? mpesaReady : null,
        loading: false,
      });
    });
    return () => { active = false; };
  }, [api, business?.id, business?._id]);

  useEffect(() => {
    let active = true;
    if (!businessId) { setInventoryProducts([]); setInventoryLoading(false); return undefined; }
    setInventoryLoading(true);
    api.getBiasharaProducts({ limit: 100 }).then((response) => {
      if (!active) return;
      setInventoryProducts(unwrapRows(response, "products"));
    }).catch(() => {
      if (active) setInventoryProducts([]);
    }).finally(() => {
      if (active) setInventoryLoading(false);
    });
    return () => { active = false; };
  }, [api, businessId]);

  const template = getBiasharaTemplate(business?.industry_template);
  const [search, setSearch] = useState("");
  const [automationRules, setAutomationRules] = useState([]);
  const [syncJobs, setSyncJobs] = useState([]);
  const [operationsLoading, setOperationsLoading] = useState(true);
  const [operationsErrors, setOperationsErrors] = useState({ automations: "", sync: "" });

  const loadOperationalStatus = useCallback(async () => {
    if (!businessId) return;
    setOperationsLoading(true);
    setOperationsErrors({ automations: "", sync: "" });
    const [automationResult, syncResult] = await Promise.allSettled([
      api.getBiasharaAutomationRules(businessId),
      api.getBiasharaSyncJobs(businessId),
    ]);
    if (automationResult.status === "fulfilled") {
      setAutomationRules(unwrapRows(automationResult.value, "rules"));
    } else {
      setAutomationRules([]);
      setOperationsErrors((old) => ({ ...old, automations: automationResult.reason?.message || "Automation rules are unavailable." }));
    }
    if (syncResult.status === "fulfilled") {
      setSyncJobs(unwrapRows(syncResult.value, "jobs"));
    } else {
      setSyncJobs([]);
      setOperationsErrors((old) => ({ ...old, sync: syncResult.reason?.message || "Sync history is unavailable." }));
    }
    setOperationsLoading(false);
  }, [api, businessId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!businessId) return;
      setOperationsLoading(true);
      setOperationsErrors({ automations: "", sync: "" });
      const [automationResult, syncResult] = await Promise.allSettled([
        api.getBiasharaAutomationRules(businessId),
        api.getBiasharaSyncJobs(businessId),
      ]);
      if (!active) return;
      if (automationResult.status === "fulfilled") setAutomationRules(unwrapRows(automationResult.value, "rules"));
      else {
        setAutomationRules([]);
        setOperationsErrors((old) => ({ ...old, automations: automationResult.reason?.message || "Automation rules are unavailable." }));
      }
      if (syncResult.status === "fulfilled") setSyncJobs(unwrapRows(syncResult.value, "jobs"));
      else {
        setSyncJobs([]);
        setOperationsErrors((old) => ({ ...old, sync: syncResult.reason?.message || "Sync history is unavailable." }));
      }
      setOperationsLoading(false);
    };
    load();
    return () => { active = false; };
  }, [api, businessId]);

  const metrics = dashboard?.metrics || dashboard?.overview || dashboard?.summary || dashboard?.data?.metrics || dashboard?.business_metrics || {};
  const totalSales = metricValue(metrics, ["sales_total", "total_sales", "sales", "sales_amount"]);
  const todayData = dashboard?.today || dashboard?.today_metrics || dashboard?.daily || dashboard?.daily_summary || {};
  const todaySales = metricValue(todayData, ["sales_total", "total_sales", "sales", "sales_amount", "revenue"]) ??
    metricValue(metrics, ["today_sales", "sales_today", "today_revenue"]);
  const todayProfit = metricValue(todayData, ["profit", "net_profit", "net_estimate"]) ??
    metricValue(metrics, ["today_profit", "profit_today"]);
  const todayExpenses = metricValue(todayData, ["expenses", "expenses_total", "total_expenses"]) ??
    metricValue(metrics, ["today_expenses", "expenses_today"]);
  const mpesaValue = metricValue(todayData?.mpesa || dashboard?.mpesa || {}, ["amount", "total", "balance"]) ??
    metricValue(metrics, ["mpesa_today", "mpesa_total", "mpesa_amount"]);
  const businessLocation = [business?.location || business?.address || business?.town, business?.county].filter(Boolean).join(" · ");
  const userName = user?.first_name || user?.firstName || user?.name?.split?.(" ")?.[0] || user?.full_name?.split?.(" ")?.[0] || user?.username || "there";
  const setupTasks = [
    { label: "Add Products", done: homeSetup.products !== null && homeSetup.products > 0, count: homeSetup.products, route: "products" },
    { label: "Add Staff", done: homeSetup.staff !== null && homeSetup.staff > 0, count: homeSetup.staff, route: "team", optional: ["micro", "small"].includes(String(business?.business_scale || business?.scale || "").toLowerCase()) },
    { label: "Set M-Pesa Till", done: homeSetup.mpesa === true, count: null, route: "integrations" },
    { label: "Add First Customer", done: homeSetup.customers !== null && homeSetup.customers > 0, count: homeSetup.customers, route: "customers" },
    { label: "Record First Sale", done: (Number(dashboard?.metrics?.sales_count ?? dashboard?.sales_count ?? 0) > 0) || (Array.isArray(dashboard?.recent_sales) && dashboard.recent_sales.length > 0) || (Array.isArray(dashboard?.recentSales) && dashboard.recentSales.length > 0), count: null, route: "sales" },
  ];
  const requiredSetupTasks = setupTasks.filter((item) => !item.optional);
  const completedSetupTasks = requiredSetupTasks.filter((item) => item.done).length;
  const setupCompletion = Math.round((completedSetupTasks / requiredSetupTasks.length) * 100);

  const totalRevenue = metricValue(metrics, ["revenue", "total_revenue", "revenue_total"]);
  const stockItems = metricValue(metrics, ["active_products", "active_product_count", "products", "total_products", "product_count"]);
  const teamMembers = metricValue(metrics, ["team_members", "team_member_count", "staff_count", "employees_count"]);
  const totalOrders = metricValue(metrics, ["orders", "total_orders", "order_count"]);
  const customers = metricValue(metrics, ["customers", "total_customers", "customer_count"]);
  const lowStock = metricValue(metrics, ["low_stock", "low_stock_count"]) ??
    (Array.isArray(dashboard?.low_stock_products) ? dashboard.low_stock_products.length : null);
  const recentSales = Array.isArray(dashboard?.recent_sales) ? dashboard.recent_sales :
    Array.isArray(dashboard?.recentSales) ? dashboard.recentSales : [];
  const recentOrders = Array.isArray(dashboard?.recent_orders) ? dashboard.recent_orders :
    Array.isArray(dashboard?.recentOrders) ? dashboard.recentOrders : [];
  const activity = useMemo(() => activityRows(recentSales, recentOrders), [recentSales, recentOrders]);
  const recentSalesRows = recentSales.slice(0, 3);
  const weeklySales = [
    dashboard?.weekly_sales, dashboard?.sales_trend, dashboard?.sales_by_day,
    dashboard?.daily_sales, dashboard?.data?.weekly_sales, dashboard?.data?.sales_trend,
  ].find(Array.isArray) || [];
  const weeklySalesRows = weeklySales.map((item) => ({
    label: item.label || item.day || item.date_label || item.date || "",
    value: metricValue(item, ["sales", "amount", "total", "revenue", "value"]),
  })).filter((item) => item.value !== null);
  const weeklySalesTotal = weeklySalesRows.length ? weeklySalesRows.reduce((sum, item) => sum + item.value, 0) : null;
  const debtSource = dashboard?.debt || dashboard?.receivables || dashboard?.outstanding || dashboard?.data?.debt || {};
  const debtOwed = metricValue(debtSource, ["total", "amount", "outstanding", "balance", "total_due"]) ??
    metricValue(metrics, ["debt_owed", "outstanding_debt", "receivables", "accounts_receivable"]);
  const debtCustomers = metricValue(debtSource, ["customers_count", "customer_count", "customers"]);
  const hasStockAlertData = Array.isArray(dashboard?.low_stock_products) || Array.isArray(dashboard?.lowStockProducts) || metricValue(metrics, ["low_stock", "low_stock_count"]) !== null || inventoryProducts.some((item) => metricValue(item, ["stock_quantity", "quantity_in_stock", "quantity", "stock", "available_quantity"]) !== null && metricValue(item, ["reorder_level", "reorder_point", "minimum_stock", "min_stock"]) !== null);
  const lowStockRows = (Array.isArray(dashboard?.low_stock_products) ? dashboard.low_stock_products :
    Array.isArray(dashboard?.lowStockProducts) ? dashboard.lowStockProducts :
    inventoryProducts.filter((item) => {
      const quantity = metricValue(item, ["stock_quantity", "quantity_in_stock", "quantity", "stock", "available_quantity"]);
      const threshold = metricValue(item, ["reorder_level", "reorder_point", "minimum_stock", "min_stock"]);
      return item.low_stock === true || item.is_low_stock === true || (quantity !== null && threshold !== null && quantity <= threshold);
    })).slice(0, 2);
  const topProductsRows = (Array.isArray(dashboard?.top_products) ? dashboard.top_products :
    Array.isArray(dashboard?.topProducts) ? dashboard.topProducts :
    Array.isArray(dashboard?.data?.top_products) ? dashboard.data.top_products :
    inventoryProducts.filter((item) => metricValue(item, ["units_sold", "quantity_sold", "sales_count", "sold_quantity"]) !== null)
      .sort((a, b) => (metricValue(b, ["revenue", "sales_total", "total_sold"]) ?? metricValue(b, ["units_sold", "quantity_sold", "sales_count", "sold_quantity"]) ?? 0) -
        (metricValue(a, ["revenue", "sales_total", "total_sold"]) ?? metricValue(a, ["units_sold", "quantity_sold", "sales_count", "sold_quantity"]) ?? 0))).slice(0, 3);
  const businessIsOpen = business?.is_open === true || String(business?.operating_status || "").toLowerCase() === "open";
  const todayChange = metricValue(todayData, ["sales_change_percent", "sales_growth_percent", "change_percent"]);
  const profitChange = metricValue(todayData, ["profit_change_percent", "profit_growth_percent"]);
  const ordersChange = metricValue(todayData, ["orders_change_percent", "order_growth_percent"]);
  const chartMax = weeklySalesRows.length ? Math.max(...weeklySalesRows.map((item) => item.value), 1) : 1;
  const chartPoints = weeklySalesRows.map((item, index) => ({
    ...item,
    x: weeklySalesRows.length === 1 ? 50 : 8 + (index * 92) / (weeklySalesRows.length - 1),
    y: 82 - (item.value / chartMax) * 68,
  }));
  const chartLine = chartPoints.map((point, index) => (index ? "L" : "M") + point.x + " " + point.y).join(" ");
  const chartArea = chartLine ? chartLine + " L 100 88 L 8 88 Z" : "";


  const activeSync = syncJobs.find((job) => ["running", "queued"].includes(String(job.status || "").toLowerCase()));
  const latestSync = syncJobs[0] || null;
  const succeededSync = syncJobs.find((job) => String(job.status || "").toLowerCase() === "succeeded");
  const failedSyncCount = syncJobs.filter((job) => String(job.status || "").toLowerCase() === "failed").length;
  const configurationOnlyCount = automationRules.filter((rule) =>
    rule.execution_mode === "configuration_only" || rule.enabled !== true
  ).length;
  const enabledRuleCount = automationRules.filter((rule) => rule.enabled === true && rule.execution_mode !== "configuration_only").length;
  const businessName = business?.name || business?.business_name || "Your business";
  const businessVerified = String(business?.verification_status || "").toLowerCase() === "verified" &&
    String(business?.status || "").toLowerCase() === "active";

  const quickRoutes = template.routes.filter((route) => ROUTE_META[route]);
  const filteredRoutes = quickRoutes.filter((route) => {
    const meta = ROUTE_META[route];
    return (meta.label + " " + meta.detail).toLowerCase().includes(search.trim().toLowerCase());
  });
  const featuredRoutes = filteredRoutes.slice(0, 10);

  const submitToolSearch = (event) => {
    event.preventDefault();
    const query = search.trim().toLowerCase();
    if (!query) return;
    const match = quickRoutes.find((route) => {
      const meta = ROUTE_META[route];
      return (meta.label + " " + meta.detail + " " + route).toLowerCase().includes(query);
    });
    if (match) onNavigate?.(match);
    else if (/sale|pos|order/.test(query)) onNavigate?.("sales");
    else if (/stock|product|inventor/.test(query)) onNavigate?.("products");
    else if (/customer|client/.test(query)) onNavigate?.("customers");
    else onNavigate?.("biashara-analytics");
  };

  return (
    <div className="biashara-overview">
      <div className="biashara-overview-inner">
        <form className="biashara-overview-search" role="search" onSubmit={submitToolSearch}>
          <Search size={19} aria-hidden="true" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search sales, products, customers..." aria-label="Search business companions" />
          <button type="button" onClick={() => onNavigate?.("notifications")} aria-label="Business alerts"><Bell size={20} /><span className="biashara-alert-dot" /></button>
          <button type="button" className="biashara-theme-display" aria-label={theme === "dark" ? "Switch to light appearance" : "Switch to dark appearance"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}><span>☼</span><span>☀</span></button>
        </form>

        <section className="biashara-overview-hero">
          <div className="biashara-hero-copy">
            <span className="biashara-hero-eyebrow">BIASHARA OPERATING SYSTEM</span>
            <h1>Grow Your Business<br />with <span>RevelaCode</span></h1>
            <p>Sales. Stock. Finance. Sync. Automate.</p>
            <button type="button" onClick={() => onNavigate?.(quickRoutes.includes("sales") ? "sales" : "products")}>Explore Your Tools <ArrowRight size={17} /></button>
          </div>
          <div className="biashara-hero-visual" aria-hidden="true">
            <div className="biashara-hero-visual-glass"><Building2 size={52} /><span>MY BUSINESS</span></div>
            <div className="biashara-hero-visual-storefront"><i /><i /><i /><b /><b /></div>
            <div className="biashara-hero-growth"><ArrowUpRight size={31} /><span>Growth starts with clarity</span></div>
          </div>
        </section>

        <form className="biashara-overview-mobile-search" role="search" onSubmit={(event) => { event.preventDefault(); onNavigate?.("products"); }}>
          <Search size={18} aria-hidden="true" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search or ask RevelaCode..." aria-label="Search business tools" />
          <button type="submit" aria-label="Search business tools"><ArrowRight size={20} /></button>
        </form>

        {dashboardError ? <div role="alert" className="biashara-overview-error">{dashboardError}</div> : null}

        <div className="biashara-mobile-home biashara-mobile-intelligence">
          <section className="biashara-intelligence-business">
            <div className="biashara-intelligence-business-copy">
              <span className="biashara-intelligence-active"><i/> {String(business?.status || "").toLowerCase() === "active" ? "Active Business" : businessVerified ? "Verified Business" : "Business Account"}</span>
              <button type="button" onClick={() => onNavigate?.("business-profile")}><strong>{businessName}</strong><ChevronRight size={19}/></button>
              <small><MapPin size={13}/> {businessLocation || "Location not added"}{business?.category || business?.business_type ? " · " + (business.category || business.business_type) : ""}</small>
              <span className="biashara-intelligence-hours">{businessIsOpen ? "Open" : business?.opening_time || business?.business_hours ? "Hours available" : "Business hours not set"}{business?.closing_time ? " · Closing " + business.closing_time : ""}</span>
            </div>
            <div className="biashara-intelligence-diamond" aria-hidden="true"><Gem size={76} strokeWidth={1.1}/></div>
          </section>

          <section className="biashara-intelligence-kpis" aria-label="Business performance">
            <article><span className="biashara-intelligence-kpi-icon sales"><Banknote size={20}/></span><small>Today Sales</small><strong>{loadingDashboard ? "…" : money(todaySales, currency)}</strong><em>{todayChange === null ? "Recorded today" : (todayChange >= 0 ? "↑ +" : "↓ ") + Math.abs(todayChange) + "% vs yesterday"}</em></article>
            <article><span className="biashara-intelligence-kpi-icon profit"><TrendingUp size={20}/></span><small>Profit</small><strong>{loadingDashboard ? "…" : money(todayProfit, currency)}</strong><em>{profitChange === null ? "Recorded profit" : (profitChange >= 0 ? "↑ +" : "↓ ") + Math.abs(profitChange) + "% vs yesterday"}</em></article>
            <article><span className="biashara-intelligence-kpi-icon orders"><Receipt size={20}/></span><small>Orders</small><strong>{loadingDashboard ? "…" : number(totalOrders)}</strong><em>{ordersChange === null ? "Recorded orders" : (ordersChange >= 0 ? "↑ +" : "↓ ") + Math.abs(ordersChange) + "% vs yesterday"}</em></article>
          </section>

          <section className="biashara-intelligence-chart">
            <div className="biashara-intelligence-section-head"><div><h2>Sales This Week</h2><small>{weeklySalesTotal === null ? "Weekly sales data unavailable" : money(weeklySalesTotal, currency) + " total"}</small></div><span>This Week <ChevronDown size={14}/></span></div>
            {chartPoints.length >= 2 ? <div className="biashara-intelligence-chart-plot">
              <div className="biashara-intelligence-ylabels"><span>{money(chartMax, currency)}</span><span>{money(chartMax / 2, currency)}</span><span>0</span></div>
              <svg viewBox="0 0 100 92" preserveAspectRatio="none" role="img" aria-label="Sales trend from recorded transactions">
                <defs><linearGradient id="biashara-sales-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#27c9ff" stopOpacity=".28"/><stop offset="100%" stopColor="#27c9ff" stopOpacity="0"/></linearGradient></defs>
                <path d={chartArea} fill="url(#biashara-sales-fill)"/><path d={chartLine} fill="none" stroke="#42cfff" strokeWidth="1.25" vectorEffect="non-scaling-stroke"/>
                {chartPoints.map((point,index)=><circle key={point.label + index} cx={point.x} cy={point.y} r="1.1" fill="#9be9ff" stroke="#1557b9" strokeWidth=".5" vectorEffect="non-scaling-stroke"/>)}
              </svg>
              <div className="biashara-intelligence-xlabels">{chartPoints.map((point,index)=><span key={point.label + index}>{point.label}</span>)}</div>
            </div> : <div className="biashara-intelligence-empty-chart">{weeklySalesRows.length ? "More sales records are needed to show a trend." : "A sales trend will appear when the dashboard provides daily totals."}</div>}
          </section>

          <section className="biashara-intelligence-alerts">
            <article className="biashara-intelligence-low-stock">
              <div className="biashara-intelligence-section-head"><h2><span>⚠</span> Low Stock Alerts</h2><button type="button" onClick={() => onNavigate?.("products")}>View All <ChevronRight size={14}/></button></div>
              {inventoryLoading ? <p className="biashara-intelligence-empty">Checking recorded stock levels…</p> : lowStockRows.length ? lowStockRows.map((item,index)=>{
                const qty=metricValue(item,["stock_quantity","quantity_in_stock","quantity","stock","available_quantity"]);
                return <div className="biashara-intelligence-stock-row" key={idOf(item)||item.name||index}><span className="biashara-intelligence-stock-icon"><Package size={19}/></span><span><strong>{item.name||item.product_name||"Unnamed product"}</strong><small>{qty===null?"Low stock":number(qty)+" remaining"}</small></span><button type="button" onClick={()=>onNavigate?.("products")}>Restock</button></div>;
              }) : <p className="biashara-intelligence-empty">{hasStockAlertData ? "No low-stock products reported." : "Stock alert data is not available yet."}</p>}
            </article>
            <article className="biashara-intelligence-debt">
              <span className="biashara-intelligence-debt-icon"><WalletCards size={22}/></span><small>Debt Owed</small><strong>{loadingDashboard?"…":money(debtOwed,currency)}</strong><p>{debtCustomers===null?"Outstanding customer balances": "From "+number(debtCustomers)+" customers"}</p><button type="button" onClick={()=>onNavigate?.("finance")}>View Customers <ChevronRight size={14}/></button></article>
          </section>

          <section className="biashara-intelligence-list">
            <div className="biashara-intelligence-section-head"><h2>Recent Sales</h2><button type="button" onClick={()=>onNavigate?.("sales")}>See All <ChevronRight size={14}/></button></div>
            {loadingDashboard ? <p className="biashara-intelligence-empty">Loading recorded sales…</p> : recentSalesRows.length ? recentSalesRows.map((sale,index)=>{
              const amount=metricValue(sale,["amount","total","total_amount","grand_total"]);
              const method=String(sale.payment_method||sale.payment_type||sale.method||"Sale").replace(/_/g," ");
              const ref=sale.reference||sale.sale_number||sale.sale_id||idOf(sale);
              const when=sale.created_at||sale.createdAt||sale.sold_at||sale.sale_date;
              return <div className="biashara-intelligence-sale-row" key={idOf(sale)||index}><span className={"biashara-intelligence-payment "+(/mpesa|m-pesa/i.test(method)?"mpesa":"cash")}>{/mpesa|m-pesa/i.test(method)?"M":"¤"}</span><span><strong>{method}</strong><small>{when?dateTime(when):"Transaction time unavailable"}{ref?" · #"+ref:""}</small></span><b>{amount===null?"—":"+"+money(amount,currency)}</b><em>{sale.status||"Recorded"}</em></div>;
            }) : <p className="biashara-intelligence-empty">Your recorded sales will appear here.</p>}
          </section>

          <section className="biashara-intelligence-list biashara-intelligence-products">
            <div className="biashara-intelligence-section-head"><h2>Top Products</h2><button type="button" onClick={()=>onNavigate?.("products")}>See All <ChevronRight size={14}/></button></div>
            {inventoryLoading ? <p className="biashara-intelligence-empty">Loading your product records…</p> : topProductsRows.length ? topProductsRows.map((product,index)=>{
              const sold=metricValue(product,["units_sold","quantity_sold","sales_count","sold_quantity"]);
              const revenue=metricValue(product,["revenue","sales_total","total_sold","total_revenue"]);
              return <div className="biashara-intelligence-product-row" key={idOf(product)||product.name||index}><span className="biashara-intelligence-product-image">{product.image_url||product.image? <img src={product.image_url||product.image} alt=""/>:<Package size={22}/>}</span><span><strong>{product.name||product.product_name||"Unnamed product"}</strong><small>{sold===null?"Sales volume unavailable":number(sold)+" sold"}</small></span><b>{revenue===null?"—":money(revenue,currency)}</b></div>;
            }) : <p className="biashara-intelligence-empty">Top products appear after product sales are recorded.</p>}
          </section>
          <nav className="biashara-intelligence-shortcuts" aria-label="Business shortcuts">
            <button type="button" onClick={()=>onNavigate?.("sales")}><Smartphone size={22}/><span>POS</span></button>
            <button type="button" onClick={()=>onNavigate?.("products")}><Package size={22}/><span>Stock</span></button>
            <button type="button" onClick={()=>onNavigate?.("customers")}><Users size={22}/><span>Customers</span></button>
            <button type="button" onClick={()=>onNavigate?.("finance")}><BarChart3 size={22}/><span>Finance</span></button>
          </nav>
        </div>

        <section className="biashara-overview-metrics" aria-label="Business metrics">
          <article className="biashara-metric biashara-metric-blue"><ShoppingCart size={31} /><div><span>Total Sales</span><strong>{loadingDashboard ? "…" : money(totalSales, currency)}</strong><small>{totalSales === null ? "No sales metric returned" : "From recorded business data"}</small></div></article>
          <article className="biashara-metric biashara-metric-green"><Box size={31} /><div><span>Stock Items</span><strong>{loadingDashboard ? "…" : number(stockItems)}</strong><small>{stockItems === null ? "No stock metric returned" : "Items in the business catalogue"}</small></div></article>
          <article className="biashara-metric biashara-metric-purple"><WalletCards size={31} /><div><span>Total Revenue</span><strong>{loadingDashboard ? "…" : money(totalRevenue, currency)}</strong><small>{totalRevenue === null ? "No revenue metric returned" : "Revenue reported by the dashboard API"}</small></div></article>
          <article className="biashara-metric biashara-metric-gold"><Users size={31} /><div><span>Team Members</span><strong>{loadingDashboard ? "…" : number(teamMembers)}</strong><small>{teamMembers === null ? "Team count not supplied" : "People in this business"}</small></div></article>
        </section>

        <section className="biashara-overview-primary-grid">
          <article className="biashara-profile-card">
            <div className="biashara-profile-title"><div><span>BUSINESS OVERVIEW</span><h2>{businessName}</h2></div><span className={businessVerified ? "biashara-verified" : "biashara-pending"}>{businessVerified ? "Verified" : "Verification " + (business?.verification_status || "pending")}</span><button type="button" onClick={() => onNavigate?.("business-profile")}>View Details <ArrowRight size={14} /></button></div>
            <div className="biashara-profile-content">
              <div className="biashara-profile-avatar"><Building2 size={41} /></div>
              <div className="biashara-profile-details">
                <strong>{businessName}</strong>
                <span>{business?.category || business?.business_type || "Business profile"}{business?.location || business?.county ? " · " + [business?.location || business?.address, business?.county].filter(Boolean).join(", ") : ""}</span>
                {business?.branch_name ? <small>Branch: {business.branch_name}</small> : null}
                {business?.email || business?.email_address ? <small>Email: {business.email || business.email_address}</small> : null}
                {business?.phone || business?.phone_number ? <small>Phone: {business.phone || business.phone_number}</small> : null}
                <small>Template: {template.label}</small>
              </div>
              <div className="biashara-profile-meta"><span>Currency</span><strong>{String(currency || "KES").toUpperCase()}</strong><span>Last dashboard refresh</span><strong>{lastUpdated ? dateTime(lastUpdated) : "Not refreshed yet"}</strong></div>
            </div>
          </article>

          <article className="biashara-sync-card">
            <div className="biashara-card-title"><div><span>OPERATIONS</span><h2>Sync Centre</h2></div><RefreshCw size={22} /></div>
            {operationsLoading ? <div className="biashara-sync-status"><span className="biashara-sync-indicator pending" />Checking sync history…</div> : operationsErrors.sync ? <div className="biashara-sync-status failed"><span className="biashara-sync-indicator failed" />{operationsErrors.sync}</div> : activeSync ? <><div className="biashara-sync-status"><span className="biashara-sync-indicator pending" />{String(activeSync.status).toUpperCase()}</div><strong>{String(activeSync.source || "Business data").replace(/_/g, " ")} · {number(activeSync.progress || 0)}% reported</strong><small>{activeSync.message || "Request is waiting for the configured synchronization worker."}</small></> : succeededSync ? <><div className="biashara-sync-status success"><span className="biashara-sync-indicator success" />Last successful sync</div><strong>{relativeTime(succeededSync.finished_at || succeededSync.updated_at || succeededSync.created_at)}</strong><small>{failedSyncCount ? number(failedSyncCount) + " failed request(s) need review." : "Latest recorded sync job is complete."}</small></> : <><div className="biashara-sync-status"><span className="biashara-sync-indicator idle" />No completed sync recorded</div><strong>{latestSync ? String(latestSync.status || "queued").toUpperCase() : "Ready for a request"}</strong><small>{latestSync?.message || "Biashara sync requests are tracked, but a processing worker is not currently configured."}</small></>}
            <button type="button" onClick={() => { onNavigate?.("sync"); }} className="biashara-sync-action"><RefreshCw size={16} /> Open Sync Centre</button>
          </article>
        </section>

        <section className="biashara-overview-companions-grid">
          <article className="biashara-companions-card">
            <div className="biashara-card-title"><div><span>WORKSPACE COMPANIONS</span><h2>Your Business Companions</h2><p>Quick access to tools for {template.label.toLowerCase()}.</p></div><button type="button" onClick={() => onNavigate?.("business-profile")}>Configure <ArrowRight size={14} /></button></div>
            <div className="biashara-companion-grid">
              {featuredRoutes.map((route) => {
                const item = ROUTE_META[route];
                const Icon = item.icon;
                return <button type="button" key={route} className={"biashara-companion-item tone-" + item.tone} onClick={() => onNavigate?.(route)}><Icon size={23} /><strong>{item.label}</strong><small>{item.detail}</small></button>;
              })}
            </div>
          </article>

          <article className="biashara-automation-card">
            <div className="biashara-automation-orb"><Zap size={34} /></div>
            <span>BIASHARA AUTOMATIONS</span>
            <h2>Automate &amp; Grow</h2>
            <p>{operationsLoading ? "Checking your saved workflow rules…" : operationsErrors.automations ? operationsErrors.automations : enabledRuleCount ? number(enabledRuleCount) + " enabled rule(s) are recorded." : automationRules.length ? number(configurationOnlyCount) + " saved rule(s) are configuration only; execution is not active." : "Create workflow rules for supported business events. Execution requires a configured worker."}</p>
            <button type="button" onClick={() => onNavigate?.("automations")}>Open Automations <ArrowRight size={16} /></button>
          </article>
        </section>

        <section className="biashara-overview-lower-grid">
          <article className="biashara-activity-card">
            <div className="biashara-card-title"><div><span>BUSINESS ACTIVITY</span><h2>Recent Activity</h2></div><button type="button" onClick={() => onNavigate?.("orders")}>View All <ArrowRight size={14} /></button></div>
            {loadingDashboard ? <div className="biashara-activity-empty">Loading recorded business activity…</div> : activity.length ? <div className="biashara-activity-list">{activity.map((item) => <div className="biashara-activity-row" key={item.id}><span className={"biashara-activity-icon " + item.type}>{item.type === "sale" ? <ShoppingCart size={19} /> : <Box size={19} />}</span><div><strong>{item.title}</strong><small>{item.detail}</small></div><time>{relativeTime(item.time)}</time>{item.value !== null ? <b>{money(item.value, currency)}</b> : null}</div>)}</div> : <div className="biashara-activity-empty"><Activity size={24} /><strong>No recent sales or orders</strong><span>Activity appears here after business transactions are recorded.</span><button type="button" onClick={() => onNavigate?.("sales")}>Record a sale</button></div>}
          </article>
          <article className="biashara-quote-card"><span>“</span><blockquote>Success in business comes from good planning, efficient tools and consistent execution.</blockquote><cite>— RevelaCode</cite><div className="biashara-quote-wave" /></article>
        </section>
        <div className="biashara-overview-footer"><span>{loadingDashboard ? "Refreshing business data…" : lastUpdated ? "Dashboard refreshed " + relativeTime(lastUpdated) : "Business metrics are provided by your live dashboard API."}</span><button type="button" onClick={onRefresh} disabled={loadingDashboard}><RefreshCw size={15} /> Refresh data</button><button type="button" onClick={loadOperationalStatus} disabled={operationsLoading}><Zap size={15} /> Refresh operations</button></div>
      </div>
    </div>
  );
}

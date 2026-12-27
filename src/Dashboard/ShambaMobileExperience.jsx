import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertTriangle, ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, Bug, Camera,
  Bell, CheckCircle2, ChevronRight, Clock, Cloud, CloudRain, CloudSun,
  Crown, Droplets, Filter, FlaskConical, Home, ImagePlus, Leaf, MapPin, MessageCircle,
  MoreHorizontal, Package, Plus, RefreshCw, Search, Settings, ShieldCheck,
  ShoppingCart, Sprout, Sun, Tractor, User, Users, Wheat, Wind, X,
  CalendarDays, Calculator, RotateCw, Stethoscope, ScanLine, Plane,
  Milk, Egg, Beef, BookOpen, ShoppingBasket, Landmark, ClipboardList,
  TrendingUp, UserPlus, MessageSquare, SlidersHorizontal, Layers, Gauge,
  Package, Wallet, ScanLine, ChevronRight, Clock, Droplet, CloudRain,
} from "lucide-react";
import { useJumuiyaApi } from "@/services/jumuiyaApi.jsx";
import { useAuth } from "@/context/AuthContext.jsx";
import { useTheme } from "@/components/hooks/useTheme.jsx";
import { analyzeRevelaAIVision } from "@/ai/revelaAIClient.js";
import HubRevenueOffers from "@/Dashboard/HubRevenueOffers.jsx";
import ShambaDiagnosticsPanel from "@/Dashboard/ShambaDiagnosticsPanel.jsx";
import ShambaAgroDoctorPanel from "@/Dashboard/ShambaAgroDoctorPanel.jsx";

const FARM_PHOTO = "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=85";
const ShambaFarmSetup = lazy(() => import("@/Dashboard/ShambaFarmsDashboard.jsx"));
const ShambaCropWorkspace = lazy(() => import("@/Dashboard/ShambaCropsDashboard.jsx"));
const ShambaTrustWorkspace = lazy(() => import("@/Dashboard/ShambaTrustDashboard.jsx"));
const PANEL = "rounded-2xl border border-[#17384F] bg-[#0A2237]";
const MUTED = "text-[#8BA6B8]";
const ACTION = "bg-[#20C987] text-[#05251E]";

const SHAMBA_TOOL_GROUPS = [
 {title:"PLAN",icon:CalendarDays,tools:[
  {title:"Crop Planner",icon:CalendarDays,route:"crops",description:"Register crops, assign plots and manage crop records."},
  {title:"Planting Calendar",icon:CalendarDays,route:"crops",description:"Review planting dates and crop schedules."},
  {title:"Seed Calculator",icon:Calculator,route:"calculator",description:"Calculate seed requirements from planting area and seed rate."},
  {title:"Fertilizer Calculator",icon:FlaskConical,route:"calculator",description:"Estimate fertilizer quantities from field area and application rate."},
  {title:"Crop Rotation",icon:RotateCw,route:"crops",description:"Review crop records and plan the next planting cycle."}
 ]},
 {title:"GROW",icon:Sprout,tools:[
  {title:"Soil Lab",icon:FlaskConical,route:"diagnostics",description:"Record soil tests and pH readings."},
  {title:"Irrigation",icon:Droplets,route:"records",description:"Record irrigation activities and farm costs."},
  {title:"Weather",icon:CloudSun,route:"weather",description:"View current conditions and available forecasts."},
  {title:"Pest Alerts",icon:Bug,route:"alerts",description:"Review farm alerts and notifications."},
  {title:"AgroDoctor",icon:Stethoscope,route:"agrodoctor",badge:"AI",description:"Open crop and livestock advisory support."},
  {title:"Crop Scan",icon:ScanLine,route:"diagnostics",badge:"AI",description:"Submit crop images for diagnostic analysis."},
  {title:"Drone View",icon:Plane,route:"farms",badge:"NEW",description:"Open farm mapping and saved GPS location details."}
 ]},
 {title:"LIVESTOCK",icon:Beef,tools:[
  {title:"Dairy",icon:Milk,route:"farmer-os",description:"Manage livestock groups and production records."},
  {title:"Poultry",icon:Egg,route:"farmer-os",description:"Manage poultry groups and farm records."},
  {title:"Goats",icon:Beef,route:"farmer-os",description:"Manage goat groups and livestock records."},
  {title:"Vet Book",icon:BookOpen,route:"farmer-os",description:"Open livestock records and veterinary activity workspace."},
  {title:"Feed Calculator",icon:Calculator,route:"calculator",description:"Calculate feed quantities for a livestock group."},
  {title:"Breeding",icon:Sprout,route:"farmer-os",description:"Open livestock group management."}
 ]},
 {title:"MONEY AND MARKET",icon:TrendingUp,tools:[
  {title:"Market Prices",icon:BarChart3,route:"market",description:"Review available market price observations."},
  {title:"Sell Harvest",icon:Wheat,route:"records",description:"Record harvests and review farm sales records."},
  {title:"Buy Inputs",icon:ShoppingBasket,route:"market",description:"Explore available marketplace listings."},
  {title:"Equipment Hire",icon:Tractor,route:"farms",description:"Review farm details and operational resources."},
  {title:"Farm Loans",icon:Landmark,route:"plans",description:"Review Shamba plans and available services."},
  {title:"Insurance",icon:ShieldCheck,route:"trust",description:"Review farmer and farm verification status."},
  {title:"Records",icon:ClipboardList,route:"records",description:"Review farm activities, expenses and harvests."},
  {title:"Profit & Loss",icon:TrendingUp,route:"records",description:"Review recorded farm income and expenses."}
 ]},
 {title:"PEOPLE",icon:Users,tools:[
  {title:"Hire Workers",icon:UserPlus,route:"farmer-os",description:"Open farm operations and task management."},
  {title:"Cooperatives",icon:Users,route:"market",description:"Explore market and farm community opportunities."},
  {title:"Extension Officer",icon:User,route:"advisor",description:"Open farm advisory support."},
  {title:"Community",icon:MessageSquare,route:"advisor",description:"Open farm advisory and support workspace."}
 ]}
];

function getId(item) { return item?.id || item?._id || item?.farm_id || item?.farmId || null; }
function unwrap(value, key) {
  const candidates = [
    value, value?.[key], value?.items, value?.results, value?.records,
    value?.data, value?.data?.[key], value?.data?.items, value?.data?.results,
    value?.data?.records, value?.result, value?.result?.[key],
    value?.result?.items, value?.payload, value?.payload?.[key],
    value?.payload?.items,
  ];
  return candidates.find(Array.isArray) || [];
}
function unwrapFarmer(value) {
  return value?.farmer || value?.profile || value?.data?.farmer || value?.data?.profile || value?.data || value || null;
}
function first(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== "");
}
function num(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
function numberText(value, suffix = "") {
  const parsed = num(value);
  return parsed === null ? "—" : new Intl.NumberFormat("en-KE", { maximumFractionDigits: 1 }).format(parsed) + suffix;
}
function kes(value) {
  const parsed = num(value);
  return parsed === null ? "—" : new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(parsed);
}
function dateLabel(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short" }).format(date);
}
function fullDateLabel(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", year: "numeric" }).format(date);
}
function timeAgo(value) {
  if (!value) return "Time unavailable";
  const ms = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(ms) || ms < 0) return dateLabel(value) || "Time unavailable";
  const hours = Math.floor(ms / 3600000);
  if (hours < 1) return "Just now";
  if (hours < 24) return hours + "h ago";
  const days = Math.floor(hours / 24);
  return days + (days === 1 ? " day ago" : " days ago");
}
function farmerStatus(profile) {
  const raw = String(profile?.verification_status_display || profile?.verification_status || "not_submitted").toLowerCase().replace(/[\s-]+/g, "_");
  return raw === "approved" || raw === "verified" ? "verified" : raw;
}
function rightsVerified(farm) {
  return String(farm?.legal_verification_status || "").toLowerCase() === "verified";
}
function farmLocation(farm) {
  return farm?.location || [farm?.town, farm?.county].filter(Boolean).join(", ") || (farm?.latitude != null && farm?.longitude != null ? "GPS location saved" : "Location not recorded");
}
function weatherPayload(value) {
  return value?.weather || value?.data?.weather || value?.data || value || null;
}
function forecastItems(value) {
  const candidates = [value?.forecast, value?.daily, value?.forecast_days, value?.data?.forecast, value?.data?.daily];
  return candidates.find(Array.isArray) || [];
}
function marketItems(value) {
  return unwrap(value, "market").length ? unwrap(value, "market") :
    unwrap(value, "prices").length ? unwrap(value, "prices") :
    unwrap(value, "signals").length ? unwrap(value, "signals") :
    Array.isArray(value?.data) ? value.data : [];
}
function recordDate(item) {
  return first(item?.activity_date, item?.harvest_date, item?.date, item?.created_at, item?.updated_at);
}
function displayUserName(user, farmer) {
  const name = first(farmer?.farmer_name, farmer?.full_name, farmer?.name, user?.full_name, user?.fullName, user?.display_name, user?.name, "Farmer");
  return String(name).trim().split(/\s+/)[0] || "Farmer";
}
function statusLabel(status) {
  const labels = {
    verified: "Verified",
    pending: "Pending",
    more_info: "More info",
    rejected: "Not approved",
    not_submitted: "Not submitted",
    draft: "Draft",
  };
  return labels[status] || String(status || "Unverified").replace(/_/g, " ");
}

async function prepareDiagnosticImage(file) {
  if (!file || !String(file.type || "").startsWith("image/")) {
    throw new Error("Choose a leaf or soil-test image first.");
  }
  if (typeof createImageBitmap !== "function") {
    if (file.size > 4 * 1024 * 1024) throw new Error("This photo is too large. Take a smaller photo or upload an image under 4 MB.");
    return file;
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("The photo could not be prepared for analysis.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) throw new Error("The photo could not be compressed for analysis.");
    if (blob.size > 4 * 1024 * 1024) {
      const smaller = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.68));
      if (!smaller || smaller.size > 4 * 1024 * 1024) throw new Error("The photo is too large for Live Vision. Capture it again from a little farther away.");
      return new File([smaller], "shamba-diagnostic.jpg", { type: "image/jpeg", lastModified: Date.now() });
    }
    return new File([blob], "shamba-diagnostic.jpg", { type: "image/jpeg", lastModified: Date.now() });
  } finally {
    bitmap.close?.();
  }
}

function imageFileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read the selected image."));
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

function MobileHeader({ title, subtitle, onBack, onHome, onAlerts, onProfile, profileInitial, alertCount = 0, right }) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#14344A] bg-[#041726]/95 px-4 py-3 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[560px] items-center gap-3">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Go back" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1D4057] bg-[#0A2237] text-white">
            <ArrowLeft size={18} />
          </button>
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#1E5B4B] bg-[#0B3B34] text-[#50E09F]">
            <Leaf size={23} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-extrabold text-white">{title}</div>
          {subtitle && <div className={"truncate text-[11px] " + MUTED}>{subtitle}</div>}
        </div>
        {right}
        {onHome && <button type="button" onClick={onHome} aria-label="Return to RevelaCode Home" title="RevelaCode Home" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1D4057] bg-[#0A2237] text-[#50E09F]"><Home size={18}/></button>}
        {onAlerts && (
          <button type="button" onClick={onAlerts} aria-label="Open alerts" className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#B9D0DC]">
            <Bell size={19} />
            {alertCount > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#041726]"/>}
          </button>
        )}
        {onProfile && (
          <button type="button" onClick={onProfile} aria-label="Open profile and settings" className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#6B897E] bg-[#24483E] text-[11px] font-black text-white">
            {String(profileInitial || "U").slice(0, 1).toUpperCase()}
          </button>
        )}
      </div>
    </header>
  );
}

function SectionHeading({ title, action, onAction }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[14px] font-extrabold text-white">{title}</h2>
      {action && <button type="button" onClick={onAction} className="shrink-0 text-[12px] font-bold text-[#39D99A]">{action}</button>}
    </div>
  );
}

function StatTile({ icon: Icon, label, value, detail }) {
  return (
    <div className={PANEL + " min-w-0 p-3"}>
      <div className="flex items-center gap-2 text-[#45D79A]"><Icon size={16}/><span className={"truncate text-[11px] " + MUTED}>{label}</span></div>
      <div className="mt-2 text-[20px] font-black leading-none text-white">{value}</div>
      {detail && <div className={"mt-1 text-[10px] " + MUTED}>{detail}</div>}
    </div>
  );
}

function WeatherGlyph({ condition, size = 24 }) {
  const text = String(condition || "").toLowerCase();
  const known = Boolean(text.trim());
  const Icon = !known ? Cloud : text.includes("rain") || text.includes("storm") ? CloudRain : text.includes("cloud") ? Cloud : Sun;
  const tone = !known ? "text-slate-400" : text.includes("rain") || text.includes("storm") ? "text-sky-300" : text.includes("cloud") ? "text-slate-300" : "text-amber-300";
  return <Icon size={size} className={tone} />;
}

export default function ShambaMobileExperience({ user, location, onOpenAI, onNavigate, onExit }) {
  const { resolvedTheme } = useTheme();
  const api = useJumuiyaApi();
  const { authFetch } = useAuth();
  const {
    getShambaDashboard, getFarmer, getFarms, getFarm, getCrops, getFarmWeather,
    getFarmMarket, getFarmActivities, getFarmCommandCenter, getFarmInsights,
    getFarmAlerts, getFarmRecommendations, getMarketplaceListings, getHarvests,
    getSoilTests, createSoilTest, createFarmActivity, createHarvest, markFarmAlertRead, updateFarmLocation,
  } = api;

  const [screen, setScreen] = useState("home");
  const [moreOpen, setMoreOpen] = useState(false);
  const [toolsSearch, setToolsSearch] = useState("");
  const toolsSearchRef = useRef(null);
  const [selectedTool, setSelectedTool] = useState(null);
  const [calculatorArea, setCalculatorArea] = useState("1");
  const [calculatorRate, setCalculatorRate] = useState("25");
  const [calculatorResult, setCalculatorResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [locationSaving, setLocationSaving] = useState(false);
  const [locationNotice, setLocationNotice] = useState("");
  const [error, setError] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const [farmer, setFarmer] = useState(null);
  const [farms, setFarms] = useState([]);
  const [selectedFarmId, setSelectedFarmId] = useState("");
  const [farmDetail, setFarmDetail] = useState(null);
  const [farmCrops, setFarmCrops] = useState([]);
  const [activities, setActivities] = useState([]);
  const [harvests, setHarvests] = useState([]);
  const [weatherResponse, setWeatherResponse] = useState(null);
  const [marketResponse, setMarketResponse] = useState(null);
  const [marketListings, setMarketListings] = useState([]);
  const [commandCenter, setCommandCenter] = useState(null);
  const [insights, setInsights] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [farmSearch, setFarmSearch] = useState("");
  const [farmFilter, setFarmFilter] = useState("All");
  const [detailTab, setDetailTab] = useState("Overview");
  const [recordTab, setRecordTab] = useState("Expenses");
  const [recordFormOpen, setRecordFormOpen] = useState(false);
  const [recordType, setRecordType] = useState("farm_expense");
  const [recordDescription, setRecordDescription] = useState("");
  const [recordCost, setRecordCost] = useState("");
  const [recordDate, setRecordDate] = useState(new Date().toISOString().slice(0, 10));
  const [recordSaving, setRecordSaving] = useState(false);
  const [harvestFormOpen, setHarvestFormOpen] = useState(false);
  const [harvestCropName, setHarvestCropName] = useState("");
  const [harvestQuantity, setHarvestQuantity] = useState("");
  const [harvestUnit, setHarvestUnit] = useState("kg");
  const [harvestQuality, setHarvestQuality] = useState("");
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().slice(0, 10));
  const [harvestSaving, setHarvestSaving] = useState(false);
  const [alertFilter, setAlertFilter] = useState("All");
  const [marketTab, setMarketTab] = useState("Local Market");
  const [advisorQuestion, setAdvisorQuestion] = useState("");
  const [soilTests, setSoilTests] = useState([]);
  const [diagnosticMode, setDiagnosticMode] = useState("leaf");
  const [diagnosticFile, setDiagnosticFile] = useState(null);
  const [diagnosticResult, setDiagnosticResult] = useState(null);
  const [diagnosticBusy, setDiagnosticBusy] = useState(false);
  const [diagnosticSaving, setDiagnosticSaving] = useState(false);
  const [diagnosticError, setDiagnosticError] = useState("");
  const [diagnosticSaved, setDiagnosticSaved] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cropForScan, setCropForScan] = useState("");
  const [soilMethod, setSoilMethod] = useState("test_strip");
  const [soilMeasuredPh, setSoilMeasuredPh] = useState("");
  const [soilCalibration, setSoilCalibration] = useState("uncalibrated");
  const [soilCalibrationDate, setSoilCalibrationDate] = useState("");
  const [soilKitName, setSoilKitName] = useState("");
  const [soilSampleDepth, setSoilSampleDepth] = useState("10");
  const [soilSampleLocation, setSoilSampleLocation] = useState("");
  const [soilNotes, setSoilNotes] = useState("");
  const imageInputRef = useRef(null);
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const diagnosticPreview = useMemo(() => diagnosticFile ? URL.createObjectURL(diagnosticFile) : "", [diagnosticFile]);

  const activeFarms = useMemo(() => farms.filter((farm) => farm?.status !== "deleted"), [farms]);
  const selectedFarm = useMemo(() => activeFarms.find((farm) => String(getId(farm)) === String(selectedFarmId)) || activeFarms[0] || null, [activeFarms, selectedFarmId]);
  const farmerVerified = farmerStatus(farmer) === "verified";
  const currentFarmId = getId(selectedFarm);
  const farmVerified = rightsVerified(selectedFarm);
  const marketLocation = first(
    farmLocation(selectedFarm) !== "Location not recorded" ? farmLocation(selectedFarm) : null,
    [farmer?.town, farmer?.county].filter(Boolean).join(", "),
    farmer?.location,
    "Location not recorded",
  );
  const profileStatus = farmerStatus(farmer);
  const firstName = displayUserName(user, farmer);
  const weather = weatherPayload(weatherResponse);
  const weatherUnavailableMessage = weatherResponse?.source_status === "unavailable"
    ? String(weatherResponse?.message || "The weather provider did not return data. Try refreshing shortly.")
    : "";
  const currentTemperature = first(weather?.temperature, weather?.temperature_c, weather?.temp_c, weather?.current?.temperature_c, weather?.current?.temperature, weather?.current?.temperature_2m);
  const currentCondition = first(weather?.condition, weather?.description, weather?.summary, weather?.current?.condition, weather?.current?.weather_description);
  const humidity = first(weather?.humidity, weather?.current?.humidity_percent, weather?.current?.humidity, weather?.current?.relative_humidity_2m);
  const wind = first(weather?.wind_speed, weather?.wind_speed_kmh, weather?.current?.wind_speed_kmh, weather?.current?.wind_speed, weather?.current?.wind_speed_10m);
  const rainChance = first(weather?.rainfall_probability, weather?.precipitation_probability, weather?.rain_chance, weather?.current?.rain_probability_percent, weather?.current?.precipitation_probability);
  const rainfallMm = first(weather?.current?.precipitation_mm, weather?.current?.rain_mm, weather?.rainfall_mm);
  const forecast = forecastItems(weather);
  const currentMarketItems = marketItems(marketResponse);
  const nationalMarketItems = marketItems(first(marketResponse?.national_market, marketResponse?.national_prices, marketResponse?.national, marketResponse?.data?.national_market, marketResponse?.data?.national_prices));
  // Benchmark prices must come from the official KAMIS feed.
  // Farmer marketplace listings are offers, not verified market-price observations.
  const marketRows = marketTab === "National"
    ? nationalMarketItems
    : currentMarketItems;
  const marketSourceStatus = String(first(marketResponse?.source_status, marketResponse?.data?.source_status, "unavailable")).toUpperCase();
  const marketObservationDate = first(marketResponse?.latest_observation_date, marketResponse?.data?.latest_observation_date);
  const alertCount = alerts.filter((item) => !item?.read_at && item?.is_read !== true && item?.read !== true).length;
  const farmerPill = farmerStatus(farmer);
  const farmHealth = first(commandCenter?.farm_health, commandCenter?.health_score, commandCenter?.health?.score, farmDetail?.health_score);
  const expectedYield = first(commandCenter?.expected_yield, commandCenter?.yield_estimate, commandCenter?.insight?.expected_yield, farmDetail?.expected_yield);
  const lastActivity = activities[0] || null;

  const loadCore = useCallback(async () => {
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      getShambaDashboard(), getFarmer(), getFarms(), getMarketplaceListings({ hub: "shamba" }),
    ]);
    const value = (index) => results[index].status === "fulfilled" ? results[index].value : null;
    if (results[0].status === "fulfilled") setDashboard(value(0));
    if (results[1].status === "fulfilled") setFarmer(unwrapFarmer(value(1)));
    if (results[2].status === "fulfilled") {
      const items = unwrap(value(2), "farms").filter((farm) => farm?.status !== "deleted");
      setFarms(items);
      setSelectedFarmId((current) => current || String(getId(items[0]) || ""));
    }
    if (results[3].status === "fulfilled") setMarketListings(unwrap(value(3), "listings").filter((item) => item?.status !== "deleted"));
    if (results.every((result) => result.status === "rejected")) setError("Shamba could not reach the data service. Check your connection and refresh.");
    else if (results.some((result) => result.status === "rejected")) setError("Some Shamba data is temporarily unavailable. Sections show only information returned by the server.");
    setLoading(false);
  }, [getShambaDashboard, getFarmer, getFarms, getMarketplaceListings]);

  useEffect(() => {
    loadCore().catch(() => {
      setError("Shamba could not load your workspace.");
      setLoading(false);
    });
  }, [loadCore]);

  useEffect(() => {
    if (!currentFarmId) {
      setFarmDetail(null); setFarmCrops([]); setActivities([]); setHarvests([]); setWeatherResponse(null);
      setMarketResponse(null); setCommandCenter(null); setInsights(null); setRecommendations([]); setAlerts([]);
      return undefined;
    }
    let live = true;
    getFarm(currentFarmId).then((value) => { if (live) setFarmDetail(value?.farm || value?.data?.farm || value?.data || value); }).catch(() => { if (live) setFarmDetail(selectedFarm); });

    // Weather and official market observations are public information.
    // They must not be hidden behind farm-rights review or premium analytics.
    Promise.allSettled([
      getFarmWeather(currentFarmId), getFarmMarket(currentFarmId),
    ]).then((results) => {
      if (!live) return;
      if (results[0].status === "fulfilled") setWeatherResponse(results[0].value);
      else setWeatherResponse({ source_status: "unavailable", message: results[0].reason?.message || "Live weather is unavailable." });
      if (results[1].status === "fulfilled") setMarketResponse(results[1].value);
      else setMarketResponse({ source_status: "unavailable", message: results[1].reason?.message || "Official market observations are unavailable." });
    });

    // Owner records are readable even while a separate farm-rights review is pending.
    // Write actions and advanced analytics remain protected by their existing backend checks.
    Promise.allSettled([
      getFarmActivities(currentFarmId), getHarvests(currentFarmId),
    ]).then((results) => {
      if (!live) return;
      const value = (index) => results[index].status === "fulfilled" ? results[index].value : null;
      setActivities(unwrap(value(0), "activities").sort((a, b) => new Date(recordDate(b) || 0).getTime() - new Date(recordDate(a) || 0).getTime()));
      setHarvests(unwrap(value(1), "harvests").sort((a, b) => new Date(recordDate(b) || 0).getTime() - new Date(recordDate(a) || 0).getTime()));
    }).catch(() => {});
    if (!farmVerified) {
      setFarmCrops([]); setCommandCenter(null); setInsights(null);
      setRecommendations([]); setAlerts([]);
      return () => { live = false; };
    }
    Promise.allSettled([
      getCrops(currentFarmId), getFarmCommandCenter(currentFarmId),
      getFarmInsights(currentFarmId), getFarmRecommendations(currentFarmId), getFarmAlerts(currentFarmId),
    ]).then((results) => {
      if (!live) return;
      const value = (index) => results[index].status === "fulfilled" ? results[index].value : null;
      setFarmCrops(unwrap(value(0), "crops"));
      setCommandCenter(value(1)); setInsights(value(2));
      setRecommendations(unwrap(value(3), "recommendations"));
      setAlerts(unwrap(value(4), "alerts"));
    }).catch(() => {});
    return () => { live = false; };
  }, [currentFarmId, farmVerified, getFarm, getFarmActivities, getHarvests, getCrops, getFarmWeather, getFarmMarket, getFarmCommandCenter, getFarmInsights, getFarmRecommendations, getFarmAlerts, selectedFarm]);

  const stopCamera = useCallback(() => {
    cameraStreamRef.current?.getTracks?.().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    if (cameraOpen && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current;
      videoRef.current.play?.().catch(() => {});
    }
  }, [cameraOpen]);

  useEffect(() => {
    return () => {
      cameraStreamRef.current?.getTracks?.().forEach((track) => track.stop());
      if (diagnosticPreview) URL.revokeObjectURL(diagnosticPreview);
    };
  }, [diagnosticPreview]);

  useEffect(() => {
    if (screen !== "diagnostics") stopCamera();
  }, [screen, stopCamera]);

  useEffect(() => {
    setDiagnosticFile(null);
    setDiagnosticResult(null);
    setDiagnosticSaved(false);
    setDiagnosticError("");
    stopCamera();
  }, [diagnosticMode, stopCamera]);

  useEffect(() => {
    if (!currentFarmId || !farmVerified) {
      setSoilTests([]);
      return undefined;
    }
    let live = true;
    getSoilTests(currentFarmId)
      .then((value) => {
        if (live) setSoilTests(unwrap(value, "soil_tests").sort((a, b) => new Date(b?.created_at || 0).getTime() - new Date(a?.created_at || 0).getTime()));
      })
      .catch(() => {
        if (live) setSoilTests([]);
      });
    return () => { live = false; };
  }, [currentFarmId, farmVerified, getSoilTests]);

  const chooseDiagnosticImage = useCallback(async (file) => {
    if (!file) {
      setDiagnosticFile(null);
      setDiagnosticResult(null);
      setDiagnosticSaved(false);
      setDiagnosticError("");
      return;
    }
    setDiagnosticError("");
    setDiagnosticSaved(false);
    setDiagnosticResult(null);
    try {
      const prepared = await prepareDiagnosticImage(file);
      setDiagnosticFile(prepared);
    } catch (imageError) {
      setDiagnosticError(imageError?.message || "The photo could not be prepared.");
    }
  }, []);

  const startCamera = useCallback(async () => {
    setDiagnosticError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setDiagnosticError("Camera access is not available in this browser. Upload a photo instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 }, height: { ideal: 1200 } },
      });
      cameraStreamRef.current = stream;
      setCameraOpen(true);
    } catch (cameraError) {
      setDiagnosticError(cameraError?.name === "NotAllowedError"
        ? "Camera permission was denied. Allow camera access in Android settings or upload a photo."
        : "The camera could not be opened. Upload a photo or check the device camera permission.");
    }
  }, []);

  const captureCameraPhoto = useCallback(async () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video?.videoHeight) {
      setDiagnosticError("The camera is still starting. Hold steady and try again.");
      return;
    }
    try {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("The camera frame could not be captured.");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
      if (!blob) throw new Error("The camera frame could not be captured.");
      const photo = new File([blob], "shamba-camera-scan.jpg", { type: "image/jpeg", lastModified: Date.now() });
      setDiagnosticFile(await prepareDiagnosticImage(photo));
      setDiagnosticResult(null);
      setDiagnosticSaved(false);
      setDiagnosticError("");
      stopCamera();
    } catch (captureError) {
      setDiagnosticError(captureError?.message || "The camera photo could not be processed.");
    }
  }, [stopCamera]);

  const runDiagnostic = useCallback(async () => {
    if (!diagnosticFile) {
      setDiagnosticError("Capture or upload a clear photo first.");
      return;
    }
    setDiagnosticBusy(true);
    setDiagnosticError("");
    setDiagnosticResult(null);
    setDiagnosticSaved(false);
    try {
      if (typeof authFetch !== "function") throw new Error("Your authenticated session is not ready. Sign in again and retry.");
      const farmName = selectedFarm?.name || "the selected farm";
      const cropName = cropForScan.trim() || first(selectedFarm?.primary_crop, selectedFarm?.crop_name, "crop not specified");
      const prompt = diagnosticMode === "leaf"
        ? "Assess visible crop-leaf health. Identify direct observations, rank plausible pest/disease and abiotic-stress causes, explain supporting evidence and differentials, assess justified severity and confidence, and give safe integrated pest-management steps plus field checks. Do not claim confirmation from one photograph."
        : "Assess visible soil surface and any soil-test evidence. Only interpret pH if a reacted test strip/sample and matching chart are both readable, or a meter/laboratory display is clear. Bare-soil colour cannot measure pH or nutrients. Give physical visual cues, confidence, recommended sampling/laboratory tests and cautious next actions.";
      const imageData = await imageFileToDataUrl(diagnosticFile);
      const data = await analyzeRevelaAIVision({
        authFetch,
        image: imageData,
        mimeType: diagnosticFile.type || "image/jpeg",
        hub: "shamba",
        analysisType: diagnosticMode === "leaf" ? "leaf" : "soil",
        prompt,
        analysisContext: {
          farm_name: farmName,
          county: selectedFarm?.county || selectedFarm?.region || "",
          crop_name: diagnosticMode === "leaf" ? cropName : "",
          crop_variety: selectedFarm?.crop_variety || selectedFarm?.variety || "",
          growth_stage: selectedFarm?.growth_stage || "",
          soil_test_method: soilMethod,
          measured_ph: soilMeasuredPh.trim() ? num(soilMeasuredPh) : null,
          calibration_status: soilCalibration,
          sample_depth_cm: soilSampleDepth.trim() ? num(soilSampleDepth) : null,
          sample_location: soilSampleLocation,
          kit_name: soilKitName,
          notes: soilNotes,
        },
      });
      setDiagnosticResult({
        mode: diagnosticMode,
        reply: data.reply.trim(),
        analysis: data.analysis && typeof data.analysis === "object" ? data.analysis : null,
        analysisType: data.analysisType || diagnosticMode,
        provider: data.provider || "RevelaAI Live Vision",
        model: data.model || "",
        capturedAt: new Date().toISOString(),
        fileName: diagnosticFile.name,
        mediaRetained: data.mediaRetained === false,
      });
    } catch (scanError) {
      setDiagnosticError(scanError?.message || "The diagnostic request failed. Please try again.");
    } finally {
      setDiagnosticBusy(false);
    }
  }, [diagnosticFile, diagnosticMode, authFetch, selectedFarm, cropForScan, soilMethod, soilMeasuredPh, soilCalibration, soilSampleDepth, soilSampleLocation, soilKitName, soilNotes]);

  const saveLeafDiagnostic = useCallback(async () => {
    if (!diagnosticResult || diagnosticResult.mode !== "leaf") return;
    if (!currentFarmId || !farmVerified) {
      setDiagnosticError("Select a farm with verified farm rights before saving this scan to its records.");
      return;
    }
    setDiagnosticSaving(true);
    setDiagnosticError("");
    try {
      const cropName = cropForScan.trim() || first(selectedFarm?.primary_crop, selectedFarm?.crop_name, "Crop not specified");
      const description = ("RevelaAI preliminary leaf/pest visual screening · " + cropName + ". " + diagnosticResult.reply).slice(0, 990);
      const response = await createFarmActivity(currentFarmId, {
        type: "crop_visual_diagnosis",
        description,
        activity_date: new Date().toISOString().slice(0, 10),
      });
      const saved = response?.data?.activity || response?.data || response;
      setActivities((items) => [saved, ...items]);
      setDiagnosticSaved(true);
    } catch (saveError) {
      setDiagnosticError(saveError?.message || "The scan completed, but it could not be saved to farm records.");
    } finally {
      setDiagnosticSaving(false);
    }
  }, [diagnosticResult, currentFarmId, farmVerified, cropForScan, selectedFarm, createFarmActivity]);

  const saveSoilTest = useCallback(async () => {
    if (!currentFarmId || !farmVerified) {
      setDiagnosticError("Select a farm with verified farm rights before saving a soil test.");
      return;
    }
    const measured = soilMeasuredPh.trim() === "" ? null : num(soilMeasuredPh);
    if (soilMeasuredPh.trim() !== "" && (measured === null || measured < 0 || measured > 14)) {
      setDiagnosticError("Enter a measured pH value between 0 and 14.");
      return;
    }
    const aiReport = diagnosticResult?.mode === "soil" ? diagnosticResult.reply : "";
    if (measured === null && !aiReport) {
      setDiagnosticError("Enter a pH reading from your test kit/meter, or run a photo scan of the reacted test strip beside its colour chart.");
      return;
    }
    setDiagnosticSaving(true);
    setDiagnosticError("");
    try {
      const response = await createSoilTest(currentFarmId, {
        method: soilMethod,
        measured_ph: measured,
        calibration_status: soilMethod === "digital_meter" ? soilCalibration : "not_applicable",
        calibration_date: soilCalibrationDate,
        kit_name: soilKitName,
        sample_depth_cm: soilSampleDepth.trim() === "" ? null : num(soilSampleDepth),
        sample_location: soilSampleLocation,
        ai_visual_estimate: aiReport,
        ai_assessment: aiReport,
        notes: soilNotes,
      });
      const saved = response?.data?.soil_test || response?.data || response;
      setSoilTests((items) => [saved, ...items]);
      const trustedReading = measured !== null && (soilMethod !== "digital_meter" || soilCalibration === "calibrated");
      if (trustedReading) {
        setFarmDetail((current) => ({ ...(current || selectedFarm || {}), soil_ph: measured, soil_ph_method: soilMethod, soil_ph_calibration_status: soilMethod === "digital_meter" ? soilCalibration : "not_applicable" }));
        setFarms((items) => items.map((farm) => String(getId(farm)) === String(currentFarmId) ? { ...farm, soil_ph: measured } : farm));
      }
      setDiagnosticSaved(true);
    } catch (saveError) {
      setDiagnosticError(saveError?.message || "The soil test result could not be saved.");
    } finally {
      setDiagnosticSaving(false);
    }
  }, [currentFarmId, farmVerified, soilMeasuredPh, diagnosticResult, soilMethod, soilCalibration, soilCalibrationDate, soilKitName, soilSampleDepth, soilSampleLocation, soilNotes, createSoilTest, selectedFarm]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadCore();
      if (currentFarmId) {
        const results = await Promise.allSettled([
          getFarmWeather(currentFarmId, { refresh: true }),
          getFarmMarket(currentFarmId, { refresh: true }),
        ]);
        if (results[0].status === "fulfilled") setWeatherResponse(results[0].value);
        if (results[1].status === "fulfilled") setMarketResponse(results[1].value);
        const failed = results.filter((item) => item.status === "rejected");
        if (failed.length) setError(failed[0].reason?.message || "One or more live data providers could not be refreshed.");
      }
    } finally { setRefreshing(false); }
  }, [loadCore, currentFarmId, getFarmWeather, getFarmMarket]);

  const saveDeviceLocation = useCallback(() => {
    setLocationNotice("");
    if (!currentFarmId) {
      setLocationNotice("Register a farm before saving its location.");
      return;
    }
    if (!navigator.geolocation) {
      setLocationNotice("Device location is not supported by this browser.");
      return;
    }
    if (!window.confirm("Use this device's current GPS position as the farm's location pin? Only continue if you are physically at the farm. This does not measure farm boundaries.")) return;
    setLocationSaving(true);
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const coordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          source: "device_gps",
        };
        const saved = await updateFarmLocation(currentFarmId, coordinates);
        const updatedFarm = saved?.farm || saved?.data?.farm || saved?.data || saved;
        setFarms((items) => items.map((farm) => String(getId(farm)) === String(currentFarmId) ? { ...farm, ...updatedFarm, ...coordinates } : farm));
        setFarmDetail((farm) => farm ? { ...farm, ...updatedFarm, ...coordinates } : farm);
        setLocationNotice("GPS location saved. Add the farm's town or county in Farm Management to match local KAMIS markets.");
        const [weatherResult, marketResult] = await Promise.allSettled([
          getFarmWeather(currentFarmId, { refresh: true }),
          getFarmMarket(currentFarmId, { refresh: true }),
        ]);
        if (weatherResult.status === "fulfilled") setWeatherResponse(weatherResult.value);
        if (marketResult.status === "fulfilled") setMarketResponse(marketResult.value);
      } catch (locationError) {
        setLocationNotice(locationError?.message || "The farm location could not be saved.");
      } finally {
        setLocationSaving(false);
      }
    }, (geoError) => {
      setLocationSaving(false);
      setLocationNotice(geoError?.code === 1 ? "Location permission was denied. Allow location access and try again." : "Device GPS could not determine a location. Try again outdoors.");
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }, [currentFarmId, updateFarmLocation, getFarmWeather, getFarmMarket]);

  const go = useCallback((next, farm, tool = null) => {
    if (farm) setSelectedFarmId(String(getId(farm) || ""));
    if (tool) setSelectedTool(tool);
    setMoreOpen(false);
    setScreen(next);
    setDetailTab("Overview");
    document.querySelector("[data-app-scroll-root=\"true\"]")?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);


  const filteredFarms = useMemo(() => activeFarms.filter((farm) => {
    const searchText = (String(farm?.name || "") + " " + farmLocation(farm)).toLowerCase();
    const status = String(farm?.legal_verification_status || farm?.status || "").toLowerCase();
    const matchesFilter = farmFilter === "All" ||
      (farmFilter === "Active" && farm?.status !== "deleted") ||
      (farmFilter === "Pending" && status.includes("pending")) ||
      (farmFilter === "Not Approved" && (status.includes("rejected") || status.includes("more_info")));
    return matchesFilter && searchText.includes(farmSearch.toLowerCase());
  }), [activeFarms, farmFilter, farmSearch]);

  const openFarmDetails = (farm) => go("detail", farm);
  const openAdvisor = () => {
    setScreen("advisor");
    setMoreOpen(false);
  };

  const saveFarmRecord = async (event) => {
    event.preventDefault();
    if (!currentFarmId || !farmVerified) {
      setError("A verified farm is required before adding farm records.");
      return;
    }
    if (!recordDescription.trim()) {
      setError("Enter a description for this farm record.");
      return;
    }
    setRecordSaving(true);
    setError("");
    try {
      const payload = {
        type: recordType,
        description: recordDescription.trim(),
        activity_date: recordDate,
        currency: "KES",
      };
      if (recordCost.trim() !== "") {
        const amount = Number(recordCost);
        if (!Number.isFinite(amount) || amount < 0) throw new Error("Enter a valid non-negative amount.");
        payload.cost = amount;
      }
      const response = await createFarmActivity(currentFarmId, payload);
      const saved = response?.data?.activity || response?.data || response;
      setActivities((items) => [saved, ...items]);
      setRecordDescription("");
      setRecordCost("");
      setRecordFormOpen(false);
    } catch (saveError) {
      setError(saveError?.message || "The farm record could not be saved.");
    } finally {
      setRecordSaving(false);
    }
  };

  const saveHarvestRecord = async (event) => {
    event.preventDefault();
    if (!currentFarmId || !farmVerified) {
      setError("A verified farm is required before recording a harvest.");
      return;
    }
    const quantity = Number(harvestQuantity);
    if (!harvestCropName.trim() || !Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a crop name and a harvest quantity greater than zero.");
      return;
    }
    setHarvestSaving(true);
    setError("");
    try {
      const response = await createHarvest(currentFarmId, {
        crop_name: harvestCropName.trim(),
        quantity,
        unit: harvestUnit,
        quality: harvestQuality.trim(),
        harvest_date: harvestDate,
      });
      const saved = response?.data?.harvest || response?.data || response;
      setHarvests((items) => [saved, ...items]);
      setHarvestCropName("");
      setHarvestQuantity("");
      setHarvestQuality("");
      setHarvestFormOpen(false);
    } catch (saveError) {
      setError(saveError?.message || "The harvest record could not be saved.");
    } finally {
      setHarvestSaving(false);
    }
  };

  const markRead = async (alert) => {
    const id = getId(alert);
    if (!currentFarmId || !id || typeof markFarmAlertRead !== "function") return;
    try {
      await markFarmAlertRead(currentFarmId, id);
      setAlerts((items) => items.map((item) => getId(item) === id ? { ...item, is_read: true, read: true } : item));
    } catch (requestError) {
      setError(requestError?.message || "This alert could not be marked as read.");
    }
  };

  const back = () => {
    if (screen === "detail") go("farms");
    else if (screen === "crops") go("detail");
    else if (screen === "home") (onExit || onNavigate)?.("home");
    else go("home");
  };

  const titleMap = {
    farms: "My Farms", detail: "Farm Details", crops: "Crop Specifications", weather: "Weather & Forecast",
    market: "Market Prices", advisor: "Farm Advisory", diagnostics: "Crop & Soil Diagnostics", records: selectedTool?.title === "Irrigation" ? "Irrigation" : "Farm Records",
    alerts: "Alerts & Notifications", profile: "Profile & Settings", plans: "Shamba Plans & Tools",
    manage: "Farm Management", agrodoctor: "AgroDoctor", tools: "All Tools", tool: selectedTool?.title || "Tool Workspace", calculator: "Farm Calculators",
  };

  const visibleActivities = selectedTool?.title === "Irrigation" ? activities.filter((item) => String(item?.type || item?.activity_type || "").toLowerCase() === "irrigation") : activities;
  const records = recordTab === "Expenses" ? visibleActivities.filter((item) => num(item?.cost) !== null) :
    recordTab === "Sales" ? harvests : visibleActivities;
  const expensesTotal = activities.reduce((sum, item) => sum + (num(item?.cost) || 0), 0);
  const salesTotal = harvests.reduce((sum, item) => sum + (num(first(item?.revenue, item?.sale_amount, item?.total_value, item?.amount)) || 0), 0);

  const header = screen === "home" ? (
    <header className="sticky top-0 z-40 border-b border-[#142D47] bg-[#031024]/95 px-4 py-3 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[560px] items-center gap-3">
        <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[17px] border border-[#20A86F] bg-gradient-to-br from-[#12A86E] to-[#064C3B] text-[#9CFFD0] shadow-lg"><Leaf size={31}/></span>
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-extrabold tracking-tight text-white">RevelaCode</div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#9DB5CA]"><span>Shamba OS</span><span className="rounded-md border border-[#168B65] bg-[#073C36] px-2 py-0.5 text-[9px] font-bold text-[#53E6A5]">Jumuiya</span></div>
        </div>
        <button type="button" onClick={() => (onExit || onNavigate)?.("home")} aria-label="RevelaCode home" className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[18px] border border-[#31516B] bg-[#0A1C35] text-[#4BE0A0]"><Home size={27}/></button>
        <button type="button" onClick={() => go("alerts")} aria-label="Open notifications" className="relative flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[18px] border border-[#263E5B] bg-[#0A1C35] text-[#D9E7F5]"><Bell size={25}/>{alertCount>0&&<span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-[#36D99B]"/>}</button>
        <button type="button" onClick={() => go("profile")} aria-label="Open profile" className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full border border-[#1C6B55] bg-gradient-to-br from-[#145B4B] to-[#092D38] text-[22px] text-white">{String(firstName || "U").slice(0,1).toUpperCase()}</button>
      </div>
    </header>
  ) : screen === "tools" ? (
    <MobileHeader title="SHAMBA OS" subtitle="All Tools" onAlerts={() => go("alerts")} alertCount={alertCount} right={<button type="button" onClick={() => toolsSearchRef.current?.focus()} aria-label="Search tools" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#1D4057] bg-[#0A2237] text-[#B9D0DC]"><Search size={18}/></button>} />
  ) : (
    <MobileHeader title={titleMap[screen] || "Shamba"} subtitle={farmLocation(selectedFarm)} onHome={() => (onExit || onNavigate)?.("home")} onBack={() => screen === "detail" ? go("farms") : screen === "crops" ? go("detail") : go("home")} onAlerts={() => go("alerts")} />
  );

  return (
    <div data-demo="shamba-overview" data-shamba-mobile-ui="reference-v1" data-theme={resolvedTheme} className="shamba-mobile min-h-[100svh] overflow-x-hidden bg-[#031321] pb-[calc(74px+env(safe-area-inset-bottom))] font-sans text-white">
      {header}
      <main className="mx-auto w-full max-w-[560px] px-4 pb-5">
        {error && <div className="mt-3 rounded-xl border border-amber-700/50 bg-amber-950/40 px-3 py-2 text-[12px] text-amber-200">{error}</div>}
        {screen === "calculator" && <section className="pt-4"><div className="rounded-2xl border border-[#1C4A45] bg-[#0A2237] p-4"><h1 className="text-[22px] font-black text-white">{selectedTool?.title || "Farm Calculator"}</h1><p className="mt-1 text-[11px] text-[#8BA6B8]">Enter your field or livestock quantity and the application rate.</p><label className="mt-4 block text-[11px] font-bold text-[#B5C9D3]">Area / quantity<input type="number" min="0" step="any" value={calculatorArea} onChange={(event)=>{setCalculatorArea(event.target.value);setCalculatorResult(null)}} className="mt-1 w-full rounded-xl border border-[#24465D] bg-[#071B2B] p-3 text-[13px] text-white"/></label><label className="mt-3 block text-[11px] font-bold text-[#B5C9D3]">Rate per unit<input type="number" min="0" step="any" value={calculatorRate} onChange={(event)=>{setCalculatorRate(event.target.value);setCalculatorResult(null)}} className="mt-1 w-full rounded-xl border border-[#24465D] bg-[#071B2B] p-3 text-[13px] text-white"/></label><button type="button" onClick={()=>{const a=Number(calculatorArea),r=Number(calculatorRate);setCalculatorResult(Number.isFinite(a)&&Number.isFinite(r)&&a>0&&r>=0?a*r:null)}} className={"mt-4 w-full rounded-xl py-3 text-[12px] font-black "+ACTION}>Calculate</button>{calculatorResult!==null&&<div className="mt-4 rounded-xl border border-[#1B594B] bg-[#073D37] p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-[#70DFAE]">Estimated requirement</p><p className="mt-1 text-[25px] font-black text-white">{calculatorResult.toLocaleString("en-KE",{maximumFractionDigits:2})}</p><p className="mt-1 text-[10px] text-[#A9C1CD]">Quantity = area / quantity × rate. Confirm the correct agronomic or feed rate before applying.</p></div>}</div><button type="button" onClick={()=>go("tools")} className="mt-3 w-full rounded-xl border border-[#24465D] py-3 text-[11px] font-bold text-[#B5C9D3]">Back to all tools</button></section>}
        {screen === "tools" && (() => {
          const query = toolsSearch.trim().toLowerCase();
          const groups = SHAMBA_TOOL_GROUPS.map((group) => ({...group,tools:group.tools.filter((tool)=>!query||(tool.title+" "+tool.description).toLowerCase().includes(query))})).filter((group)=>group.tools.length);
          return <section className="pt-4">
            <div className="mb-4"><h1 className="text-[30px] font-black leading-tight text-white">All Tools</h1><p className="mt-1 text-[13px] text-[#8BA6B8]">Everything you need to run your farm.</p></div>
            <div className="mb-5 flex items-center gap-2 rounded-2xl border border-[#24445D] bg-[#10263F] p-2.5"><Search size={19} className="shrink-0 text-[#62B99B]"/><input ref={toolsSearchRef} value={toolsSearch} onChange={(event)=>setToolsSearch(event.target.value)} placeholder="Search tools..." aria-label="Search Shamba tools" className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-[#637B91]"/><button type="button" onClick={()=>setToolsSearch("")} aria-label="Clear tool search" className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D674F] text-[#6CE3B0]"><SlidersHorizontal size={17}/></button></div>
            {groups.map((group)=>{const GroupIcon=group.icon;return <section key={group.title} className="mb-5"><div className="mb-2.5 flex items-center justify-between"><div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D3D38] text-[#59D99E]"><GroupIcon size={20}/></span><h2 className="text-[19px] font-black tracking-tight text-white">{group.title}</h2></div><span className="flex items-center gap-1 text-[11px] text-[#7890A5]">{group.tools.length} tools <ChevronRight size={15}/></span></div><div className="grid grid-cols-5 gap-2">{group.tools.map((tool)=>{const Icon=tool.icon;return <button key={tool.title} type="button" onClick={()=>{setSelectedTool(tool);if(tool.title==="Crop Scan"){setDiagnosticMode("leaf");setDiagnosticFile(null);setDiagnosticResult(null);setDiagnosticError("");go("diagnostics",null,tool);return;}if(tool.title==="Soil Lab"){setDiagnosticMode("soil");setDiagnosticFile(null);setDiagnosticResult(null);setDiagnosticError("");go("diagnostics",null,tool);return;}if(tool.title==="Irrigation"){setRecordTab("Activities");setRecordType("irrigation");setRecordDescription("");setRecordCost("");setRecordFormOpen(true);go("records",null,tool);return;}if(tool.route==="farmer-os"){onNavigate?.("shamba/farmer-os");return;}go(tool.route,null,tool);}} className="relative flex min-h-[112px] min-w-0 flex-col items-center justify-center gap-2 rounded-[20px] border border-[#1C3A55] bg-[#0B1E33] px-1.5 py-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,.025)] transition active:scale-[.98] hover:border-[#2E745D] hover:bg-[#102C3D]">{tool.badge&&<span className="absolute right-1.5 top-1.5 rounded-full bg-[#075D4A] px-1.5 py-0.5 text-[8px] font-black text-[#74E5B7]">{tool.badge}</span>}<span className="flex h-14 w-14 items-center justify-center rounded-[17px] border border-[#174C43] bg-[#0D3936] text-[#5DD99B] shadow-inner"><Icon size={27} strokeWidth={2.5}/></span><span className="max-w-full text-[10px] font-semibold leading-tight text-[#E2ECF0]">{tool.title}</span></button>})}</div></section>})}
            {!groups.length&&<div className="rounded-2xl border border-[#24445D] bg-[#0A2237] p-6 text-center text-[12px] text-[#8BA6B8]">No tools match “{toolsSearch}”.</div>}
          </section>;
        })()}
        {screen === "tool" && selectedTool && <section className="pt-4"><div className="rounded-2xl border border-[#1C4A45] bg-gradient-to-br from-[#0B3A35] to-[#0A2237] p-5"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0D5A48] text-[#70E3AE]">{React.createElement(selectedTool.icon,{size:25})}</div><h1 className="mt-4 text-[23px] font-black text-white">{selectedTool.title}</h1><p className="mt-2 text-[12px] leading-5 text-[#B7CDD6]">{selectedTool.description}</p><p className="mt-4 rounded-xl border border-white/10 bg-black/10 p-3 text-[10px] leading-4 text-[#A9C1CD]">This opens the connected Shamba workspace. Farm records remain subject to that workspace's permissions and verification rules.</p></div><button type="button" onClick={()=>selectedTool.route==="farmer-os"?(onNavigate?.("shamba/farmer-os"),setScreen("home")):go(selectedTool.route)} className={"mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-[12px] font-black "+ACTION}>{selectedTool.action||"Open workspace"} <ArrowRight size={16}/></button><button type="button" onClick={()=>go("tools")} className="mt-2 min-h-11 w-full rounded-xl border border-[#24445D] bg-[#0A2237] text-[11px] font-bold text-[#B5C9D3]">Back to all tools</button></section>}
        {screen === "home" && (() => {
          const homeTasks = unwrap(dashboard, "tasks").length ? unwrap(dashboard, "tasks") : unwrap(commandCenter, "tasks");
          const taskItems = homeTasks.slice(0, 3);
          const farmSize = first(selectedFarm?.size, selectedFarm?.area, farmDetail?.size, farmDetail?.area);
          const farmUnit = first(selectedFarm?.size_unit, selectedFarm?.area_unit, farmDetail?.size_unit, "ha");
          const crop = farmCrops[0] || null;
          const healthValue = num(farmHealth);
          const moisture = first(commandCenter?.soil_moisture, commandCenter?.soil?.moisture, farmDetail?.soil_moisture);
          const moistureLabel = moisture === undefined ? "Not recorded" : typeof moisture === "number" ? numberText(moisture, "%") : String(moisture);
          const toolTiles = [
            {label:"My Farms",icon:Tractor,route:"farms",tone:"from-[#08794E] to-[#064D3B]"},
            {label:"Crop Planner",icon:Sprout,route:"crops",tone:"from-[#4D9B27] to-[#1F6C39]"},
            {label:"Soil Lab",icon:Layers,route:"diagnostics",tone:"from-[#168B85] to-[#075B62]"},
            {label:"Irrigation",icon:Droplets,route:"records",tone:"from-[#0876C8] to-[#07518D]"},
            {label:"Livestock",icon:Beef,route:"farmer-os",tone:"from-[#07864F] to-[#075C3B]"},
            {label:"Poultry",icon:Egg,route:"farmer-os",tone:"from-[#B75B13] to-[#87400C]"},
            {label:"Inputs Store",icon:ShoppingBasket,route:"market",tone:"from-[#07864F] to-[#075B3B]"},
            {label:"Equipment Hire",icon:Tractor,route:"farms",tone:"from-[#376D8A] to-[#244A68]"},
            {label:"Market Prices",icon:ShoppingCart,route:"market",tone:"from-[#08794E] to-[#064D3B]"},
            {label:"Sell Harvest",icon:Wheat,route:"records",tone:"from-[#A17A18] to-[#6D5716]"},
            {label:"Farm Finance",icon:Wallet,route:"records",tone:"from-[#168B85] to-[#075B62]"},
            {label:"AgroDoctor AI Scan",icon:ScanLine,route:"agrodoctor",tone:"from-[#07864F] to-[#075B3B]",badge:"AI"},
          ];
          return (
            <>
              <section className="mt-4 flex items-end justify-between gap-3">
                <div className="min-w-0"><p className="text-[13px] text-[#A9BDD0]">Good day,</p><h1 className="mt-0.5 text-[30px] font-black leading-tight tracking-[-.04em] text-white">{firstName} <span className="text-[#73D96D]">🌿</span></h1><p className="mt-1 text-[12px] text-[#A8BBD0]">Healthy farms. Better tomorrow.</p></div>
                <div className="flex shrink-0 flex-col items-end gap-2"><span className="inline-flex items-center gap-1.5 rounded-lg border border-[#087A59] bg-[#08764F] px-2.5 py-2 text-[10px] font-extrabold text-white"><CheckCircle2 size={14}/>{farmerVerified ? "Farmer Verified" : statusLabel(profileStatus)}</span><span className="rounded-xl border border-[#29445F] bg-[#091A32] px-2.5 py-1.5 text-left"><b className="block text-[11px] text-white">{activeFarms.length} {activeFarms.length===1?"farm":"farms"}</b><small className="mt-0.5 flex items-center gap-1 text-[9px] text-[#A8BBD0]"><MapPin size={10}/>{marketLocation}</small></span></div>
              </section>

              <section className="mt-4 overflow-hidden rounded-[22px] border border-[#1B6756] bg-[#071D2B] shadow-[0_12px_30px_rgba(0,0,0,.2)]">
                <div className="flex items-center justify-between gap-2 border-b border-[#1B4D4A] bg-gradient-to-r from-[#063D36] to-[#092B3A] px-3.5 py-3"><div className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#36D99B] shadow-[0_0_12px_#36D99B]"/><span className="rounded-md bg-[#0D654C] px-2 py-1 text-[9px] font-black text-[#6BE7B0]">LIVE</span><h2 className="truncate text-[16px] font-black text-white">Live Farm Twin</h2></div><button type="button" onClick={()=>go("detail")} className="flex shrink-0 items-center gap-1 rounded-xl border border-[#254A63] bg-[#0A263A] px-2.5 py-2 text-[10px] font-semibold text-[#D9E8EF]">{selectedFarm?.name || "Select farm"} · {farmSize===undefined?"—":numberText(farmSize)} {farmUnit}<ChevronRight size={13}/></button></div>
                <div className="grid grid-cols-[1.35fr_.85fr]">
                  <div className="relative min-h-[260px] overflow-hidden bg-[#173E34]">
                    <img src={FARM_PHOTO} alt="Farm landscape overview" className="absolute inset-0 h-full w-full object-cover"/>
                    <div className="absolute inset-0 bg-gradient-to-br from-[#041B1C]/10 via-transparent to-[#03131F]/35"/>
                    <div className="absolute left-3 top-4 rounded-lg border border-white/20 bg-[#062A25]/85 px-2.5 py-1.5 text-[10px] font-bold text-white"><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#35D99B]"/>{crop?.name || crop?.crop_name || "Farm plots"}</div>
                    <button type="button" onClick={()=>go("farms")} aria-label="Open farm map layers" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-[#071D2E]/80 text-white"><Layers size={18}/></button>
                    <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5"><span className="rounded-md bg-[#062A25]/85 px-2 py-1 text-[9px] text-white">NDVI · {healthValue===null?"Not measured":numberText(healthValue,"%")}</span><span className="rounded-md bg-[#062A25]/85 px-2 py-1 text-[9px] text-white"><Clock size={10} className="mr-1 inline"/> {timeAgo(first(farmDetail?.updated_at,selectedFarm?.updated_at))}</span></div>
                    <span className="absolute left-[48%] top-[48%] flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#0B7656]/90 text-white shadow-lg"><Activity size={19}/></span>
                    <span className="absolute bottom-[26%] left-[18%] rounded-md bg-[#062A25]/85 px-2 py-1 text-[9px] text-white">{crop?.variety || crop?.crop_name || "Plot record"}</span>
                  </div>
                  <div className="flex min-w-0 flex-col justify-center gap-3 border-l border-[#1A3D4B] bg-[#081C2D] p-3">
                    <div className="flex flex-col items-center justify-center border-b border-[#17394B] pb-3">
                      <div className="relative flex h-[116px] w-[116px] items-center justify-center rounded-full" style={{background:healthValue===null?"conic-gradient(#244456 0deg 360deg)":`conic-gradient(#35D99B ${Math.max(0,Math.min(100,healthValue))*3.6}deg,#244456 0deg)`}}><div className="flex h-[96px] w-[96px] flex-col items-center justify-center rounded-full bg-[#081C2D]"><b className="text-[25px] font-black text-white">{healthValue===null?"—":numberText(healthValue,"%")}</b><small className="text-[9px] text-[#B5C9D3]">Farm Health</small></div></div>
                    </div>
                    <div className="rounded-xl border border-[#1B3E55] bg-[#0B263B] p-2.5"><div className="flex items-center gap-2"><Droplet size={19} className="text-sky-400"/><div className="min-w-0"><p className="text-[9px] text-[#B5C9D3]">Soil Moisture</p><p className="truncate text-[11px] font-bold text-[#4ADE98]">{moistureLabel}</p></div></div></div>
                    <div className="rounded-xl border border-[#1B3E55] bg-[#0B263B] p-2.5"><div className="flex items-center gap-2"><Wheat size={19} className="text-amber-400"/><div className="min-w-0"><p className="text-[9px] text-[#B5C9D3]">Crop Stage</p><p className="truncate text-[11px] font-bold text-white">{first(crop?.name,crop?.crop_name,"Not recorded")}</p><small className="text-[9px] text-[#A8BBD0]">{first(crop?.stage,crop?.growth_stage,"Stage unavailable")}</small></div></div></div>
                  </div>
                </div>
              </section>

              <button type="button" onClick={()=>go("weather")} className="mt-4 grid w-full grid-cols-[1.1fr_1fr_1fr_1fr_auto] items-center gap-2 rounded-[18px] border border-[#294966] bg-gradient-to-r from-[#0A203A] to-[#0A1B31] px-3 py-3 text-left">
                <div className="min-w-0"><div className="flex items-center gap-2"><WeatherGlyph condition={currentCondition} size={27}/><b className="text-[23px] font-black text-white">{numberText(currentTemperature,"°C")}</b></div><p className="text-[10px] text-[#B5C9D3]">{currentCondition || "Conditions unavailable"}</p></div>
                <div className="border-l border-[#29445F] pl-2"><p className="text-[10px] text-[#A9BDD0]"><CloudRain size={14} className="mr-1 inline text-sky-400"/>Rain</p><b className="text-[11px] text-white">{rainfallMm===undefined?"—":numberText(rainfallMm," mm")}</b><p className="text-[9px] text-[#849DB2]">Forecast</p></div>
                <div className="border-l border-[#29445F] pl-2"><p className="text-[10px] text-[#A9BDD0]"><Droplets size={14} className="mr-1 inline text-sky-400"/>Humidity</p><b className="text-[11px] text-white">{numberText(humidity,"%")}</b></div>
                <div className="border-l border-[#29445F] pl-2"><p className="text-[10px] text-[#A9BDD0]"><Wind size={14} className="mr-1 inline"/>Wind</p><b className="text-[11px] text-white">{numberText(wind," km/h")}</b></div><ChevronRight size={17} className="text-[#9AB3C8]"/>
              </button>

              <section className="mt-5">
                <SectionHeading title="Today’s Tasks" action={taskItems.length ? taskItems.length+" pending · View all" : "View all"} onAction={()=>go("farmer-os")}/>
                <div className="overflow-hidden rounded-[17px] border border-[#29445F] bg-[#071A30] divide-y divide-[#1B3851]">
                  {taskItems.length ? taskItems.map((task,index)=> <button key={getId(task)||index} type="button" onClick={()=>go("farmer-os")} className="flex w-full items-center gap-3 px-3 py-3 text-left"><span className="h-5 w-5 shrink-0 rounded-md border border-[#5CBF9D]"/><span className="min-w-0 flex-1"><b className="block truncate text-[11px] font-bold text-white">{first(task?.title,task?.name,task?.task,"Farm task")}</b><small className="mt-1 block text-[9px] text-[#91A9BD]">{first(task?.due_time,task?.due_date,task?.scheduled_at,"Schedule not recorded")} · {first(task?.plot_name,task?.location,task?.category,"Farm operations")}</small></span><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#245B7A] bg-[#0B4D76] text-sky-300"><Droplets size={20}/></span></button>) : <div className="px-3 py-4 text-center"><p className="text-[11px] font-bold text-white">No farm tasks returned yet</p><p className="mt-1 text-[9px] text-[#91A9BD]">Create and schedule work in Farmer Operating System.</p></div>}
                </div>
              </section>

              <section className="mt-5 pb-2">
                <SectionHeading title="Powerful Tools" action="See all" onAction={()=>go("tools")}/>
                <div className="grid grid-cols-4 gap-2">
                  {toolTiles.map((tool)=>{const Icon=tool.icon;return <button key={tool.label} type="button" onClick={()=>{if(tool.route==="farmer-os"){onNavigate?.("shamba/farmer-os");return;}if(tool.route==="diagnostics"){setDiagnosticMode("soil");setDiagnosticFile(null);setDiagnosticResult(null);setDiagnosticError("");go("diagnostics");return;}if(tool.route==="agrodoctor"){go("agrodoctor");return;}if(tool.route==="records"){setRecordTab("Expenses");go("records");return;}go(tool.route);}} className="relative flex min-w-0 flex-col items-center justify-center gap-2 rounded-[15px] border border-[#203D5B] bg-[#0A1D36] px-1 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,.025)]"><span className={`relative flex h-[56px] w-[56px] items-center justify-center rounded-[16px] border border-white/10 bg-gradient-to-br ${tool.tone} text-white shadow-lg` }><Icon size={27} strokeWidth={2.1}/>{tool.badge&&<span className="absolute -right-2 -top-2 rounded-md bg-[#11C981] px-1.5 py-0.5 text-[8px] font-black text-[#04271D]">{tool.badge}</span>}</span><span className="min-h-[24px] text-center text-[9px] font-semibold leading-tight text-[#E2ECF0]">{tool.label}</span></button>;})}
                </div>
              </section>
            </>
          );
        })()}
        {screen === "farms" && (
          <section data-demo="shamba-farms-screen" className="pt-4">
            <div className="flex items-center justify-between gap-2">
              <div><h1 className="text-[21px] font-black">My Farms</h1><p className={"text-[11px] " + MUTED}>Your registered farm portfolio</p></div>
              <button type="button" onClick={() => go("manage")} className={"inline-flex items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-extrabold " + ACTION}><Plus size={14}/>Add Farm</button>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#1A3B52] bg-[#0A2237] px-3 py-2.5"><Search size={15} className="text-[#7C9FB2]"/><input value={farmSearch} onChange={(event) => setFarmSearch(event.target.value)} placeholder="Search farms…" className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-[#6F8A9C]"/></div>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {["All", "Active", "Pending", "Not Approved"].map((label) => <button key={label} type="button" onClick={() => setFarmFilter(label)} className={"shrink-0 rounded-full px-3 py-1.5 text-[10px] font-bold " + (farmFilter === label ? ACTION : "border border-[#24465D] bg-[#0B2338] text-[#9FB6C4]")}>{label}</button>)}
            </div>
            <div className="mt-3 space-y-3">
              {filteredFarms.map((farm) => {
                const verified = rightsVerified(farm);
                const state = String(farm?.legal_verification_status || "not_submitted").toLowerCase();
                return <button key={getId(farm)} type="button" onClick={() => openFarmDetails(farm)} className={PANEL + " flex w-full gap-3 p-3 text-left"}>
                  <img src={farm?.cover_image || farm?.image_url || FARM_PHOTO} alt="" className="h-[66px] w-[66px] shrink-0 rounded-xl object-cover"/>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2"><span className="truncate text-[12px] font-extrabold text-white">{farm?.name || "Unnamed Farm"}</span><span className={"shrink-0 rounded-full px-2 py-1 text-[9px] font-bold " + (verified ? "bg-[#0C664C] text-[#B7F7D8]" : state === "pending" ? "bg-[#73551C] text-[#FFE7A7]" : "bg-[#314354] text-[#C4D1DA]")}>{statusLabel(state)}</span></span>
                    <span className={"mt-1 block truncate text-[10px] " + MUTED}>{first(farm?.primary_crop, farm?.crop_name, farm?.crop_type, "Farm")} · {numberText(farm?.size)} {farm?.size_unit || "acres"}</span>
                    <span className="mt-2 flex items-center gap-3 text-[9px] text-[#9AB5C3]">
                      <span>Health {numberText(first(farm?.health_score, farm?.farm_health_score, farm?.health?.score), "%")}</span>
                      <span>Yield {numberText(first(farm?.expected_yield, farm?.yield_estimate))} t</span>
                      <span>Updated {timeAgo(farm?.updated_at || farm?.created_at)}</span>
                    </span>
                    <span className={"mt-1 block truncate text-[9px] " + MUTED}>{farmLocation(farm)}</span>
                  </span>
                  <ChevronRight size={16} className="mt-1 shrink-0 text-[#64879C]"/>
                </button>;
              })}
              {!loading && filteredFarms.length === 0 && <div className={PANEL + " p-5 text-center"}><Tractor size={26} className="mx-auto text-[#42CF92]"/><p className="mt-2 text-[13px] font-bold text-white">{activeFarms.length ? "No farms match this filter" : "No farms registered yet"}</p><p className={"mt-1 text-[11px] " + MUTED}>{farmerVerified ? "Register a farm to start tracking your operations." : "Complete farmer verification before registering a farm."}</p></div>}
            </div>
          </section>
        )}

        {screen === "detail" && (
          <section className="pt-3">
            {selectedFarm && <>
              <div className="relative overflow-hidden rounded-[20px] border border-[#1F4D64]">
                <img src={farmDetail?.cover_image || farmDetail?.image_url || selectedFarm?.cover_image || FARM_PHOTO} alt="Farm landscape" className="h-[132px] w-full object-cover"/>
                <div className="absolute inset-0 bg-gradient-to-t from-[#031321] via-[#031321]/10 to-transparent"/>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="min-w-0"><h1 className="truncate text-[20px] font-black">{farmDetail?.name || selectedFarm.name || "Farm Details"}</h1><p className={"mt-1 truncate text-[11px] " + MUTED}>{numberText(farmDetail?.size ?? selectedFarm.size)} {farmDetail?.size_unit || selectedFarm.size_unit || "acres"} · {farmLocation(farmDetail || selectedFarm)}</p></div>
                <span className={"rounded-full px-2.5 py-1 text-[10px] font-bold " + (farmVerified ? "bg-[#0B634B] text-[#B5F2D2]" : "bg-[#59481F] text-[#F7DA92]")}>{farmVerified ? "Verified" : statusLabel(selectedFarm?.legal_verification_status)}</span>
              </div>
              <div className="mt-3 flex gap-2 border-b border-[#17384F] pb-2">
                {["Overview", "Crops", "Soil", "History"].map((tab) => <button key={tab} type="button" onClick={() => setDetailTab(tab)} className={"flex-1 pb-1 text-[11px] font-bold " + (detailTab === tab ? "border-b-2 border-[#2AD38F] text-[#47DBA0]" : "text-[#86A1B2]")}>{tab}</button>)}
              </div>
              {!farmVerified && <div className="mt-3 rounded-xl border border-amber-800/60 bg-amber-950/30 p-3 text-[11px] leading-5 text-amber-200">This farm has not passed its separate rights review. Private crop records, farm operations and intelligence remain restricted; public weather and official market information remain available. <button type="button" onClick={() => go("trust")} className="font-bold underline">Review status</button></div>}
              {detailTab === "Overview" && <>
                <button type="button" onClick={() => go("manage")} className={"mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[11px] font-extrabold " + ACTION}><Tractor size={15}/>Farm specifications & registration</button>
                <div className="mt-3 grid grid-cols-2 gap-2">
                <StatTile icon={Sprout} label="Farm health" value={farmVerified ? numberText(farmHealth, "%") : "Locked"} detail={farmVerified ? "Latest backend result" : "Rights review required"}/>
                <StatTile icon={Wheat} label="Expected yield" value={farmVerified ? numberText(expectedYield, " tonnes") : "Locked"} detail="Only server-returned estimates"/>
                <div className={PANEL + " col-span-2 p-3"}>
                  <p className="text-[12px] font-extrabold text-white">Farm information</p>
                  <div className="mt-2 space-y-2 text-[11px]">
                    {[
                      ["County / town", farmLocation(farmDetail || selectedFarm)],
                      ["Soil type", first(farmDetail?.soil_type, selectedFarm.soil_type, "Not recorded")],
                      ["Irrigation", first(farmDetail?.irrigation, selectedFarm.irrigation, "Not recorded")],
                      ["Created", dateLabel(farmDetail?.created_at || selectedFarm.created_at) || "Not recorded"],
                    ].map(([label, value]) => <div key={label} className="flex items-start justify-between gap-3 border-b border-[#17384F] pb-2 last:border-0"><span className={MUTED}>{label}</span><span className="text-right font-semibold text-[#DCE8EE]">{value}</span></div>)}
                  </div>
                </div>
                <div className={PANEL + " col-span-2 p-3"}>
                  <p className="text-[12px] font-extrabold text-white">Recent activities</p>
                  {activities.slice(0, 3).map((item, index) => <div key={getId(item) || index} className="flex items-center gap-2 border-b border-[#17384F] py-2 last:border-0"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#123D36] text-[#55D99A]"><Activity size={14}/></span><span className="min-w-0 flex-1 truncate text-[11px] text-[#D7E5EB]">{item?.type || item?.activity_type || "Farm activity"}</span><span className={"text-[9px] " + MUTED}>{timeAgo(recordDate(item))}</span></div>)}
                  {!activities.length && <p className={"mt-2 text-[11px] " + MUTED}>No activity records returned yet.</p>}
                </div>
                </div>
              </>}
              {detailTab === "Crops" && <div className={PANEL + " mt-3 p-3"}>
                <div className="flex items-center justify-between gap-2"><p className="text-[12px] font-extrabold text-white">Recorded crops</p><button type="button" onClick={() => go("crops")} disabled={!farmVerified} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#20C987] px-2.5 py-2 text-[10px] font-extrabold text-[#05251E] disabled:cursor-not-allowed disabled:opacity-40"><Sprout size={13}/>Crop specifications</button></div>
                {!farmVerified && <p className="mt-2 text-[10px] text-amber-200">Crop records become available after this farm passes its separate rights review.</p>}
                {farmCrops.length ? farmCrops.map((crop, index) => <div key={getId(crop) || index} className="flex items-center gap-3 border-b border-[#17384F] py-3 last:border-0"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#143E36] text-[#56D99B]"><Sprout size={17}/></span><span className="min-w-0 flex-1"><span className="block text-[12px] font-bold text-white">{crop?.name || crop?.crop_name || "Crop"}</span><span className={"text-[10px] " + MUTED}>{crop?.stage || crop?.variety || "Stage not recorded"}</span></span><span className="text-[11px] font-bold text-white">{numberText(crop?.area ?? crop?.size)} {crop?.area_unit || crop?.size_unit || "acres"}</span></div>) : <p className={"mt-2 text-[11px] " + MUTED}>No crop records are attached to this farm.</p>}
              </div>}
              {detailTab === "Soil" && <div className={PANEL + " mt-3 space-y-3 p-3"}>
                <p className="text-[12px] font-extrabold text-white">Soil & water profile</p>
                {[
                  ["Soil type", first(farmDetail?.soil_type, selectedFarm.soil_type, "Not recorded")],
                  ["Water source", first(farmDetail?.water_source, selectedFarm.water_source, "Not recorded")],
                  ["Irrigation", first(farmDetail?.irrigation, selectedFarm.irrigation, "Not recorded")],
                  ["pH", first(farmDetail?.soil_ph, farmDetail?.ph, "Not measured")],
                  ["NPK", first(farmDetail?.npk, "Not measured")],
                ].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-3 border-b border-[#17384F] pb-2 last:border-0"><span className={"text-[11px] " + MUTED}>{label}</span><span className="text-[11px] font-bold text-white">{value}</span></div>)}
                <p className={"text-[10px] leading-4 " + MUTED}>A bare-soil photo cannot measure pH. Use a calibrated meter or chemical test kit; AI can only interpret a visible test strip beside its matching colour chart.</p>
                <button type="button" onClick={() => { setDiagnosticMode("soil"); setDiagnosticFile(null); setDiagnosticResult(null); setDiagnosticError(""); setDiagnosticSaved(false); go("diagnostics"); }} className={"flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[11px] font-extrabold " + ACTION}><FlaskConical size={15}/>Scan soil test / record pH</button>
                <div className="rounded-xl border border-[#1A4056] bg-[#071C2C] p-3">
                  <p className="text-[11px] font-extrabold text-white">Recent soil tests</p>
                  {soilTests.slice(0, 4).map((test, index) => <div key={getId(test) || index} className="mt-2 flex items-center justify-between gap-2 border-b border-[#17384F] pb-2 last:border-0"><span className="min-w-0"><span className="block text-[10px] font-bold text-[#D7E5EB]">{test?.measurement_status === "measured" ? "Measured pH " + test.measured_ph : test?.measurement_status === "uncalibrated_reading" ? "Uncalibrated meter reading " + test.measured_ph : "AI visual estimate only"}</span><span className={"text-[9px] " + MUTED}>{test?.method?.replace(/_/g, " ") || "Soil test"} · {dateLabel(test?.created_at)}</span></span><span className={"text-[9px] " + (test?.calibration_status === "calibrated" ? "text-[#57DDA2]" : "text-amber-300")}>{statusLabel(test?.calibration_status)}</span></div>)}
                  {!soilTests.length && <p className={"mt-2 text-[10px] " + MUTED}>No saved soil tests yet.</p>}
                </div>
              </div>}
              {detailTab === "History" && <div className={PANEL + " mt-3 p-3"}>
                <p className="text-[12px] font-extrabold text-white">Farm history</p>
                {[...activities, ...harvests].sort((a, b) => new Date(recordDate(b) || 0).getTime() - new Date(recordDate(a) || 0).getTime()).slice(0, 12).map((item, index) => <div key={getId(item) || index} className="flex items-center gap-2 border-b border-[#17384F] py-2 last:border-0"><Clock size={14} className="text-[#48D89A]"/><span className="min-w-0 flex-1 truncate text-[11px] text-white">{item?.type || item?.activity_type || item?.name || "Farm record"}</span><span className={"text-[9px] " + MUTED}>{dateLabel(recordDate(item))}</span></div>)}
                {!activities.length && !harvests.length && <p className={"mt-2 text-[11px] " + MUTED}>No farm history records returned.</p>}
              </div>}
              <button type="button" onClick={() => {
                const lat = num(first(farmDetail?.latitude, farmDetail?.lat, selectedFarm?.latitude, selectedFarm?.lat));
                const lng = num(first(farmDetail?.longitude, farmDetail?.lng, selectedFarm?.longitude, selectedFarm?.lng));
                const query = lat !== null && lng !== null ? lat + "," + lng : [farmDetail?.name || selectedFarm?.name, farmLocation(farmDetail || selectedFarm)].filter(Boolean).join(", ");
                if (typeof window !== "undefined") window.open("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query), "_blank", "noopener,noreferrer");
              }} className={"mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[12px] font-extrabold " + ACTION}><MapPin size={15}/>View Farm Map</button>
            </>}
            {!selectedFarm && <div className={PANEL + " mt-4 p-5 text-center"}><p className="text-[13px] font-bold">No farm selected</p><button type="button" onClick={() => go("farms")} className="mt-3 text-[12px] font-bold text-[#45D99A]">Open My Farms</button></div>}
          </section>
        )}

        {screen === "crops" && (
          <section className="pt-3">
            <div className="mb-3 rounded-xl border border-[#244A5E] bg-[#0A2237] p-3 text-[11px] leading-5 text-[#B9CBD6]">Manage crop varieties, seasons, planting and harvest dates, cultivated area and production notes. Crop data is saved through the Shamba backend.</div>
            <Suspense fallback={<div className={PANEL + " p-5 text-center text-[12px] " + MUTED}>Loading crop specifications…</div>}>
              <ShambaCropWorkspace onNavigate={() => go("detail")} />
            </Suspense>
          </section>
        )}

        {screen === "agrodoctor" && <ShambaAgroDoctorPanel />}

        {screen === "diagnostics" && (
          <ShambaDiagnosticsPanel
            mode={diagnosticMode}
            setMode={setDiagnosticMode}
            farm={selectedFarm}
            farmVerified={farmVerified}
            file={diagnosticFile}
            preview={diagnosticPreview}
            result={diagnosticResult}
            busy={diagnosticBusy}
            saving={diagnosticSaving}
            error={diagnosticError}
            saved={diagnosticSaved}
            cropName={cropForScan}
            setCropName={setCropForScan}
            soilMethod={soilMethod}
            setSoilMethod={setSoilMethod}
            measuredPh={soilMeasuredPh}
            setMeasuredPh={setSoilMeasuredPh}
            calibration={soilCalibration}
            setCalibration={setSoilCalibration}
            calibrationDate={soilCalibrationDate}
            setCalibrationDate={setSoilCalibrationDate}
            kitName={soilKitName}
            setKitName={setSoilKitName}
            sampleDepth={soilSampleDepth}
            setSampleDepth={setSoilSampleDepth}
            sampleLocation={soilSampleLocation}
            setSampleLocation={setSoilSampleLocation}
            notes={soilNotes}
            setNotes={setSoilNotes}
            soilTests={soilTests}
            imageInputRef={imageInputRef}
            videoRef={videoRef}
            cameraOpen={cameraOpen}
            onStartCamera={startCamera}
            onStopCamera={stopCamera}
            onCapture={captureCameraPhoto}
            onChooseImage={chooseDiagnosticImage}
            onRun={runDiagnostic}
            onSaveLeaf={saveLeafDiagnostic}
            onSaveSoil={saveSoilTest}
          />
        )}

        {screen === "weather" && (
          <section className="pt-4">
            <div className="flex items-center gap-2 text-[12px] font-bold text-[#4BDD9D]"><MapPin size={16}/>{marketLocation}</div>
            <p className={"mt-1 text-[10px] " + MUTED}>{weather?.updated_at ? "Updated " + fullDateLabel(weather.updated_at) : "Live farm forecast"}</p>

            {weatherUnavailableMessage && <div role="status" className="mt-3 rounded-xl border border-amber-700/50 bg-amber-950/30 p-3"><p className="text-[11px] font-extrabold text-amber-200">Weather service unavailable</p><p className="mt-1 text-[10px] leading-5 text-amber-100/80">{weatherUnavailableMessage}</p></div>}

            <div className={PANEL + " mt-3 p-4"}>
              <div className="flex items-center justify-between">
                <div><div className="text-[35px] font-black">{numberText(currentTemperature, "°C")}</div><div className="text-[12px] text-[#D8E6EC]">{currentCondition || "Condition unavailable"}</div></div>
                <WeatherGlyph condition={currentCondition} size={48}/>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#17384F] pt-3">
                {[["Humidity", humidity, "%", Droplets], ["Wind", wind, " km/h", Wind], ["Rain chance", rainChance, "%", CloudRain]].map(([label, value, suffix, Icon]) => <div key={label}><Icon size={15} className="text-[#50D69B]"/><p className="mt-1 text-[14px] font-extrabold">{numberText(value, suffix)}</p><p className={"text-[9px] " + MUTED}>{label}</p></div>)}
              </div>
            </div>
            {forecast.length > 0 && (
              <div className={PANEL + " mt-3 grid grid-cols-5 gap-1 p-2"}>
                {forecast.slice(0, 5).map((day, index) => (
                  <div key={day?.date || day?.day || index} className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-[#102D43] px-1 py-2 text-center">
                    <span className="truncate text-[9px] font-semibold text-[#B8CBD6]">{day?.day || dateLabel(day?.date || day?.time) || (index === 0 ? "Today" : "")}</span>
                    <WeatherGlyph condition={day?.condition || day?.description || day?.weather} size={18}/>
                    <span className="text-[10px] font-extrabold text-white">{numberText(first(day?.temperature_max_c, day?.max, day?.temperature_max, day?.temp_max))}°</span>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-5"><SectionHeading title="7-Day Forecast"/></div>
            <div className={PANEL + " divide-y divide-[#17384F] px-3"}>
              {forecast.length ? forecast.slice(0, 7).map((day, index) => <div key={day?.date || day?.day || index} className="flex items-center gap-3 py-3"><WeatherGlyph condition={day?.condition || day?.description || day?.weather} size={18}/><span className="min-w-0 flex-1 text-[11px] font-semibold text-white">{day?.day || day?.date || dateLabel(day?.time)}</span><span className="text-[11px] text-[#C1D1DA]">{numberText(first(day?.temperature_min_c, day?.min, day?.temperature_min, day?.temp_min))}°–{numberText(first(day?.temperature_max_c, day?.max, day?.temperature_max, day?.temp_max))}°</span><span className="text-[10px] text-[#73DDA7]">{numberText(first(day?.rain_probability_percent, day?.precipitation_probability, day?.rain_chance), "%")}</span></div>) : <div className="py-5 text-center"><p className="text-[12px] font-bold text-white">"No forecast data returned"</p><p className={"mt-1 text-[10px] " + MUTED}>Shamba displays forecast values only when supplied by the weather service.</p></div>}
            </div>
            <button type="button" onClick={refresh} disabled={refreshing} className={"mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[12px] font-extrabold disabled:opacity-50 " + ACTION}><RefreshCw size={14} className={refreshing ? "animate-spin" : ""}/>Refresh Weather</button>
          </section>
        )}

        {screen === "market" && (
          <section className="pt-4">
            <h1 className="text-[21px] font-black">Market Prices</h1>
            <p className={"mt-1 text-[11px] " + MUTED}>Official KAMIS observations. Prices are shown with their reporting dates; unavailable feeds are never replaced with sample figures.</p>
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#1A3B52] bg-[#0A2237] p-2.5"><MapPin size={14} className="text-[#43D79A]"/><span className="flex-1 text-[11px] text-[#D9E7ED]">{marketLocation}</span><button type="button" onClick={refresh} aria-label="Refresh market" className="text-[#91ADBC]"><RefreshCw size={15}/></button></div>
            {currentFarmId && <button type="button" onClick={saveDeviceLocation} disabled={locationSaving} className="mt-2 w-full rounded-xl border border-[#245A4B] bg-[#0B302D] px-3 py-2.5 text-left text-[11px] font-bold text-[#79E2B2] disabled:opacity-50"><MapPin size={14} className="mr-2 inline"/>{locationSaving ? "Saving GPS location…" : "Use device GPS for this farm"}</button>}
            {locationNotice && <p className="mt-2 rounded-lg border border-[#245A4B] bg-[#082A2A] px-3 py-2 text-[10px] leading-4 text-[#A9E8CB]">{locationNotice}</p>}
            <div className="mt-2 rounded-lg border border-[#1A3B52] bg-[#071B2B] px-3 py-2 text-[10px] text-[#91ADBC]">
              <span className="font-extrabold text-[#5CE1A3]">KAMIS · {marketSourceStatus}</span>
              <span className="ml-2">{marketObservationDate ? "Latest observation: " + fullDateLabel(marketObservationDate) : "No observation date supplied by source"}</span>
            </div>
            <div className="mt-3 flex rounded-xl border border-[#1A3B52] bg-[#0A2237] p-1">
              {["Local Market", "National"].map((tab) => <button key={tab} type="button" onClick={() => setMarketTab(tab)} className={"flex-1 rounded-lg px-3 py-2 text-center text-[11px] font-extrabold " + (marketTab === tab ? "bg-[#1BC987] text-[#05251E]" : "text-[#8BA6B8]")}>{tab}</button>)}
            </div>
            <div className={PANEL + " mt-3 overflow-hidden"}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 border-b border-[#17384F] px-3 py-3 text-[10px] font-bold text-[#7898AB]"><span>Crop</span><span>Price (KES)</span><span>Trend</span></div>
              {marketRows.slice(0, 12).map((item, index) => {
                const name = first(item?.crop_name, item?.name, item?.commodity, item?.product_name, "Market listing");
                const price = first(item?.price_range, item?.price, item?.unit_price, item?.display_price);
                const trend = first(item?.trend, item?.trend_label, item?.price_change_label);
                const unit = first(item?.price_unit, item?.unit, item?.quantity_unit, "Unit not supplied");
                const rowDate = first(item?.observed_date, item?.date, item?.reporting_date);
                const grade = first(item?.grade, item?.classification);
                const locality = first(item?.market, item?.county);
                return <div key={getId(item) || index} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 border-b border-[#17384F] px-3 py-3 last:border-0"><span className="min-w-0"><span className="block truncate text-[11px] font-bold text-white">{name}</span><span className={"block truncate text-[9px] " + MUTED}>{[grade ? "Grade " + grade : "Grade not supplied", unit, locality, rowDate ? "Reported " + fullDateLabel(rowDate) : "Observation date not supplied"].join(" · ")}</span></span><span className="text-[11px] font-extrabold text-white">{typeof price === "object" ? JSON.stringify(price) : (price === undefined ? "—" : String(price))}</span><span className={"text-[10px] font-bold " + (String(trend || "").includes("-") ? "text-rose-400" : "text-[#49DB99]")}>{trend || "No trend history"}</span></div>;
              })}
              {!marketRows.length && <div className="px-4 py-6 text-center"><ShoppingCart size={24} className="mx-auto text-[#48D79A]"/><p className="mt-2 text-[12px] font-bold text-white">{marketTab === "National" ? "No national price feed returned" : "No current price records"}</p><p className={"mt-1 text-[10px] " + MUTED}>{marketTab === "National" ? "National prices will appear when the market service supplies a national dataset." : "Market prices will appear when the backend returns verified location, grade and unit data."}</p></div>}
            </div>
            <div className="mt-3 rounded-xl border border-[#155C4D] bg-[#063C37] p-3.5"><div className="flex items-center gap-2 text-[#5CE1A3]"><Sprout size={17}/><p className="text-[11px] font-extrabold">Market data guidance</p></div><p className="mt-1 text-[10px] leading-4 text-[#B8D9CF]">{first(marketResponse?.message, marketResponse?.insight, marketResponse?.summary, marketResponse?.data?.message, "Only source-reported KAMIS observations are displayed. Confirm grade, unit, buyer, quantity and delivery terms before trading.")}</p></div>
          </section>
        )}

        {screen === "advisor" && (
          <section className="pt-4">
            <div className="flex items-center justify-between"><div><h1 className="text-[21px] font-black">Farm Advisory</h1><p className={"mt-1 text-[11px] " + MUTED}>Farm-aware guidance from RevelaAI</p></div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#103E38] text-[#53DCA0]"><Sprout size={20}/></span></div>
            <div className="mt-4 rounded-[20px] border border-[#1C4C5D] bg-gradient-to-br from-[#08273B] to-[#062F32] p-4">
              <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1DBD88] text-[#03251D]"><Sprout size={17}/></span><span className="text-[12px] font-extrabold">Farm Advisory · Powered by RevelaAI</span></div>
              <div className="mt-4 max-w-[88%] rounded-2xl rounded-tl-sm border border-[#24536A] bg-[#0C3048] p-3 text-[11px] leading-5 text-[#D9E8EF]">Ask about crop selection, planting windows, soil records, farm operations or local market information. Farm-specific guidance is limited to data that has been recorded and approved for use.</div>
              <div className="mt-3 max-w-[88%] rounded-2xl rounded-tl-sm border border-[#24536A] bg-[#0C3048] p-3 text-[11px] leading-5 text-[#D9E8EF]">{recommendations[0]?.recommendation || recommendations[0]?.message || insights?.summary || "No saved farm recommendation is available yet. Open RevelaAI to request a new analysis using the records and live data currently available."}</div>
            </div>
            <div className="mt-4"><SectionHeading title="Suggested questions"/></div>
            <div className="space-y-2">
              {["Which crop fits my farm conditions?","When is the best planting window?","How can I improve soil health?","What farm records should I update?"].map((prompt) => <button key={prompt} type="button" onClick={() => { setAdvisorQuestion(prompt); onOpenAI?.(); }} className={PANEL + " flex w-full items-center justify-between gap-3 p-3 text-left text-[11px] font-semibold text-[#D8E7EE]"}><span>{prompt}</span><ArrowUpRight size={15} className="shrink-0 text-[#4DDB9E]"/></button>)}
            </div>
            <form onSubmit={(event) => { event.preventDefault(); if (advisorQuestion.trim()) onOpenAI?.(); }} className="mt-4 flex items-center gap-2 rounded-full border border-[#24516A] bg-[#0A2237] p-2">
              <input value={advisorQuestion} onChange={(event) => setAdvisorQuestion(event.target.value)} placeholder="Ask anything about your farm…" className="min-w-0 flex-1 bg-transparent px-2 text-[11px] text-white outline-none placeholder:text-[#6E8FA2]"/>
              <button type="submit" disabled={!advisorQuestion.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#27CB8E] text-[#06261F] disabled:opacity-50"><ArrowRight size={17}/></button>
            </form>
            <button type="button" onClick={() => onOpenAI?.()} className={"mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[12px] font-extrabold " + ACTION}><MessageCircle size={15}/>Open Live RevelaAI</button>
          </section>
        )}

        {screen === "records" && (
          <section className="pt-4">
            <h1 className="text-[21px] font-black">{selectedTool?.title === "Irrigation" ? "Irrigation" : "Farm Records"}</h1>
            <p className={"mt-1 text-[11px] " + MUTED}>{selectedTool?.title === "Irrigation" ? "Record and review irrigation events for your selected farm." : "Recorded spending, harvests and activities"}</p>
            <div className="mt-4 flex gap-1 rounded-xl border border-[#1B3D53] bg-[#0A2237] p-1">
              {["Expenses", "Sales", "Activities"].map((tab) => <button key={tab} type="button" onClick={() => setRecordTab(tab)} className={"flex-1 rounded-lg py-2 text-[10px] font-bold " + (recordTab === tab ? ACTION : "text-[#91AABB]")}>{tab}</button>)}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <StatTile icon={ShoppingCart} label="Total expenses" value={kes(expensesTotal)} detail={activities.length + " recorded activities"}/>
              <StatTile icon={BarChart3} label="Recorded sales" value={kes(salesTotal)} detail={harvests.length + " harvest records"}/>
            </div>
            <div className="mt-4 flex items-center justify-between"><p className="text-[12px] font-extrabold text-white">{recordTab} · {records.length}</p><span className={"text-[10px] " + MUTED}>{selectedFarm?.name || "All farms"}</span></div>
            <div className={PANEL + " mt-2 divide-y divide-[#17384F] px-3"}>
              {records.slice(0, 30).map((item, index) => {
                const label = first(item?.name, item?.type, item?.activity_type, item?.crop_name, recordTab === "Sales" ? "Harvest" : "Farm record");
                const amount = first(item?.cost, item?.revenue, item?.sale_amount, item?.total_value, item?.amount);
                const subtitle = first(item?.description, item?.notes, item?.crop_name, dateLabel(recordDate(item)), "Record details unavailable");
                return <div key={getId(item) || index} className="flex items-center gap-3 py-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#143E37] text-[#50D99C]">{recordTab === "Sales" ? <Wheat size={16}/> : recordTab === "Expenses" ? <Package size={16}/> : <Activity size={16}/>}</span><span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-bold text-white">{label}</span><span className={"mt-0.5 block truncate text-[9px] " + MUTED}>{subtitle}</span></span><span className="text-[11px] font-bold text-white">{amount === undefined ? "—" : kes(amount)}</span></div>;
              })}
              {!records.length && <div className="py-6 text-center"><ClipboardListIcon size={24} className="mx-auto text-[#4BD99B]"/><p className="mt-2 text-[12px] font-bold text-white">No {selectedTool?.title === "Irrigation" ? "irrigation activities" : recordTab.toLowerCase()} returned</p><p className={"mt-1 text-[10px] " + MUTED}>Entries appear here after they are saved to the farm records service.</p></div>}
            </div>
            {recordTab === "Sales" && harvestFormOpen && <form onSubmit={saveHarvestRecord} className={PANEL + " mt-3 space-y-3 p-3"}>
              <p className="text-[12px] font-extrabold text-white">Record a harvest</p>
              <label className="block text-[10px] text-[#9CB4C2]">Crop name<input value={harvestCropName} onChange={(event) => setHarvestCropName(event.target.value)} required maxLength={120} placeholder="e.g. Maize" className="mt-1 w-full rounded-lg border border-[#24465D] bg-[#071B2B] p-2.5 text-[11px] text-white"/></label>
              <div className="grid grid-cols-2 gap-2"><label className="block text-[10px] text-[#9CB4C2]">Quantity<input type="number" min="0.001" step="0.001" value={harvestQuantity} onChange={(event) => setHarvestQuantity(event.target.value)} required className="mt-1 w-full rounded-lg border border-[#24465D] bg-[#071B2B] p-2.5 text-[11px] text-white"/></label><label className="block text-[10px] text-[#9CB4C2]">Unit<select value={harvestUnit} onChange={(event) => setHarvestUnit(event.target.value)} className="mt-1 w-full rounded-lg border border-[#24465D] bg-[#071B2B] p-2.5 text-[11px] text-white"><option value="kg">Kilograms</option><option value="tonnes">Tonnes</option><option value="bags">Bags</option><option value="crates">Crates</option><option value="pieces">Pieces</option></select></label></div>
              <div className="grid grid-cols-2 gap-2"><label className="block text-[10px] text-[#9CB4C2]">Quality (optional)<input value={harvestQuality} onChange={(event) => setHarvestQuality(event.target.value)} maxLength={80} placeholder="Grade / quality" className="mt-1 w-full rounded-lg border border-[#24465D] bg-[#071B2B] p-2.5 text-[11px] text-white"/></label><label className="block text-[10px] text-[#9CB4C2]">Harvest date<input type="date" value={harvestDate} onChange={(event) => setHarvestDate(event.target.value)} className="mt-1 w-full rounded-lg border border-[#24465D] bg-[#071B2B] p-2.5 text-[11px] text-white"/></label></div>
              <div className="flex gap-2"><button type="button" onClick={() => setHarvestFormOpen(false)} className="flex-1 rounded-lg border border-[#31536A] py-2.5 text-[11px] font-bold text-[#B8CBD6]">Cancel</button><button type="submit" disabled={harvestSaving} className={"flex-1 rounded-lg py-2.5 text-[11px] font-extrabold disabled:opacity-50 " + ACTION}>{harvestSaving ? "Saving…" : "Save harvest"}</button></div>
            </form>}
            {recordTab !== "Sales" && recordFormOpen && <form onSubmit={saveFarmRecord} className={PANEL + " mt-3 space-y-3 p-3"}>
              <p className="text-[12px] font-extrabold text-white">{selectedTool?.title === "Irrigation" ? "Record irrigation activity" : "New farm activity / expense"}</p>
              <label className="block text-[10px] text-[#9CB4C2]">Record type<select value={recordType} onChange={(event) => setRecordType(event.target.value)} className="mt-1 w-full rounded-lg border border-[#24465D] bg-[#071B2B] p-2.5 text-[11px] text-white"><option value="farm_expense">Farm expense</option><option value="planting">Planting</option><option value="fertilizer_application">Fertilizer application</option><option value="irrigation">Irrigation</option><option value="pest_control">Pest control</option><option value="weeding">Weeding</option><option value="other">Other activity</option></select></label>
              <label className="block text-[10px] text-[#9CB4C2]">Description<input value={recordDescription} onChange={(event) => setRecordDescription(event.target.value)} required maxLength={1000} placeholder="What happened on the farm?" className="mt-1 w-full rounded-lg border border-[#24465D] bg-[#071B2B] p-2.5 text-[11px] text-white placeholder:text-[#6F8A9C]"/></label>
              <div className="grid grid-cols-2 gap-2"><label className="block text-[10px] text-[#9CB4C2]">Cost (KES, optional)<input type="number" min="0" step="0.01" value={recordCost} onChange={(event) => setRecordCost(event.target.value)} placeholder="0" className="mt-1 w-full rounded-lg border border-[#24465D] bg-[#071B2B] p-2.5 text-[11px] text-white"/></label><label className="block text-[10px] text-[#9CB4C2]">Activity date<input type="date" value={recordDate} onChange={(event) => setRecordDate(event.target.value)} className="mt-1 w-full rounded-lg border border-[#24465D] bg-[#071B2B] p-2.5 text-[11px] text-white"/></label></div>
              <div className="flex gap-2"><button type="button" onClick={() => setRecordFormOpen(false)} className="flex-1 rounded-lg border border-[#31536A] py-2.5 text-[11px] font-bold text-[#B8CBD6]">Cancel</button><button type="submit" disabled={recordSaving} className={"flex-1 rounded-lg py-2.5 text-[11px] font-extrabold disabled:opacity-50 " + ACTION}>{recordSaving ? "Saving…" : "Save record"}</button></div>
            </form>}
            <button type="button" onClick={() => { setError(""); if (recordTab === "Sales") setHarvestFormOpen((open) => !open); else setRecordFormOpen((open) => !open); }} disabled={!farmVerified} className={"mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[12px] font-extrabold disabled:opacity-50 " + ACTION}><Plus size={15}/>{recordTab === "Sales" ? (harvestFormOpen ? "Close harvest form" : "Add Harvest Record") : (recordFormOpen ? "Close record form" : "Add Farm Record")}</button>
            {!farmVerified && <p className="mt-2 text-[10px] text-amber-200">Farm rights verification is required to create or edit farm records.</p>}
          </section>
        )}

        {screen === "alerts" && (
          <section className="pt-4">
            <div className="flex items-center justify-between gap-2"><div><h1 className="text-[21px] font-black">Alerts & Notifications</h1><p className={"mt-1 text-[11px] " + MUTED}>{alertCount} unread notifications</p></div><button type="button" onClick={refresh} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#21445A] bg-[#0A2237] text-[#95B0BF]"><RefreshCw size={15}/></button></div>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">{["All", "Weather", "Market", "Farm", "System"].map((tab) => <button key={tab} type="button" onClick={() => setAlertFilter(tab)} className={"shrink-0 rounded-full px-3 py-1.5 text-[10px] font-bold " + (alertFilter === tab ? ACTION : "border border-[#24465D] bg-[#0B2338] text-[#9FB6C4]")}>{tab}</button>)}</div>
            {!farmVerified && selectedFarm && <div className="mt-3 rounded-xl border border-amber-800/60 bg-amber-950/30 p-3 text-[11px] text-amber-200">Farm-specific alerts are shown after the farm rights review is verified.</div>}
            <div className="mt-3 space-y-2">
              {alerts.filter((item) => alertFilter === "All" || String(item?.category || item?.type || item?.source || "").toLowerCase().includes(alertFilter.toLowerCase())).map((alert, index) => {
                const read = Boolean(alert?.read_at || alert?.is_read || alert?.read);
                const type = String(alert?.category || alert?.type || alert?.source || "Farm").toLowerCase();
                const Icon = type.includes("weather") ? CloudRain : type.includes("market") ? BarChart3 : type.includes("system") ? Bell : AlertTriangle;
                return <div key={getId(alert) || index} className={PANEL + " flex items-start gap-3 p-3"}>
                  <span className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-xl " + (read ? "bg-[#18354A] text-[#8CA5B5]" : "bg-[#5A342E] text-[#FF947C]")}><Icon size={17}/></span>
                  <div className="min-w-0 flex-1"><p className="text-[11px] font-extrabold text-white">{alert?.title || alert?.type || "Farm notification"}</p><p className="mt-1 text-[10px] leading-4 text-[#B5C9D3]">{alert?.message || alert?.description || alert?.details || "Open this notification for more information."}</p><p className={"mt-1 text-[9px] " + MUTED}>{timeAgo(alert?.created_at || alert?.updated_at)}</p></div>
                  {!read && <button type="button" onClick={() => markRead(alert)} className="shrink-0 text-[9px] font-bold text-[#53DCA0]">Mark read</button>}
                </div>;
              })}
              {!alerts.length && <div className={PANEL + " p-5 text-center"}><Bell size={24} className="mx-auto text-[#4AD99A]"/><p className="mt-2 text-[12px] font-bold text-white">{farmVerified ? "No notifications returned" : "Notifications unavailable"}</p><p className={"mt-1 text-[10px] " + MUTED}>{farmVerified ? "The alert service returned no notifications for this farm." : "Register and verify your farm to receive farm-specific alerts."}</p></div>}
            </div>
          </section>
        )}

        {screen === "profile" && (
          <section className="pt-4">
            <h1 className="text-[21px] font-black">Profile & Settings</h1>
            <div className={PANEL + " mt-4 flex items-center gap-3 p-4"}>
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#2AD08F] bg-[#153D48] text-[17px] font-black text-white">{String(firstName).slice(0, 1).toUpperCase()}</div>
              <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-extrabold text-white">{first(farmer?.farmer_name, farmer?.full_name, user?.full_name, user?.fullName, user?.name, "Shamba Farmer")}</p><p className={"mt-1 truncate text-[10px] " + MUTED}>{farmer?.phone || user?.phone || user?.email || "Contact details not supplied"}</p><span className="mt-2 inline-flex rounded-full bg-[#0D634C] px-2 py-1 text-[9px] font-bold text-[#B9F4D5]">{farmerVerified ? "Verified farmer" : statusLabel(profileStatus)}</span></div>
            </div>
            <div className="mt-3 space-y-2">
              {[
                { title: "My Profile", subtitle: "Update farmer information", icon: User, action: () => go("manage") },
                { title: "Farm Settings", subtitle: "Manage registered farms", icon: Settings, action: () => go("farms") },
                { title: "Notifications", subtitle: "Alerts and preferences", icon: Bell, action: () => go("alerts") },
                { title: "Trust & Verification", subtitle: "Farmer and farm review status", icon: ShieldCheck, action: () => go("trust") },
                { title: "Plans & Tools", subtitle: "Manage Shamba access", icon: Crown, action: () => go("plans") },
              ].map((item) => { const Icon = item.icon; return <button key={item.title} type="button" onClick={item.action} className={PANEL + " flex w-full items-center gap-3 p-3 text-left"}><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#133B43] text-[#4ED99B]"><Icon size={17}/></span><span className="min-w-0 flex-1"><span className="block text-[11px] font-bold text-white">{item.title}</span><span className={"text-[9px] " + MUTED}>{item.subtitle}</span></span><ChevronRight size={15} className="text-[#7795A7]"/></button>; })}
            </div>
          </section>
        )}

        {screen === "plans" && (
          <section className="pt-4">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#153F35] text-[#5BE3A2]"><Sprout size={21}/></span><div><h1 className="text-[20px] font-black">Shamba Plans & Tools</h1><p className={"text-[10px] " + MUTED}>Choose a plan to unlock farm tools</p></div><Crown size={19} className="ml-auto text-amber-300"/></div>
            <div className="mt-4 rounded-2xl border border-[#1B594B] bg-gradient-to-br from-[#073D37] to-[#092A36] p-4"><p className="text-[11px] font-extrabold text-[#67E3AA]">SUBSCRIPTION & ENTITLEMENTS</p><p className="mt-2 text-[12px] font-semibold leading-5 text-white">Plan availability, trial status, active subscription and checkout readiness are retrieved by the Revenue Engine below.</p><button type="button" onClick={refresh} className="mt-3 rounded-lg border border-[#2C795F] px-3 py-2 text-[10px] font-bold text-[#7BE7B1]">Refresh Shamba workspace</button></div>
            <div className="mt-4 rounded-2xl border border-[#163D50] bg-[#0A2237] p-3.5"><SectionHeading title="Shamba modules"/>{["Farm portfolio", "Weather & Forecast", "Official Market Prices", "Crop & Soil Diagnostics", "AI Farm Advisor", "Farm Records & Harvests", "Alerts & Notifications"].map((name) => <div key={name} className="border-b border-[#17384F] py-2 text-[11px] text-[#D1E1E9] last:border-0">{name}</div>)}</div>
            <div className="mt-4 rounded-2xl border border-[#163D50] bg-[#0A2237] p-3.5"><HubRevenueOffers hub="shamba" compact /></div>
          </section>
        )}

        {screen === "manage" && (
          <section className="pt-3">
            <div className="mb-3 flex items-center justify-between gap-2"><div><h1 className="text-[20px] font-black">Farm Management</h1><p className={"text-[10px] " + MUTED}>Farmer profile and farm registration</p></div><button type="button" onClick={() => go("farms")} className="text-[11px] font-bold text-[#4BDD9D]">Back to farms</button></div>
            <div className="dark overflow-hidden rounded-2xl">
              <Suspense fallback={<div className={PANEL + " p-5 text-center text-[12px] " + MUTED}>Opening the secure farm registration form…</div>}>
                <ShambaFarmSetup onNavigate={(target) => {
                  if (String(target || "").toLowerCase().includes("trust")) go("trust");
                  else go("farms");
                }} />
              </Suspense>
            </div>
          </section>
        )}

        {screen === "trust" && (
          <section className="pt-4">
            <div className="mb-3 rounded-2xl border border-[#244A5E] bg-[#0A2237] p-4"><ShieldCheck size={22} className="text-[#4BDD9D]"/><h1 className="mt-2 text-[17px] font-black">Trust & Verification</h1><p className={"mt-1 text-[11px] leading-5 " + MUTED}>Farmer profile verification and each farm's rights review are separate checks.</p><div className="mt-4 space-y-3 text-[11px]"><div className="flex items-center justify-between gap-2"><span className={MUTED}>Farmer profile</span><b>{statusLabel(profileStatus)}</b></div><div className="flex items-center justify-between gap-2"><span className={MUTED}>Farm rights review</span><b>{statusLabel(selectedFarm?.legal_verification_status)}</b></div></div></div>
            <div className="dark overflow-hidden rounded-2xl">
              <Suspense fallback={<div className={PANEL + " p-5 text-center text-[12px] " + MUTED}>Opening the farm verification workspace…</div>}>
                <ShambaTrustWorkspace />
              </Suspense>
            </div>
          </section>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#18394F] bg-[#041625]/95 px-2 pt-2 pb-[calc(7px+env(safe-area-inset-bottom))] backdrop-blur-xl">
        <div className="mx-auto flex max-w-[560px] items-center gap-1">
          {[
            { key: "home", label: "Home", icon: Home },
            { key: "farms", label: "Farms", icon: Tractor },
            { key: "market", label: "Market", icon: ShoppingCart },
            { key: "alerts", label: "Alerts", icon: Bell },
          ].map((item) => { const Icon = item.icon; const active = screen === item.key || (item.key === "farms" && screen === "detail"); return <button key={item.key} type="button" onClick={() => go(item.key)} data-demo={"shamba-nav-" + item.key} aria-current={active ? "page" : undefined} className={"relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 " + (active ? "text-[#42D99A]" : "text-[#6F8D9F]")}><span className="relative"><Icon size={18}/>{item.key === "alerts" && alertCount > 0 && <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[8px] font-black text-white">{alertCount}</span>}</span><span className="text-[9px] font-bold">{item.label}</span></button>; })}
          <button type="button" onClick={() => go("tools")} className={"flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 " + (screen === "tools" || screen === "tool" ? "text-[#42D99A]" : "text-[#6F8D9F]")}><MoreHorizontal size={18}/><span className="text-[9px] font-bold">More</span></button>
        </div>
      </nav>

    </div>
  );
}

function ClipboardListIcon(props) { return <Activity {...props}/>; }

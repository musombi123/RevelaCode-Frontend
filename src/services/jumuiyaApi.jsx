// src/services/jumuiyaApi.jsx

import { useCallback, useMemo } from "react";
import { useAuth } from "@/context/AuthContext.jsx";
import { BACKEND_ORIGIN } from "@/config/serviceOrigins.js";
import {
  createOfflineQueuedError,
  isBrowserOffline,
  offlineScopeForUser,
  queueOfflineMutation,
  readCachedApiResponse,
  writeCachedApiResponse,
} from "@/services/offlineHubSync.js";

// =========================================================
// BACKEND CONFIGURATION
// =========================================================

const API_URL = BACKEND_ORIGIN;

function normalizeBackendBase(value) {
  let base = String(value || "").trim();

  if (!base) {
    return "";
  }

  base = base.replace(/\/+$/, "");
  base = base.replace(/\/api\/jumuiya$/i, "");
  base = base.replace(/\/api$/i, "");

  return base.replace(/\/+$/, "");
}

export const BASE_URL = normalizeBackendBase(API_URL);
export const API_ROOT = `${BASE_URL}/api/jumuiya`;

// =========================================================
// CUSTOM API ERROR
// =========================================================

export class JumuiyaAPIError extends Error {
  constructor(
    message,
    status = 0,
    code = "request_failed",
    details = null,
  ) {
    super(message);

    this.name = "JumuiyaAPIError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// =========================================================
// PATH AND QUERY HELPERS
// =========================================================

function normalizeApiPath(path) {
  const rawPath = String(path || "").trim();

  if (!rawPath) {
    return "";
  }

  if (/^https?:\/\//i.test(rawPath)) {
    throw new JumuiyaAPIError(
      "Pass an API path, not a complete external URL.",
      0,
      "invalid_api_path",
    );
  }

  if (/^\/api\/jumuiya(?:\/|$)/i.test(rawPath)) {
    return rawPath.replace(/^\/api\/jumuiya/i, "");
  }

  return rawPath.startsWith("/")
    ? rawPath
    : `/${rawPath}`;
}

function withQuery(path, values = {}) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(values)) {
    if (
      value === undefined ||
      value === null ||
      value === ""
    ) {
      continue;
    }

    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (
          item !== undefined &&
          item !== null &&
          item !== ""
        ) {
          params.append(key, String(item));
        }
      });

      continue;
    }

    params.set(key, String(value));
  }

  const query = params.toString();

  return query ? `${path}?${query}` : path;
}

function encodeId(value, name = "ID") {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ""
  ) {
    throw new JumuiyaAPIError(
      `${name} is required for this request.`,
      0,
      "missing_resource_id",
    );
  }

  return encodeURIComponent(String(value));
}

function isFormData(value) {
  return (
    typeof FormData !== "undefined" &&
    value instanceof FormData
  );
}

// =========================================================
// RESPONSE PARSER
// =========================================================

async function parseResponse(response) {
  const contentType =
    response.headers.get("content-type") || "";

  let payload = null;

  if (response.status !== 204) {
    if (contentType.toLowerCase().includes("json")) {
      payload = await response.json().catch(() => null);
    } else {
      const responseText = await response
        .text()
        .catch(() => "");

      if (responseText) {
        payload = {
          message: responseText.slice(0, 2000),
        };

        // Support JSON responses from servers with a missing
        // or incorrect content-type header.
        try {
          payload = JSON.parse(responseText);
        } catch {
          // Keep the response text as a message.
        }
      }
    }
  }

  if (!response.ok) {
    if (response.status >= 500) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("revelacode:connection-state", { detail: { state: "poor" } }));
      }
      throw new JumuiyaAPIError(
        "Poor connection — this RevelaCode service is temporarily unavailable. Please try again shortly.",
        response.status,
        "service_unavailable",
      );
    }
    const errorData = payload?.error;
    const message =
      errorData?.message ||
      payload?.message ||
      payload?.detail ||
      "Your request could not be completed. Please check the details and try again.";

    throw new JumuiyaAPIError(
      message,
      response.status,
      errorData?.code || payload?.code || `http_${response.status}`,
    );
  }

  if (payload?.success === false) {
    throw new JumuiyaAPIError(
      payload?.error?.message ||
        payload?.message ||
        "The Jumuiya API rejected the request.",
      response.status,
      payload?.error?.code || "request_failed",
      payload?.error?.details || null,
    );
  }

  return payload;
}

// =========================================================
// RESPONSE DATA NORMALIZATION
// =========================================================

export function extractData(payload) {
  if (
    payload &&
    typeof payload === "object" &&
    Object.prototype.hasOwnProperty.call(payload, "data")
  ) {
    return payload.data;
  }

  return payload;
}

// =========================================================
// CENTRAL REQUEST ENGINE
// =========================================================

async function performRequest(
  fetcher,
  path,
  options = {},
) {
  if (!BASE_URL) {
    throw new JumuiyaAPIError(
      "The Jumuiya backend URL is not configured. Set VITE_API_URL, VITE_REVELACODE_URL, or VITE_BACKEND_URL.",
      0,
      "backend_url_missing",
    );
  }

  let parsedBase;

  try {
    parsedBase = new URL(BASE_URL);
  } catch {
    throw new JumuiyaAPIError(
      "The configured backend URL is invalid. Set an environment variable to a valid backend origin.",
      0,
      "backend_url_invalid",
      {
        configuredBase: BASE_URL,
      },
    );
  }

  if (!["https:", "http:"].includes(parsedBase.protocol)) {
    throw new JumuiyaAPIError(
      "The backend URL must use HTTP or HTTPS.",
      0,
      "backend_protocol_invalid",
    );
  }

  const normalizedPath = normalizeApiPath(path);
  const url = `${API_ROOT}${normalizedPath}`;

  const {
    body,
    headers = {},
    offlineScope = "",
    cacheScope = offlineScope,
    ...rest
  } = options;
  const method = String(rest.method || "GET").toUpperCase();
  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has("Accept")) requestHeaders.set("Accept", "application/json");
  if (method !== "GET" && !requestHeaders.has("Idempotency-Key")) {
    const mutationId = typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : "mutation-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    requestHeaders.set("Idempotency-Key", mutationId);
  }

  if (cacheScope && method === "GET" && isBrowserOffline()) {
    const cached = await readCachedApiResponse(cacheScope, url);
    if (cached.hit) return cached.payload;
  }

  if (offlineScope && method !== "GET" && isBrowserOffline()) {
    const queued = await queueOfflineMutation({ scope: offlineScope, url, method, body, headers: requestHeaders });
    if (queued) throw createOfflineQueuedError();
  }

  let requestBody = body;

  if (
    body !== undefined &&
    body !== null &&
    !isFormData(body) &&
    typeof body !== "string" &&
    !(body instanceof URLSearchParams)
  ) {
    requestBody = JSON.stringify(body);

    if (!requestHeaders.has("Content-Type")) {
      requestHeaders.set(
        "Content-Type",
        "application/json",
      );
    }
  }

  if (typeof fetcher !== "function") {
    throw new JumuiyaAPIError(
      "Authentication request support is unavailable. Check AuthContext.jsx.",
      0,
      "fetcher_unavailable",
    );
  }

  let response;

  try {
    response = await fetcher(url, {
      ...rest,
      headers: requestHeaders,
      body: requestBody,
    });
  } catch (cause) {
    const originalMessage =
      cause?.message || "Unknown browser network error";

    console.error("[Jumuiya API] Network request failed.", {
      method: rest.method || "GET",
      url,
      message: originalMessage,
      hint:
        "Check the configured backend URL, server availability, CORS, TLS, network connectivity, and backend logs.",
    });

    if (cacheScope && method === "GET") {
      const cached = await readCachedApiResponse(cacheScope, url);
      if (cached.hit) return cached.payload;
    }

    if (offlineScope && method !== "GET") {
      const queued = await queueOfflineMutation({
        scope: offlineScope,
        url,
        method,
        body,
        headers: requestHeaders,
        deliveryUncertain: true,
      });
      if (queued) throw createOfflineQueuedError({ needsReview: true });
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("revelacode:connection-poor"));
    }
    throw new JumuiyaAPIError(
      "Poor connection. Please try again when your internet connection is stable.",
      0,
      "network_error",
    );
  }

  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("revelacode:connection-restored"));
  const payload = await parseResponse(response);
  if (typeof window !== "undefined" && response.ok) {
    window.dispatchEvent(new CustomEvent("revelacode:connection-state", { detail: { state: "online" } }));
  }
  if (cacheScope && method === "GET" && response.ok) {
    await writeCachedApiResponse(cacheScope, url, payload);
  }
  return payload;
}

// =========================================================
// MAIN JUMUIYA API HOOK
//
// Responsibilities:
//   Identity
//   Wallet
//   Marketplace
//   Biashara
//   Shamba
//   Community
//
// Elimu has its own service in:
//   src/services/elimuApi.jsx
// =========================================================

export function useJumuiyaApi() {
  const {
    authFetch,
    getAccessToken,
    isAuthenticated,
    isGuest,
    user,
  } = useAuth();
  const offlineScope = offlineScopeForUser(user);

  // -------------------------------------------------------
  // REQUEST
  // -------------------------------------------------------

  const request = useCallback(
    (path, options = {}) => {
      const { businessId = "", ...requestOptions } = options;
      const cacheScope = businessId ? offlineScopeForUser(user, businessId) : offlineScope;
      const headers = { ...(requestOptions.headers || {}) };
      if (businessId) headers["X-Business-ID"] = String(businessId);
      return performRequest(authFetch, path, {
        ...requestOptions,
        headers,
        offlineScope,
        cacheScope,
      });
    },
    [authFetch, offlineScope, user],
  );

  // -------------------------------------------------------
  // HTTP METHODS
  // -------------------------------------------------------

  const get = useCallback(
    (path, options = {}) =>
      request(path, {
        ...options,
        method: "GET",
      }),
    [request],
  );

  const post = useCallback(
    (path, body = {}, options = {}) =>
      request(path, {
        ...options,
        method: "POST",
        body,
      }),
    [request],
  );

  const put = useCallback(
    (path, body = {}, options = {}) =>
      request(path, {
        ...options,
        method: "PUT",
        body,
      }),
    [request],
  );

  const patch = useCallback(
    (path, body = {}, options = {}) =>
      request(path, {
        ...options,
        method: "PATCH",
        body,
      }),
    [request],
  );

  const del = useCallback(
    (path, options = {}) =>
      request(path, {
        ...options,
        method: "DELETE",
      }),
    [request],
  );

  // -------------------------------------------------------
  // DATA HELPERS
  // -------------------------------------------------------

  const getData = useCallback(
    async (path, options) =>
      extractData(await get(path, options)),
    [get],
  );

  const postData = useCallback(
    async (path, data = {}, options = {}) =>
      extractData(await post(path, data, options)),
    [post],
  );

  const putData = useCallback(
    async (path, data = {}, options = {}) =>
      extractData(await put(path, data, options)),
    [put],
  );

  const patchData = useCallback(
    async (path, data = {}, options = {}) =>
      extractData(await patch(path, data, options)),
    [patch],
  );

  const deleteData = useCallback(
    async (path, options = {}) =>
      extractData(await del(path, options)),
    [del],
  );

  // -------------------------------------------------------
  // STABLE PUBLIC API
  // -------------------------------------------------------

  return useMemo(
    () => ({
      // ===================================================
      // GENERIC HTTP
      // ===================================================

      request,
      get,
      post,
      put,
      patch,
      del,

      isAuthenticated,
      isGuest,
      getAccessToken,

      // ===================================================
      // IDENTITY
      // ===================================================

      getIdentity: () =>
        getData("/identity/me"),

      updateIdentityProfile: (data) =>
        putData("/identity/profile", data),

      // ===================================================
      // WALLET
      // ===================================================

      getWalletLedger: () =>
        getData("/wallet/ledger"),

      recordWalletTransaction: (data) =>
        postData("/wallet/transactions", data),

      // ===================================================
      // MARKETPLACE
      // ===================================================

      getMarketplaceListings: (
        { hub = "", category = "" } = {},
      ) =>
        getData(
          withQuery("/marketplace/listings", {
            hub,
            category,
          }),
        ),

      createMarketplaceListing: (data) =>
        postData("/marketplace/listings", data),

      deleteMarketplaceListing: (listingId) =>
        deleteData(
          `/marketplace/listings/${encodeId(listingId, "Listing ID")}`,
        ),

      // ===================================================
      // BIASHARA — BUSINESS
      // ===================================================

      getBiasharaHealth: () =>
        getData("/biashara/health"),

      getBusiness: () =>
        getData("/biashara/business"),

      getBiasharaBusiness: () =>
        getData("/biashara/business"),

      saveBusiness: (data) =>
        postData("/biashara/business", data),

      createBiasharaBusiness: (data) =>
        postData("/biashara/business", data),

      // ===================================================
      // BIASHARA — BUSINESS WEBSITE
      // ===================================================

      getBiasharaWebsiteSettings: () =>
        getData("/biashara/website"),

      saveBiasharaWebsiteSettings: (data) =>
        putData("/biashara/website", data),

      getBiasharaWebsiteInquiries: ({ limit = 30 } = {}) =>
        getData(withQuery("/biashara/website/inquiries", { limit })),

      // ===================================================
      // BIASHARA — PRODUCTS
      // ===================================================

      getProducts: (
        {
          status = "",
          category = "",
          search = "",
          limit = 50,
        } = {},
      ) =>
        getData(
          withQuery("/biashara/products", {
            status,
            category,
            search,
            limit,
          }),
        ),

      getBiasharaProducts: (
        {
          status = "",
          category = "",
          search = "",
          limit = 50,
        } = {},
        options = {},
      ) =>
        getData(
          withQuery("/biashara/products", {
            status,
            category,
            search,
            limit,
          }),
          options,
        ),

      createProduct: (data) =>
        postData("/biashara/products", data),

      createBiasharaProduct: (data, options = {}) =>
        postData("/biashara/products", data, options),

      updateProduct: (productId, data) =>
        putData(
          `/biashara/products/${encodeId(productId, "Product ID")}`,
          data,
        ),

      updateBiasharaProduct: (businessId, productId, data) =>
        putData(
          `/biashara/products/${encodeId(productId, "Product ID")}`,
          data,
          { businessId },
        ),

      deleteProduct: (productId) =>
        deleteData(
          `/biashara/products/${encodeId(productId, "Product ID")}`,
        ),

      deleteBiasharaProduct: (businessId, productId) =>
        deleteData(
          `/biashara/products/${encodeId(productId, "Product ID")}`,
          { businessId },
        ),

      // ===================================================
      // BIASHARA — SERVICES
      // ===================================================

      getBiasharaServices: ({ status = "", search = "", limit = 100 } = {}, options = {}) =>
        getData(withQuery("/biashara/services", { status, search, limit }), options),

      createBiasharaService: (data, options = {}) =>
        postData("/biashara/services", data, options),

      updateBiasharaService: (businessId, serviceId, data) =>
        putData(`/biashara/services/${encodeId(serviceId, "Service ID")}`, data, { businessId }),

      deleteBiasharaService: (businessId, serviceId) =>
        deleteData(`/biashara/services/${encodeId(serviceId, "Service ID")}`, { businessId }),

      // ===================================================
      // BIASHARA — INVENTORY
      // ===================================================

      getLowStockProducts: (threshold) =>
        getData(
          withQuery("/biashara/inventory/low-stock", {
            threshold,
          }),
        ),

      getBiasharaLowStock: (threshold) =>
        getData(
          withQuery("/biashara/inventory/low-stock", {
            threshold,
          }),
        ),

      adjustInventory: (productId, data) =>
        postData(
          `/biashara/inventory/${encodeId(productId, "Product ID")}/adjust`,
          data,
        ),

      adjustBiasharaInventory: (businessId, productId, data) =>
        postData(
          `/biashara/inventory/${encodeId(productId, "Product ID")}/adjust`,
          data,
          { businessId },
        ),

      getInventoryHistory: (
        { productId = "", limit = 50 } = {},
      ) =>
        getData(
          withQuery("/biashara/inventory/history", {
            product_id: productId,
            limit,
          }),
        ),

      getBiasharaInventoryHistory: (
        { productId = "", limit = 50 } = {},
      ) =>
        getData(
          withQuery("/biashara/inventory/history", {
            product_id: productId,
            limit,
          }),
        ),

      // ===================================================
      // BIASHARA — CUSTOMERS
      // ===================================================

      getCustomers: (
        { search = "", limit = 50 } = {},
      ) =>
        getData(
          withQuery("/biashara/customers", {
            search,
            limit,
          }),
        ),

      getBiasharaCustomers: (
        { search = "", limit = 50 } = {}, options = {},
      ) =>
        getData(
          withQuery("/biashara/customers", {
            search,
            limit,
          }), options,
        ),

      createCustomer: (data) =>
        postData("/biashara/customers", data),

      createBiasharaCustomer: (businessId, data) =>
        postData("/biashara/customers", data, { businessId }),

      // ===================================================
      // BIASHARA — ORDERS
      // ===================================================

      getOrders: (
        { status = "", limit = 50 } = {},
      ) =>
        getData(
          withQuery("/biashara/orders", {
            status,
            limit,
          }),
        ),

      getBiasharaOrders: (
        { status = "", limit = 50 } = {}, options = {},
      ) =>
        getData(
          withQuery("/biashara/orders", {
            status,
            limit,
          }), options,
        ),

      createOrder: (data) =>
        postData("/biashara/orders", data),

      createBiasharaOrder: (businessId, data) =>
        postData("/biashara/orders", data, { businessId }),

      getOrder: (orderId) =>
        getData(
          `/biashara/orders/${encodeId(orderId, "Order ID")}`,
        ),

      getBiasharaOrder: (orderId) =>
        getData(
          `/biashara/orders/${encodeId(orderId, "Order ID")}`,
        ),

      updateOrderStatus: (orderId, status) =>
        patchData(
          `/biashara/orders/${encodeId(orderId, "Order ID")}/status`,
          { status },
        ),

      updateBiasharaOrderStatus: (businessId, orderId, status) =>
        patchData(
          `/biashara/orders/${encodeId(orderId, "Order ID")}/status`,
          { status },
          { businessId },
        ),

      // ===================================================
      // BIASHARA — SALES
      // ===================================================

      recordSale: (data) =>
        postData("/biashara/sales", data),

      recordBiasharaSale: (businessId, data) =>
        postData("/biashara/sales", data, { businessId }),

      // ===================================================
      // BIASHARA — EXPENSES
      // ===================================================

      getExpenses: ({ limit = 50 } = {}) =>
        getData(
          withQuery("/biashara/expenses", { limit }),
        ),

      getBiasharaExpenses: ({ limit = 50 } = {}) =>
        getData(
          withQuery("/biashara/expenses", { limit }),
        ),

      createExpense: (data) =>
        postData("/biashara/expenses", data),

      createBiasharaExpense: (data) =>
        postData("/biashara/expenses", data),

      // ===================================================
      // BIASHARA — DASHBOARD
      // ===================================================

      getBiasharaDashboard: (businessId) =>
        getData("/biashara/dashboard", { businessId }),

      // ===================================================
      // BIASHARA — SALES FORECAST AND PRICING REVIEW
      // ===================================================

      getBiasharaBusinessForecast: ({
        forecastDays = 7,
        targetMarginPercent = 25,
      } = {}, options = {}) =>
        getData(
          withQuery("/biashara/intelligence/business-forecast", {
            forecast_days: forecastDays,
            target_margin_percent: targetMarginPercent,
          }), options,
        ),

      // ===================================================
      // BIASHARA — WORKSPACE CONTRACTS
      // ===================================================

      getBiasharaInvoices: (businessId) => getData("/biashara/finance/invoices", { businessId }),
      createBiasharaInvoice: (businessId, data) => postData("/biashara/finance/invoices", data, { businessId }),
      allocateBiasharaInvoicePayment: (businessId, invoiceId, data) =>
        postData(`/biashara/finance/invoices/${encodeId(invoiceId, "Invoice ID")}/allocations`, data, { businessId }),
      getBiasharaInvoiceAllocations: (businessId, invoiceId) =>
        getData(`/biashara/finance/invoices/${encodeId(invoiceId, "Invoice ID")}/allocations`, { businessId }),

      getBiasharaAutomationRules: (businessId) => getData("/biashara/automations/rules", { businessId }),
      createBiasharaAutomationRule: (businessId, data) => postData("/biashara/automations/rules", data, { businessId }),
      updateBiasharaAutomationRule: (businessId, ruleId, data) =>
        patchData(`/biashara/automations/rules/${encodeId(ruleId, "Automation rule ID")}`, data, { businessId }),

      getBiasharaSyncJobs: (businessId) => getData("/biashara/sync/jobs", { businessId }),
      createBiasharaSyncJob: (businessId, data) => postData("/biashara/sync/jobs", data, { businessId }),

      getBiasharaTeam: (businessId) => getData("/biashara/team", { businessId }),
      inviteBiasharaTeamMember: (businessId, data) => postData("/biashara/team/invitations", data, { businessId }),
      acceptBiasharaTeamInvitation: (data, options = {}) =>
        postData("/biashara/team/invitations/accept", data, options),
      removeBiasharaTeamMember: (businessId, memberId) =>
        deleteData(`/biashara/team/members/${encodeId(memberId, "Member ID")}`, { businessId }),

      getBiasharaBusinesses: () => getData("/biashara/businesses"),
      setActiveBiasharaBusiness: (businessId) =>
        postData("/biashara/businesses/active", { business_id: businessId }),

      // ===================================================
      // BIASHARA — FACTORY / MANUFACTURING
      // ===================================================

      getBiasharaFactoryOverview: (businessId) => getData("/biashara/factory/overview", { businessId }),
      getBiasharaProductionBatches: (businessId) => getData("/biashara/factory/production/batches", { businessId }),
      createBiasharaProductionBatch: (businessId, data) => postData("/biashara/factory/production/batches", data, { businessId }),
      completeBiasharaProductionBatch: (businessId, batchId, data) =>
        postData(`/biashara/factory/production/batches/${encodeId(batchId, "Batch ID")}/complete`, data, { businessId }),
      getBiasharaQualityChecks: (businessId) => getData("/biashara/factory/quality/checks", { businessId }),
      inspectBiasharaQuality: (businessId, data) => postData("/biashara/factory/quality/checks", data, { businessId }),
      getBiasharaMachines: (businessId) => getData("/biashara/factory/machines", { businessId }),
      createBiasharaMachine: (businessId, data) => postData("/biashara/factory/machines", data, { businessId }),
      recordBiasharaMachineReading: (businessId, machineId, data) =>
        postData(`/biashara/factory/machines/${encodeId(machineId, "Machine ID")}/readings`, data, { businessId }),
      getBiasharaFactoryAlerts: (businessId) => getData("/biashara/factory/alerts", { businessId }),
      getBiasharaIntegrationsStatus: (businessId) => getData("/biashara/integrations/status", { businessId }),
      startBiasharaInvoiceMpesa: (businessId, invoiceId, phone, idempotencyKey) =>
        postData(`/biashara/finance/invoices/${encodeId(invoiceId, "Invoice ID")}/mpesa/stk-push`, { phone }, { businessId, headers: { "Idempotency-Key": idempotencyKey } }),
      getBiasharaInvoiceMpesaStatus: (businessId, invoiceId) =>
        getData(`/biashara/finance/invoices/${encodeId(invoiceId, "Invoice ID")}/mpesa/status`, { businessId }),
      refreshBiasharaInvoiceMpesa: (businessId, invoiceId) =>
        postData(`/biashara/finance/invoices/${encodeId(invoiceId, "Invoice ID")}/mpesa/refresh`, {}, { businessId }),

      // ===================================================
      // BIASHARA — HR AND ATTENDANCE
      // ===================================================

      getBiasharaEmployees: (businessId) => getData("/biashara/hr/employees", { businessId }),
      createBiasharaEmployee: (businessId, data) => postData("/biashara/hr/employees", data, { businessId }),
      updateBiasharaEmployee: (businessId, employeeId, data) =>
        patchData(`/biashara/hr/employees/${encodeId(employeeId, "Employee ID")}`, data, { businessId }),
      getBiasharaAttendance: (businessId, params = {}) =>
        getData(withQuery("/biashara/hr/attendance", params), { businessId }),
      getBiasharaMyAttendance: (businessId) => getData("/biashara/hr/attendance/me", { businessId }),
      clockInBiashara: (businessId, data = {}) => postData("/biashara/hr/attendance/clock-in", data, { businessId }),
      clockOutBiashara: (businessId, data = {}) => postData("/biashara/hr/attendance/clock-out", data, { businessId }),

      // ===================================================
      // SHAMBA — HEALTH AND FARMER
      // ===================================================

      getShambaHealth: () =>
        getData("/shamba/health"),

      getFarmer: () =>
        getData("/shamba/farmer"),

      saveFarmer: (data) =>
        postData("/shamba/farmer", data),

      uploadFarmerEvidence: (file) => {
        const formData = new FormData();
        formData.append("file", file);
        return postData("/shamba/farmer/evidence", formData);
      },

      downloadFarmerEvidence: async (fileId) => {
        const response = await authFetch(
          `${API_ROOT}/shamba/farmer/evidence/${encodeId(fileId, "Evidence ID")}`,
          { method: "GET", headers: { Accept: "*/*" } },
        );
        if (!response.ok) {
          let message = "Unable to open farmer evidence.";
          try {
            const payload = await response.json();
            message = payload?.error?.message || payload?.message || message;
          } catch { /* keep the safe fallback */ }
          throw new JumuiyaAPIError(message, response.status, "evidence_download_failed");
        }
        const blob = await response.blob();
        const disposition = response.headers.get("content-disposition") || "";
        const match = disposition.match(/filename="?([^";]+)"?/i);
        return { blob, filename: match?.[1] || "farmer-evidence" };
      },

      getFarmerVerificationQueue: () =>
        getData("/shamba/farmer/verification-queue"),

      reviewFarmerProfile: (farmerId, data) =>
        postData(
          `/shamba/farmer/${encodeId(farmerId, "Farmer ID")}/review`,
          data,
        ),

      // ===================================================
      // SHAMBA — TRUST, FARM RIGHTS, AND SAFETY
      // Uses existing authenticated Shamba trust routes only.
      // ===================================================

      getShambaTrustOverview: () =>
        getData("/shamba/trust/overview"),

      submitFarmRightsVerification: (farmId, data) =>
        postData(
          `/shamba/trust/farms/${encodeId(farmId, "Farm ID")}/verification`,
          data,
        ),

      getFarmRightsVerificationQueue: () =>
        getData("/shamba/trust/verification-queue"),

      reviewFarmRightsVerification: (farmId, data) =>
        postData(
          `/shamba/trust/farms/${encodeId(farmId, "Farm ID")}/verification/review`,
          data,
        ),

      createShambaSafetyReport: (data) =>
        postData("/shamba/trust/safety-reports", data),

      getShambaSafetyReports: () =>
        getData("/shamba/trust/safety-reports"),

      reviewShambaSafetyReport: (reportId, data) =>
        postData(
          `/shamba/trust/safety-reports/${encodeId(reportId, "Report ID")}/review`,
          data,
        ),

      // ===================================================
      // SHAMBA — FARMS
      // ===================================================

      getFarms: () =>
        getData("/shamba/farms"),

      getFarmWeather: (farmId, { refresh = false } = {}) =>
        getData(
          withQuery(
            `/shamba/farms/${encodeId(farmId, "Farm ID")}/weather`,
            { refresh: refresh ? "true" : "" },
          ),
        ),

      createFarm: (data) =>
        postData("/shamba/farms", data),

      getFarm: (farmId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}`,
        ),

      updateFarm: (farmId, data) =>
        putData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}`,
          data,
        ),

      deleteFarm: (farmId) =>
        deleteData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}`,
        ),

      // ===================================================
      // SHAMBA — LOCATION
      // ===================================================

      updateFarmLocation: (
        farmId,
        {
          latitude,
          longitude,
          accuracy = null,
          source = "browser_gps",
          county = "",
          town = "",
          location = "",
        } = {},
      ) =>
        putData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/location`,
          {
            latitude,
            longitude,
            accuracy,
            source,
            county,
            town,
            location,
          },
        ),

      // ===================================================
      // SHAMBA — CROPS
      // ===================================================

      getCrops: (farmId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/crops`,
        ),

      createCrop: (farmId, data) =>
        postData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/crops`,
          data,
        ),

      getCropAnalysis: (farmId, cropId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/crops/${encodeId(cropId, "Crop ID")}/analysis`,
        ),

      // SHAMBA — CROP JOURNEY, PHOTO EVIDENCE AND TASKS
      getCropJourney: (farmId, cropId) =>
        getData(`/shamba/farms/${encodeId(farmId, "Farm ID")}/crops/${encodeId(cropId, "Crop ID")}/journey`),

      uploadCropStagePhoto: (farmId, cropId, { file, stage, recorded_date, notes = "" }) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("stage", stage);
        formData.append("recorded_date", recorded_date || "");
        formData.append("notes", notes);
        return postData(`/shamba/farms/${encodeId(farmId, "Farm ID")}/crops/${encodeId(cropId, "Crop ID")}/journey/photos`, formData);
      },

      saveCropStageAnalysis: (farmId, cropId, recordId, data) =>
        patchData(`/shamba/farms/${encodeId(farmId, "Farm ID")}/crops/${encodeId(cropId, "Crop ID")}/journey/stages/${encodeId(recordId, "Stage record ID")}/analysis`, data),

      getCropJourneyPhoto: async (farmId, cropId, fileId) => {
        const response = await authFetch(
          `${API_ROOT}/shamba/farms/${encodeId(farmId, "Farm ID")}/crops/${encodeId(cropId, "Crop ID")}/journey/photos/${encodeId(fileId, "Photo ID")}`,
          { method: "GET", headers: { Accept: "image/*" } },
        );
        if (!response.ok) {
          let message = "Unable to open crop-stage photo.";
          try { const payload = await response.json(); message = payload?.error?.message || payload?.message || message; } catch { /* safe fallback */ }
          throw new JumuiyaAPIError(message, response.status, "crop_photo_download_failed");
        }
        return response.blob();
      },

      createCropTask: (farmId, cropId, data) =>
        postData(`/shamba/farms/${encodeId(farmId, "Farm ID")}/crops/${encodeId(cropId, "Crop ID")}/journey/tasks`, data),

      updateCropTask: (farmId, cropId, taskId, data) =>
        patchData(`/shamba/farms/${encodeId(farmId, "Farm ID")}/crops/${encodeId(cropId, "Crop ID")}/journey/tasks/${encodeId(taskId, "Task ID")}`, data),


      // ===================================================
      // SHAMBA — FARMER OS OPERATIONS
      // ===================================================

      getShambaOperationsOverview: (farmId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/overview`),

      createShambaPlot: (farmId, data) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/plots`, data),

      getShambaPlots: (farmId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/plots`),

      getShambaPlot: (farmId, plotId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/plots/${encodeId(plotId, "Plot ID")}`),

      updateShambaPlot: (farmId, plotId, data) =>
        patchData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/plots/${encodeId(plotId, "Plot ID")}`, data),

      archiveShambaPlot: (farmId, plotId) =>
        deleteData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/plots/${encodeId(plotId, "Plot ID")}`),

      createShambaLivestock: (farmId, data) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock`, data),

      listShambaLivestock: (farmId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock`),

      updateShambaLivestock: (farmId, groupId, data) =>
        patchData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock/${encodeId(groupId, "Livestock group ID")}`, data),

      createShambaAnimal: (farmId, groupId, data) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock/${encodeId(groupId, "Livestock group ID")}/animals`, data),

      updateShambaAnimal: (farmId, animalId, data) =>
        patchData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/animals/${encodeId(animalId, "Animal ID")}`, data),

      uploadShambaRecordMedia: (farmId, entityType, entityId, file) => {
        const formData = new FormData();
        formData.append("file", file);
        return postData(
          `/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/media/${encodeURIComponent(entityType)}/${encodeId(entityId, "Farm record ID")}`,
          formData,
        );
      },

      getShambaRecordMedia: (farmId, entityType, entityId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/media/${encodeURIComponent(entityType)}/${encodeId(entityId, "Farm record ID")}`),

      getShambaRecordMediaFile: async (farmId, fileId) => {
        const response = await authFetch(
          `${API_ROOT}/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/media/${encodeId(fileId, "Attachment ID")}`,
          { method: "GET", headers: { Accept: "image/*,application/pdf" } },
        );
        if (!response.ok) {
          let message = "Unable to open farm attachment.";
          try { const payload = await response.json(); message = payload?.error?.message || payload?.message || message; } catch { /* safe fallback */ }
          throw new JumuiyaAPIError(message, response.status, "shamba_media_download_failed");
        }
        return response.blob();
      },

      getShambaRejuDownload: (farmId, fileId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/media/${encodeId(fileId, "Attachment ID")}/reju-download`),

      shareShambaMediaToCommunity: (farmId, fileId, caption) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/media/${encodeId(fileId, "Attachment ID")}/share-to-community`, { caption }),

      getShambaReproduction: (farmId, groupId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock/${encodeId(groupId, "Livestock group ID")}/reproduction`),
      createShambaReproduction: (farmId, groupId, data) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock/${encodeId(groupId, "Livestock group ID")}/reproduction`, data),
      getShambaLivestockProduction: (farmId, groupId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock/${encodeId(groupId, "Livestock group ID")}/production`),

      createShambaLivestockProduction: (farmId, groupId, data) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock/${encodeId(groupId, "Livestock group ID")}/production`, data),

      getShambaVeterinaryRecords: (farmId, groupId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock/${encodeId(groupId, "Livestock group ID")}/veterinary`),

      createShambaVeterinaryRecord: (farmId, groupId, data) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/livestock/${encodeId(groupId, "Livestock group ID")}/veterinary`, data),

      getShambaCropLifecycle: (farmId, cropId) =>
        getData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/crops/${encodeId(cropId, "Crop ID")}/lifecycle`),

      recordShambaCropLifecycle: (farmId, cropId, data) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/crops/${encodeId(cropId, "Crop ID")}/lifecycle`, data),

      createShambaTask: (farmId, data) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/tasks`, data),

      updateShambaTask: (farmId, taskId, status) =>
        patchData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/tasks/${encodeId(taskId, "Task ID")}`, { status }),

      createShambaLedgerEntry: (farmId, data) =>
        postData(`/shamba/operations/farms/${encodeId(farmId, "Farm ID")}/ledger`, data),

      // ===================================================
      // SHAMBA — FARM ACTIVITIES
      // ===================================================

      getFarmActivities: (farmId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/activities`,
        ),

      createFarmActivity: (farmId, data) =>
        postData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/activities`,
          data,
        ),

      // ===================================================
      // SHAMBA — SOIL pH TESTS
      // ===================================================

      getSoilTests: (farmId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/soil-tests`,
        ),

      createSoilTest: (farmId, data) =>
        postData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/soil-tests`,
          data,
        ),

      // ===================================================
      // SHAMBA — HARVESTS
      // ===================================================

      getHarvests: (farmId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/harvests`,
        ),

      createHarvest: (farmId, data) =>
        postData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/harvests`,
          data,
        ),

      // ===================================================
      // SHAMBA — COMMAND CENTER
      // ===================================================

      getFarmCommandCenter: (farmId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/command-center`,
        ),

      // ===================================================
      // SHAMBA — INSIGHTS
      // ===================================================

      getFarmInsights: (farmId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/insights`,
        ),

      refreshFarmIntelligence: (farmId) =>
        postData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/insights/refresh`,
        ),

      // ===================================================
      // SHAMBA — RECOMMENDATIONS
      // ===================================================

      getFarmRecommendations: (
        farmId,
        {
          category = "",
          priority = "",
          cropId = "",
        } = {},
      ) =>
        getData(
          withQuery(
            `/shamba/farms/${encodeId(farmId, "Farm ID")}/recommendations`,
            {
              category,
              priority,
              crop_id: cropId,
            },
          ),
        ),

      createFarmRecommendation: (farmId, data) =>
        postData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/recommendations`,
          data,
        ),

      // ===================================================
      // SHAMBA — ALERTS
      // ===================================================

      getFarmAlerts: (
        farmId,
        {
          unreadOnly = false,
          severity = "",
        } = {},
      ) =>
        getData(
          withQuery(
            `/shamba/farms/${encodeId(farmId, "Farm ID")}/alerts`,
            {
              unread: unreadOnly ? "true" : "",
              severity,
            },
          ),
        ),

      getFarmAlertSummary: (farmId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/alerts/summary`,
        ),

      markFarmAlertRead: (farmId, alertId) =>
        putData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/alerts/${encodeId(alertId, "Alert ID")}/read`,
        ),

      // ===================================================
      // SHAMBA — MARKET
      // Weather is defined above with its optional refresh flag.
      // ===================================================

      getFarmMarket: (farmId, { refresh = false } = {}) =>
        getData(
          withQuery(
            `/shamba/farms/${encodeId(farmId, "Farm ID")}/market`,
            { refresh: refresh ? "true" : "" },
          ),
        ),

      // ===================================================
      // SHAMBA — REVELAAI CONTEXT
      // ===================================================

      getFarmAIContext: (farmId) =>
        getData(
          `/shamba/farms/${encodeId(farmId, "Farm ID")}/ai-context`,
        ),

      // ===================================================
      // SHAMBA — DASHBOARD
      // ===================================================

      getShambaDashboard: () =>
        getData("/shamba/dashboard"),

      // ===================================================
      // COMMUNITY — HEALTH AND FEED
      // ===================================================

      getCommunityHealth: () =>
        getData("/community/health"),

      // ===================================================
      // COMMUNITY — PUBLIC SHARE PAGES
      // Anonymous read-only contracts for public posts,
      // profiles and media. Backend enforces public/published.
      // ===================================================

      getPublicCommunityFeed: ({ search = "", limit = 30 } = {}) =>
        getData(withQuery("/community/public/feed", { q: search, limit })),

      getPublicCommunityPost: (postId) =>
        getData(`/community/public/posts/${encodeId(postId, "Post ID")}`),

      getPublicCommunityProfile: (profileId, { limit = 20 } = {}) =>
        getData(withQuery(
          `/community/public/profiles/${encodeId(profileId, "Profile ID")}`,
          { limit },
        )),

      getPublicCommunityMedia: (mediaId) =>
        getData(`/community/public/media/${encodeId(mediaId, "Media ID")}`),

      getCommunityFeed: (
        {
          category = "",
          hub = "",
          type = "",
          search = "",
          surface = "",
          mode = "",
          limit = 30,
        } = {},
      ) =>
        getData(
          withQuery("/community/feed", {
            category,
            hub,
            type,
            search,
            surface,
            mode,
            limit,
          }),
        ),

      getCommunityPulse: (
        { category = "", hub = "", type = "", search = "", mode = "relevant", limit = 30 } = {},
      ) =>
        getData(withQuery("/community/pulse", { category, hub, type, search, mode, limit })),

      getCommunityMembers: ({ page = 1, limit = 12, search = "" } = {}) =>
        getData(withQuery("/community/members", { page, limit, search })),

      getCommunityDiscovery: (
        { query = "", intent = "", hub = "", hubs = [], category = "", type = [], limit = 20 } = {},
      ) =>
        getData(withQuery("/community/discovery", {
          q: query,
          intent,
          hub: hubs.length ? hubs : hub,
          category,
          type,
          limit,
        })),

      getCommunityNearby: (
        { category = "", hub = "", type = "", search = "", limit = 20 } = {},
      ) =>
        getData(withQuery("/community/nearby", { category, hub, type, search, limit })),

      getCommunityOpportunities: (
        { category = "", hub = "", type = "", search = "", limit = 20 } = {},
      ) =>
        getData(withQuery("/community/opportunities", { category, hub, type, search, limit })),

      getCommunityTrusted: (
        { category = "", hub = "", type = "", search = "", limit = 20 } = {},
      ) =>
        getData(withQuery("/community/trusted", { category, hub, type, search, limit })),

      getCommunityExploration: (
        { category = "", hub = "", type = "", search = "", limit = 20 } = {},
      ) =>
        getData(withQuery("/community/exploration", { category, hub, type, search, limit })),

      searchCommunity: ({ query = "", limit = 20 } = {}) => {
        const normalizedQuery = String(query || "").trim();
        if (!normalizedQuery) {
          throw new JumuiyaAPIError(
            "Enter a search term before searching Community.",
            422,
            "search_query_required",
          );
        }
        return getData(withQuery("/community/search", { q: normalizedQuery, limit }));
      },

      // ===================================================
      // COMMUNITY — MATTERS AND DIRECT MESSAGES
      // ===================================================

      getCommunityMatters: ({ limit = 30 } = {}) =>
        getData(withQuery("/community/matters", { limit })),

      createCommunityMatter: (data) =>
        postData("/community/matters", data),

      getCommunityMatterMessages: (matterId, { limit = 100 } = {}) =>
        getData(withQuery(
          `/community/matters/${encodeId(matterId, "Matter ID")}/messages`,
          { limit },
        )),

      sendCommunityMatterMessage: (matterId, data) =>
        postData(
          `/community/matters/${encodeId(matterId, "Matter ID")}/messages`,
          data,
        ),

      updateCommunityMatterStatus: (matterId, data) =>
        patchData(
          `/community/matters/${encodeId(matterId, "Matter ID")}/status`,
          data,
        ),

      // ===================================================
      // COMMUNITY — GROUPS
      // ===================================================

      getCommunityGroups: (
        { category = "", search = "", mine = false, limit = 100 } = {},
      ) =>
        getData(
          withQuery("/community/groups", {
            category: category === "all" ? "" : category,
            search,
            mine: mine ? "true" : "",
            limit,
          }),
        ),

      getCommunityGroup: (groupId) =>
        getData(
          `/community/groups/${encodeId(groupId, "Group ID")}`,
        ),

      getCommunityGroupFiles: (groupId, { limit = 50 } = {}) =>
        getData(
          withQuery(`/community/groups/${encodeId(groupId, "Group ID")}/files`, { limit }),
        ),

      shareCommunityGroupFile: (groupId, data) =>
        postData(
          `/community/groups/${encodeId(groupId, "Group ID")}/files`,
          data,
        ),

      createCommunityGroup: (data) =>
        postData("/community/groups", data),

      joinCommunityGroup: (groupId) =>
        postData(
          `/community/groups/${encodeId(groupId, "Group ID")}/join`,
          {},
        ),

      leaveCommunityGroup: (groupId) =>
        deleteData(
          `/community/groups/${encodeId(groupId, "Group ID")}/join`,
        ),

      // Upload one image or video, then reference its returned ID in a post.
      uploadCommunityMedia: (file) => {
        if (!(file instanceof Blob)) {
          throw new JumuiyaAPIError(
            "Choose a valid media file before uploading.",
            0,
            "media_file_required",
          );
        }

        const form = new FormData();
        form.append("file", file, file.name || "community-media");
        return postData("/community/media/upload", form);
      },

      // ===================================================
      // COMMUNITY — POSTS
      // ===================================================

      createCommunityPost: (data) =>
        postData("/community/posts", data),

      updateCommunityPost: (postId, data) =>
        putData(
          `/community/posts/${encodeId(postId, "Post ID")}`,
          data,
        ),

      deleteCommunityPost: (postId) =>
        deleteData(
          `/community/posts/${encodeId(postId, "Post ID")}`,
        ),

      // ===================================================
      // COMMUNITY — COMMENTS AND REACTIONS
      // ===================================================

      getCommunityComments: (postId, limit = 100) =>
        getData(
          withQuery(
            `/community/posts/${encodeId(postId, "Post ID")}/comments`,
            { limit },
          ),
        ),

      addCommunityComment: (postId, body) =>
        postData(
          `/community/posts/${encodeId(postId, "Post ID")}/comments`,
          { body },
        ),

      reactToCommunityPost: (postId) =>
        postData(
          `/community/posts/${encodeId(postId, "Post ID")}/react`,
        ),

      // ===================================================
      // USER-SCOPED NOTIFICATIONS
      // ===================================================

      getJumuiyaNotifications: ({ limit = 30 } = {}) =>
        getData(
          withQuery("/notifications", { limit }),
        ),

      markJumuiyaNotificationRead: (notificationId) =>
        putData(
          `/notifications/${encodeId(notificationId, "Notification ID")}/read`,
        ),

      markAllJumuiyaNotificationsRead: () =>
        putData("/notifications/read-all"),

      // ===================================================
      // PERSONAL CALENDAR & SCHEDULING
      // ===================================================

      getCalendarEvents: ({ from = "", to = "", category = "", limit = 300 } = {}) =>
        getData(withQuery("/calendar/events", { from, to, category, limit })),

      createCalendarEvent: (data) =>
        postData("/calendar/events", data),

      updateCalendarEvent: (eventId, data) =>
        patchData(`/calendar/events/${encodeId(eventId, "Calendar event ID")}`, data),

      deleteCalendarEvent: (eventId) =>
        deleteData(`/calendar/events/${encodeId(eventId, "Calendar event ID")}`),

      // ===================================================
      // COMMUNITY — WHATSAPP PREFERENCES
      // ===================================================

      getCommunityContactPreferences: () =>
        getData("/community/contact-preferences"),

      saveCommunityContactPreferences: (data = {}) =>
        putData("/community/contact-preferences", {
          enabled: Boolean(data.enabled),
          phone_number: String(data.phone_number || "").trim(),
        }),

      getCommunityWhatsAppContact: (
        memberId,
        postId = null,
      ) =>
        getData(
          withQuery(
            `/community/members/${encodeId(memberId, "Member ID")}/whatsapp-contact`,
            {
              post_id: postId,
            },
          ),
        ),
    }),
    [
      request,
      get,
      post,
      put,
      patch,
      del,
      getData,
      postData,
      putData,
      patchData,
      deleteData,
      isAuthenticated,
      isGuest,
      getAccessToken,
      authFetch,
    ],
  );
}

// =========================================================
// OPTIONAL STATIC API CLIENT
// =========================================================

// Use this only outside React components.
// Authentication uses the JWT stored by AuthContext.

export async function jumuiyaRequest(path, options = {}) {
  let token = "";
  let tokenType = "Bearer";

  try {
    token =
      localStorage.getItem("revelacode_access_token") ||
      localStorage.getItem("access_token") ||
      localStorage.getItem("token") ||
      "";

    tokenType =
      localStorage.getItem("revelacode_token_type") ||
      "Bearer";
  } catch {
    // Continue without a token; the backend controls access.
  }

  const {
    body,
    headers = {},
    ...rest
  } = options;

  const requestHeaders = new Headers(headers);

  if (!requestHeaders.has("Accept")) {
    requestHeaders.set("Accept", "application/json");
  }

  if (
    token &&
    !requestHeaders.has("Authorization")
  ) {
    requestHeaders.set(
      "Authorization",
      `${tokenType} ${token}`,
    );
  }

  return performRequest(
    fetch,
    path,
    {
      ...rest,
      headers: requestHeaders,
      body,
    },
  );
}

export default useJumuiyaApi;
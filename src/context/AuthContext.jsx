// src/context/AuthContext.jsx

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import {
  readAccessToken as readStoredAccessToken,
  readRefreshToken,
  readTokenType as readStoredTokenType,
  persistTokens,
  clearStoredTokens,
} from "@/auth/tokenStorage.mjs";
import { sanitizeSessionIdentity } from "@/auth/sessionIdentity.mjs";
import { isAuthoritativeSessionCheck, isExplicitRevokedSessionResponse, isSameSessionCredential } from "@/auth/sessionRequests.mjs";
import { resolveBackendBaseUrl } from "@/auth/backendUrl.mjs";
import { flushOfflineQueue, offlineScopeForUser } from "@/services/offlineHubSync.js";
import { syncWhenOnline } from "@/services/revelaOfflineDatabase.js";

/* =========================================================
   CONTEXT
========================================================= */

const AuthContext =
  createContext(null);

const STORAGE_KEY =
  "revela_auth";

const TOKEN_KEY =
  "revela_jwt";

const TOKEN_TYPE_KEY =
  "revelacode_token_type";

/*
 * Compatibility keys used by older
 * RevelaCode frontend code.
 */
const LEGACY_TOKEN_KEY =
  "access_token";

const LEGACY_TOKEN_ALIAS =
  "token";



/* =========================================================
   PROVIDER
========================================================= */

export function AuthProvider({
  children,
}) {
  const [
    user,
    setUser,
  ] = useState(null);

  const [
    isGuest,
    setIsGuest,
  ] = useState(false);

  const [
    hasStarted,
    setHasStarted,
  ] = useState(false);

  const [
    hydrated,
    setHydrated,
  ] = useState(false);

  const [
    loading,
    setLoading,
  ] = useState(true);


  const isReady =
    hasStarted &&
    hydrated;


  /* =======================================================
     TOKEN HELPERS
  ======================================================= */

  const readAccessToken =
    useCallback(() => readStoredAccessToken(), []);


  const readTokenType =
    useCallback(() => readStoredTokenType(), []);


  const persistToken =
    useCallback(
      (accessToken, tokenType = "Bearer", refreshToken = "") =>
        persistTokens({ accessToken, tokenType, refreshToken }),
      []
    );


  const clearToken =
    useCallback(() => {
      clearStoredTokens();
    }, []);


  /* =======================================================
     LOAD SESSION
  ======================================================= */

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        const storedToken = readAccessToken();
        let cachedIsGuest = false;

        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            cachedIsGuest = Boolean(parsed?.isGuest);
            if (parsed?.user) {
              setUser(sanitizeSessionIdentity(parsed.user));
            }
            setIsGuest(cachedIsGuest);
          } catch (error) {
            console.warn("Invalid stored authentication session. Clearing it.", error);
            localStorage.removeItem(STORAGE_KEY);
            clearStoredTokens();
            setUser(null);
            setIsGuest(false);
          }
        }

        // A cached profile/JWT is not proof that the session is still valid.
        // Confirm it with RevelaCode before the app decides whether to show
        // the sign-in/start modal. Network failures preserve offline access;
        // an authoritative 401 clears the expired/revoked session.
        if (storedToken && !cachedIsGuest) {
          const backendBaseUrl = resolveBackendBaseUrl(import.meta.env || {});
          if (backendBaseUrl) {
            try {
              const response = await fetch(`${backendBaseUrl}/api/auth/me`, {
                method: "GET",
                headers: {
                  Authorization: `${readStoredTokenType() || "Bearer"} ${String(storedToken).replace(/^Bearer\s+/i, "")}`,
                  Accept: "application/json",
                },
                credentials: "include",
                cache: "no-store",
              });

              // This verification may have started before a fresh login. Never
              // let a late 401 for the old credential erase a newer session.
              const credentialIsStillCurrent =
                readAccessToken() === storedToken;
              if (response.status === 401) {
                const rejection = await response.clone().json().catch(() => ({}));
                console.warn("RevelaCode rejected the stored login session.", {
                  status: response.status,
                  code: rejection?.code || rejection?.error_code || "unspecified",
                });
              }
              if (response.status === 401 && active && credentialIsStillCurrent) {
                clearStoredTokens();
                localStorage.removeItem(STORAGE_KEY);
                setUser(null);
                setIsGuest(false);
              } else if (response.ok && active && credentialIsStillCurrent) {
                const payload = await response.json().catch(() => ({}));
                const profile =
                  payload?.user ||
                  payload?.data?.user ||
                  payload?.data?.data?.user ||
                  payload?.data?.data ||
                  payload?.data ||
                  payload?.account ||
                  null;

                if (profile && typeof profile === "object") {
                  const verifiedUser = sanitizeSessionIdentity(profile);
                  setUser(verifiedUser);
                  setIsGuest(false);
                  localStorage.setItem(STORAGE_KEY, JSON.stringify({
                    user: verifiedUser,
                    isGuest: false,
                  }));
                }
              }
            } catch (verificationError) {
              console.warn("Could not verify the cached session; retaining offline session data.", verificationError);
            }
          }
        }
      } catch (error) {
        console.error("Failed to restore authentication session:", error);
      } finally {
        if (active) {
          setLoading(false);
          setHasStarted(true);
          setHydrated(true);
        }
      }
    };

    restoreSession();
    return () => { active = false; };
  }, [readAccessToken]);


  /* =======================================================
     NORMALIZE USER
  ======================================================= */

  const normalizeUser =
    useCallback(
      (u = {}) => {
        /*
         * Resolve all supported naming conventions.
         */

        const id =
          u?.id ||
          u?._id ||
          u?.user_id ||
          u?.userId ||
          "";

        const fullName =
          u?.fullName ||
          u?.full_name ||
          u?.name ||
          u?.displayName ||
          u?.display_name ||
          u?.username ||
          "";

        const contact =
          u?.contact ||
          u?.phone ||
          u?.email ||
          u?.mobile ||
          u?.id ||
          "guest";

        const role =
          u?.role ||
          "user";

        const roles =
          Array.isArray(
            u?.roles
          )
            ? u.roles
            : role
              ? [role]
              : ["user"];

        return {
          /*
           * Preserve the original backend
           * fields as well.
           */
          ...u,

          id,

          _id:
            u?._id ||
            id,

          user_id:
            u?.user_id ||
            id,

          userId:
            u?.userId ||
            id,

          /*
           * Canonical frontend name.
           */
          fullName:
            fullName ||
            "Guest User",

          /*
           * Keep backend-compatible
           * aliases too.
           */
          full_name:
            u?.full_name ||
            fullName ||
            "",

          name:
            u?.name ||
            fullName ||
            "",

          displayName:
            u?.displayName ||
            fullName ||
            "",

          display_name:
            u?.display_name ||
            fullName ||
            "",

          contact,

          role,

          roles,

          verified:
            Boolean(
              u?.verified ??
              u?.is_verified ??
              false
            ),

          // Privileged API keys must never be retained by browser sessions.
          // Admin and support operations use authenticated JWT requests.
          apiKey: "",
          api_key: "",

          history:
            Array.isArray(
              u?.history
            )
              ? u.history
              : [],

          tokenType:
            u?.tokenType ||
            u?.token_type ||
            "Bearer",

          token_type:
            u?.token_type ||
            u?.tokenType ||
            "Bearer",

          expiresIn:
            u?.expiresIn ||
            u?.expires_in ||
            0,

          expires_in:
            u?.expires_in ||
            u?.expiresIn ||
            0,

          accessToken:
            u?.accessToken ||
            u?.access_token ||
            "",

          access_token:
            u?.access_token ||
            u?.accessToken ||
            "",
        };
      },
      []
    );


  /* =======================================================
     RESOLVE USER FROM PAYLOAD
  ======================================================= */

  const resolveUserData =
    useCallback(
      (payload = {}) => {
        const root =
          payload || {};

        const level1 =
          root?.data &&
          typeof root.data ===
            "object"
            ? root.data
            : {};

        const level2 =
          level1?.data &&
          typeof level1.data ===
            "object"
            ? level1.data
            : {};

        /*
         * First preference:
         * Explicit nested user/account.
         */

        const nestedUser =
          root?.user ||
          level1?.user ||
          level2?.user ||
          root?.account ||
          level1?.account ||
          level2?.account;

        if (
          nestedUser &&
          typeof nestedUser ===
            "object"
        ) {
          return nestedUser;
        }

        /*
         * Second preference:
         *
         * The payload itself may already be the
         * normalized user object.
         *
         * This is exactly what the current
         * StartModal sends to login():
         *
         * {
         *   fullName,
         *   contact,
         *   role,
         *   accessToken
         * }
         */

        const hasIdentityFields =
          Boolean(
            root?.fullName ||
            root?.full_name ||
            root?.name ||
            root?.displayName ||
            root?.display_name ||
            root?.contact ||
            root?.email ||
            root?.phone ||
            root?.id ||
            root?._id
          );

        if (
          hasIdentityFields
        ) {
          return root;
        }

        /*
         * Third preference:
         * data itself can be the user object.
         */

        const level1HasIdentity =
          Boolean(
            level1?.fullName ||
            level1?.full_name ||
            level1?.name ||
            level1?.displayName ||
            level1?.display_name ||
            level1?.contact ||
            level1?.email ||
            level1?.phone ||
            level1?.id ||
            level1?._id
          );

        if (
          level1HasIdentity
        ) {
          return level1;
        }

        /*
         * Fourth preference:
         * deeply nested data.
         */

        const level2HasIdentity =
          Boolean(
            level2?.fullName ||
            level2?.full_name ||
            level2?.name ||
            level2?.displayName ||
            level2?.display_name ||
            level2?.contact ||
            level2?.email ||
            level2?.phone ||
            level2?.id ||
            level2?._id
          );

        if (
          level2HasIdentity
        ) {
          return level2;
        }

        return {};
      },
      []
    );


  /* =======================================================
     RESOLVE TOKEN
  ======================================================= */

  const resolveAccessToken =
    useCallback(
      (payload = {}) => {
        const root =
          payload || {};

        const level1 =
          root?.data || {};

        const level2 =
          level1?.data || {};

        const userData =
          resolveUserData(
            payload
          );

        return (
          root?.accessToken ||
          root?.access_token ||
          root?.token ||

          level1?.accessToken ||
          level1?.access_token ||
          level1?.token ||

          level2?.accessToken ||
          level2?.access_token ||
          level2?.token ||

          userData?.accessToken ||
          userData?.access_token ||
          userData?.token ||

          ""
        );
      },
      [
        resolveUserData,
      ]
    );


  /* =======================================================
     RESOLVE TOKEN TYPE
  ======================================================= */

  const resolveTokenType =
    useCallback(
      (payload = {}) => {
        const root =
          payload || {};

        const level1 =
          root?.data || {};

        const level2 =
          level1?.data || {};

        const userData =
          resolveUserData(
            payload
          );

        return (
          root?.tokenType ||
          root?.token_type ||

          level1?.tokenType ||
          level1?.token_type ||

          level2?.tokenType ||
          level2?.token_type ||

          userData?.tokenType ||
          userData?.token_type ||

          "Bearer"
        );
      },
      [
        resolveUserData,
      ]
    );


  /* =======================================================
     RESOLVE REFRESH TOKEN
  ======================================================= */

  const resolveRefreshToken =
    useCallback(
      (payload = {}) => {
        const root = payload || {};
        const level1 = root?.data || {};
        const level2 = level1?.data || {};
        const userData = resolveUserData(payload);
        return (
          root?.refresh_token ||
          root?.refreshToken ||
          level1?.refresh_token ||
          level1?.refreshToken ||
          level2?.refresh_token ||
          level2?.refreshToken ||
          userData?.refresh_token ||
          userData?.refreshToken ||
          ""
        );
      },
      [resolveUserData]
    );


  /* =======================================================
     LOGIN
  ======================================================= */

  const login =
    useCallback(
      (payload) => {
        if (!payload) {
          throw new Error(
            "Authentication payload is missing."
          );
        }

        /*
         * Resolve the actual user regardless of
         * whether it is nested or already flattened.
         */
        const userData =
          resolveUserData(
            payload
          );

        /*
         * Resolve JWT.
         */
        const accessToken =
          resolveAccessToken(
            payload
          );

        /*
         * Resolve token type.
         */
        const tokenType =
          resolveTokenType(
            payload
          );

        const refreshToken =
          resolveRefreshToken(payload);

        /*
         * Authenticated sessions MUST contain
         * a token.
         */
        if (!accessToken) {
          // Never log the authentication payload; it may contain credentials.
          console.error("Login payload did not include an access token.");

          throw new Error(
            "Login succeeded but no access token was returned by the backend."
          );
        }

        /*
         * Normalize user identity.
         */
        const normalizedUser =
          sanitizeSessionIdentity(
            normalizeUser(userData)
          );

        /*
         * Guard against accidentally creating a
         * Guest User for an authenticated payload.
         */
        if (
          normalizedUser.fullName ===
            "Guest User" &&
          !normalizedUser.contact &&
          !normalizedUser.id
        ) {
          console.warn(
            "Authenticated token received without a complete user identity."
          );
        }

        /*
         * Update React state.
         */
        setUser(
          normalizedUser
        );

        setIsGuest(false);
        setHasStarted(true);

        /*
         * Persist identity.
         */
        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              user:
                normalizedUser,
              isGuest: false,
            })
          );
        } catch (error) {
          console.error(
            "Failed to persist user identity:",
            error
          );

          throw new Error(
            "Authentication succeeded, but the user session could not be stored."
          );
        }

        /*
         * Persist JWT.
         */
        const tokenStored =
          persistToken(
            accessToken,
            tokenType,
            refreshToken
          );

        if (!tokenStored) {
          throw new Error(
            "Access token could not be persisted in localStorage."
          );
        }

        /*
         * Verify persistence immediately.
         */
        const storedToken =
          localStorage.getItem(
            TOKEN_KEY
          );

        if (!storedToken) {
          throw new Error(
            "Access token could not be persisted in localStorage."
          );
        }

        /*
         * Helpful development logging.
         */
        console.info(
          "✅ RevelaCode authentication established.",
          {
            authenticated:
              true,

            tokenStored:
              true,

            tokenType,

            userId:
              normalizedUser.id,

            fullName:
              normalizedUser.fullName,

            contact:
              normalizedUser.contact,

            role:
              normalizedUser.role,

            hasToken:
              Boolean(
                storedToken
              ),
          }
        );

        return {
          user:
            normalizedUser,

          accessToken:
            storedToken,

          tokenType:
            localStorage.getItem(
              TOKEN_TYPE_KEY
            ) ||
            "Bearer",
        };
      },
      [
        normalizeUser,
        persistToken,
        resolveAccessToken,
        resolveRefreshToken,
        resolveTokenType,
        resolveUserData,
      ]
    );


  // Refresh the cached profile from the authoritative /api/auth/me
  // response so role changes and configured owner elevation take effect
  // before the workspace selector chooses an admin or support dashboard.
  const applyVerifiedUser = useCallback((profile = {}) => {
    if (!profile || typeof profile !== "object") return null;

    const normalized = sanitizeSessionIdentity(normalizeUser(profile));
    if (!normalized.id) return null;

    setUser(normalized);
    setIsGuest(false);
    setHasStarted(true);

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ user: normalized, isGuest: false }),
      );
    } catch (error) {
      console.warn("Could not persist the backend-verified account profile.", error);
    }

    return normalized;
  }, [normalizeUser]);


  /* =======================================================
     GUEST MODE
  ======================================================= */

  const guestMode =
    useCallback(() => {
      const guestUser = {
        id: "guest",

        fullName:
          "Guest User",

        full_name:
          "Guest User",

        name:
          "Guest User",

        contact:
          "guest",

        role:
          "guest",

        roles: [
          "guest",
        ],

        verified:
          false,

        apiKey:
          "",

        api_key:
          "",

        history:
          [],

        tokenType:
          "",

        token_type:
          "",

        expiresIn:
          0,

        expires_in:
          0,
      };

      setUser(
        guestUser
      );

      setIsGuest(true);
      setHasStarted(true);

      /*
       * Guests must never retain
       * an authenticated JWT.
       */
      clearToken();

      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            user:
              guestUser,

            isGuest:
              true,
          })
        );
      } catch (error) {
        console.error(
          "Failed to persist guest session:",
          error
        );
      }
    }, [
      clearToken,
    ]);


  /* =======================================================
     LOGOUT
  ======================================================= */

  const logout =
    useCallback(() => {
      setUser(null);

      setIsGuest(false);

      setHasStarted(false);

      try {
        localStorage.removeItem(
          STORAGE_KEY
        );
      } catch {
        // Ignore.
      }

      clearToken();
    }, [
      clearToken,
    ]);


  /* =======================================================
     GET ACCESS TOKEN
  ======================================================= */

  const getAccessToken =
    useCallback(() => {
      return readAccessToken();
    }, [
      readAccessToken,
    ]);


  /* =======================================================
     GET TOKEN TYPE
  ======================================================= */

  const getTokenType =
    useCallback(() => {
      return readTokenType();
    }, [
      readTokenType,
    ]);


  /* =======================================================
     AUTHENTICATED REQUEST + SINGLE REFRESH RETRY
  ======================================================= */

  const authFetch =
    useCallback(
      async (url, options = {}) => {
        const token = getAccessToken();
        const tokenType = getTokenType();
        const headers = new Headers(options.headers || {});

        if (
          options.body &&
          typeof FormData !== "undefined" &&
          !(options.body instanceof FormData) &&
          !headers.has("Content-Type")
        ) {
          headers.set("Content-Type", "application/json");
        }

        if (token && !headers.has("Authorization")) {
          headers.set("Authorization", `${tokenType || "Bearer"} ${String(token).replace(/^Bearer\s+/i, "")}`);
        }

        try {
          const license =
            localStorage.getItem("revela_license") ||
            localStorage.getItem("revela_license_token") ||
            "";
          if (license && !headers.has("X-Revela-License")) {
            headers.set("X-Revela-License", license);
          }
        } catch {
          // The JWT still works when optional browser storage is blocked.
        }

        const requestUrl = String(url);
        const backendBaseUrl = resolveBackendBaseUrl(import.meta.env || {});
        const requestMethod = String(options.method || "GET").toUpperCase();
        let requestPath = "";
        try {
          requestPath = new URL(
            requestUrl,
            backendBaseUrl || window.location.origin,
          ).pathname;
        } catch {
          // Invalid request URLs cannot invalidate the platform session.
        }
        const isAuthEntryRequest = /^\/api\/(?:login|register|request-code|verify|request-reset|verify-reset|reset-password)(?:\/|$)/i.test(requestPath);
        const isAuthoritativeSessionRequest = isAuthoritativeSessionCheck(
          requestUrl,
          backendBaseUrl,
          requestMethod,
        );
        // Track whether a credential was sent. A connected service rejecting
        // that credential is not, by itself, proof that the platform session
        // is invalid.
        let requestWasAuthenticated = Boolean(
          headers.has("Authorization") || readRefreshToken()
        );
        let credentialUsed = headers.get("Authorization") || "";
        let response = await fetch(url, { ...options, headers });
        const initial401Payload = response.status === 401
          ? await response.clone().json().catch(() => ({}))
          : {};
        const initiallyRevokedSession = isExplicitRevokedSessionResponse(
          response.status,
          initial401Payload,
        );

        if (
          response.status === 401 &&
          !initiallyRevokedSession &&
          !requestUrl.includes("/api/auth/refresh") &&
          !isAuthEntryRequest
        ) {
          const refreshToken = readRefreshToken();

          if (refreshToken) {
            try {
              let refreshUrl = "";
              const configuredBase = backendBaseUrl;

              refreshUrl = `${configuredBase}/api/auth/refresh`;

              const refreshResponse = await fetch(refreshUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ refresh_token: refreshToken }),
              });

              const refreshPayload = await refreshResponse.json().catch(() => ({}));
              const refreshData = refreshPayload?.data || {};
              const nextToken =
                refreshPayload?.access_token ||
                refreshPayload?.accessToken ||
                refreshPayload?.token ||
                refreshData?.access_token ||
                refreshData?.accessToken ||
                refreshData?.token ||
                "";

              if (refreshResponse.ok && nextToken) {
                const nextTokenType =
                  refreshPayload?.token_type ||
                  refreshPayload?.tokenType ||
                  refreshData?.token_type ||
                  refreshData?.tokenType ||
                  "Bearer";
                const nextRefreshToken =
                  refreshPayload?.refresh_token ||
                  refreshPayload?.refreshToken ||
                  refreshData?.refresh_token ||
                  refreshData?.refreshToken ||
                  refreshToken;

                persistToken(nextToken, nextTokenType, nextRefreshToken);

                const retryHeaders = new Headers(options.headers || {});
                if (
                  options.body &&
                  typeof FormData !== "undefined" &&
                  !(options.body instanceof FormData) &&
                  !retryHeaders.has("Content-Type")
                ) {
                  retryHeaders.set("Content-Type", "application/json");
                }
                retryHeaders.set(
                  "Authorization",
                  `${nextTokenType} ${String(nextToken).replace(/^Bearer\s+/i, "")}`
                );

                try {
                  const license =
                    localStorage.getItem("revela_license") ||
                    localStorage.getItem("revela_license_token") ||
                    "";
                  if (license && !retryHeaders.has("X-Revela-License")) {
                    retryHeaders.set("X-Revela-License", license);
                  }
                } catch {
                  // Continue without an optional license header.
                }

                requestWasAuthenticated = true;
                credentialUsed = retryHeaders.get("Authorization") || "";
                response = await fetch(url, { ...options, headers: retryHeaders });
              }
            } catch (error) {
              console.warn("JWT refresh could not complete; preserving stored tokens.", error);
            }
          }
        }

        const final401Payload = response.status === 401
          ? await response.clone().json().catch(() => ({}))
          : {};
        const serviceReportsRevokedSession = isExplicitRevokedSessionResponse(
          response.status,
          final401Payload,
        );

        if (
          response.status === 401 &&
          requestWasAuthenticated &&
          (isAuthoritativeSessionRequest || serviceReportsRevokedSession)
        ) {
          // A connected workspace may relay the primary backend's explicit
          // session_revoked response. Confirm it with RevelaCode directly
          // before clearing the shared login; unrelated remote 401s stay local.
          let primarySessionRejected = isAuthoritativeSessionRequest;
          if (!primarySessionRejected) {
            const authorization = headers.get("Authorization") || "";
            if (authorization) {
              try {
                const verification = await fetch(`${backendBaseUrl}/api/auth/me`, {
                  method: "GET",
                  headers: {
                    Authorization: authorization,
                    Accept: "application/json",
                  },
                  cache: "no-store",
                  credentials: "omit",
                });
                primarySessionRejected = verification.status === 401;
              } catch (verificationError) {
                // A network failure is not proof that the platform session is revoked.
                console.warn(
                  "Could not confirm the session state with RevelaCode; keeping the cached login.",
                  verificationError,
                );
              }
            }
          }

          // Ignore late failures from requests made with a token that has
          // since been replaced by a successful login or refresh.
          const credentialIsStillCurrent = isSameSessionCredential(
            readAccessToken(),
            credentialUsed,
          );
          if (primarySessionRejected && credentialIsStillCurrent) {
            clearToken();
            try {
              localStorage.removeItem(STORAGE_KEY);
            } catch {
              // Ignore blocked storage.
            }
            setUser(null);
            setIsGuest(false);
            setHasStarted(false);
          }
        }

        return response;
      },
      [
        getAccessToken,
        getTokenType,
        persistToken,
        clearToken,
      ]
    );


  /* =======================================================
     AUTHENTICATED SESSION
  ======================================================= */

  const isAuthenticated =
    Boolean(
      user &&
      !isGuest &&
      getAccessToken()
    );

  // The authenticated application shell owns the offline-sync lifecycle.
  // It runs once after session hydration, immediately on reconnect, and on a
  // bounded interval while the app remains open. Local writes never depend on
  // this coordinator; it only drains already committed local outbox events.
  useEffect(() => {
    if (!isAuthenticated || isGuest || typeof authFetch !== "function") return undefined;
    const scope = offlineScopeForUser(user);
    if (!scope) return undefined;
    let active = true;
    let running = false;

    const runSync = async () => {
      if (!active || running || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
      running = true;
      try {
        await flushOfflineQueue({ scope, authFetch });
        if (active) await syncWhenOnline({ scope, authFetch, maxBatches: 20 });
      } catch (error) {
        console.warn("[RevelaCode offline sync] Queue remains safely stored for retry.", error);
      } finally {
        running = false;
      }
    };

    runSync();
    window.addEventListener("online", runSync);
    const interval = window.setInterval(runSync, 20000);
    return () => {
      active = false;
      window.removeEventListener("online", runSync);
      window.clearInterval(interval);
    };
  }, [isAuthenticated, isGuest, user?.id, user?.user_id, authFetch]);


  /* =======================================================
     PROVIDER
  ======================================================= */

  return (
    <AuthContext.Provider
      value={{
        user,

        loading,

        isGuest,

        hasStarted,

        hydrated,

        isReady,

        isAuthenticated,

        login,

        applyVerifiedUser,

        guestMode,

        logout,

        getAccessToken,

        getTokenType,

        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}


/* =========================================================
   HOOK
========================================================= */

export const useAuth =
  () =>
    useContext(
      AuthContext
    );

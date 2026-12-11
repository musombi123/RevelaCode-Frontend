/**
 * Device policy for IDEVANCE Game Foundry.
 *
 * This is a UX/load guard, not an authentication boundary: browser identity
 * signals can be spoofed. Production operations must still require a paired
 * desktop Local Agent and validate its capabilities server-side.
 */
export function isMobileOrTabletDevice(navigatorLike = {}, windowLike = {}) {
  const userAgent = String(navigatorLike.userAgent || "");
  const clientHints = navigatorLike.userAgentData || {};
  const platform = String(clientHints.platform || navigatorLike.platform || "");

  const mobileUserAgent =
    /Android|iPhone|iPad|iPod|Mobile|Tablet|IEMobile|Windows Phone|Opera Mini|BlackBerry|webOS/i
      .test(userAgent);

  const mobileClientHint = clientHints.mobile === true;
  const androidPlatform = /android/i.test(platform);
  const iosPlatform = /iOS|iPadOS/i.test(platform);

  // iPadOS can present a desktop Mac user-agent when "Request Desktop Site"
  // is enabled. Do not use generic touch detection: touch-enabled PCs exist.
  const desktopModeIPad =
    /MacIntel/i.test(platform) && Number(navigatorLike.maxTouchPoints || 0) > 1;

  return Boolean(
    mobileUserAgent ||
    mobileClientHint ||
    androidPlatform ||
    iosPlatform ||
    desktopModeIPad
  );
}

export function shouldBlockFoundryOnDevice(
  navigatorLike = {},
  windowLike = {}
) {
  // The signed native desktop shell is an explicit supported runtime.
  if (windowLike && windowLike.__TAURI_INTERNALS__) return false;
  return isMobileOrTabletDevice(navigatorLike, windowLike);
}

import React from "react";
import { createRoot } from "react-dom/client";
import { Monitor, Laptop, Smartphone } from "lucide-react";
import { shouldBlockFoundryOnDevice } from "./devicePolicy.mjs";
import "./index.css";

// Keep the production workspace out of the mobile download path. React.lazy
// ensures the 140 KB+ workspace module is not requested on unsupported devices.
const NexoraFoundryWorkspace = React.lazy(() =>
  import("./components/nexora/NexoraFoundryWorkspace.jsx")
);

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("IDEVANCE Foundry root element is missing.");
}

function DesktopOnlyNotice() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#070b12] p-6 text-slate-100">
      <section className="w-full max-w-lg border border-violet-700/50 bg-[#0e1520] p-7 text-center shadow-2xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center border border-violet-500/50 bg-violet-950/40 text-violet-200">
          <Monitor size={30} aria-hidden="true" />
        </div>
        <p className="mt-5 text-xs font-black tracking-[0.24em] text-violet-300">
          IDEVANCE GAME FOUNDRY
        </p>
        <h1 className="mt-3 text-2xl font-black text-white">
          Continue on a PC or Mac
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          IDEVANCE Game Foundry is a desktop production environment. Its
          development workspace, local project files, game engines and build
          toolchains are designed to run on a computer. Phones and tablets
          cannot open the production workspace.
        </p>
        <div className="mt-6 grid gap-3 text-left sm:grid-cols-2">
          <div className="border border-slate-700 bg-[#080d14] p-3">
            <Laptop size={19} className="text-cyan-300" aria-hidden="true" />
            <p className="mt-2 text-xs font-bold text-white">Build on a computer</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-400">
              Install the IDEVANCE Local Agent, create your game and run
              production tasks using your computer's hardware.
            </p>
          </div>
          <div className="border border-slate-700 bg-[#080d14] p-3">
            <Smartphone size={19} className="text-emerald-300" aria-hidden="true" />
            <p className="mt-2 text-xs font-bold text-white">Use your phone for testing</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-400">
              Export Android builds from your computer, then connect a phone
              when you need to test the game.
            </p>
          </div>
        </div>
        <p className="mt-6 text-[10px] text-slate-500">
          Your projects and production builds remain on your selected computer.
        </p>
      </section>
    </main>
  );
}

const blocked = shouldBlockFoundryOnDevice(window.navigator, window);

createRoot(rootElement).render(
  <React.StrictMode>
    {blocked ? (
      <DesktopOnlyNotice />
    ) : (
      <React.Suspense
        fallback={
          <main className="flex min-h-screen items-center justify-center bg-[#070b12] p-6 text-sm text-slate-300" role="status">
            Preparing IDEVANCE Game Foundry…
          </main>
        }
      >
        <NexoraFoundryWorkspace />
      </React.Suspense>
    )}
  </React.StrictMode>
);

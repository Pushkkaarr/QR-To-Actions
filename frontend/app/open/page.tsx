"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

function OpenMaps() {
  const searchParams = useSearchParams();
  const target = searchParams.get("target") || "";
  const fallback = searchParams.get("fallback") || target;

  useEffect(() => {
    if (!target) return;

    // A normal HTTPS page is scanner-compatible; this user gesture-free attempt
    // hands off to Maps when the phone/browser permits custom app schemes.
    window.location.assign(target);
  }, [target]);

  return (
    <main className="open-page">
      <div className="open-card">
        <div className="brand-mark">↗</div>
        <p className="eyebrow">ReviewLoop</p>
        <h1>Opening Google Maps…</h1>
        <p>If Maps did not open automatically, use the button below.</p>
        {target && <a className="open-button" href={target}>Open in Google Maps app</a>}
        {fallback && <a className="open-fallback" href={fallback}>Continue in browser</a>}
      </div>
    </main>
  );
}

export default function OpenPage() {
  return (
    <Suspense fallback={<main className="open-page"><div className="open-card"><h1>Opening Google Maps…</h1></div></main>}>
      <OpenMaps />
    </Suspense>
  );
}

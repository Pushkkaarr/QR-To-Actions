"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";

function getBackendUrl() {
  if (process.env.NEXT_PUBLIC_BACKEND_URL) return process.env.NEXT_PUBLIC_BACKEND_URL;
  if (typeof window !== "undefined") return `${window.location.protocol}//${window.location.hostname}:4000`;
  return "http://localhost:4000";
}

type ReviewLinkResponse = {
  reviewUrl: string;
  mapsAppUrl: string;
  androidAppUrl: string;
  iosAppUrl: string;
  qrUrl: string;
  placeId: string | null;
  isDirectReviewLink: boolean;
  message: string;
};

export default function Home() {
  const [mapsUrl, setMapsUrl] = useState("");
  const [result, setResult] = useState<ReviewLinkResponse | null>(null);
  const [qrCode, setQrCode] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [qrPlatform, setQrPlatform] = useState<"android" | "ios" | "universal">("android");

  async function createQrCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResult(null);
    setQrCode("");
    setIsLoading(true);

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      const response = await fetch(`${getBackendUrl()}/api/review-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mapsUrl }),
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create the QR code.");

      setResult(data);
      const qrTarget = qrPlatform === "android" ? data.androidAppUrl : qrPlatform === "ios" ? data.iosAppUrl : data.mapsAppUrl;
      const smartRedirect = new URL("/open", window.location.origin);
      smartRedirect.searchParams.set("target", qrTarget);
      smartRedirect.searchParams.set("fallback", data.mapsAppUrl);
      setQrCode(await QRCode.toDataURL(smartRedirect.toString(), {
        width: 720,
        margin: 2,
        color: { dark: "#12252f", light: "#ffffff" },
      }));
    } catch (requestError) {
      if (requestError instanceof DOMException && requestError.name === "AbortError") {
        setError(`Backend timed out at ${getBackendUrl()}. Start the backend with "npm run dev" in the backend folder and confirm your phone can reach port 4000.`);
      } else if (requestError instanceof TypeError) {
        setError(`Cannot reach the backend at ${getBackendUrl()}. Start it with "npm run dev" in the backend folder and allow Node.js through Windows Firewall.`);
      } else {
        setError(requestError instanceof Error ? requestError.message : "Something went wrong.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar"><div className="brand-mark">↗</div><span>Review<span className="accent">Loop</span></span><span className="topbar-tag">GOOGLE MAPS → QR</span></header>
      <section className="hero"><p className="eyebrow">A better way to ask</p><h1>Turn a place<br /><em>into a review.</em></h1><p className="intro">Paste a Google Maps place link or the business&apos;s Google review link. We&apos;ll make a QR code that opens the review form directly whenever Google provides a Place ID.</p></section>
      <section className="workspace">
        <form className="card form-card" onSubmit={createQrCode}>
          <div className="step"><span>01</span><strong>Find your place</strong></div>
          <label htmlFor="maps-url">Google Maps or review link</label>
          <input id="maps-url" type="url" required value={mapsUrl} onChange={(event) => setMapsUrl(event.target.value)} placeholder="https://maps.google.com/..." />
          <label htmlFor="qr-platform" className="platform-label">QR opens on</label>
          <select id="qr-platform" value={qrPlatform} onChange={(event) => setQrPlatform(event.target.value as typeof qrPlatform)}>
            <option value="android">Android — native Maps URI</option>
            <option value="ios">iPhone — open Google Maps app</option>
            <option value="universal">Any device — universal Maps link</option>
          </select>
          <p className="hint">For a guaranteed review form, paste the business&apos;s Google review link from Business Profile. A Maps link must contain a Place ID.</p>
          <button type="submit" disabled={isLoading}>{isLoading ? "Creating…" : "Create review QR  →"}</button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <div className="card result-card">
          <div className="step"><span>02</span><strong>Your QR code</strong></div>
          {qrCode ? <><div className="qr-frame"><Image src={qrCode} alt="QR code that opens this place in Google Maps" width={166} height={166} unoptimized /></div><div className={`status ${result?.isDirectReviewLink ? "success" : "warning"}`}>{result?.isDirectReviewLink ? "● Opens in Google Maps app" : "● Maps link ready"}</div><p className="result-message">{result?.message}</p>{result?.isDirectReviewLink && <a className="review-link" href={result.reviewUrl} target="_blank" rel="noopener noreferrer">Open direct review form ↗</a>}<a className="download" href={qrCode} download="google-maps-review-qr.png">Download PNG&nbsp; ↓</a></> : <div className="empty"><div className="empty-icon">▦</div><p>Your QR code will appear here</p><small>It&apos;s ready to print, share, or put on a table.</small></div>}
        </div>
      </section>
      <footer><span>Made for real feedback.</span><span>Customers must be signed in to Google to leave a review.</span></footer>
      </main>
  );
}

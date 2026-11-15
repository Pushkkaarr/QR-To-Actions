const express = require("express");
const cors = require("cors");

const app = express();
const port = Number(process.env.PORT || 4000);

// Allow the frontend to be opened through a LAN IP while developing.
// Set FRONTEND_ORIGIN in production to restrict this to the deployed frontend.
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || true }));
app.use(express.json());

function extractPlaceId(value) {
  const url = new URL(value);
  const queryPlaceId = url.searchParams.get("query_place_id");
  const placeId = url.searchParams.get("placeid") || url.searchParams.get("place_id");

  if (queryPlaceId) return queryPlaceId;
  if (placeId) return placeId;

  // Google Maps place links commonly embed the ID in a /data segment.
  // Place IDs are not all the same length or prefix, so inspect the full URL.
  const embeddedId = value.match(/!1s((?:ChI|GhI|Eic|Ei)[^!&"']+)/)?.[1];
  return embeddedId || null;
}

function createMapsAppUrl(value, placeId) {
  const url = new URL(value);
  const query = url.searchParams.get("query") || placeId || "Google Maps place";
  const mapsUrl = new URL("https://www.google.com/maps/search/");
  mapsUrl.searchParams.set("api", "1");
  mapsUrl.searchParams.set("query", query);
  mapsUrl.searchParams.set("query_place_id", placeId);
  return mapsUrl.toString();
}

function extractPlaceQuery(value, placeId) {
  const url = new URL(value);
  const query = url.searchParams.get("query");
  if (query) return query;

  const placePath = url.pathname.match(/\/place\/([^/]+)/)?.[1];
  return placePath ? decodeURIComponent(placePath.replace(/\+/g, " ")) : placeId;
}

function createAndroidIntentUrl(value, placeId) {
  const query = extractPlaceQuery(value, placeId);
  // Explicitly target Google Maps so a QR scanner/browser cannot choose itself.
  return `intent://0,0?q=${encodeURIComponent(query)}#Intent;scheme=geo;package=com.google.android.apps.maps;end`;
}

function createIosMapsUrl(value, placeId) {
  const url = new URL(value);
  const query = url.searchParams.get("query") || placeId || "Google Maps place";
  return `comgooglemaps://?q=${encodeURIComponent(query)}`;
}

async function extractPlaceIdFromShortLink(value) {
  const url = new URL(value);
  const isShortLink = url.hostname === "maps.app.goo.gl" || url.hostname === "goo.gl";
  if (!isShortLink) return null;

  try {
    const response = await fetch(value, { method: "HEAD", redirect: "follow" });
    return extractPlaceId(response.url);
  } catch {
    return null;
  }
}

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.post("/api/review-link", async (request, response) => {
  const { mapsUrl } = request.body || {};

  if (typeof mapsUrl !== "string" || !mapsUrl.trim()) {
    return response.status(400).json({ error: "A Google Maps URL is required." });
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(mapsUrl.trim());
  } catch {
    return response.status(400).json({ error: "Enter a valid Google Maps URL." });
  }

  const isGoogleMapsUrl =
    parsedUrl.hostname === "google.com" ||
    parsedUrl.hostname.endsWith(".google.com") ||
    parsedUrl.hostname === "maps.app.goo.gl" ||
    parsedUrl.hostname === "goo.gl";

  if (!isGoogleMapsUrl) {
    return response.status(400).json({ error: "The URL must come from Google Maps." });
  }

  const submittedUrl = mapsUrl.trim();
  const placeId = extractPlaceId(submittedUrl) || await extractPlaceIdFromShortLink(submittedUrl);
  const reviewUrl = placeId
    ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`
    : mapsUrl.trim();
  const mapsAppUrl = placeId ? createMapsAppUrl(submittedUrl, placeId) : mapsUrl.trim();
  const androidAppUrl = placeId ? createAndroidIntentUrl(submittedUrl, placeId) : mapsUrl.trim();
  const iosAppUrl = placeId ? createIosMapsUrl(submittedUrl, placeId) : mapsUrl.trim();

  return response.json({
    placeId,
    reviewUrl,
    mapsAppUrl,
    androidAppUrl,
    iosAppUrl,
    qrUrl: mapsAppUrl,
    isDirectReviewLink: Boolean(placeId),
    message: placeId
      ? "QR configured to open this place in the Google Maps app. The direct review form is available below."
      : "This Maps link does not expose a Place ID. The QR code will open the place in Google Maps; use a Business Profile review link for a direct review form.",
  });
});

app.listen(port, () => {
  console.log(`QR review backend listening on http://localhost:${port}`);
});

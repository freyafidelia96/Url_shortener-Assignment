const express = require("express");
const path = require("path");
const fs = require("fs");
const { nanoid } = require("nanoid");
const UAParser = require("ua-parser-js");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data", "links.json");

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// In-Memory Cache (global variable)
let linksCache = {}; // { code: { longUrl, code, createdAt, clicked, isDestroyed, clicks: [] } }

// Load persisted data into cache on startup
function loadFromDisk() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf-8");
      linksCache = JSON.parse(raw);
      console.log(
        `[BOOT] Loaded ${Object.keys(linksCache).length} link(s) from disk.`,
      );
    }
  } catch (err) {
    console.error(
      "[BOOT] Could not read data file, starting fresh.",
      err.message,
    );
    linksCache = {};
  }
}

// Buffered Save
// Prevents the "Viral Tweet" disk-lock issue by coalescing
// rapid writes into a single fs write after a short delay.
let saveTimer = null;
const SAVE_DELAY_MS = 500; // half-second buffer

function bufferedSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFile(
      DATA_FILE,
      JSON.stringify(linksCache, null, 2),
      "utf-8",
      (err) => {
        if (err) console.error("[SAVE] Write failed:", err.message);
        else console.log("[SAVE] Data persisted to disk.");
      },
    );
  }, SAVE_DELAY_MS);
}

// Helper: build full short URL
function shortUrl(req, code) {
  const protocol = req.headers["x-forwarded-proto"] || req.protocol;
  return `${protocol}://${req.get("host")}/${code}`;
}

// Helper: detect device type (B4)
function detectDevice(userAgent) {
  const parser = new UAParser(userAgent);
  const device = parser.getDevice();
  // device.type can be "mobile", "tablet", "console", "smarttv", etc.
  // If undefined it's most likely a desktop browser.
  if (device.type === "mobile" || device.type === "tablet") return "Mobile";
  return "Desktop";
}

// POST /api/shorten — Create a new one-shot short link
app.post("/api/shorten", (req, res) => {
  const { url } = req.body;

  // Basic validation
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "A valid `url` field is required." });
  }

  // Lightweight URL format check
  try {
    new URL(url);
  } catch {
    return res.status(400).json({ error: "The provided URL is not valid." });
  }

  const code = nanoid(7); // 7-char short code
  const now = new Date().toISOString(); // UTC timestamp

  // Store in cache
  linksCache[code] = {
    longUrl: url,
    code,
    createdAt: now,
    clicked: false, // A2: has the one-shot been used?
    isDestroyed: false, // A2: flagged after single use
    clicks: [], // B4: array of { timestamp, device }
  };

  bufferedSave();

  const short = shortUrl(req, code);

  // 201 Created — include clipboard-friendly data (C7)
  return res.status(201).json({
    success: true,
    message:
      "One-Shot link created! It will self-destruct after a single click.",
    data: {
      shortUrl: short,
      shortCode: code,
      originalUrl: url,
      originalUrlLength: url.length,
      shortUrlLength: short.length,
      createdAt: now,
      oneShot: true,
    },
    // C7: clipboard helper metadata
    clipboard: {
      textToCopy: short,
      hint: "Use the copy button on the success page, or copy the shortUrl value.",
    },
  });
});

// GET /:code — Redirect (one-shot logic A2 + browser log B4)
app.get("/:code", (req, res) => {
  const { code } = req.params;

  // Skip if code looks like a static file or known route
  if (["api", "favicon.ico", "admin"].includes(code))
    return res.status(404).send("Not found");

  const link = linksCache[code];

  if (!link) {
    return res.status(404).sendFile(path.join(__dirname, "public", "404.html"));
  }

  // A2: If already clicked once, the link is destroyed
  if (link.isDestroyed) {
    return res
      .status(410)
      .sendFile(path.join(__dirname, "public", "gone.html"));
  }

  // B4: Detect device type
  const device = detectDevice(req.headers["user-agent"] || "");

  // Record the click
  link.clicks.push({
    timestamp: new Date().toISOString(),
    device,
  });

  console.log(`[CLICK] /${code} → ${link.longUrl} | Device: ${device}`);

  // A2: Mark as destroyed after this single use
  link.clicked = true;
  link.isDestroyed = true;
  link.destroyedAt = new Date().toISOString();

  bufferedSave();

  // 302 Redirect
  return res.redirect(302, link.longUrl);
});

// GET /:code/stats — View click stats (B4 data visible)
app.get("/:code/stats", (req, res) => {
  const { code } = req.params;
  const link = linksCache[code];

  if (!link) {
    return res.status(404).json({ error: "Link not found." });
  }

  return res.json({
    shortCode: code,
    originalUrl: link.longUrl,
    createdAt: link.createdAt,
    oneShot: true,
    isDestroyed: link.isDestroyed,
    destroyedAt: link.destroyedAt || null,
    totalClicks: link.clicks.length,
    clicks: link.clicks, // B4: each entry has { timestamp, device }
  });
});

// Serve the front-end
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start
loadFromDisk();

app.listen(PORT, () => {
  console.log(
    `\n🚀  URL Shortener (A2-B4-C7) running at http://localhost:${PORT}\n`,
  );
});

// Export for Vercel serverless
module.exports = app;

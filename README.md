# URL Shortener Service — Project ID: A2-B4-C7

A unique URL shortener built with **Node.js + Express** that combines three distinct features from the assignment pots.

---

## My Three Features

### Pot A — **A2: The One-Shot** (System Logic)

Each shortened link is a **self-destructing** link that works **exactly once**. After the first click redirects the user to the original URL, the link is permanently marked as destroyed. Any future attempt to visit it shows a custom **"410 Gone"** page explaining the link has already been used.

### Pot B — **B4: The Browser Logger** (Security Layer)

Every click is logged with the **device type** (Mobile or Desktop). The server inspects the `User-Agent` header using the `ua-parser-js` library and stores the result alongside a UTC timestamp for each click. You can view this data via the `GET /:code/stats` endpoint.

### Pot C — **C7: The Clipboard Helper** (UX & Communication)

After successfully shortening a URL, a **"Copy to Clipboard"** button appears next to the generated link. Clicking it copies the short URL to the clipboard instantly and shows a visual ✅ confirmation. The API response also includes a `clipboard` object with metadata.

---

## Technical Requirements Covered

| Requirement           | Implementation                                                                           |
| --------------------- | ---------------------------------------------------------------------------------------- |
| **In-Memory Caching** | Global `linksCache` object stores all link data for fast reads                           |
| **Buffered Saving**   | `bufferedSave()` coalesces rapid writes with a 500ms debounce timer to prevent disk-lock |
| **UTC Timestamps**    | All dates (`createdAt`, `destroyedAt`, click timestamps) stored in ISO 8601 / UTC format |
| **201 Created**       | Returned on successful link creation (`POST /api/shorten`)                               |
| **302 Redirect**      | Used when redirecting from the short link to the original URL                            |
| **400 Bad Request**   | Returned for invalid or missing URL input                                                |
| **404 Not Found**     | Returned when a short code doesn't exist (custom HTML page)                              |
| **410 Gone**          | Returned when a one-shot link has already been used (custom HTML page)                   |

---

## API Endpoints

| Method | Route          | Description                                            |
| ------ | -------------- | ------------------------------------------------------ |
| `GET`  | `/`            | Front-end UI to shorten URLs                           |
| `POST` | `/api/shorten` | Create a one-shot short link. Body: `{ "url": "..." }` |
| `GET`  | `/:code`       | Redirect to original URL (one-time only)               |
| `GET`  | `/:code/stats` | View click stats including device type                 |

---

## How to Run Locally

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd url_shortener-assignment

# 2. Install dependencies
npm install

# 3. Start the server
npm start

# Server runs at http://localhost:3000
```

---

## Project Structure

```
├── server.js          # Express server with all routes & logic
├── package.json
├── public/
│   ├── index.html     # Front-end UI with clipboard copy button (C7)
│   ├── 404.html       # Custom "Not Found" page
│   └── gone.html      # Custom "410 Gone" page for destroyed links (A2)
├── data/
│   └── links.json     # Persisted link data (auto-created)
└── README.md
```

---

## Example Flow

1. **Create** — `POST /api/shorten` with `{ "url": "https://example.com" }` → returns `201` with the short URL.
2. **Copy** — Click the 📋 **Copy** button to copy the short URL to your clipboard.
3. **Click** — Visit the short URL → **302** redirect to the original URL. Device type (Mobile/Desktop) is logged.
4. **Click Again** — Visit the same short URL → **410 Gone** page. The link has self-destructed.
5. **Stats** — `GET /:code/stats` → JSON showing the single click with its device type and timestamp.

---

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express
- **Short ID Generation:** nanoid v3
- **Device Detection:** ua-parser-js
- **Data Persistence:** JSON file with buffered writes

---

_Project ID: **A2-B4-C7** | Built for the URL Shortener Assignment_

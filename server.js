const express = require("express");
const fetch = require('node-fetch');
const path = require("path");

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

// Helper: normalize URL
function normalizeUrl(url) {
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    return "https://" + url;
  }
  return url;
}

// Helper: validate URL
function isValidUrl(string) {
  try {
    new URL(string);
    return true;
  } catch {
    return false;
  }
}

// Proxy route
app.post("/fetch", async (req, res) => {
  let { url } = req.body;

  if (!url || url.trim() === "") {
    return res.status(400).json({ error: "Please enter a URL." });
  }

  url = normalizeUrl(url.trim());

  if (!isValidUrl(url)) {
    return res
      .status(400)
      .json({ error: "Invalid URL. Please enter a valid web address." });
  }

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
      },
      redirect: "follow",
      timeout: 10000,
    });

    if (!response.ok) {
      return res.status(response.status).json({
        error: `Server returned ${response.status}: ${response.statusText}`,
      });
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) {
      return res
        .status(415)
        .json({ error: "URL does not point to an HTML page." });
    }

    let html = await response.text();

    // Inject <base> tag so relative assets load from the original domain
    const baseTag = `<base href="${url}">`;
    html = html.replace(/<head>/i, `<head>${baseTag}`);
    if (!html.includes("<base")) {
      html = baseTag + html;
    }

    res.json({ html, finalUrl: response.url });
  } catch (err) {
    if (err.type === "request-timeout" || err.code === "ECONNRESET") {
      return res
        .status(504)
        .json({ error: "Request timed out. The site took too long to respond." });
    }
    if (err.code === "ENOTFOUND" || err.code === "EAI_AGAIN") {
      return res.status(404).json({
        error: "Site not found. Check the URL and your internet connection.",
      });
    }
    res.status(500).json({ error: `Failed to fetch: ${err.message}` });
  }
});

app.listen(PORT, () => {
  console.log(`\n🌐 Web Browser App running at http://localhost:${PORT}\n`);
});
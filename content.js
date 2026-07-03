// content.js — runs on upwork.com pages. Scrapes text, detects page type, talks to popup.

function detectPageType() {
  const url = location.href;
  if (/\/jobs\/|\/job\/|~0|\/apply\//.test(url) || document.querySelector('[data-test="job-description"], [data-test="Description"]')) {
    return "job";
  }
  if (/\/freelancers\/|\/profile\/|settings\/profile|\/nx\/identity/.test(url)) {
    return "profile";
  }
  return "unknown";
}

// Grab a clean text blob of the main content. We deliberately avoid fragile
// selectors and hand Gemini the raw text to parse structure out of.
function getMainText() {
  const main =
    document.querySelector('main') ||
    document.querySelector('[role="main"]') ||
    document.body;
  const text = (main.innerText || "").replace(/\n{3,}/g, "\n\n").trim();
  // Cap to keep token usage sane.
  return text.slice(0, 12000);
}

// Best-effort profile scrape. Selectors may break; manual entry is the fallback.
function scrapeProfile() {
  const pick = (sel) => document.querySelector(sel)?.innerText?.trim() || "";
  const name =
    pick('[data-test="freelancer-name"]') ||
    pick("h1") ||
    "";
  const title =
    pick('[data-test="job-title"]') ||
    pick('[data-test="title"]') ||
    "";
  const rate =
    pick('[data-test="rate"]') ||
    (document.body.innerText.match(/\$\s?\d+(\.\d+)?\s*\/\s*hr/i)?.[0] || "");
  const portfolio = Array.from(
    document.querySelectorAll('[data-test="portfolio-item"], [data-test="PortfolioItem"]')
  )
    .map((n) => n.innerText.trim())
    .slice(0, 8)
    .join("\n---\n");

  return { name, title, rate, portfolio, pastWork: "" };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "GET_PAGE_INFO") {
    sendResponse({
      pageType: detectPageType(),
      jobText: getMainText(),
      url: location.href
    });
  } else if (msg.type === "SCRAPE_PROFILE") {
    sendResponse({ profile: scrapeProfile() });
  }
  return true;
});

// popup.js
const $ = (id) => document.getElementById(id);
const actions = $("actions");
const output = $("output");
const badge = $("pageBadge");

let pageInfo = { pageType: "unknown", jobText: "", url: "" };

document.getElementById("openOptions").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function sendToContent(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (resp) => {
      if (chrome.runtime.lastError) resolve(null);
      else resolve(resp);
    });
  });
}

function sendToBg(message) {
  return new Promise((resolve) => chrome.runtime.sendMessage(message, resolve));
}

function esc(s) {
  return (s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
}

function copyBtn(getText) {
  const b = document.createElement("button");
  b.className = "secondary copy";
  b.textContent = "Copy";
  b.onclick = async () => {
    await navigator.clipboard.writeText(getText());
    b.textContent = "Copied ✓";
    setTimeout(() => (b.textContent = "Copy"), 1200);
  };
  return b;
}

async function init() {
  const tab = await activeTab();
  if (!tab || !/upwork\.com/.test(tab.url || "")) {
    badge.textContent = "Not an Upwork page";
    actions.innerHTML = `<p class="muted">Open an Upwork job or your profile page.</p>`;
    return;
  }

  const info = await sendToContent(tab.id, { type: "GET_PAGE_INFO" });
  if (!info) {
    badge.textContent = "Reloading page may be needed";
    actions.innerHTML = `<p class="muted">Refresh the Upwork tab, then reopen.</p>`;
    return;
  }
  pageInfo = info;

  if (info.pageType === "job") {
    badge.textContent = "Job page detected";
    renderJobActions(tab);
  } else if (info.pageType === "profile") {
    badge.textContent = "Profile page detected";
    renderProfileActions(tab);
  } else {
    badge.textContent = "Upwork page (type unknown)";
    actions.innerHTML = `<p class="muted">Open a job posting to validate & draft a proposal.</p>`;
  }
}

function renderJobActions(tab) {
  actions.innerHTML = "";
  const vBtn = document.createElement("button");
  vBtn.textContent = "Validate this job";
  vBtn.onclick = () => runValidate();
  const pBtn = document.createElement("button");
  pBtn.className = "secondary";
  pBtn.textContent = "Write proposal";
  pBtn.onclick = () => runProposal();
  const reBtn = document.createElement("button");
  reBtn.className = "secondary";
  reBtn.textContent = "Rescrape page";
  reBtn.onclick = async () => {
    const info = await sendToContent(tab.id, { type: "GET_PAGE_INFO" });
    if (info) { pageInfo = info; output.innerHTML = `<p class="muted">Page text refreshed.</p>`; }
  };
  actions.append(vBtn, pBtn, reBtn);
}

function renderProfileActions(tab) {
  actions.innerHTML = "";
  const sBtn = document.createElement("button");
  sBtn.textContent = "Extract profile from this page";
  sBtn.onclick = async () => {
    output.innerHTML = `<p class="spinner">Scraping…</p>`;
    const resp = await sendToContent(tab.id, { type: "SCRAPE_PROFILE" });
    if (!resp) { output.innerHTML = `<p class="err">Could not read page.</p>`; return; }
    const existing = (await chrome.storage.local.get("profile")).profile || {};
    const merged = { ...existing, ...Object.fromEntries(Object.entries(resp.profile).filter(([, v]) => v)) };
    await chrome.storage.local.set({ profile: merged });
    output.innerHTML = `<div class="card"><b>Saved to profile:</b>
      <div class="muted" style="margin-top:6px;white-space:pre-wrap">${esc(JSON.stringify(merged, null, 2))}</div></div>
      <p class="muted">Edit or fill gaps in Settings.</p>`;
  };
  const oBtn = document.createElement("button");
  oBtn.className = "secondary";
  oBtn.textContent = "Open Settings to edit manually";
  oBtn.onclick = () => chrome.runtime.openOptionsPage();
  actions.append(sBtn, oBtn);
}

async function runValidate() {
  output.innerHTML = `<p class="spinner">Scoring job…</p>`;
  const resp = await sendToBg({ type: "VALIDATE_JOB", jobText: pageInfo.jobText });
  if (!resp?.ok) { output.innerHTML = `<p class="err">${esc(resp?.error || "Failed.")}</p>`; return; }
  const d = resp.data;
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `
    <div style="display:flex;align-items:baseline;gap:10px">
      <span class="score">${esc(String(d.score))}/10</span>
      <span class="verdict ${esc(d.verdict)}">${esc(d.verdict)}</span>
    </div>
    <p style="margin:6px 0">${esc(d.summary)}</p>
    ${listBlock("Red flags", d.red_flags, "red")}
    ${listBlock("Green flags", d.green_flags, "green")}
  `;
  output.innerHTML = "";
  output.append(card);
}

function listBlock(title, items, cls) {
  if (!items || !items.length) return "";
  return `<div><b>${title}</b><ul class="flags ${cls}">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`;
}

async function runProposal() {
  output.innerHTML = `<p class="spinner">Writing proposal…</p>`;
  const resp = await sendToBg({ type: "GENERATE_PROPOSAL", jobText: pageInfo.jobText });
  if (!resp?.ok) { output.innerHTML = `<p class="err">${esc(resp?.error || "Failed.")}</p>`; return; }
  const d = resp.data;
  output.innerHTML = "";

  const pCard = document.createElement("div");
  pCard.className = "card";
  const ta = document.createElement("textarea");
  ta.value = d.proposal || "";
  const pTitle = document.createElement("b");
  pTitle.textContent = "Proposal";
  pCard.append(pTitle, ta, copyBtn(() => ta.value));
  output.append(pCard);

  (d.questions || []).forEach((q, i) => {
    const c = document.createElement("div");
    c.className = "card";
    const lbl = document.createElement("label");
    lbl.className = "q";
    lbl.textContent = `Q${i + 1}: ${q.question}`;
    const a = document.createElement("textarea");
    a.style.minHeight = "70px";
    a.value = q.answer || "";
    c.append(lbl, a, copyBtn(() => a.value));
    output.append(c);
  });
}

init();

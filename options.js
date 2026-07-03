// options.js
const DEFAULT_PROPOSAL_PROMPT = `You are writing an Upwork proposal on behalf of a freelancer.

Write a proposal that:
- Opens with a specific hook tied to the client's actual problem (no "I hope this finds you well").
- Is concise (120-180 words), confident, and human — not corporate or AI-sounding.
- References 1-2 relevant pieces from the freelancer's past work/portfolio when they fit.
- Ends with one short, low-friction question to invite a reply.
- Uses plain language, no buzzwords, no em-dashes overload.

If the job has screening questions, answer each one directly and briefly after the proposal.`;

const $ = (id) => document.getElementById(id);

async function load() {
  const s = await chrome.storage.local.get(["apiKey", "profile", "proposalPrompt"]);
  $("apiKey").value = s.apiKey || "";
  const p = s.profile || {};
  $("name").value = p.name || "";
  $("rate").value = p.rate || "";
  $("title").value = p.title || "";
  $("pastWork").value = p.pastWork || "";
  $("portfolio").value = p.portfolio || "";
  $("prompt").value = s.proposalPrompt || DEFAULT_PROPOSAL_PROMPT;
}

$("reset").addEventListener("click", () => {
  $("prompt").value = DEFAULT_PROPOSAL_PROMPT;
});

$("save").addEventListener("click", async () => {
  const profile = {
    name: $("name").value.trim(),
    rate: $("rate").value.trim(),
    title: $("title").value.trim(),
    pastWork: $("pastWork").value.trim(),
    portfolio: $("portfolio").value.trim()
  };
  await chrome.storage.local.set({
    apiKey: $("apiKey").value.trim(),
    profile,
    proposalPrompt: $("prompt").value.trim() || DEFAULT_PROPOSAL_PROMPT
  });
  const m = $("savedMsg");
  m.textContent = "Saved ✓";
  setTimeout(() => (m.textContent = ""), 1500);
});

load();

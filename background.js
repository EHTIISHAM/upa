// background.js — service worker. Receives messages, calls Gemini, returns results.
import { callGemini, safeParseJSON } from "./gemini.js";

const DEFAULT_PROPOSAL_PROMPT = `You are writing an Upwork proposal on behalf of a freelancer.

Write a proposal that:
- Opens with a specific hook tied to the client's actual problem (no "I hope this finds you well").
- Is concise (120-180 words), confident, and human — not corporate or AI-sounding.
- References 1-2 relevant pieces from the freelancer's past work/portfolio when they fit.
- Ends with one short, low-friction question to invite a reply.
- Uses plain language, no buzzwords, no em-dashes overload.

If the job has screening questions, answer each one directly and briefly after the proposal.`;

async function getStore(keys) {
  return new Promise((r) => chrome.storage.local.get(keys, r));
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    try {
      const { apiKey, profile, proposalPrompt } = await getStore([
        "apiKey",
        "profile",
        "proposalPrompt"
      ]);

      if (msg.type === "VALIDATE_JOB") {
        const prompt = buildValidatePrompt(msg.jobText, profile);
        const raw = await callGemini(apiKey, prompt, { json: true });
        sendResponse({ ok: true, data: safeParseJSON(raw) });
      } else if (msg.type === "GENERATE_PROPOSAL") {
        const prompt = buildProposalPrompt(
          msg.jobText,
          profile,
          proposalPrompt || DEFAULT_PROPOSAL_PROMPT
        );
        const raw = await callGemini(apiKey, prompt, { json: true });
        sendResponse({ ok: true, data: safeParseJSON(raw) });
      } else {
        sendResponse({ ok: false, error: "Unknown message type." });
      }
    } catch (e) {
      sendResponse({ ok: false, error: e.message });
    }
  })();
  return true; // keep channel open for async
});

function profileBlock(profile) {
  if (!profile) return "No freelancer profile provided.";
  const { name, title, rate, portfolio, pastWork } = profile;
  return [
    name && `Name: ${name}`,
    title && `Title: ${title}`,
    rate && `Rate: ${rate}`,
    pastWork && `Past work / details:\n${pastWork}`,
    portfolio && `Portfolio:\n${portfolio}`
  ]
    .filter(Boolean)
    .join("\n");
}

function buildValidatePrompt(jobText, profile) {
  return `You are screening an Upwork job for a freelancer to decide if it is worth applying to.

FREELANCER PROFILE:
${profileBlock(profile)}

JOB POSTING (raw page text):
"""
${jobText}
"""
If client has ≥15 hires, ignore avg hourly paid; use total spend + job budget instead
Screening questions or written apply-instructions = major green flag (+2)
Preferred-location mismatch with freelancer's country = hard cap at MAYBE, note it explicitly
Evaluate fit, client quality signals, budget realism, scope clarity, and competition risk.
Respond ONLY as JSON with this exact shape:
{
  "score": <integer 1-10>,
  "verdict": "<GOOD | MAYBE | SKIP>",
  "summary": "<one sentence>",
  "red_flags": ["<short flag>", "..."],
  "green_flags": ["<short flag>", "..."]
}`;
}

function buildProposalPrompt(jobText, profile, instructions) {
  return `${instructions}

FREELANCER PROFILE:
${profileBlock(profile)}

JOB POSTING (raw page text — extract the description and any screening questions yourself):
"""
${jobText}
"""

Respond ONLY as JSON with this exact shape:
{
  "proposal": "<the proposal text>",
  "questions": [
    { "question": "<screening question>", "answer": "<your answer>" }
  ]
}
If there are no screening questions, return an empty array for "questions".`;
}

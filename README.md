# Upwork Proposal Assistant (Chrome/Edge extension)

Validates Upwork jobs (1–10 score + flags) and drafts proposals + screening-question
answers with Gemini. You copy-paste the output yourself — nothing is auto-filled on the
page (deliberate, to avoid Upwork automation detection).

## Install (unpacked)
1. Go to chrome://extensions
2. Toggle **Developer mode** (top right)
3. Click **Load unpacked**, select this `upwork-ext` folder
4. Open the extension's **Settings**, paste your Gemini API key
   (free: https://aistudio.google.com/apikey), fill your profile, click Save

## Use
- **Profile page:** open popup → "Extract profile from this page" → tweak in Settings
- **Job page:** open popup → "Validate this job" → "Write proposal" → Copy buttons
- **Rescrape page:** re-reads the current page text if it loaded late

## Notes
- Your API key and data stay in `chrome.storage.local` (this device only).
- Job/profile text is sent to Google's Gemini API when you click validate/generate.
- Selectors for profile scraping are best-effort; job parsing is done by the model
  from raw page text, so it survives Upwork DOM changes.

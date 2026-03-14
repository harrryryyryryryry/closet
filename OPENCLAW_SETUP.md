# OpenClaw Setup Guide

OpenClaw is a free, open-source AI bot that runs on your local machine.
It opens your real Chrome browser (with your existing logins) and extracts listing data from Depop and Poshmark.

---

## 1. Install OpenClaw

### Option A: NPX (easiest)
```bash
npx @openclaw/cli@latest start
```
This downloads and starts OpenClaw on `http://localhost:18789`.

### Option B: Docker
```bash
docker run -p 18789:18789 \
  -e ANTHROPIC_API_KEY=sk-ant-... \
  openclaw/openclaw:latest
```

### Option C: Install globally
```bash
npm install -g @openclaw/cli
openclaw start
```

---

## 2. Add Your Anthropic API Key

OpenClaw uses Claude to understand web pages. Add your API key:

**In the OpenClaw config file** (`~/.openclaw/config.json`):
```json
{
  "models": {
    "primary": "anthropic/claude-sonnet-4-6"
  }
}
```

**Environment variable:**
```bash
export ANTHROPIC_API_KEY=sk-ant-api03-...
```

Get a key at: https://console.anthropic.com/

---

## 3. Point OpenClaw at Your Chrome Profile

So the bot uses your existing Depop/Poshmark logins:

In `~/.openclaw/config.json`:
```json
{
  "browser": {
    "defaultProfile": "chrome",
    "profiles": {
      "chrome": {
        "cdpUrl": "http://127.0.0.1:9222"
      }
    }
  }
}
```

Then launch Chrome with remote debugging enabled:
```bash
# Windows
"C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222

# Mac
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --remote-debugging-port=9222
```

Or simply use OpenClaw's built-in Chromium (it will ask you to log in once):
```json
{
  "browser": {
    "defaultProfile": "openclaw"
  }
}
```

---

## 4. Install the Skills

Copy the skill folders into your OpenClaw skills directory:

```bash
# Copy from this project
cp -r openclaw-skills/depop-sync ~/.openclaw/skills/depop-sync
cp -r openclaw-skills/poshmark-sync ~/.openclaw/skills/poshmark-sync
```

**Windows PowerShell:**
```powershell
Copy-Item -Recurse openclaw-skills\depop-sync ~\.openclaw\skills\depop-sync
Copy-Item -Recurse openclaw-skills\poshmark-sync ~\.openclaw\skills\poshmark-sync
```

---

## 5. Start OpenClaw

```bash
openclaw start
# or
npx @openclaw/cli start
```

You should see: `OpenClaw running on http://localhost:18789`

---

## 6. Use in the App

1. Go to **Depop** or **Poshmark** page in the inventory app
2. Enter your username in the input field
3. Click **Sync Now**
4. OpenClaw opens Chrome, navigates to your shop, and extracts listings
5. Listings appear in the app within 30-60 seconds
6. Select listings and click **Import** to add them to your inventory

---

## Troubleshooting

**"OpenClaw is not reachable"**
- Make sure OpenClaw is running (`openclaw start`)
- Check it's on port 18789: `curl http://localhost:18789/api/v1/health`

**"No listings found"**
- Make sure you're logged into Depop/Poshmark in the browser OpenClaw uses
- Try running OpenClaw with `--debug` flag for verbose logs

**Blocked by Depop/Poshmark?**
- Add delays: edit the skill file and add "wait 2 seconds between each page action"
- Use your real Chrome profile (already has cookies and human history)
- Don't sync more than a few times per hour

---

## Skill Files Location

The skill files in this project are at:
```
openclaw-skills/
  depop-sync/SKILL.md    ← Instructions for the Depop bot
  poshmark-sync/SKILL.md ← Instructions for the Poshmark bot
```

They need to be in `~/.openclaw/skills/` for OpenClaw to find them.

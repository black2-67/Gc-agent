# AXO GC Agent
Made by THE-BOOGYMAN - SPONS BY DSP-AZHAN

A WhatsApp group bot that answers only when tagged or replied to.

**WARNING: use a spare number, never your main one. WhatsApp can ban bot numbers.**

## 1. Get an AI key
Sign up at openrouter.ai, open Keys, create a key. The default model `openrouter/free` costs nothing, but free use is limited (about 50 requests a day, 1000 after buying $10 credit once).

## 2. Put the code on GitHub (phone browser)
1. Create a **private** repo.
2. For each file: Add file > Create new file. Type the full name, e.g. `lib/agent.js` (typing `/` makes the folder). Paste, then Commit.
3. Files: index.js, config.js, package.json, package-lock.json, Procfile, .gitignore, .env.example, README.md, pair-site/index.html, and lib/: agent.js, commands.js, memory.js, settings.js, store.js, utils.js.

Never upload a real key or the `data` folder.

## 3. Deploy on Railway
1. railway.com > New Project > Deploy from GitHub repo > pick your repo.
2. Service > **Variables**, add:
   - `AI_API_KEY` = your key
   - `PAIR_KEY` = any secret word (letters and numbers)
   - `OWNER_NUMBERS` = 923288943410,923047309910
   - `DATA_DIR` = /app/data
3. **Add a volume** (long-press the project canvas or use the Create button > Volume), attach it to the service, mount path `/app/data`.
   Without a volume, every redeploy erases the login, settings and memory.
4. Service > Settings > Networking > **Generate Domain**.
5. Open `https://YOUR-DOMAIN/?key=YOUR_PAIR_KEY`.

Optional variables: AI_MODEL, AI_BASE_URL (Groq: https://api.groq.com/openai/v1, and set AI_MODEL to a model from Groq's list), AGENT_COOLDOWN_SECONDS, AGENT_GROUP_HOURLY_LIMIT, AGENT_DEFAULT_ON (false = new groups start off), SESSION_NAME. Leave PORT unset on Railway.

## 4. Pair
Enter the spare number with country code (no +). In that phone's WhatsApp: Linked devices > Link a device > Link with phone number instead. Type the code. The page shows "Bot is live".

**Re-pair:** remove the device in WhatsApp; the bot clears its session and the site accepts a new number. If stuck, change `SESSION_NAME` in Railway and pair again.

## 5. Test plan
1. Pair the spare number.
2. Add the bot to a test group (admin is optional).
3. Tag it: "@bot aaj kya plan hai?" Expect a Roman Urdu reply that quotes and tags you.
4. From a NON-owner number, tag twice fast. Only one reply (owners have no cooldown).
5. `/agent off`, tag: silence. `/agent on`: replies again.
6. Reply to a bot message without tagging: it answers.
7. Try `/menu`, `/ping`, `/agent status`.

## Common errors
| Problem | Fix |
|---|---|
| Pairing code expired or rejected | Wait 30 seconds, get a new code, type it right away |
| Tag not detected | Pick the bot from the @ list, don't type the number. Check `/agent status` |
| `API 401` in logs | Wrong AI_API_KEY, or the key belongs to another provider than AI_BASE_URL |
| `API 429` | Free limit or busy model. Wait, or change AI_MODEL |
| `API 402` | Negative OpenRouter balance |
| Logged out | Open the pairing site and pair again |
| Asks to pair after every deploy | Volume missing, or DATA_DIR is not /app/data |

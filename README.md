# Q1 Medical — React Chatbot

This is a minimal Vite + React starter implementing a user-friendly chatbot for the Q1 Medical site. It uses a mock backend (in-browser) so you can try chat interactions locally.

Quick start

1. Install dependencies

```bash
npm install
```

2. Run the dev server

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

Running the server proxy (OpenAI)

1. Create a `.env` file in the project root with your OpenAI key:

```
OPENAI_API_KEY=sk-...
```

2. Install server dependencies (already included in the project install) and start the proxy:

```bash
npm run server
```

The frontend proxies `/api` to `http://localhost:3001`, and the chat will call `/api/chat`.

Environment variables

 - Copy `.env.example` to `.env` in the project root and set your OpenAI key, or place the key in a single-line file named `.openai_key` in the project root. The server will load either automatically on startup.

```bash
cp .env.example .env
# edit .env and set OPENAI_API_KEY=sk-...
# or create a file named .openai_key containing just the key
```

**Upgrade Node (recommended)**

This project targets Node.js 18+ (LTS). Your system currently has an older Node (v16); please upgrade for best compatibility.

Recommended options for Windows:

- Option A — Install nvm-windows (recommended, flexible):
	1. Download the installer from https://github.com/coreybutler/nvm-windows/releases.
 2. Run the installer (may require admin).
 3. Open a new PowerShell/Command Prompt and run:

```powershell
nvm install 18
nvm use 18
node -v
```

- Option B — Install Node.js LTS directly:
	1. Download the Windows installer from https://nodejs.org/ (choose the 18.x LTS version).
 2. Run the installer and follow prompts (may require admin).
 3. Verify with `node -v`.

- Option C — Portable Node (no admin):
	1. Download a Node 18 binary zip for Windows from the official site or a trusted mirror.
 2. Extract it into a folder inside the project, e.g. `node-portable`.
 3. Use scripts that reference the portable `node` executable, for example:

```powershell
.
\node-portable\node.exe npm install
\node-portable\node.exe node server/index.js
```

After upgrading, reopen your terminal and run `npm install` and `npm run dev` again.

Files

- `index.html` — app entry
- `src/main.jsx` — React bootstrap
- `src/App.jsx` — main layout and sample locations
- `src/components/Chatbot.jsx` — chatbot UI and mock responses
- `src/styles.css` — basic styling

Next steps

- Replace mock response logic in `src/components/Chatbot.jsx` with real API calls.
- Add authentication, logging, or analytics as needed.
- Integrate with an LLM or knowledge base for richer answers.
"# Medical Chatbot" 

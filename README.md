# Evolution AI

An AI-powered web builder. Describe what you want — a Supabase Edge Function calls Anthropic's Claude API and writes the HTML/CSS/JS for you. The app saves projects, keeps version history, and one-click deploys to a public URL.

## Stack

- **Frontend:** Vite, React 18, React Router, Tailwind CSS, Monaco Editor, lucide-react, zustand, date-fns
- **Backend:** Supabase (Postgres, Auth, Storage, Edge Functions)
- **AI:** Anthropic Claude (via Supabase Edge Function)

## Project structure

```
.
├── index.html                          # Vite entry
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── .env.example
├── src/
│   ├── main.jsx                        # React entry
│   ├── App.jsx                         # Router + auth bootstrap
│   ├── index.css                       # Tailwind + base styles
│   ├── lib/
│   │   ├── supabase.js                 # Supabase client
│   │   └── toast.jsx                   # Inline toast helper
│   ├── stores/
│   │   └── authStore.js                # zustand auth store
│   └── pages/
│       ├── Login.jsx                   # Email/password + GitHub/Google OAuth
│       ├── Dashboard.jsx               # Project list, CRUD, rename modal
│       └── Editor.jsx                  # Monaco editor, live preview, AI chat, deploy
└── supabase/
    ├── schema.sql                      # Tables, RLS, storage bucket
    └── functions/
        └── generate/
            └── index.ts                # Anthropic-backed edge function
```

## Setup

### 1. Prerequisites

- Node.js 18+
- A Supabase project (free tier is fine)
- An Anthropic API key
- Supabase CLI (only needed to deploy the edge function): `npm i -g supabase`

### 2. Database

Open the SQL editor in your Supabase dashboard and run [`supabase/schema.sql`](./supabase/schema.sql). It creates:

- `projects` — one row per user project, files stored as JSONB
- `project_versions` — snapshot history per project
- `api_usage` — token-usage tracking per call
- RLS policies so users only see their own rows
- A public `deployments` storage bucket for one-click deploys

### 3. Frontend env

```bash
cp .env.example .env
```

Fill in:

```
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>
```

Both are in your Supabase dashboard under **Project Settings -> API**.

### 4. Edge function

Set the Anthropic key as a secret on your Supabase project:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
supabase functions deploy generate
```

The frontend posts to `${VITE_SUPABASE_URL}/functions/v1/generate` with the user's bearer token; the function verifies the user, calls Anthropic, parses the JSON response, and logs token usage to `api_usage`.

### 5. (Optional) OAuth providers

To make the GitHub / Google buttons work, enable each provider in **Authentication -> Providers** in your Supabase dashboard and configure their OAuth app credentials.

### 6. Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build into dist/
npm run preview  # preview the production build
```

## How it works

### Auth flow

`App.jsx` calls `supabase.auth.getSession()` on mount and subscribes to `onAuthStateChange`, syncing the result into the `useAuthStore` zustand store. Pages read `user` from the store; `Login.jsx` writes it via `signInWithPassword` / `signUp` / `signInWithOAuth`.

> Note: the routes themselves are not currently guarded — if you want unauthenticated users redirected to `/login`, wrap the protected routes in a `RequireAuth` component that reads `useAuthStore`. See "Known limitations" below.

### Editor

- **Files in state.** Each project is an array of `{ path, content }` objects stored as JSONB in `projects.files`. The editor mutates that array directly.
- **Auto-save.** A 1.5 s debounced effect in `Editor.jsx` writes `files` and `name` back to Postgres. The save-status pill in the header reflects `unsaved -> saving -> saved`.
- **Live preview.** `getPreviewHTML()` takes `index.html`, inlines every `*.css` file before `</head>` and every `*.js` file before `</body>`, and renders the result into a sandboxed iframe.
- **Keyboard shortcuts.**
  - `Ctrl/Cmd + S` — force save
  - `Ctrl/Cmd + Enter` — send the current chat input
  - `Ctrl/Cmd + P` — toggle code/preview

### AI generation

The chat panel POSTs `{ prompt, existingFiles, model, conversationHistory }` to the `generate` edge function. The function asks Claude for a JSON object of the shape `{ files: [{ path, content }], explanation }`, replaces the project's file array with the result, and inserts a row into `api_usage` with the token counts.

### Deploy

`deployProject()` builds a single self-contained HTML string with `getPreviewHTML()`, uploads it to `deployments/<project-id>/index.html` (overwriting on each deploy), and writes the resulting public URL to `projects.deployed_url`. The dashboard surfaces a "Live" badge and an external-link button for any project with a deployed URL.

## Known limitations

These are intentional gaps in the initial build. They're easy follow-ups:

- **Routes are not auth-guarded.** Anyone hitting `/dashboard` directly will see a flash of the page before Supabase responds. Add a `RequireAuth` wrapper.
- **`project_versions` is created but never written to.** A full implementation would snapshot to it on every successful AI generation and on demand from the History UI.
- **`tokensUsed` in the editor footer is hard-coded to 0.** The data is being written to `api_usage`; the UI just isn't reading it back yet.
- **The toast helper renders one toast at a time** (newer toasts replace older ones). Replacing it with `react-hot-toast` or `sonner` is a one-line drop-in if you want stacking.
- **The Vite build emits one chunking warning** about `src/lib/supabase.js` being both statically and dynamically imported. It's informational; either add a `manualChunks` entry or stop dynamically importing it from `authStore.js`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Vite dev server on `:5173` |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Preview the production build |

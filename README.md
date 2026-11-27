# Maths Quest — AI Maths Tutor (Netlify Edition V6)

This is the Netlify-ready version of Maths Quest Class 8. It keeps the existing website, all 14 chapters, question bank, quizzes, chapter-wise tests, full-syllabus test and the AI Maths Tutor, plus **140 worked practice questions (10 in each chapter)**.

## What changed from V5

- The Express server was converted into two Netlify Functions.
- The browser still calls `/api/health` and `/api/tutor`; Netlify routes those URLs to server-side functions.
- The chapter bank contains 140 questions: 10 in each of the 14 chapters, each with worked steps and an explanation.
- The OpenAI API key stays in Netlify's server-side environment variables.
- Question-photo upload is capped at 3.5 MB to leave room for Base64 expansion within Netlify's synchronous function request limit.
- The site is served from `public/`; the Functions source remains outside the published folder.

## Deploy using GitHub + Netlify

### 1. Create a GitHub repository

1. Sign in to GitHub and create a new repository, for example `maths-quest-class8`.
2. Keep it private if you prefer.
3. Upload the **contents** of this V6 folder to the repository root. The root should contain:
   - `netlify.toml`
   - `package.json`
   - `public/index.html`
   - `netlify/functions/tutor.mjs`
   - `netlify/functions/health.mjs`
4. Do not upload your real API key or a `.env` file.

### 2. Connect the repository to Netlify

1. Sign in to Netlify: https://app.netlify.com/
2. Choose **Add new project** → **Import an existing project**.
3. Select GitHub and authorize Netlify if asked.
4. Select the `maths-quest-class8` repository.
5. Netlify reads `netlify.toml` automatically:
   - Publish directory: `public`
   - Functions directory: `netlify/functions`
   - Node.js: 22
6. Start the deploy.

No frontend build command is required. Netlify will package the Functions during deployment.

### 3. Add your OpenAI API key securely

1. Open your site in the Netlify dashboard.
2. Go to **Project configuration** → **Environment variables**.
3. Add:
   - Name: `OPENAI_API_KEY`
   - Value: your OpenAI API key
   - Scope: include **Functions** (or leave the default scopes enabled).
4. Add another variable:
   - Name: `OPENAI_MODEL`
   - Value: `gpt-5.5` (or another model enabled for your API project).
5. Save the variables.
6. Trigger a new deploy. Netlify applies environment-variable changes to new deploys.

**Never put the API key in `public/index.html`, JavaScript, GitHub, or `netlify.toml`.** ChatGPT subscriptions and API billing are separate. Set an API project budget/usage alert before sharing the site.

### 4. Test the live website

After deployment, open your Netlify URL.

- Open `/api/health` on the same domain. It should return JSON with `ok: true` and `configured: true`.
- Open the Ask Maths tab and submit a simple question such as: `Solve 3x + 5 = 20 and explain each step.`
- Try a photo of a clearly written maths problem (PNG, JPG or WebP, up to 3.5 MB).
- Check chapter navigation, chapter tests and the full-syllabus test.

If `/api/health` says `configured: false`, check that `OPENAI_API_KEY` is saved in Netlify with the Functions scope, then redeploy.

## Optional: run locally before deploying

Requirements: Node.js 20+ (Node.js 22 recommended).

```bash
npm install
npx netlify dev
```

Create a local `.env` file based on `.env.example`, add your key, then run `npx netlify dev`. The local site will usually be available at `http://localhost:8888`. Keep `.env` private; `.gitignore` excludes it.

## Security and operating notes

- The API key is read only by the server-side Netlify Function. It is never sent to the browser.
- A small in-memory, per-function-instance rate limit is included as a basic speed bump. Serverless instances can scale independently, so this is **not** a durable or global rate limiter.
- Before sharing widely or with a large class, add student sign-in or another abuse-control mechanism, a persistent rate limiter (for example, a database-backed service), monitoring, and strict OpenAI project usage limits.
- Do not treat the included best-effort rate limit as protection against all unexpected API costs.
- Netlify Functions have request/response payload limits. Photo uploads are limited to 3.5 MB in this version.
- AI answers can contain mistakes. Students should check important work with their teacher or textbook.

## Project structure

```text
Maths_Quest_Netlify_V6/
├── netlify.toml
├── package.json
├── .gitignore
├── .env.example
├── public/
│   └── index.html
└── netlify/
    └── functions/
        ├── health.mjs
        └── tutor.mjs
```


## Error diagnostics (updated)

If the AI request fails, the Ask Maths panel now shows technical diagnostics:
HTTP status, OpenAI error code/type, configured model, API-key configuration status, and request ID when supplied. The actual API key is never returned to the browser, displayed in the page, or written to logs. For `429 insufficient_quota`, the message specifically directs the site owner to check API billing/credits and usage limits.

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


## V6.3 — Stable maths answer formatting

This update addresses two causes of the duplicated/vanishing maths output:

- The model prompt now requires unnumbered step headings because the website itself displays the numbered step badges.
- The model is instructed to keep prose in plain English and place equations in the dedicated `math` field, wrapped in MathJax delimiters. Final-answer equations must also use delimiters.
- The frontend strips accidental numbering from step headings and wraps bare LaTeX commands in the maths field in display delimiters as a fallback.
- MathJax is run after the answer is inserted into the chat.

To deploy, replace the contents of your existing GitHub repository with this ZIP's contents, commit and push, then wait for the Netlify production deploy to finish. Do not upload the ZIP as a single file to the publish directory.


## V6.4 — Fraction visual and MathJax lifecycle fix
- Fraction visuals now draw two separate, equal-width bars, each divided into its own denominator-sized parts, with the numerator shaded.
- Fraction values are simplified to small integer fractions for the diagram (for example, 0.75 becomes 3/4).
- Dynamic MathJax rendering waits for MathJax startup before typesetting each inserted tutor answer.
- A visible warning is added if MathJax fails to render.
- Added a `maths-quest-version` meta marker (`6.4-fraction-visual-fix`) to verify the deployed frontend.
- The AI Function and API response schema are unchanged.

\n## V6.5 — Math expressions in all answer fields
- Applies MathJax delimiter normalization to every text field, including intro, explanations, quick check, common mistake, and practice question.
- Repairs common bare LaTeX fragments when delimiters are missing.
- Waits for the deferred MathJax library to finish loading before typesetting each newly inserted answer.
- Shows a visible fallback notice if MathJax cannot load or typesetting fails.
- Keeps the existing V6.4 fraction-bar visual renderer and backend function unchanged.

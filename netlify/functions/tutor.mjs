import OpenAI from "openai";

const MODEL = process.env.OPENAI_MODEL || "gpt-5.5";
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 12;
const requestBuckets = new Map();

const answerSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    concept: { type: "string" },
    intro: { type: "string" },
    steps: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          heading: { type: "string" },
          explanation: { type: "string" },
          math: { type: "string" }
        },
        required: ["heading", "explanation", "math"]
      }
    },
    finalAnswer: { type: "string" },
    commonMistake: { type: "string" },
    checkQuestion: { type: "string" },
    practiceQuestion: { type: "string" },
    visual: {
      type: "object",
      additionalProperties: false,
      properties: {
        type: {
          type: "string",
          enum: ["none", "bar", "fraction", "number_line", "balance", "triangle", "area"]
        },
        label: { type: "string" },
        description: { type: "string" },
        values: { type: "array", items: { type: "number" } }
      },
      required: ["type", "label", "description", "values"]
    }
  },
  required: [
    "title", "concept", "intro", "steps", "finalAnswer",
    "commonMistake", "checkQuestion", "practiceQuestion", "visual"
  ]
};

const instructions = `You are Maths Quest, a patient and encouraging mathematics tutor for a student studying CBSE Class 8 in India.
Teach at an age-appropriate level. Focus on understanding, not answer dumping.
For each maths question: identify the concept; explain any needed rule; show clear, numbered steps; show the calculation in each step where relevant; explain WHY an operation is used; verify the result when possible; finish with a short final answer; add one common mistake, one quick check question, and one similar practice question.
Use simple English. Use familiar Indian school examples and ₹ when relevant. Avoid unnecessarily advanced methods or notation. If more than one method is possible, start with the simplest Class 8 method.
If the student asks a follow-up, use the previous conversation and answer that follow-up directly. If the student asks for a simpler explanation, use a concrete analogy. If the student asks for a practice question, give one question and do NOT reveal its answer unless asked.
If an uploaded image is blurry or the question cannot be read confidently, say exactly what is unclear and ask for a clearer/cropped image; never guess the numbers or symbols.
If the request is not a maths-learning question, politely guide the student back to Class 8 mathematics. Do not pretend to see an image when none was supplied. Do not claim a diagram exists unless the visual object describes it.
Return only data matching the required JSON schema. For a useful diagram choose one visual type: bar for percentages/parts, fraction for fraction comparisons, number_line for integers/rational numbers, balance for equations, triangle for triangle/angle questions, area for area/area models; otherwise use none. For bar/fraction/number_line diagrams, values should be simple non-negative numbers that make the visual meaningful. Keep visual descriptions short.`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    }
  });
}

function isImageDataUrl(value) {
  if (typeof value !== "string" || value.length > 4_900_000) return false;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

function allowRequest(ip) {
  const now = Date.now();
  const entry = requestBuckets.get(ip) || { start: now, count: 0 };
  if (now - entry.start > WINDOW_MS) {
    entry.start = now;
    entry.count = 0;
  }
  entry.count += 1;
  requestBuckets.set(ip, entry);

  // Best-effort protection per warm function instance. This is not a
  // distributed rate limiter; add persistent protection before large-scale use.
  if (requestBuckets.size > 2000) {
    for (const [key, bucket] of requestBuckets) {
      if (now - bucket.start > WINDOW_MS) requestBuckets.delete(key);
    }
  }
  return entry.count <= MAX_REQUESTS;
}

export default async (request, context) => {
  if (request.method !== "POST") {
    return json({ error: "Use POST to ask the maths tutor." }, 405);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return json({
      error: "The AI tutor is not configured yet. Add OPENAI_API_KEY in Netlify environment variables, enable the Functions scope, and redeploy."
    }, 503);
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 5_800_000) {
    return json({ error: "That upload is too large. Please use an image smaller than 3.5 MB." }, 413);
  }

  const ip = context?.ip || "unknown";
  if (!allowRequest(ip)) {
    return json({ error: "You have asked several questions in a short time. Please wait a few minutes and try again." }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "The request could not be read. Please try again." }, 400);
  }

  const messages = Array.isArray(body?.messages) ? body.messages.slice(-10) : [];
  if (!messages.length) return json({ error: "Please enter a maths question." }, 400);

  const clean = [];
  for (const item of messages) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") continue;
    const content = item.content.slice(0, 5000);
    if (content) clean.push({ role: item.role, content });
  }
  if (!clean.length || clean[clean.length - 1].role !== "user") {
    return json({ error: "Please send a new question." }, 400);
  }

  const imageDataUrl = body?.imageDataUrl || null;
  if (imageDataUrl && !isImageDataUrl(imageDataUrl)) {
    return json({ error: "The image must be PNG, JPG or WebP and smaller than 3.5 MB." }, 400);
  }

  const input = clean.map((message, index) => {
    if (index === clean.length - 1 && imageDataUrl) {
      return {
        role: message.role,
        content: [
          { type: "input_text", text: message.content },
          { type: "input_image", image_url: imageDataUrl, detail: "high" }
        ]
      };
    }
    return { role: message.role, content: message.content };
  });

  try {
    const client = new OpenAI({ apiKey });
    const response = await client.responses.create({
      model: MODEL,
      instructions,
      input,
      max_output_tokens: 1600,
      text: {
        format: {
          type: "json_schema",
          name: "maths_tutor_answer",
          strict: true,
          schema: answerSchema
        }
      }
    });

    if (!response.output_text) {
      throw new Error("The AI returned an empty answer.");
    }
    const answer = JSON.parse(response.output_text);
    return json({ answer, model: MODEL });
  } catch (error) {
    // Log diagnostic metadata only. Never log or return the secret API key.
    const status = Number(error?.status || 500);
    const code = String(error?.code || error?.error?.code || "unknown_error");
    const type = String(error?.type || error?.error?.type || "unknown");
    const requestId = String(error?.request_id || error?.headers?.["x-request-id"] || "");
    console.error("Maths tutor API diagnostic:", JSON.stringify({
      status, code, type, model: MODEL, apiKeyConfigured: Boolean(apiKey), requestId
    }));

    const diagnostics = {
      httpStatus: status,
      errorCode: code,
      errorType: type,
      model: MODEL,
      apiKeyStatus: apiKey ? "Configured (value hidden)" : "Missing",
      requestId: requestId || "Not supplied"
    };

    if (status === 401) {
      return json({
        error: "The API key was not accepted. Check that the correct OPENAI_API_KEY is set in Netlify.",
        diagnostics
      }, 503);
    }
    if (status === 429) {
      const exhausted = code === "insufficient_quota" ||
        /credit balance|quota|billing/i.test(String(error?.message || ""));
      return json({
        error: exhausted
          ? "OpenAI reports that the API project's credit balance or usage quota is exhausted. Check API billing and usage limits."
          : "OpenAI rate limit reached. Please wait briefly and try again.",
        diagnostics
      }, 429);
    }
    return json({
      error: "Something went wrong while solving this. Please try again.",
      diagnostics
    }, 500);
  }
};

export const config = {
  path: "/api/tutor"
};

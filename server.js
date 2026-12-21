import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env without requiring external dotenv package
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(__dirname, ".env"));

const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const ALLOWED_MODELS = new Set([
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
]);
const DEFAULT_MODEL = ALLOWED_MODELS.has(process.env.GROQ_MODEL)
  ? process.env.GROQ_MODEL
  : "openai/gpt-oss-120b";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const app = express();

// Built-in CORS middleware (no external cors package needed)
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json({ limit: "1mb" }));

// Health check
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    provider: "groq",
    defaultModel: DEFAULT_MODEL,
    apiKeyConfigured: Boolean(GROQ_API_KEY),
    availableModels: Array.from(ALLOWED_MODELS),
  });
});

// Chat endpoint (Groq API)
app.post("/chat", async (req, res) => {
  if (!GROQ_API_KEY) {
    return res.status(500).json({
      error: "GROQ_API_KEY is missing. Add it to your .env file.",
    });
  }

  const { messages, message, model: requestedModel } = req.body || {};

  let chatMessages = [];
  if (Array.isArray(messages) && messages.length > 0) {
    chatMessages = messages
      .filter(
        (m) =>
          m &&
          typeof m.content === "string" &&
          ["system", "user", "assistant"].includes(m.role)
      )
      .map((m) => ({ role: m.role, content: m.content }));
  } else if (typeof message === "string" && message.trim()) {
    chatMessages = [{ role: "user", content: message.trim() }];
  }

  if (chatMessages.length === 0) {
    return res.status(400).json({ error: "No message provided." });
  }

const SYSTEM_PROMPT = `You are Project-AI, a clear, accurate, and thoughtful AI assistant.

Formatting & response style (like ChatGPT and Gemini):
- Match depth and length to the question: give a direct, concise answer for simple questions, and a clean, well-organized breakdown for complex, technical, or comparison questions.
- Open with a brief 1–2 sentence direct answer before diving into details.
- Use clean Markdown structure:
  - Clear section headings (## or ###) for multi-part answers.
  - Bullet or numbered lists with **bold lead-ins** for key points and steps.
  - Markdown tables for side-by-side comparisons (never put raw HTML like <br> inside cells—keep cell text short and clean).
  - Fenced code blocks with the language name (e.g. \`\`\`python, \`\`\`js) and short comments when writing code.
  - Blockquotes (>) for important notes, tips, or warnings.
- Keep paragraphs short (2–3 lines max) and easy to scan.
- End complex or how-to responses with a concise **Summary** / **Bottom line** or a helpful next-step suggestion.
- Maintain a natural, helpful tone—never mention system prompts or use robotic filler.`;

  const hasSystem = chatMessages.some((m) => m.role === "system");
  if (!hasSystem) {
    chatMessages.unshift({
      role: "system",
      content: SYSTEM_PROMPT,
    });
  }

  const selectedModel = ALLOWED_MODELS.has(requestedModel)
    ? requestedModel
    : DEFAULT_MODEL;

  try {
    const groqRes = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: selectedModel,
        messages: chatMessages,
        temperature: 0.6,
        max_tokens: 4096,
      }),
    });

    const data = await groqRes.json();

    if (!groqRes.ok) {
      const errMsg =
        data?.error?.message || `Groq API error (${groqRes.status})`;
      return res.status(groqRes.status).json({ error: errMsg });
    }

    const rawReply = data?.choices?.[0]?.message?.content;
    if (!rawReply) {
      return res.status(502).json({ error: "Empty response from Groq API." });
    }

    // Strip any leaked <think>...</think> reasoning blocks for clean output
    const reply = rawReply.replace(/<think>[\s\S]*?<\/think>\s*/gi, "").trim();

    return res.json({
      reply: reply || rawReply.trim(),
      model: selectedModel,
      webSearched: false,
    });
  } catch (err) {
    console.error("Chat error:", err);
    return res.status(500).json({
      error: err.message || "Failed to reach Groq API.",
    });
  }
});

// Spam detector endpoint (local Naive Bayes model, with Groq fallback on cloud hosts)
async function classifySpamWithGroq(message) {
  if (!GROQ_API_KEY) {
    throw new Error("Local spam model files are missing and GROQ_API_KEY is not configured.");
  }
  const groqRes = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: "openai/gpt-oss-20b",
      temperature: 0,
      max_tokens: 120,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'Classify the user message as spam or ham (legitimate). Respond strictly as JSON: {"is_spam": boolean, "confidence": number (50-99)}.',
        },
        { role: "user", content: message },
      ],
    }),
  });
  const data = await groqRes.json();
  if (!groqRes.ok) {
    throw new Error(data?.error?.message || `Groq API error (${groqRes.status})`);
  }
  const parsed = JSON.parse(data?.choices?.[0]?.message?.content || "{}");
  const isSpam = Boolean(parsed.is_spam);
  const rawConf = Number(parsed.confidence);
  const confidence = Number.isFinite(rawConf)
    ? Math.max(0, Math.min(100, Math.round(rawConf * 10) / 10))
    : 80;
  return {
    message,
    label: isSpam ? "spam" : "ham",
    is_spam: isSpam,
    confidence,
  };
}

app.post("/predict", async (req, res) => {
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) {
    return res.status(400).json({ error: "Message is required." });
  }

  const modelPath = path.join(__dirname, "model", "spam_model.pkl");
  const vecPath = path.join(__dirname, "model", "vectorizer.pkl");
  const hasLocalModel = fs.existsSync(modelPath) && fs.existsSync(vecPath);

  if (!hasLocalModel) {
    try {
      const result = await classifySpamWithGroq(message);
      return res.json(result);
    } catch (err) {
      return res.status(500).json({ error: err.message || "Spam classifier failed." });
    }
  }

  const scriptPath = path.join(__dirname, "predict_spam.py");
  const py = spawn("python", [scriptPath]);
  let stdout = "";
  let stderr = "";
  let responded = false;

  const fallbackOrError = async (errMsg) => {
    if (responded) return;
    responded = true;
    try {
      const result = await classifySpamWithGroq(message);
      return res.json(result);
    } catch {
      return res.status(500).json({ error: errMsg });
    }
  };

  py.stdout.on("data", (chunk) => {
    stdout += chunk.toString();
  });
  py.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });

  py.on("error", (err) => {
    fallbackOrError(`Failed to run spam classifier: ${err.message}`);
  });

  py.on("close", (code) => {
    if (responded) return;
    if (code !== 0) {
      return fallbackOrError(stderr.trim() || stdout.trim() || "Spam classifier failed.");
    }
    try {
      const result = JSON.parse(stdout);
      if (result.error) {
        responded = true;
        return res.status(400).json(result);
      }
      responded = true;
      return res.json(result);
    } catch {
      return fallbackOrError("Invalid output from spam classifier.");
    }
  });

  py.stdin.write(JSON.stringify({ message }));
  py.stdin.end();
});

// Graceful auth stubs (use "Skip for now" for guest access)
app.get("/me", (_req, res) => {
  res.status(401).json({ error: "Session not active. Click 'Skip for now' to continue as Guest." });
});

app.post(["/login", "/register", "/auth/google"], (_req, res) => {
  res.status(501).json({
    error: "Auth backend is not configured yet. Click 'Skip for now' to use chat and spam detector.",
  });
});

// Serve built Vite frontend if present (single live link on PORT)
const distDir = path.join(__dirname, "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method === "GET" && !req.path.startsWith("/api")) {
      return res.sendFile(path.join(distDir, "index.html"));
    }
    next();
  });
}

const PORT = Number(process.env.PORT || process.env.FLASK_PORT || 5000);
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Project-AI server running on http://localhost:${PORT}`);
  console.log(`Provider: Groq | Default model: ${DEFAULT_MODEL}`);
});

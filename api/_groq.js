export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export const ALLOWED_MODELS = new Set([
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
]);

export function getDefaultModel() {
  return ALLOWED_MODELS.has(process.env.GROQ_MODEL)
    ? process.env.GROQ_MODEL
    : "openai/gpt-oss-120b";
}

export const SYSTEM_PROMPT = `You are Project-AI, a clear, accurate, and thoughtful AI assistant.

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

export function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

export function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

export function stripThinking(text) {
  return String(text || "")
    .replace(/<think>[\s\S]*?<\/think>\s*/gi, "")
    .trim();
}

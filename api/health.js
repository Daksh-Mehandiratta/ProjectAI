import { ALLOWED_MODELS, getDefaultModel, setCors } from "./_groq.js";

export default function handler(req, res) {
  setCors(res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  return res.status(200).json({
    status: "ok",
    platform: "vercel",
    provider: "groq",
    defaultModel: getDefaultModel(),
    apiKeyConfigured: Boolean(process.env.GROQ_API_KEY),
    availableModels: Array.from(ALLOWED_MODELS),
  });
}

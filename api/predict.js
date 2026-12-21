import { GROQ_URL, parseBody, setCors } from "./_groq.js";

export default async function handler(req, res) {
  setCors(res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const apiKey = process.env.GROQ_API_KEY || "";
  if (!apiKey) {
    return res.status(500).json({
      error: "GROQ_API_KEY is not configured. Add it in Vercel → Project Settings → Environment Variables, then redeploy.",
    });
  }

  const body = parseBody(req);
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) {
    return res.status(400).json({ error: "Message is required." });
  }

  try {
    const groqRes = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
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
      return res.status(groqRes.status).json({
        error: data?.error?.message || `Groq API error (${groqRes.status})`,
      });
    }

    const parsed = JSON.parse(data?.choices?.[0]?.message?.content || "{}");
    const isSpam = Boolean(parsed.is_spam);
    const rawConf = Number(parsed.confidence);
    const confidence = Number.isFinite(rawConf)
      ? Math.max(0, Math.min(100, Math.round(rawConf * 10) / 10))
      : 80;

    return res.status(200).json({
      message,
      label: isSpam ? "spam" : "ham",
      is_spam: isSpam,
      confidence,
    });
  } catch (err) {
    return res.status(500).json({
      error: err.message || "Spam classifier failed.",
    });
  }
}

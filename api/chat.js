import {
  ALLOWED_MODELS,
  GROQ_URL,
  SYSTEM_PROMPT,
  getDefaultModel,
  parseBody,
  setCors,
  stripThinking,
} from "./_groq.js";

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

  const { messages, message, model: requestedModel } = parseBody(req);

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

  if (!chatMessages.some((m) => m.role === "system")) {
    chatMessages.unshift({ role: "system", content: SYSTEM_PROMPT });
  }

  const selectedModel = ALLOWED_MODELS.has(requestedModel)
    ? requestedModel
    : getDefaultModel();

  try {
    const groqRes = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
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
      const errMsg = data?.error?.message || `Groq API error (${groqRes.status})`;
      return res.status(groqRes.status).json({ error: errMsg });
    }

    const rawReply = data?.choices?.[0]?.message?.content;
    if (!rawReply) {
      return res.status(502).json({ error: "Empty response from Groq API." });
    }

    const reply = stripThinking(rawReply) || rawReply.trim();
    return res.status(200).json({
      reply,
      model: selectedModel,
      webSearched: false,
    });
  } catch (err) {
    return res.status(500).json({
      error: err.message || "Failed to reach Groq API.",
    });
  }
}

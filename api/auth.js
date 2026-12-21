import { setCors } from "./_groq.js";

export default function handler(req, res) {
  setCors(res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    return res.status(401).json({
      error: "Session not active. Click 'Skip for now' to continue as Guest.",
    });
  }

  return res.status(501).json({
    error: "Auth backend is not configured yet. Click 'Skip for now' to use chat and spam detector.",
  });
}

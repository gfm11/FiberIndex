import cors from "cors";
import express from "express";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const allowedCommands = [
  "NEXT_STITCH",
  "PREVIOUS_STITCH",
  "NEXT_ROW",
  "PREVIOUS_ROW",
  "UNKNOWN"
];

// Test that the server is running
app.get("/", (req, res) => {
  res.send("FiberIndex AI server is running!");
});

// AI voice command classifier
app.post("/classify", async (req, res) => {
  try {
    const transcript = req.body.transcript;

    if (!transcript || typeof transcript !== "string") {
      return res.status(400).json({
        command: "UNKNOWN",
        error: "No transcript provided"
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: `Classify this crochet voice command into exactly ONE
of these commands:

NEXT_STITCH
PREVIOUS_STITCH
NEXT_ROW
PREVIOUS_ROW
UNKNOWN

Examples:
"I finished that stitch" = NEXT_STITCH
"Move forward" = NEXT_STITCH
"Go back one" = PREVIOUS_STITCH
"Next row" = NEXT_ROW
"Go to the previous row" = PREVIOUS_ROW

If the command is unclear or unrelated, return UNKNOWN.

Return ONLY the command name.

User command: "${transcript}"`,
    });

    const command = response.text.trim().toUpperCase();

    // Only allow commands we recognize
    const safeCommand = allowedCommands.includes(command)
      ? command
      : "UNKNOWN";

    res.json({ command: safeCommand });

  } catch (error) {
        console.error("GEMINI ERROR DETAILS:");
        console.error(error.message);
        console.error(error);

        res.status(500).json({
            command: "UNKNOWN",
            error: error.message
  });
  }
});

// Start the server
const PORT = 3000;

app.listen(PORT, () => {
  console.log(`FiberIndex server running at http://localhost:${PORT}`);
});
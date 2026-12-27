"use strict";

const express = require("express");
const sharp = require("sharp");
const { GIFEncoder, quantize, applyPalette } = require("gifenc");

const app = express();
app.use(express.json({ limit: "10kb" }));

const WIDTH = 480;
const HEIGHT = 180;
const FRAMES = 12;

const styles = [
  ["#ff0080", "#7928ca"],
  ["#00e5ff", "#0047ff"],
  ["#ffb000", "#ff3300"],
  ["#00ff99", "#006644"],
  ["#ffffff", "#555555"],
  ["#ff00ff", "#3300ff"],
  ["#ffff00", "#ff6600"],
  ["#00ffff", "#ff00cc"]
];

const pick = array =>
  array[Math.floor(Math.random() * array.length)];

function escapeXML(text) {
  return text.replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;"
  })[char]);
}

function makeSVG(text, frame, colors) {
  const safe = escapeXML(text);
  const size = Math.min(58, 380 / Math.max(text.length, 1));
  const y = 90 + Math.sin(frame * 0.7) * 9;
  const glow = frame % 2 ? 12 : 5;

  return `
  <svg width="${WIDTH}" height="${HEIGHT}"
       xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x2="1" y2="1">
        <stop stop-color="#090919"/>
        <stop offset="1" stop-color="#222244"/>
      </linearGradient>
      <linearGradient id="txt">
        <stop stop-color="${colors[0]}"/>
        <stop offset="1" stop-color="${colors[1]}"/>
      </linearGradient>
      <filter id="glow">
        <feGaussianBlur stdDeviation="${glow}" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>

    <rect width="100%" height="100%" fill="url(#bg)"/>
    <circle cx="${40 + frame * 13}" cy="25" r="45"
            fill="${colors[0]}" opacity=".15"/>
    <text x="50%" y="${y}" text-anchor="middle"
      font-family="Arial, sans-serif"
      font-size="${size}" font-weight="bold"
      fill="url(#txt)" filter="url(#glow)"
      stroke="${colors[0]}" stroke-width=".5">
      ${safe}
    </text>
  </svg>`;
}

async function createGIF(text) {
  const colors = pick(styles);
  const encoder = GIFEncoder();

  for (let i = 0; i < FRAMES; i++) {
    const svg = makeSVG(text, i, colors);

    const { data } = await sharp(Buffer.from(svg))
      .resize(WIDTH, HEIGHT)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const palette = quantize(data, 256);
    const indexed = applyPalette(data, palette);

    encoder.writeFrame(indexed, WIDTH, HEIGHT, {
      palette,
      delay: 100,
      repeat: 0,
      transparent: false
    });
  }

  encoder.finish();
  return Buffer.from(encoder.bytes());
}

app.get("/", (req, res) => {
  res.send("Mishal Text GIF API is running!");
});

app.get("/gif", async (req, res) => {
  try {
    const text = String(req.query.text || "").trim();

    if (!text) {
      return res.status(400).json({
        error: "Please provide text"
      });
    }

    if (text.length > 60) {
      return res.status(400).json({
        error: "Maximum 60 characters allowed"
      });
    }

    const gif = await createGIF(text);

    res.set({
      "Content-Type": "image/gif",
      "Cache-Control": "no-store"
    });

    res.send(gif);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "GIF generation failed"
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("Mishal GIF API running on port " + PORT);
});

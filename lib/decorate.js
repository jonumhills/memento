"use client";

// Composites the source photo with a branded bottom-gradient + memory text,
// producing the final "decorated" keepsake image as a JPEG data URL.
// This is what gets stored (Supabase-backed) and pointed to from the NFT metadata.
export async function decorateImage(file, { title, eventName, location, dateLabel }) {
  const img = await loadImage(file);

  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  ctx.drawImage(img, 0, 0, w, h);

  // Bottom gradient scrim so text stays legible over any photo.
  const gradientHeight = Math.round(h * 0.42);
  const gradient = ctx.createLinearGradient(0, h - gradientHeight, 0, h);
  gradient.addColorStop(0, "rgba(11,13,11,0)");
  gradient.addColorStop(1, "rgba(11,13,11,0.92)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, h - gradientHeight, w, gradientHeight);

  const pad = Math.round(w * 0.05);

  // Wordmark
  ctx.fillStyle = "#33e667";
  ctx.font = `600 ${Math.round(w * 0.028)}px ui-monospace, monospace`;
  ctx.fillText("MEMENTO", pad, h - pad - Math.round(w * 0.16));

  // Title
  ctx.fillStyle = "#e8e6e0";
  ctx.font = `700 ${Math.round(w * 0.052)}px "Space Grotesk", ui-sans-serif, sans-serif`;
  wrapText(ctx, title, pad, h - pad - Math.round(w * 0.09), w - pad * 2, Math.round(w * 0.06));

  // Event / location / date
  ctx.fillStyle = "#a3d9b9";
  ctx.font = `500 ${Math.round(w * 0.026)}px ui-monospace, monospace`;
  const meta = [eventName, location, dateLabel].filter(Boolean).join("  ·  ");
  ctx.fillText(meta, pad, h - pad);

  return canvas.toDataURL("image/jpeg", 0.9);
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = reject;
    img.src = url;
  });
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  const lines = [];
  for (const word of words) {
    const test = line + word + " ";
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word + " ";
    } else {
      line = test;
    }
  }
  lines.push(line);
  // Draw from bottom line upward so `y` anchors the last line.
  const startY = y - (lines.length - 1) * lineHeight;
  lines.forEach((l, i) => ctx.fillText(l.trim(), x, startY + i * lineHeight));
}

import fs from "node:fs";
import path from "node:path";

const csvPath = path.join(process.env.HOME, "GitHub/DrugsPRO/scriptsPRO/VPS_deploy/tmp/alerts_combined/all_normalized_merged.csv");
const imgDir = path.join(process.env.HOME, "GitHub/DrugsPRO/scriptsPRO/VPS_deploy/tmp/alerts_combined/img");
const outDir = path.join(process.env.HOME, "GitHub/DrugsPRO/reddit/guess-the-press/public/demo/bank");
const manifestPath = path.join(process.env.HOME, "GitHub/DrugsPRO/reddit/guess-the-press/src/server/core/localBank.generated.json");
const limit = 200;

function parseCsvLine(line) {
  const out = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    const next = line[i + 1];
    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      i += 1;
      continue;
    }
    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (char === "," && !inQuotes) {
      out.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  out.push(current);
  return out;
}

const csv = fs.readFileSync(csvPath, "utf8").trim().split("\n");
const header = parseCsvLine(csv[0]);
const rows = csv.slice(1).map((line) => {
  const values = parseCsvLine(line);
  return Object.fromEntries(header.map((key, index) => [key, values[index] ?? ""]));
}).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

function numericValue(value) {
  const match = String(value || "").match(/(\d+(?:[.,]\d+)?)/);
  return match ? Number(match[1].replace(",", ".")) : null;
}

function extractPotency(row) {
  const detectedMatch = String(row.detected || "").match(/(\d+(?:[.,]\d+)?)\s*(mg|µg|%)/i);
  if (detectedMatch) {
    const value = Number(detectedMatch[1].replace(",", "."));
    const unit = detectedMatch[2];
    const normalized = unit.toLowerCase() === "µg" ? value / 10 : value;
    return { potencyScore: normalized, potencyLabel: `${detectedMatch[1]}${unit}` };
  }

  const weight = numericValue(row.weight);
  if (weight !== null) {
    return { potencyScore: weight, potencyLabel: `${Math.round(weight)}mg weight` };
  }

  return { potencyScore: null, potencyLabel: "" };
}

fs.mkdirSync(outDir, { recursive: true });

const items = [];
const seen = new Set();

for (const row of rows) {
  if (items.length >= limit) break;
  const id = row.ID?.trim();
  const logo = row.logo?.trim();
  if (!id || !logo || seen.has(id)) continue;
  const frontSrc = path.join(imgDir, `${id}_front.webp`);
  const backSrc = path.join(imgDir, `${id}_back.webp`);
  if (!fs.existsSync(frontSrc) || !fs.existsSync(backSrc)) continue;

  const frontOut = `${id}_front.webp`;
  const backOut = `${id}_back.webp`;
  fs.copyFileSync(frontSrc, path.join(outDir, frontOut));
  fs.copyFileSync(backSrc, path.join(outDir, backOut));
  const mediaVersion = row.media_version?.trim() || "";
  const versionSuffix = mediaVersion ? `?v=${encodeURIComponent(mediaVersion)}` : "";
  const { potencyScore, potencyLabel } = extractPotency(row);

  items.push({
    id,
    logo,
    frontUrl: `/demo/bank/${frontOut}${versionSuffix}`,
    backUrl: `/demo/bank/${backOut}${versionSuffix}`,
    hasGlb: false,
    source: row.source?.trim() || "",
    city: row.city?.trim() || "",
    country: row.country?.trim() || "",
    detected: row.detected?.trim() || "",
    weightMg: numericValue(row.weight),
    potencyScore,
    potencyLabel,
    mediaVersion,
    alertDate: row.date?.trim() || "",
  });
  seen.add(id);
}

fs.writeFileSync(manifestPath, JSON.stringify(items, null, 2) + "\n");
console.log(`bank_items=${items.length}`);

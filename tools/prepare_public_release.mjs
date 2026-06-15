import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, "..");
const publishRoot = "/private/tmp/guess-the-press-publish";
const bundledManifestPath = path.join(appRoot, "src/server/core/bundledDemo.generated.json");
const localBankPath = path.join(appRoot, "src/server/core/localBank.generated.json");

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function removeIfExists(targetPath) {
  fs.rmSync(targetPath, { recursive: true, force: true });
}

function copyAppTree() {
  fs.cpSync(appRoot, publishRoot, {
    recursive: true,
    filter(source) {
      const relative = path.relative(appRoot, source);
      if (!relative) return true;
      const normalized = relative.split(path.sep).join("/");
      if (normalized === ".git") return false;
      if (normalized.startsWith(".git/")) return false;
      if (normalized === "node_modules") return false;
      if (normalized.startsWith("node_modules/")) return false;
      if (normalized === "dist") return false;
      if (normalized.startsWith("dist/")) return false;
      if (path.basename(source) === ".DS_Store") return false;
      return true;
    },
  });
}

function collectBundledDemoFiles() {
  const bundled = JSON.parse(fs.readFileSync(bundledManifestPath, "utf8"));
  const keep = new Set();
  for (const sample of bundled) {
    for (const key of ["frontUrl", "backUrl"]) {
      const value = String(sample[key] || "");
      if (!value) continue;
      const [pathname] = value.split("?");
      keep.add(path.basename(pathname));
    }
  }
  return keep;
}

function pruneDemoAssets(keepFiles) {
  const publicDemoDir = path.join(publishRoot, "public/demo");
  const bankDir = path.join(publicDemoDir, "bank");
  ensureDir(bankDir);

  for (const entry of fs.readdirSync(publicDemoDir, { withFileTypes: true })) {
    if (entry.name === "bank") continue;
    removeIfExists(path.join(publicDemoDir, entry.name));
  }

  for (const entry of fs.readdirSync(bankDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (!keepFiles.has(entry.name)) {
      fs.rmSync(path.join(bankDir, entry.name), { force: true });
    }
  }

  removeIfExists(path.join(publishRoot, ".DS_Store"));
  removeIfExists(path.join(publicDemoDir, ".DS_Store"));
}

function emptyLocalBank() {
  const publishLocalBankPath = path.join(publishRoot, "src/server/core/localBank.generated.json");
  fs.writeFileSync(publishLocalBankPath, "[]\n");
}

function writeGitignore() {
  fs.writeFileSync(path.join(publishRoot, ".gitignore"), "node_modules\ndist\n");
}

removeIfExists(publishRoot);
ensureDir(publishRoot);
copyAppTree();
pruneDemoAssets(collectBundledDemoFiles());
emptyLocalBank();
writeGitignore();

const publishLocalBankPath = path.join(publishRoot, "src/server/core/localBank.generated.json");
const publishBankDir = path.join(publishRoot, "public/demo/bank");

console.log(`publish_root=${publishRoot}`);
console.log(`bundled_demo_count=${JSON.parse(fs.readFileSync(bundledManifestPath, "utf8")).length}`);
console.log(`local_bank_entries=${JSON.parse(fs.readFileSync(publishLocalBankPath, "utf8")).length}`);
console.log(`public_bank_files=${fs.readdirSync(publishBankDir).length}`);

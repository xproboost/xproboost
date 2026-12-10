import { readFileSync } from "node:fs";

const required = new Map([
  ["AGENTS.md", ["# Engineering rules", "Persistent project memory and assistant handoff"]],
  ["docs/project-memory/PROJECT_MEMORY.md", ["# Xpro BOOST — Project Memory", "Engineering operating model"]],
  ["docs/project-memory/CURRENT_STATUS.md", ["# Xpro BOOST — Current Status", "CI baseline evidence"]],
  ["docs/project-memory/NEXT_STEPS.md", ["# Xpro BOOST — Next Steps", "Per-task completion gate"]],
  ["docs/project-memory/SECURITY_RULES.md", ["# Xpro BOOST — Security Rules for Assistants", "GitHub Actions and release controls"]],
  ["docs/project-memory/CHANGELOG.md", ["# Xpro BOOST — Project Memory Changelog", "2026-12-10"]],
]);

const secretPatterns = [
  /\bsb_secret_[A-Za-z0-9_-]{12,}/,
  /\bsk_live_[A-Za-z0-9]{12,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{8,}\./,
];

const errors = [];
for (const [path, markers] of required) {
  let content;
  try {
    content = readFileSync(path, "utf8");
  } catch {
    errors.push(`Missing required file: ${path}`);
    continue;
  }
  for (const marker of markers) {
    if (!content.includes(marker)) errors.push(`${path}: missing required marker: ${marker}`);
  }
  for (const pattern of secretPatterns) {
    if (pattern.test(content)) errors.push(`${path}: possible credential pattern detected (${pattern})`);
  }
}

if (errors.length) {
  console.error("Project memory validation failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Project memory validation passed (${required.size} files checked).`);
}

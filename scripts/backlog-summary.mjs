// Rewrites the summary at the top of workflow/backlog.md from its checkboxes.
// Usage: pnpm backlog:summary
// Counting: `- [x]` done, `- [~]` partial (half), `- [ ]` to do; a line holding 🔄 is in progress.
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "workflow/backlog.md";
const START = "<!-- summary:start -->";
const END = "<!-- summary:end -->";

const raw = readFileSync(FILE, "utf8");
const crlf = raw.includes("\r\n");
const text = raw.replace(/\r\n/g, "\n");

const lots = [];
let current = null;
for (const line of text.split("\n")) {
  const heading = /^## (Lot [^·]+?)\s*·\s*(.+)$/.exec(line);
  if (heading) {
    current = { name: heading[1].trim(), title: heading[2].replace(/\s+—.*$/, "").replace(/\s*\(.*$/, "").trim(), done: 0, partial: 0, todo: 0, inProgress: 0 };
    lots.push(current);
    continue;
  }
  if (/^## /.test(line)) current = null;
  if (!current) continue;
  const box = /^- \[( |x|~)\]/.exec(line);
  if (!box) continue;
  if (box[1] === "x") current.done += 1;
  else if (box[1] === "~") current.partial += 1;
  else current.todo += 1;
  if (box[1] !== "x" && line.includes("🔄")) current.inProgress += 1;
}

lots.sort((a, b) => Number(/\d+/.exec(a.name)[0]) - Number(/\d+/.exec(b.name)[0]));

const percent = (lot) => {
  const total = lot.done + lot.partial + lot.todo;
  return total === 0 ? 100 : Math.round(((lot.done + lot.partial / 2) / total) * 100);
};
const status = (lot) => {
  if (lot.partial + lot.todo === 0) return "✅ Terminé";
  if (lot.inProgress > 0) return "🔄 En cours";
  if (lot.done + lot.partial === 0) return "⬜ À faire";
  return "🟨 À terminer";
};

const totals = lots.reduce((sum, lot) => ({ done: sum.done + lot.done, partial: sum.partial + lot.partial, todo: sum.todo + lot.todo, inProgress: sum.inProgress + lot.inProgress }), { done: 0, partial: 0, todo: 0, inProgress: 0 });
const bar = (value) => "█".repeat(Math.round(value / 10)) + "░".repeat(10 - Math.round(value / 10));

const rows = lots.map((lot) => `| ${lot.name} · ${lot.title} | ${status(lot)} | ${lot.done} | ${lot.partial} | ${lot.todo} | ${lot.inProgress} | ${bar(percent(lot))} ${percent(lot)} % |`);
const summary = [
  START,
  "## Résumé de l'avancement",
  "",
  `**Réalisation globale : ${percent(totals)} %** (${totals.done} éléments faits, ${totals.partial} partiels, ${totals.todo} à faire, dont ${totals.inProgress} en cours). Un élément partiel compte pour moitié.`,
  "",
  "| Lot | État | Faits | Partiels | À faire | En cours | Réalisation |",
  "|---|---|---|---|---|---|---|",
  ...rows,
  "",
  "Calculé par `pnpm backlog:summary` à partir des cases ci-dessous ; relancé à chaque fusion dans `develop`.",
  END,
].join("\n");

let output;
if (text.includes(START)) {
  output = text.replace(new RegExp(`${START}[\\s\\S]*?${END}`), () => summary);
} else {
  const anchor = "\n---\n";
  const index = text.indexOf(anchor);
  output = `${text.slice(0, index)}\n\n${summary}\n${text.slice(index)}`;
}
writeFileSync(FILE, crlf ? output.replace(/\n/g, "\r\n") : output);
console.log(`backlog: ${percent(totals)} % (${lots.length} lots)`);

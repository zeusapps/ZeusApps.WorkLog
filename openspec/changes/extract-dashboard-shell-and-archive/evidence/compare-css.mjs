// Compares two compiled CSS files after normalizing whitespace and comments.
// usage (from the repository root): node openspec/changes/extract-dashboard-shell-and-archive/evidence/compare-css.mjs <a.css> <b.css>
// Each file is flattened to an ordered list of "<at-rule context> | <selector> { declarations }" entries and the lists are compared in order.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(new URL("../../../../dashboard/package.json", import.meta.url));
const postcss = require("postcss");
const flatten = (path) => {
  const out = [];
  const walk = (node, ctx) => {
    node.each((child) => {
      if (child.type === "rule") {
        const decls = [];
        child.each((d) => { if (d.type === "decl") decls.push(`${d.prop.toLowerCase()}:${d.value.replace(/\s+/g, " ").trim()}${d.important ? "!important" : ""}`); });
        out.push(`${ctx} | ${child.selector.replace(/\s+/g, " ").trim()} { ${decls.join("; ")} }`);
      } else if (child.type === "atrule") {
        const head = `@${child.name} ${child.params.replace(/\s+/g, " ").trim()}`;
        if (child.nodes) walk(child, ctx ? `${ctx} ${head}` : head);
        else out.push(`${ctx} | ${head};`);
      }
    });
  };
  walk(postcss.parse(readFileSync(path, "utf8")), "");
  return out;
};
const [a, b] = [flatten(process.argv[2]), flatten(process.argv[3])];
let differences = 0;
const n = Math.max(a.length, b.length);
for (let i = 0; i < n; i++) {
  if (a[i] !== b[i]) {
    differences++;
    if (differences <= 20) console.log(`#${i}\n  A: ${a[i]}\n  B: ${b[i]}`);
  }
}
console.log(`entries A=${a.length} B=${b.length} differing positions=${differences}`);
process.exit(differences === 0 ? 0 : 1);

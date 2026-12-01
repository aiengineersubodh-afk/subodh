import fs from "fs";
import path from "path";

function walk(dir) {
  let res = [];
  fs.readdirSync(dir).forEach((f) => {
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) {
      if (f !== "node_modules" && f !== ".next") res = res.concat(walk(full));
    } else if (f.endsWith(".ts") || f.endsWith(".tsx")) {
      res.push(full);
    }
  });
  return res;
}

const files = walk("src");
const hits = [];

files.forEach((f) => {
  const c = fs.readFileSync(f, "utf8");
  const mentions = [];
  if (c.includes('"scholar"') || c.includes("'scholar'")) mentions.push("scholar");
  if (c.includes('"student"') || c.includes("'student'")) mentions.push("student");
  if (c.includes('"admin"') || c.includes("'admin'")) mentions.push("admin");
  if (mentions.length > 0) {
    hits.push({ file: f.replace(/\\/g, "/"), mentions });
  }
});

console.log("Total files with role mentions:", hits.length);
hits.forEach((h) => console.log(`${h.file} (${h.mentions.join(", ")})`));

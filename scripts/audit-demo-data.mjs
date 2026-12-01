import fs from "fs";

const db = JSON.parse(fs.readFileSync("data/starsky-db.json", "utf8"));

console.log("=== Database Collections Summary ===");
let total = 0;
for (const key of Object.keys(db)) {
  if (Array.isArray(db[key])) {
    console.log(`${key}: ${db[key].length}`);
    total += db[key].length;
  } else if (typeof db[key] === "object") {
    console.log(`${key}: (object)`);
    total += 1;
  }
}
console.log(`Total items across collections: ${total}`);

console.log("\n=== Checking Institutions ===");
if (db.institutions) {
  for (const inst of db.institutions) {
    console.log(`- ${inst.name} (${inst.code}) [Tier: ${inst.tier}]`);
  }
}

console.log("\n=== Checking Passports ===");
if (db.research_passports) {
  for (const pass of db.research_passports) {
    console.log(`- ${pass.headline} (slug: ${pass.slug}, visibility: ${pass.visibility})`);
  }
}

console.log("\n=== Checking Knowledge Articles ===");
if (db.knowledge_articles) {
  for (const art of db.knowledge_articles) {
    console.log(`- ${art.title} (slug: ${art.slug})`);
  }
}

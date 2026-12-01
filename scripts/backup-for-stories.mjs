import { copyFileSync, readFileSync } from "fs";

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupPath = `backups/starsky-db-pre-success-stories-${timestamp}.json`;
copyFileSync("data/starsky-db.json", backupPath);
console.log("Created backup:", backupPath);

const db = JSON.parse(readFileSync("data/starsky-db.json", "utf8"));
console.log("Current collections:");
let total = 0;
for (const k of Object.keys(db)) {
  if (Array.isArray(db[k])) {
    console.log(`  ${k}: ${db[k].length}`);
    total += db[k].length;
  }
}
console.log("Total entities:", total);

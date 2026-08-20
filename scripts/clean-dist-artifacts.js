#!/usr/bin/env node
// Keep a single packaged installer name in dist/. electron-builder also writes
// zip/blockmap/yml sidecars that this fork does not ship.
const fs = require("fs");
const path = require("path");

const dist = path.join(__dirname, "..", "dist");
const keepInstaller = process.argv.includes("--keep-installer");
const KEEP = new Set(["MyOpenWhispr.dmg"]);

if (!fs.existsSync(dist)) process.exit(0);

for (const name of fs.readdirSync(dist)) {
  if (keepInstaller && KEEP.has(name)) continue;
  if (!/\.(dmg|zip|blockmap|yml|yaml)$/i.test(name)) continue;
  fs.rmSync(path.join(dist, name), { force: true });
}

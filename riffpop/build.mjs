// Guest-only build. Docker copies the generated static/ tree into its Python stage.
import {build, transform} from "esbuild";
import {createHash} from "node:crypto";
import {readFile, writeFile, mkdir, rm} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {dirname} from "node:path";

process.chdir(dirname(fileURLToPath(import.meta.url)));
const target = "../static/riffpop";
const read = path => readFile(path, "utf8");
const digest = bytes => createHash("sha256").update(bytes).digest("hex").slice(0, 20);
const files = new Map();
function asset(type, bytes) {
  const name = "assets/game-" + digest(bytes) + "." + type;
  files.set(name, bytes);
  return name;
}

for (const {path,uid} of JSON.parse(await read("reference.json")).files) {
  if (!/\.(svg|png|woff2?|wav)$/.test(path)) continue;
  const name = path.slice(4);
  if (!/^(assets\/|fx\/)?[\w.-]+$/.test(name)) throw Error("Unexpected asset");
  const bytes = await readFile("public/" + name);
  if (createHash("sha1").update(bytes).digest("hex") !== uid) throw Error("Asset mismatch: "+name);
  files.set(name, bytes);
}
for (const name of ["anton","archivo-black","bungee","dm-sans","react"]) {
  files.set("licenses/"+name+".txt", await readFile("licenses/"+name+".txt"));
}
const bundle = await build({
  absWorkingDir: process.cwd(), entryPoints: ["src/main.js"], bundle: true, format: "esm", minify: true, write: false,
  target: "safari16", legalComments: "inline", define: {__RIFFPOP_STANDALONE__: process.env.RIFFPOP_STANDALONE === "1" ? "true" : "false"}
});
const js = asset("js",bundle.outputFiles[0].contents);
// Include Wheesht's theme locally. Exclude the remote Google Fonts request.
const theme = (await read("../static/shared/theme.css")).replace(/^@import .*;$/gm, "");
const css = await transform(theme + "\n" + await read("src/game.css"), {
  loader:"css", minify:true, target:"safari16"
});
const style = asset("css",css.code);
const manifest = JSON.parse(await read("public/manifest.webmanifest"));
if (process.env.RIFFPOP_STANDALONE === "1") manifest.name = "Riffpop!";
files.set("manifest.webmanifest",JSON.stringify(manifest));
files.set("index.html",(await read("index.html")).replace("__SCRIPT__",js).replace("__STYLE__",style));
const worker = await read("worker.js");
const version = digest(worker + JSON.stringify([...files].map(([name,bytes]) => [name,digest(bytes)])));
const urls = ["/riffpop/", ...[...files.keys()].map(name => "/riffpop/" + name)];
files.set("sw.js", worker.replace("__VERSION__",version).replace("__PATHS__",JSON.stringify(urls)));
files.set("_files.json", JSON.stringify([...files.keys()]));
await rm(target, {recursive:true, force:true});
for(const [name,bytes] of files) {
  const path = target + "/" + name;
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path, bytes);
}
console.log("Riffpop guest",version,urls.length,"scoped cache entries");

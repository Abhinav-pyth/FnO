import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 4173);

const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".ico", "image/x-icon"]
]);

async function serveApi(req, res, pathname) {
  const name = pathname.replace(/^\/api\//, "").replace(/\.js$/, "");
  const allowed = new Set(["market", "news", "events"]);

  if (!allowed.has(name)) {
    res.statusCode = 404;
    res.end("Not found");
    return;
  }

  const mod = await import(pathToFileURL(join(root, "api", `${name}.js`)).href + `?t=${Date.now()}`);
  await mod.default(req, res);
}

async function serveStatic(req, res, pathname) {
  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  const target = normalize(join(root, cleanPath));

  if (!target.startsWith(root)) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }

  try {
    const info = await stat(target);
    if (!info.isFile()) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }

    const content = await readFile(target);
    res.setHeader("content-type", mimeTypes.get(extname(target)) || "application/octet-stream");
    res.end(content);
  } catch {
    res.statusCode = 404;
    res.end("Not found");
  }
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) {
      await serveApi(req, res, url.pathname);
      return;
    }

    await serveStatic(req, res, url.pathname);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json; charset=utf-8");
    }
    res.end(JSON.stringify({ error: "Local server error" }));
  }
}).listen(port, () => {
  console.log(`FnO Morning Desk running at http://localhost:${port}`);
});

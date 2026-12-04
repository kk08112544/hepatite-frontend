import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createProxyMiddleware } from "http-proxy-middleware";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 2001; // hepatite-frontend
const API_TARGET = "http://127.0.0.1:2000"; // hepatite-backend (NestJS)

// 1) /api/* → backend (ต้องอยู่ก่อน static และ index.html)
//    pathFilter ไม่ตัด path ออก → backend ได้รับ /api/v1/... ครบ
app.use(
  createProxyMiddleware({
    target: API_TARGET,
    changeOrigin: true,
    pathFilter: "/api"
  })
);

// 2) ไฟล์ที่ build แล้ว
app.use(express.static(path.join(__dirname, "dist/spa")));

// 3) path อื่นทั้งหมด → index.html (Vue Router)
app.get("/*splat", (req, res) => {
  res.sendFile(path.join(__dirname, "dist/spa", "index.html"));
});

app.listen(PORT, "0.0.0.0", () =>
  console.log(`Hepatite frontend running on port ${PORT} → API ${API_TARGET}`)
);

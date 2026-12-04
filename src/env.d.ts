/// <reference types="vite/client" />

/** ตัวแปรจาก .env.local ที่หน้าเว็บใช้ (Quasar ส่งให้เฉพาะชื่อที่ขึ้นต้นด้วย QCLI_) */
interface ImportMetaEnv {
  /** เช่น http://localhost:2000/api/v1 — ไม่ตั้ง = host เดียวกับหน้าเว็บ พอร์ต 2000 */
  readonly QCLI_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

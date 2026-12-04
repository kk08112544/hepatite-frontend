<template>
  <q-layout view="hHh lpr fFf" class="hep-layout">
    <!-- หน้า login มีส่วนหัว (hero) ของตัวเองอยู่แล้ว จึงซ่อน header ของ layout -->
    <!-- บนมือถือ header จะซ่อนเมื่อเลื่อนลง และโผล่กลับเมื่อเลื่อนขึ้น (reveal) เพื่อเพิ่มพื้นที่อ่าน -->
    <q-header
      v-if="!isLoginPage"
      class="hep-header"
      :reveal="isMobile"
      :reveal-offset="80"
    >
      <q-toolbar class="hep-toolbar">
        <div class="hep-toolbar__inner">
          <div class="hep-brand__logo">
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path
                d="M24 3 6 9v13c0 11.5 7.6 20.2 18 23 10.4-2.8 18-11.5 18-23V9L24 3Z"
                fill="currentColor"
                opacity=".18"
              />
              <path
                d="M24 3 6 9v13c0 11.5 7.6 20.2 18 23 10.4-2.8 18-11.5 18-23V9L24 3Z"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linejoin="round"
              />
              <path
                d="M14 21c0-3.6 3.4-5.6 8.4-5.6 6 0 11.6 1.4 11.6 4.6 0 3.8-4.4 9.8-9.6 9.8-2.3 0-3.4-1.6-5-2.8-1.8-1.3-5.4-1.8-5.4-6Z"
                fill="currentColor"
              />
            </svg>
          </div>

          <q-toolbar-title class="hep-title">
            <div class="hep-title__name">HepScreen</div>
            <div class="hep-title__sub">ระบบคัดกรองไวรัสตับอักเสบ</div>
          </q-toolbar-title>

          <!-- พื้นที่ด้านขวา (เช่น ปุ่มผู้ใช้ / ออกจากระบบ) ใส่ผ่าน slot ได้ -->
          <div class="hep-toolbar__actions">
            <slot name="actions" />
          </div>
        </div>
      </q-toolbar>
    </q-header>

    <q-page-container class="hep-page-container">
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useQuasar } from "quasar";

const route = useRoute();
const $q = useQuasar();

// ปรับ path ให้ตรงกับหน้า login จริง ("/" หรือ "/login")
const isLoginPage = computed(
  () => route.path === "/" || route.path === "/login"
);

// มือถือ = จอเล็กกว่า 600px (breakpoint sm ของ Quasar)
const isMobile = computed(() => $q.screen.lt.sm);
</script>

<style scoped>
.hep-layout {
  --teal-950: #042f2e;
  --teal-900: #0b3d3a;
  --teal-800: #115e59;
  --amber-300: #fcd34d;
  --paper: #f4f8f7;
  --content-max: 1200px;

  font-family: "IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif;
  background: var(--paper);
}

/* ---------- Header ---------- */
.hep-header {
  color: #e8fbf8;
  background: linear-gradient(
    120deg,
    var(--teal-950) 0%,
    var(--teal-900) 55%,
    var(--teal-800) 100%
  );
  box-shadow: 0 6px 20px -12px rgba(4, 47, 46, 0.6);
  /* รองรับรอยบาก (notch) บน iPhone เมื่อใช้ viewport-fit=cover */
  padding-top: env(safe-area-inset-top);
}

.hep-toolbar {
  min-height: 68px;
  padding: 0 max(clamp(16px, 3vw, 32px), env(safe-area-inset-left)) 0
    max(clamp(16px, 3vw, 32px), env(safe-area-inset-right));
}

/* จัดเนื้อหาให้อยู่กึ่งกลางบนจอกว้าง ไม่ยืดสุดขอบ */
.hep-toolbar__inner {
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.hep-toolbar__actions {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
}
.hep-toolbar__actions:empty {
  display: none;
}

/* ---------- Brand ---------- */
.hep-brand__logo {
  flex: none;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  color: var(--amber-300);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.hep-brand__logo svg {
  width: 26px;
  height: 26px;
}

.hep-title {
  flex: 1 1 auto;
  min-width: 0; /* ให้ข้อความตัดด้วย ... ได้ */
  padding: 0;
  line-height: 1.2;
}
.hep-title__name,
.hep-title__sub {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.hep-title__name {
  font-family: "Prompt", sans-serif;
  font-weight: 700;
  font-size: 19px;
}
.hep-title__sub {
  font-size: 12.5px;
  font-weight: 400;
  opacity: 0.72;
}

/* ---------- Page ---------- */
.hep-page-container {
  min-height: 100vh;
  min-height: 100dvh; /* แก้ปัญหาแถบ address bar บนมือถือ */
  background: var(--paper);
  padding-bottom: env(safe-area-inset-bottom);
}

/* ---------- Desktop ใหญ่ (≥ 1440px) ---------- */
@media (min-width: 1440px) {
  .hep-toolbar {
    min-height: 72px;
  }
  .hep-title__name {
    font-size: 20px;
  }
  .hep-title__sub {
    font-size: 13px;
  }
}

/* ---------- Tablet (600–1023px) ---------- */
@media (min-width: 600px) and (max-width: 1023px) {
  .hep-toolbar {
    min-height: 64px;
  }
  .hep-brand__logo {
    width: 40px;
    height: 40px;
  }
  .hep-title__name {
    font-size: 18px;
  }
}

/* ---------- Mobile (< 600px) ---------- */
@media (max-width: 599px) {
  .hep-toolbar {
    min-height: 56px;
  }
  .hep-toolbar__inner {
    gap: 10px;
  }
  .hep-brand__logo {
    width: 36px;
    height: 36px;
    border-radius: 10px;
  }
  .hep-brand__logo svg {
    width: 22px;
    height: 22px;
  }
  .hep-title__name {
    font-size: 17px;
  }
  .hep-title__sub {
    font-size: 11.5px;
  }
}

/* ---------- มือถือจอเล็กมาก (< 360px) ---------- */
@media (max-width: 359px) {
  .hep-title__sub {
    display: none;
  }
  .hep-brand__logo {
    width: 32px;
    height: 32px;
  }
  .hep-brand__logo svg {
    width: 20px;
    height: 20px;
  }
}

/* มือถือแนวนอน: ลดความสูง header เพื่อเหลือพื้นที่เนื้อหา */
@media (max-height: 480px) and (orientation: landscape) {
  .hep-toolbar {
    min-height: 48px;
  }
  .hep-title__sub {
    display: none;
  }
}
</style>

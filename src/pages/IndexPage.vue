<template>
  <q-page class="hep-login">
    <!-- ═══════════ แผงซ้าย (desktop) / แถบหัว (mobile) ═══════════ -->
    <section class="hep-hero">
      <div class="hep-hero__bg" aria-hidden="true">
        <span class="blob blob--1" />
        <span class="blob blob--2" />
        <span class="blob blob--3" />
        <svg class="hep-hero__pattern" viewBox="0 0 200 200">
          <defs>
            <pattern
              id="hexgrid"
              width="28"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M7 0h14l7 12-7 12H7L0 12z"
                fill="none"
                stroke="currentColor"
                stroke-width="0.6"
              />
            </pattern>
          </defs>
          <rect width="200" height="200" fill="url(#hexgrid)" />
        </svg>
      </div>

      <div class="hep-hero__content">
        <div class="hep-brand">
          <div class="hep-brand__logo">
            <!-- โลโก้: โล่ + ตับ (วาดเอง) -->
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
          <div>
            <div class="hep-brand__name">HepScreen</div>
            <div class="hep-brand__sub">ระบบคัดกรองไวรัสตับอักเสบ</div>
          </div>
        </div>

        <div class="hep-hero__copy">
          <h1 class="hep-hero__title">
            คัดกรองเร็ว<br />
            <span class="hep-hero__accent">ป้องกันได้ทัน</span>
          </h1>
          <p class="hep-hero__lead">
            บันทึกผลตรวจ HBV / HCV ติดตามผู้ป่วยกลุ่มเสี่ยง
            และส่งต่อการรักษาได้ในระบบเดียว
          </p>

          <ul class="hep-features">
            <li v-for="f in features" :key="f.title" class="hep-feature">
              <span class="hep-feature__icon">
                <q-icon :name="f.icon" size="20px" />
              </span>
              <span>
                <span class="hep-feature__title">{{ f.title }}</span>
                <span class="hep-feature__desc">{{ f.desc }}</span>
              </span>
            </li>
          </ul>
        </div>

        <div class="hep-hero__footer">
          <q-icon name="verified_user" size="16px" />
          ข้อมูลผู้ป่วยเข้ารหัสและจำกัดสิทธิ์ตามบทบาทผู้ใช้งาน
        </div>
      </div>
    </section>

    <!-- ═══════════ ฟอร์มเข้าสู่ระบบ ═══════════ -->
    <section class="hep-form-side">
      <div class="hep-card">
        <div class="hep-card__head">
          <span class="hep-chip">
            <span class="hep-chip__dot" />
            Hepatitis B &amp; C Screening
          </span>
          <h2 class="hep-card__title">เข้าสู่ระบบ</h2>
          <p class="hep-card__subtitle">
            กรอกชื่อผู้ใช้งานและรหัสผ่านเพื่อเริ่มใช้งาน
          </p>
        </div>

        <q-form
          ref="formRef"
          class="hep-form"
          greedy
          @submit.prevent="handleLogin"
        >
          <label class="hep-label" for="loginname">ชื่อผู้ใช้งาน</label>
          <q-input
            id="loginname"
            v-model.trim="form.loginname"
            outlined
            dense
            autocomplete="username"
            placeholder="กรอกชื่อผู้ใช้งาน"
            class="hep-input"
            lazy-rules
            :rules="loginnameRules"
            :disable="loading"
          >
            <template #prepend>
              <q-icon name="person_outline" />
            </template>
          </q-input>

          <label class="hep-label" for="password">รหัสผ่าน</label>
          <q-input
            id="password"
            v-model="form.password"
            outlined
            dense
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            placeholder="กรอกรหัสผ่าน"
            class="hep-input"
            lazy-rules
            :rules="passwordRules"
            :disable="loading"
            @keyup="checkCapsLock"
          >
            <template #prepend>
              <q-icon name="lock_outline" />
            </template>
            <template #append>
              <q-btn
                flat
                round
                dense
                size="sm"
                :icon="showPassword ? 'visibility_off' : 'visibility'"
                :aria-label="showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'"
                @click="showPassword = !showPassword"
              />
            </template>
          </q-input>

          <transition name="fade">
            <div v-if="capsLockOn" class="hep-caps">
              <q-icon name="keyboard_capslock" size="16px" />
              Caps Lock เปิดอยู่
            </div>
          </transition>

          <div class="hep-row">
            <q-checkbox
              v-model="form.remember"
              dense
              color="teal-8"
              label="จดจำการเข้าสู่ระบบ"
              class="hep-remember"
            />
          </div>

          <q-btn
            type="submit"
            unelevated
            no-caps
            class="hep-submit"
            :loading="loading"
          >
            <span>เข้าสู่ระบบ</span>
            <q-icon name="arrow_forward" size="18px" class="q-ml-sm" />
            <template #loading>
              <q-spinner-dots size="22px" />
            </template>
          </q-btn>
        </q-form>

        <div class="hep-card__foot">
          ลืมรหัสผ่าน? ติดต่อผู้ดูแลระบบ (IT) ของโรงพยาบาล
        </div>
      </div>

      <div class="hep-version">HepScreen · เวอร์ชัน 1.0</div>
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { useQuasar, type QForm } from "quasar";
import { api } from "../boot/axios"; // ปรับ path ให้ตรงกับโปรเจกต์

const $q = useQuasar();
const router = useRouter();

const formRef = ref<QForm | null>(null);
const loading = ref(false);
const showPassword = ref(false);
const capsLockOn = ref(false);

const form = reactive({
  loginname: "",
  password: "",
  remember: true
});

/**
 * กฎตรวจช่องกรอก — ประกาศใน script (ไม่เขียน type ใน template
 * เพราะ eslint อ่าน template เป็น JavaScript → "Unexpected token :")
 */
type Rule = (v: string) => true | string;
const loginnameRules: Rule[] = [v => !!v || "กรุณากรอกชื่อผู้ใช้งาน"];
const passwordRules: Rule[] = [v => !!v || "กรุณากรอกรหัสผ่าน"];

const features = [
  {
    icon: "biotech",
    title: "บันทึกผลตรวจ HBsAg / Anti-HCV",
    desc: "รองรับทั้งผล Rapid test และผลแล็บ"
  },
  {
    icon: "groups",
    title: "ติดตามกลุ่มเสี่ยง",
    desc: "แจ้งเตือนนัดตรวจซ้ำและผู้ที่ยังไม่ได้คัดกรอง"
  },
  {
    icon: "insights",
    title: "รายงานภาพรวมแบบเรียลไทม์",
    desc: "สรุปอัตราการคัดกรองและผลบวกรายหน่วยบริการ"
  }
];

const AUTH_KEYS = ["accessToken", "refreshToken", "user"] as const;

function clearAuth(): void {
  AUTH_KEYS.forEach(k => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
}

function checkCapsLock(e: KeyboardEvent): void {
  capsLockOn.value = e.getModifierState?.("CapsLock") ?? false;
}

function apiErrorMessage(err: unknown, fallback: string): string {
  const e = err as { response?: { data?: { message?: string | string[] } } };
  const msg = e?.response?.data?.message;
  if (Array.isArray(msg)) return msg[0] ?? fallback;
  return msg || fallback;
}

async function handleLogin(): Promise<void> {
  const valid = await formRef.value?.validate();
  if (!valid) return;

  loading.value = true;
  try {
    // ปรับ endpoint / ชื่อ field ให้ตรงกับ API จริง
    const { data } = await api.post("/auth/login", {
      loginname: form.loginname,
      passweb: form.password
    });

    const { opduser, accessToken, refreshToken, message } = data ?? {};

    if (!accessToken) {
      $q.notify({
        type: "negative",
        message: message || "เข้าสู่ระบบไม่สำเร็จ"
      });
      return;
    }

    clearAuth();
    const storage = form.remember ? localStorage : sessionStorage;
    storage.setItem("accessToken", accessToken);
    if (refreshToken) storage.setItem("refreshToken", refreshToken);

    const { picture, accessright, ...userInfo } = opduser ?? {};
    storage.setItem("user", JSON.stringify(userInfo));

    $q.notify({
      type: "positive",
      message: message || "เข้าสู่ระบบสำเร็จ",
      timeout: 1200
    });
    await router.replace("/dashboard");
  } catch (err) {
    console.error("เข้าสู่ระบบไม่สำเร็จ", err);
    $q.notify({
      type: "negative",
      message: apiErrorMessage(err, "ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง")
    });
  } finally {
    loading.value = false;
  }
}
</script>

<style>
@import url("https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=Prompt:wght@600;700&display=swap");
</style>

<style scoped>
.hep-login {
  --teal-950: #042f2e;
  --teal-900: #0b3d3a;
  --teal-800: #115e59;
  --teal-600: #0d9488;
  --teal-100: #ccfbf1;
  --amber-400: #fbbf24;
  --amber-300: #fcd34d;
  --ink: #0f2a28;
  --muted: #5b6f6c;
  --line: #d7e3e1;
  --paper: #f4f8f7;

  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  min-height: 100vh;
  background: var(--paper);
  font-family: "IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif;
  color: var(--ink);
}

/* ═══════════ Hero ═══════════ */
.hep-hero {
  position: relative;
  overflow: hidden;
  color: #e8fbf8;
  background: linear-gradient(
    150deg,
    var(--teal-950) 0%,
    var(--teal-900) 45%,
    var(--teal-800) 100%
  );
}

.hep-hero__bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.hep-hero__pattern {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  color: rgba(204, 251, 241, 0.08);
}

.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.55;
  animation: float 14s ease-in-out infinite;
}
.blob--1 {
  width: 380px;
  height: 380px;
  background: #14b8a6;
  top: -120px;
  right: -80px;
}
.blob--2 {
  width: 300px;
  height: 300px;
  background: var(--amber-400);
  bottom: -110px;
  left: -60px;
  opacity: 0.28;
  animation-delay: -5s;
}
.blob--3 {
  width: 220px;
  height: 220px;
  background: #2dd4bf;
  top: 45%;
  left: 55%;
  opacity: 0.22;
  animation-delay: -9s;
}

@keyframes float {
  0%,
  100% {
    transform: translate(0, 0) scale(1);
  }
  50% {
    transform: translate(18px, -24px) scale(1.06);
  }
}

.hep-hero__content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 48px;
  height: 100%;
  padding: 48px clamp(32px, 6vw, 88px);
}

.hep-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.hep-brand__logo {
  width: 46px;
  height: 46px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  color: var(--amber-300);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.hep-brand__logo svg {
  width: 30px;
  height: 30px;
}
.hep-brand__name {
  font-family: "Prompt", sans-serif;
  font-weight: 700;
  font-size: 20px;
  letter-spacing: 0.3px;
}
.hep-brand__sub {
  font-size: 13px;
  opacity: 0.75;
}

.hep-hero__title {
  font-family: "Prompt", sans-serif;
  font-size: clamp(34px, 4.2vw, 54px);
  line-height: 1.18;
  font-weight: 700;
  margin: 0 0 18px;
  letter-spacing: 0;
}
.hep-hero__accent {
  background: linear-gradient(90deg, var(--amber-300), #fde68a);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.hep-hero__lead {
  max-width: 460px;
  font-size: 16px;
  line-height: 1.7;
  opacity: 0.85;
  margin: 0 0 32px;
}

.hep-features {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 14px;
  max-width: 460px;
}
.hep-feature {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(6px);
  transition:
    transform 0.2s ease,
    background 0.2s ease;
}
.hep-feature:hover {
  transform: translateX(4px);
  background: rgba(255, 255, 255, 0.1);
}
.hep-feature__icon {
  flex: none;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  color: var(--teal-950);
  background: var(--amber-300);
}
.hep-feature__title {
  display: block;
  font-weight: 600;
  font-size: 14.5px;
}
.hep-feature__desc {
  display: block;
  font-size: 13px;
  opacity: 0.72;
  margin-top: 2px;
}

.hep-hero__footer {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  opacity: 0.65;
}

/* ═══════════ Form side ═══════════ */
.hep-form-side {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  padding: 40px 24px;
  background:
    radial-gradient(
      circle at 85% 10%,
      rgba(13, 148, 136, 0.08),
      transparent 40%
    ),
    radial-gradient(
      circle at 10% 90%,
      rgba(251, 191, 36, 0.08),
      transparent 40%
    ),
    var(--paper);
}

.hep-card {
  width: 100%;
  max-width: 420px;
  padding: 36px 34px 28px;
  border-radius: 22px;
  background: #ffffff;
  border: 1px solid var(--line);
  box-shadow:
    0 1px 2px rgba(4, 47, 46, 0.04),
    0 18px 40px -12px rgba(4, 47, 46, 0.16);
  animation: rise 0.5s ease-out both;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.hep-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: var(--teal-800);
  background: var(--teal-100);
}
.hep-chip__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--teal-600);
  box-shadow: 0 0 0 4px rgba(13, 148, 136, 0.18);
}

.hep-card__title {
  font-family: "Prompt", sans-serif;
  font-size: 28px;
  font-weight: 700;
  line-height: 1.3;
  margin: 16px 0 6px;
  letter-spacing: 0;
  color: var(--teal-950);
}
.hep-card__subtitle {
  margin: 0 0 24px;
  font-size: 14px;
  color: var(--muted);
}

.hep-form {
  display: flex;
  flex-direction: column;
}

.hep-label {
  font-size: 13.5px;
  font-weight: 600;
  margin-bottom: 6px;
  color: var(--ink);
}

.hep-input :deep(.q-field__control) {
  height: 48px;
  border-radius: 12px;
  background: #fbfdfc;
}
.hep-input :deep(.q-field__control:before) {
  border-color: var(--line);
}
.hep-input :deep(.q-field--focused .q-field__control:after),
.hep-input:deep(.q-field--focused) .q-field__control:after {
  border-color: var(--teal-600);
  border-width: 2px;
}
.hep-input :deep(.q-field__prepend .q-icon) {
  color: #7c918e;
}
.hep-input :deep(.q-field__native) {
  font-size: 15px;
}

.hep-caps {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: -8px 0 10px;
  font-size: 12.5px;
  color: #b45309;
}

.hep-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 2px 0 22px;
}
.hep-remember {
  font-size: 13.5px;
  color: var(--muted);
}

.hep-submit {
  height: 50px;
  border-radius: 12px;
  font-size: 15.5px;
  font-weight: 600;
  color: #ffffff;
  background: linear-gradient(120deg, var(--teal-800), var(--teal-600));
  box-shadow: 0 10px 22px -10px rgba(13, 148, 136, 0.7);
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}
.hep-submit:hover {
  transform: translateY(-1px);
  box-shadow: 0 14px 26px -10px rgba(13, 148, 136, 0.8);
}
.hep-submit:active {
  transform: translateY(0);
}

.hep-card__foot {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px dashed var(--line);
  text-align: center;
  font-size: 12.5px;
  color: var(--muted);
}

.hep-version {
  font-size: 12px;
  color: #8aa09c;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* ═══════════ Responsive ═══════════ */

/* แท็บเล็ต: ลดขนาด hero, ซ่อนรายการ feature */
@media (max-width: 1023px) {
  .hep-login {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
  }
  .hep-hero__content {
    gap: 24px;
    padding: 28px 24px 72px;
  }
  .hep-features,
  .hep-hero__footer {
    display: none;
  }
  .hep-hero__lead {
    margin-bottom: 0;
  }
  .hep-form-side {
    justify-content: flex-start;
    padding: 0 16px 32px;
  }
  .hep-card {
    margin-top: -48px; /* ให้การ์ดลอยทับขอบ hero */
    position: relative;
    z-index: 2;
  }
}

/* มือถือ */
@media (max-width: 599px) {
  .hep-hero__content {
    padding: 22px 20px 64px;
  }
  .hep-hero__title {
    font-size: 28px;
    margin-bottom: 10px;
  }
  .hep-hero__lead {
    font-size: 14px;
  }
  .hep-card {
    padding: 28px 22px 22px;
    border-radius: 18px;
  }
  .hep-card__title {
    font-size: 24px;
  }
  .hep-input :deep(.q-field__native) {
    font-size: 16px; /* กัน iOS zoom ตอนโฟกัส */
  }
}

@media (prefers-reduced-motion: reduce) {
  .blob,
  .hep-card {
    animation: none;
  }
  .hep-feature,
  .hep-submit {
    transition: none;
  }
}
</style>

<!-- ฟอนต์: Anuphan (หัวข้อ/ตัวเลข) + IBM Plex Sans Thai Looped (เนื้อหา) — ชุดเดียวกับ Dashboard
     ถ้าเครื่องใช้งานออกอินเทอร์เน็ตไม่ได้ ใช้ @fontsource/anuphan + @fontsource/ibm-plex-sans-thai-looped แทน -->
<style>
@import url("https://fonts.googleapis.com/css2?family=Anuphan:wght@500;600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600;700&display=swap");
</style>

<template>
  <q-layout view="lHh LpR lFf" class="app-layout">
    <a href="#app-main" class="app-skip">ข้ามไปยังเนื้อหาหลัก</a>

    <!-- ════════════════ Header ════════════════ -->
    <q-header class="app-header">
      <q-toolbar class="app-toolbar">
        <q-btn
          flat
          round
          class="app-toolbar__menu"
          :icon="menuIcon"
          :aria-label="menuLabel"
          :aria-expanded="isDesktop ? !miniState : drawerOpen"
          aria-controls="app-drawer"
          @click="toggleDrawer"
        >
          <q-tooltip v-if="isDesktop">{{ menuLabel }}</q-tooltip>
        </q-btn>

        <!-- ชื่อหน้าปัจจุบัน (ไม่มีในเมนู → ชื่อระบบ) -->
        <div class="app-toolbar__title">
          <q-icon
            :name="currentLink?.icon ?? 'health_and_safety'"
            size="22px"
            class="app-toolbar__title-icon"
          />
          <div class="app-toolbar__title-text">
            <h1 class="app-toolbar__page">
              {{ currentLink?.label ?? APP_NAME }}
            </h1>
            <span v-if="currentLink" class="app-toolbar__caption">{{
              currentLink.caption
            }}</span>
          </div>
        </div>

        <q-space />

        <time class="app-toolbar__date" :datetime="isoDate">
          <q-icon name="today" size="16px" />
          {{ dateText }}
        </time>

        <!-- เมนูผู้ใช้ -->
        <q-btn
          flat
          no-caps
          class="app-user-btn"
          :aria-label="`บัญชีผู้ใช้ ${displayName}`"
          aria-haspopup="menu"
        >
          <q-avatar size="34px" class="app-avatar">{{ initial }}</q-avatar>
          <span class="app-user-btn__text">
            <span class="app-user-btn__name">{{ displayName }}</span>
            <span v-if="position" class="app-user-btn__role">{{
              position
            }}</span>
          </span>
          <q-icon name="expand_more" size="18px" class="app-user-btn__caret" />

          <q-menu
            anchor="bottom right"
            self="top right"
            :offset="[0, 8]"
            class="app-user-menu"
          >
            <div class="app-user-menu__head">
              <q-avatar size="44px" class="app-avatar app-avatar--lg">{{
                initial
              }}</q-avatar>
              <div class="app-user-menu__info">
                <div class="app-user-menu__name">{{ displayName }}</div>
                <div v-if="position" class="app-user-menu__meta">
                  {{ position }}
                </div>
                <div v-if="department" class="app-user-menu__meta">
                  {{ department }}
                </div>
              </div>
            </div>
            <q-separator />
            <q-list class="app-user-menu__list">
              <q-item
                v-close-popup
                clickable
                class="app-user-menu__item--danger"
                @click="openLogout"
              >
                <q-item-section avatar
                  ><q-icon name="logout" size="20px"
                /></q-item-section>
                <q-item-section>ออกจากระบบ</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </q-toolbar>
    </q-header>

    <!-- ════════════════ Drawer ════════════════
              ≥ desktop : เปิดค้าง ย่อเหลือไอคอนได้ (จำค่าไว้)
              < desktop : overlay เปิด/ปิดด้วย hamburger หรือปุ่ม "เมนู" ในแถบล่าง
              behavior ผูกกับ isDesktop (วัดจาก $q.screen ตัวเดียวกับแถบเมนูล่าง)
              กัน drawer ค้างโหมดเดสก์ท็อปแล้วดันเนื้อหาจนแคบบนจอมือถือ -->
    <q-drawer
      id="app-drawer"
      v-model="drawerOpen"
      show-if-above
      :behavior="isDesktop ? 'desktop' : 'mobile'"
      :breakpoint="BREAKPOINTS.desktop - 1"
      :mini="isMini"
      :width="272"
      :mini-width="76"
      class="app-drawer"
    >
      <div class="app-drawer__inner">
        <router-link
          to="/dashboard"
          class="app-brand"
          :aria-label="`${APP_SHORT_NAME} — ไปหน้าแดชบอร์ด`"
        >
          <span class="app-brand__logo" aria-hidden="true">
            <!-- หกเหลี่ยม = lobule ของตับ (ลายเดียวกับ hero ทุกหน้า) · + สีเหลืองอมส้ม -->
            <svg viewBox="0 0 40 40" width="40" height="40">
              <path
                d="M20 3.5 34.3 11.75v16.5L20 36.5 5.7 28.25v-16.5z"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linejoin="round"
              />
              <path
                d="M20 13.5v13M13.5 20h13"
                stroke="#f2c14e"
                stroke-width="3.2"
                stroke-linecap="round"
              />
            </svg>
          </span>
          <span class="app-brand__text">
            <span class="app-brand__name"
              >HepCare<span class="app-brand__plus">+</span></span
            >
            <span class="app-brand__sub">{{ APP_NAME }}</span>
          </span>
        </router-link>

        <nav class="app-nav" aria-label="เมนูหลัก">
          <section
            v-for="group in NAV_GROUPS"
            :key="group.title"
            class="app-nav__group"
            :aria-label="group.title"
          >
            <div class="app-nav__heading" aria-hidden="true">
              {{ group.title }}
            </div>
            <router-link
              v-for="link in group.links"
              :key="link.to"
              v-slot="{ href, navigate }"
              :to="link.to"
              custom
            >
              <a
                :href="href"
                class="app-nav__item"
                :class="{ 'app-nav__item--active': isActive(link) }"
                :aria-current="isActive(link) ? 'page' : undefined"
                :aria-label="isMini ? link.label : undefined"
                @click="navigate"
              >
                <span class="app-nav__icon" aria-hidden="true">
                  <q-icon :name="link.icon" size="22px" />
                </span>
                <span class="app-nav__text">
                  <span class="app-nav__label">{{ link.label }}</span>
                  <span class="app-nav__caption">{{ link.caption }}</span>
                </span>
                <q-tooltip
                  v-if="isMini"
                  anchor="center right"
                  self="center left"
                  :offset="[12, 0]"
                  class="app-nav__tooltip"
                >
                  {{ link.label }}
                </q-tooltip>
              </a>
            </router-link>
          </section>
        </nav>

        <div class="app-drawer__footer">
          <div class="app-profile">
            <q-avatar size="40px" class="app-avatar">{{ initial }}</q-avatar>
            <div class="app-profile__text">
              <div class="app-profile__name">{{ displayName }}</div>
              <div v-if="position" class="app-profile__role">
                {{ position }}
              </div>
            </div>
            <q-btn
              flat
              round
              icon="logout"
              aria-label="ออกจากระบบ"
              class="app-profile__logout"
              @click="openLogout"
            >
              <q-tooltip
                :anchor="isMini ? 'center right' : 'top middle'"
                :self="isMini ? 'center left' : 'bottom middle'"
              >
                ออกจากระบบ
              </q-tooltip>
            </q-btn>
          </div>
          <div class="app-drawer__version">v{{ APP_VERSION }}</div>
        </div>
      </div>
    </q-drawer>

    <!-- ════════════════ มือถือ: แถบเมนูล่าง ════════════════ -->
    <q-footer v-if="isPhone" class="app-tabbar">
      <nav class="app-tabbar__nav" aria-label="เมนูลัด">
        <router-link
          v-for="link in TABBAR_LINKS"
          :key="link.to"
          v-slot="{ href, navigate }"
          :to="link.to"
          custom
        >
          <a
            :href="href"
            class="app-tabbar__item"
            :class="{ 'app-tabbar__item--active': isActive(link) }"
            :aria-current="isActive(link) ? 'page' : undefined"
            @click="navigate"
          >
            <q-icon :name="link.icon" size="22px" class="app-tabbar__icon" />
            <span class="app-tabbar__label">{{
              link.short ?? link.label
            }}</span>
          </a>
        </router-link>
        <button
          v-if="hasMoreLinks"
          type="button"
          class="app-tabbar__item"
          :class="{ 'app-tabbar__item--active': !inTabbar }"
          aria-controls="app-drawer"
          :aria-expanded="drawerOpen"
          @click="drawerOpen = !drawerOpen"
        >
          <q-icon name="apps" size="22px" class="app-tabbar__icon" />
          <span class="app-tabbar__label">เมนู</span>
        </button>
      </nav>
    </q-footer>

    <!-- ════════════════ แท็บเล็ต / เดสก์ท็อป: แถบสถานะ ════════════════ -->
    <q-footer v-else class="app-footer">
      <div class="app-footer__inner">
        <div class="app-footer__left">
          <span class="app-footer__brand">
            HepCare<span class="app-footer__plus">+</span>
            <span class="app-footer__appname">{{ APP_NAME }}</span>
          </span>
          <span class="app-footer__sep" aria-hidden="true">·</span>
          <span class="app-footer__ellipsis">{{ ORG_NAME }}</span>
          <span class="app-footer__sep app-footer__hide-md" aria-hidden="true"
            >·</span
          >
          <span class="app-footer__hide-md">© {{ buddhistYear }}</span>
        </div>

        <div class="app-footer__right">
          <span
            class="app-footer__status"
            :class="online ? 'is-online' : 'is-offline'"
            role="status"
            aria-live="polite"
          >
            <span class="app-footer__dot" aria-hidden="true" />
            {{ online ? "เชื่อมต่อแล้ว" : "ออฟไลน์" }}
          </span>
          <span class="app-footer__sep" aria-hidden="true">·</span>
          <time class="app-footer__time">
            <q-icon name="schedule" size="14px" />
            {{ timeText }} น.
          </time>
          <span class="app-footer__sep app-footer__hide-md" aria-hidden="true"
            >·</span
          >
          <span class="app-footer__version app-footer__hide-md"
            >v{{ APP_VERSION }}</span
          >
        </div>
      </div>
    </q-footer>

    <!-- มือถือไม่มีแถบสถานะ → แจ้งเตือนเมื่อออฟไลน์แทน -->
    <transition name="app-offline">
      <div
        v-if="isPhone && !online"
        class="app-offline-banner"
        role="status"
        aria-live="polite"
      >
        <q-icon name="cloud_off" size="16px" />
        ออฟไลน์ — ข้อมูลอาจไม่เป็นปัจจุบัน
      </div>
    </transition>

    <q-page-container id="app-main" tabindex="-1" class="app-page-container">
      <router-view v-slot="{ Component, route: r }">
        <transition name="app-page" mode="out-in">
          <component :is="Component" :key="r.path" />
        </transition>
      </router-view>
    </q-page-container>

    <!-- ════════════════ ยืนยันออกจากระบบ ════════════════ -->
    <q-dialog v-model="logoutOpen" :position="isPhone ? 'bottom' : 'standard'">
      <q-card
        class="app-confirm"
        :class="{ 'app-confirm--sheet': isPhone }"
        role="alertdialog"
        aria-labelledby="app-logout-title"
        aria-describedby="app-logout-desc"
      >
        <q-card-section class="app-confirm__body">
          <span class="app-confirm__icon" aria-hidden="true">
            <q-icon name="logout" size="28px" />
          </span>
          <h2 id="app-logout-title" class="app-confirm__title">ออกจากระบบ?</h2>
          <p id="app-logout-desc" class="app-confirm__text">
            คุณ <b>{{ displayName }}</b> ต้องการออกจากระบบใช่หรือไม่
          </p>
        </q-card-section>
        <q-card-actions class="app-confirm__actions">
          <q-btn
            v-close-popup
            autofocus
            flat
            no-caps
            label="ยกเลิก"
            class="app-confirm__btn"
          />
          <q-btn
            unelevated
            no-caps
            color="negative"
            icon="logout"
            label="ออกจากระบบ"
            class="app-confirm__btn"
            :loading="loggingOut"
            @click="handleLogout"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-layout>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useQuasar } from "quasar";

const $q = useQuasar();
const route = useRoute();
const router = useRouter();

/* =========================================================================
 * ค่าคงที่
 * ========================================================================= */

const APP_NAME = "ระบบคัดกรองไวรัสตับอักเสบ";
const APP_SHORT_NAME = "HepCare+";
const APP_VERSION = "1.0.0";
/** ชื่อหน่วยงานใน footer (TODO: ใส่ชื่อโรงพยาบาลจริง) */
const ORG_NAME = "โรงพยาบาล";
const LOCALE = "th-TH";
const TIME_ZONE = "Asia/Bangkok";

/**
 * จุดเปลี่ยน layout (px) — ต้องตรงกับ @media ใน <style>
 *  < phone   : มือถือ (แถบเมนูล่าง + drawer overlay)
 *  < desktop : แท็บเล็ต (drawer overlay)
 *  ≥ desktop : เดสก์ท็อป (drawer ค้าง ย่อเป็นไอคอนได้)
 */
const BREAKPOINTS = { phone: 600, desktop: 1024 } as const;

/** key ใน storage */
const STORAGE = {
  mini: "app.drawer.mini",
  user: "user",
  session: ["accessToken", "refreshToken", "user"]
} as const;

/* =========================================================================
 * เมนู
 * ========================================================================= */

interface NavLink {
  readonly label: string;
  /** ชื่อสั้นในแถบเมนูล่าง (มือถือ) */
  readonly short?: string;
  readonly caption: string;
  readonly icon: string;
  readonly to: string;
}

interface NavGroup {
  readonly title: string;
  readonly links: readonly NavLink[];
}

// ปรับ path ให้ตรงกับ routes.ts จริง หน้าไหนยังไม่มีให้ลบหรือ comment ไว้ก่อน
const NAV_GROUPS: readonly NavGroup[] = [
  {
    title: "ภาพรวม",
    links: [
      {
        label: "แดชบอร์ด",
        short: "แดชบอร์ด",
        caption: "ภาพรวมการคัดกรอง",
        icon: "space_dashboard",
        to: "/dashboard"
      }
    ]
  },
  {
    title: "ผู้ป่วยและการคัดกรอง",
    links: [
      {
        label: "ผู้ป่วยคลีนิกตับอักเสบ",
        short: "ผู้ป่วย",
        caption: "ข้อมูลผู้ป่วย / ผลแล็บ / นัดหมาย",
        icon: "badge",
        to: "/patient"
      },
      // { label: "ทะเบียนคัดกรอง", short: "คัดกรอง", caption: "เพิ่มผู้รับการคัดกรอง", icon: "person_add", to: "/visit" },
      {
        label: "ผลตรวจ",
        caption: "HBsAg / Anti-HCV / HCV",
        icon: "biotech",
        to: "/lab-order"
      },
      {
        label: "FIB-4 / APRI",
        short: "FIB-4 / APRI",
        caption: "ค่า FIB-4 / APRI",
        icon: "monitor_heart",
        to: "/fifo-apri"
      }
    ]
  },
  {
    title: "ติดตามและส่งต่อ",
    links: [
      // { label: "ติดตามกลุ่มเสี่ยง", short: "ติดตาม", caption: "นัดตรวจซ้ำ / ผลบวก", icon: "groups", to: "/follow-up" },
      {
        label: "ทะเบียนการนัด",
        short: "นัด",
        caption: "Refer ผู้ป่วยผลบวก",
        icon: "event_available",
        to: "/appointment"
      }
    ]
  }
  // {
  //   title: "รายงาน",
  //   links: [{ label: "รายงาน", caption: "สรุปรายงานการคัดกรอง", icon: "summarize", to: "/reports" }],
  // },
];

const NAV_LINKS: readonly NavLink[] = NAV_GROUPS.reduce<NavLink[]>(
  (all, g) => all.concat(g.links),
  []
);

/**
 * เมนูลัดในแถบล่างของมือถือ (ไม่เกิน 5 รายการ)
 * ถ้ามีเมนูที่ไม่อยู่ในแถบนี้ จะมีปุ่ม "เมนู" ให้เปิด drawer เพิ่มอีกปุ่ม
 */
const TABBAR_LINKS: readonly NavLink[] = [
  "/dashboard",
  "/patient",
  "/lab-order",
  "/fifo-apri",
  "/appointment"
]
  .map(to => NAV_LINKS.find(l => l.to === to))
  .filter((l): l is NavLink => l !== undefined);

/** มีเมนูที่ไม่อยู่ในแถบล่าง → แสดงปุ่ม "เมนู" (ครบแล้วไม่ต้องแสดง เพราะเปิด drawer จาก ☰ ด้านบนได้) */
const hasMoreLinks = NAV_LINKS.length > TABBAR_LINKS.length;

/* =========================================================================
 * ตัวช่วย storage (private mode / ถูกบล็อก → ไม่ throw)
 * ========================================================================= */

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ไม่ต้องจำ */
  }
}

function storageRemove(key: string): void {
  try {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/* =========================================================================
 * ขนาดจอ / drawer
 * ========================================================================= */

const isDesktop = computed(() => $q.screen.width >= BREAKPOINTS.desktop);
const isPhone = computed(() => $q.screen.width < BREAKPOINTS.phone);

const drawerOpen = ref(false);
const miniState = ref(storageGet(STORAGE.mini) === "1");
/** ย่อได้เฉพาะเดสก์ท็อป — overlay บนจอเล็กต้องแสดงเต็มเสมอ */
const isMini = computed(() => isDesktop.value && miniState.value);

watch(miniState, v => storageSet(STORAGE.mini, v ? "1" : "0"));

const menuIcon = computed(() => (isMini.value ? "menu_open" : "menu"));
const menuLabel = computed(() => {
  if (!isDesktop.value) return drawerOpen.value ? "ปิดเมนู" : "เปิดเมนู";
  return miniState.value ? "ขยายเมนู" : "ย่อเมนู";
});

/** เดสก์ท็อป: ย่อ/ขยาย · มือถือ/แท็บเล็ต: เปิด/ปิด overlay */
function toggleDrawer(): void {
  if (isDesktop.value) miniState.value = !miniState.value;
  else drawerOpen.value = !drawerOpen.value;
}

/** เปลี่ยนหน้าแล้วปิด overlay — ครอบคลุมทุกทาง (เมนู, แบรนด์, ลิงก์ในหน้า, ปุ่ม back) */
watch(
  () => route.path,
  () => {
    if (!isDesktop.value) drawerOpen.value = false;
  }
);

/* =========================================================================
 * หน้าปัจจุบัน
 * ========================================================================= */

/**
 * ใช้ path prefix แทน isActive ของ router-link
 * เพื่อให้ /patient/123 ไฮไลต์ "รายชื่อผู้ป่วย" แม้ไม่ได้เป็น nested route
 */
const currentLink = computed<NavLink | null>(
  () =>
    NAV_LINKS.find(
      l => route.path === l.to || route.path.startsWith(`${l.to}/`)
    ) ?? null
);
const isActive = (link: NavLink): boolean => currentLink.value?.to === link.to;
/** หน้าปัจจุบันอยู่ในแถบล่างหรือไม่ (ไม่อยู่ → ไฮไลต์ปุ่ม "เมนู") */
const inTabbar = computed(() => TABBAR_LINKS.some(isActive));

watch(
  currentLink,
  link => {
    document.title = link ? `${link.label} · ${APP_NAME}` : APP_NAME;
  },
  { immediate: true }
);

/* =========================================================================
 * นาฬิกา — อัปเดตตรงต้นนาที และทันทีเมื่อกลับมาที่แท็บ / เครื่องตื่นจาก sleep
 * ========================================================================= */

const now = ref(new Date());
let clockTimer: ReturnType<typeof setTimeout> | undefined;

function tick(): void {
  now.value = new Date();
  clearTimeout(clockTimer);
  clockTimer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
}

function onVisibility(): void {
  if (document.visibilityState === "visible") tick();
}

// สร้าง formatter ครั้งเดียว (Intl.DateTimeFormat มีต้นทุนในการสร้าง)
const timeFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit"
});
const dateFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric"
});
const yearFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  year: "numeric"
});
// en-CA = YYYY-MM-DD ตามเขตเวลาไทย (toISOString เป็น UTC จะผิดวันช่วง 00:00–07:00)
const isoFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

/** "10:35" */
const timeText = computed(() => timeFmt.format(now.value));
/** "ศ. 6 พ.ย. 2569" */
const dateText = computed(() => dateFmt.format(now.value));
/** "2569" */
const buddhistYear = computed(() =>
  yearFmt.format(now.value).replace(/\D/g, "")
);
/** "2026-11-06" สำหรับ <time datetime> */
const isoDate = computed(() => isoFmt.format(now.value));

/* =========================================================================
 * สถานะเครือข่าย
 * ========================================================================= */

const online = ref(typeof navigator === "undefined" ? true : navigator.onLine);

function updateOnline(): void {
  online.value = navigator.onLine;
}

/* =========================================================================
 * ผู้ใช้งาน — อ่านจาก key "user" ที่ LoginPage บันทึกไว้
 * (localStorage หรือ sessionStorage ตามตัวเลือก "จดจำการเข้าสู่ระบบ")
 * ========================================================================= */

interface StoredUser {
  name?: string | undefined;
  loginname?: string | undefined;
  entryposition?: string | undefined;
  department?: string | undefined;
}

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;

/** parse แบบปลอดภัย — ข้อมูลใน storage แก้ได้จากภายนอก จึงไม่ cast ตรง ๆ */
function readStoredUser(): StoredUser | null {
  const raw = storageGet(STORAGE.user);
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return null;
    const o = data as Record<string, unknown>;
    return {
      name: str(o.name),
      loginname: str(o.loginname),
      entryposition: str(o.entryposition),
      department: str(o.department)
    };
  } catch {
    return null;
  }
}

const storedUser = ref<StoredUser | null>(readStoredUser());

/** login / logout จากแท็บอื่น → อัปเดตตาม */
function onStorage(e: StorageEvent): void {
  if (e.key === null || e.key === STORAGE.user)
    storedUser.value = readStoredUser();
}

const displayName = computed(
  () => storedUser.value?.name ?? storedUser.value?.loginname ?? "ผู้ใช้งาน"
);
const position = computed(() => storedUser.value?.entryposition ?? "");
const department = computed(() => storedUser.value?.department ?? "");

/**
 * คำนำหน้าชื่อที่ตัดออกก่อนหาอักษรย่อ
 * เรียงยาว → สั้น เพื่อไม่ให้ "นาง" จับ "นางสาว" ก่อน — เพิ่มได้ตามที่ใช้ในโรงพยาบาล
 */
const NAME_PREFIXES: readonly string[] = [
  "นางสาว",
  "น.ส.",
  "นาง",
  "นาย",
  "ด.ช.",
  "ด.ญ.",
  "เด็กชาย",
  "เด็กหญิง",
  "นพ.",
  "พญ.",
  "ทพ.",
  "ทพญ.",
  "ภก.",
  "ภญ.",
  "ดร.",
  "ผศ.",
  "รศ.",
  "ศ."
].sort((a, b) => b.length - a.length);

/** สระหน้า (เ แ โ ใ ไ) ไม่ใช่อักษรตัวแรกของชื่อ เช่น "เพ็ญ" → "พ" */
const LEADING_VOWELS = /^[เแโใไ]+/u;

/** "นายสุวรา สังข์ทอง" → "ส", "นางสาวเพ็ญศรี" → "พ", "john" → "J" */
function initialOf(fullName: string): string {
  let name = fullName.trim();
  const prefix = NAME_PREFIXES.find(
    p => name.startsWith(p) && name.length > p.length
  );
  if (prefix) name = name.slice(prefix.length).trim();
  name = name.replace(LEADING_VOWELS, "");
  // Array.from กันอักษรนอก BMP (emoji ฯลฯ) ถูกตัดครึ่ง
  const [first] = Array.from(name);
  return first ? first.toLocaleUpperCase(LOCALE) : "U";
}

const initial = computed(() => initialOf(displayName.value));

/* =========================================================================
 * ออกจากระบบ
 * ========================================================================= */

const logoutOpen = ref(false);
const loggingOut = ref(false);

function openLogout(): void {
  logoutOpen.value = true;
}

async function handleLogout(): Promise<void> {
  if (loggingOut.value) return;
  loggingOut.value = true;
  try {
    // TODO: ถ้า backend มี endpoint revoke refresh token ให้เรียกตรงนี้ก่อนล้าง
    STORAGE.session.forEach(storageRemove);
    logoutOpen.value = false;
    await router.replace("/");
  } finally {
    loggingOut.value = false;
  }
}

/* =========================================================================
 * Lifecycle — ผูก/ถอด event ทั้งหมดที่เดียว
 * ========================================================================= */

onMounted(() => {
  tick();
  updateOnline();
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", updateOnline);
  window.addEventListener("offline", updateOnline);
  window.addEventListener("storage", onStorage);
});

onBeforeUnmount(() => {
  clearTimeout(clockTimer);
  document.removeEventListener("visibilitychange", onVisibility);
  window.removeEventListener("online", updateOnline);
  window.removeEventListener("offline", updateOnline);
  window.removeEventListener("storage", onStorage);
});
</script>

<style scoped>
/* ═══════════════ Tokens ═══════════════ */
.app-layout {
  /* ชุดสีเดียวกับทุกหน้า: เขียวหยกเข้ม (lobule) + เขียวหยกอ่อน + เหลืองอมส้ม */
  --teal-950: #0b3b34;
  --teal-800: #0b3b34;
  --teal-700: #0e7c6b;
  --teal-600: #0e7c6b;
  --teal-400: #5fd3bd;
  --teal-100: #dcefe9;
  --teal-50: #f0f7f4;
  --lobule: #0b3b34;
  --lobule-2: #0f4b42;
  --jade-light: #5fd3bd;
  --ochre-glow: #f2c14e;
  --ink: #14261f;
  --ink-soft: #3b4f46;
  --ink-muted: #5f7168;
  --line: #d8e2de;
  --surface: #fff;
  --surface-muted: #f0f5f3;
  --bg: #edf2f0;
  --font:
    "IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai",
    "Sarabun", system-ui, sans-serif;
  --display:
    "Anuphan", "IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif;

  font-family: var(--font);
  -webkit-font-smoothing: antialiased;
  --danger: #c62828;
  --radius: 12px;
  --brand-gradient: linear-gradient(135deg, var(--teal-400), var(--teal-600));
  --header-h: 64px;

  background: var(--bg);
}

/* ═══════════════ Skip link ═══════════════ */
.app-skip {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 3000;
  padding: 8px 14px;
  border-radius: 8px;
  background: var(--teal-800);
  color: #fff;
  font-weight: 600;
  text-decoration: none;
  transform: translateY(-200%);
}

.app-skip:focus {
  transform: none;
}

.app-page-container:focus {
  outline: none;
}

/* ═══════════════ Header ═══════════════ */
.app-header {
  padding-top: env(safe-area-inset-top);
  border-bottom: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.86);
  color: var(--ink);
  backdrop-filter: saturate(160%) blur(10px);
}

.app-toolbar {
  gap: 10px;
  min-height: var(--header-h);
  padding: 0 16px;
  padding-inline: max(16px, env(safe-area-inset-left))
    max(16px, env(safe-area-inset-right));
}

.app-toolbar__menu {
  flex: none;
  color: var(--ink-soft);
}

.app-toolbar__title {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.app-toolbar__title-icon {
  flex: none;
  box-sizing: content-box;
  padding: 8px;
  border-radius: 10px;
  background: var(--teal-50);
  color: var(--teal-700);
}

.app-toolbar__title-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}

.app-toolbar__page {
  margin: 0;
  overflow: hidden;
  font-size: 1.02rem;
  font-weight: 700;
  line-height: inherit;
  letter-spacing: normal;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.app-toolbar__caption {
  overflow: hidden;
  font-size: 0.74rem;
  color: var(--ink-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.app-toolbar__date {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--teal-50);
  color: var(--teal-800);
  font-size: 0.78rem;
  font-weight: 600;
  white-space: nowrap;
}

/* ปุ่มผู้ใช้ */
.app-user-btn {
  flex: none;
  min-width: 0;
  padding: 4px 6px 4px 4px;
  border-radius: 999px;
}

.app-user-btn :deep(.q-btn__content) {
  flex-wrap: nowrap;
  gap: 8px;
}

.app-user-btn__text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  max-width: clamp(140px, 18vw, 260px);
  line-height: 1.2;
  text-align: left;
}

.app-user-btn__name,
.app-user-btn__role {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.app-user-btn__name {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--ink);
}

.app-user-btn__role {
  font-size: 0.7rem;
  color: var(--ink-muted);
}

.app-user-btn__caret {
  color: var(--ink-muted);
}

/* อวาตาร์: วงกลมพื้นฟ้าอ่อน ตัวอักษรฟ้าเข้ม (แบบเดียวกับการ์ดผู้ป่วย) */
.app-avatar {
  flex: none;
  background: #e0f2fe;
  color: #0369a1;
  font-size: 17px;
  font-weight: 700;
}

/* ═══════════════ Drawer ═══════════════ */
/* class ของ q-drawer อยู่ที่ <aside class="q-drawer"> ที่ไม่มี scoped attribute → ต้องเข้าผ่าน :deep */
.app-layout :deep(.app-drawer) {
  border-right: 1px solid var(--line);
  background: var(--surface);
  color: var(--ink-soft);
}

.app-drawer__inner {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
}

/* แบรนด์ */
.app-brand {
  display: flex;
  flex: none;
  align-items: center;
  gap: 12px;
  min-height: var(--header-h);
  padding: 0 18px;
  border-bottom: 1px solid var(--line);
  color: var(--teal-950);
  text-decoration: none;
}

.app-brand:focus-visible {
  outline: 2px solid var(--teal-600);
  outline-offset: -2px;
}

.app-brand__logo {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--brand-gradient);
  color: #fff;
  box-shadow: 0 4px 12px rgba(13, 148, 136, 0.3);
}

.app-brand__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}

.app-brand__name {
  font-size: 0.98rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.app-brand__sub {
  overflow: hidden;
  font-size: 0.72rem;
  color: var(--ink-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* เมนู */
.app-nav {
  flex: 1 1 auto;
  padding: 8px 10px 12px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.app-nav__group + .app-nav__group {
  margin-top: 10px;
}

.app-nav__heading {
  padding: 10px 12px 6px;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--ink-muted);
  white-space: nowrap;
}

.app-nav__item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 48px;
  margin: 2px 0;
  padding: 6px 12px;
  border-radius: var(--radius);
  color: var(--ink-soft);
  text-decoration: none;
  transition:
    background-color 0.15s,
    color 0.15s;
  -webkit-tap-highlight-color: transparent;
}

.app-nav__item:focus-visible {
  outline: 2px solid var(--teal-600);
  outline-offset: 1px;
}

.app-nav__item--active {
  background: var(--teal-50);
  color: var(--teal-800);
}

.app-nav__item--active::before {
  position: absolute;
  top: 10px;
  bottom: 10px;
  left: -10px;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--teal-600);
  content: "";
}

.app-nav__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--surface-muted);
  color: var(--ink-soft);
  transition:
    background-color 0.15s,
    color 0.15s;
}

.app-nav__item--active .app-nav__icon {
  background: var(--brand-gradient);
  color: #fff;
  box-shadow: 0 4px 10px rgba(13, 148, 136, 0.28);
}

/* hover เฉพาะอุปกรณ์ที่มีเมาส์ — กัน hover ค้างบนจอสัมผัส */
@media (hover: hover) {
  .app-nav__item:hover {
    background: #f3f7f8;
    color: var(--teal-800);
  }

  .app-nav__item:hover:not(.app-nav__item--active) .app-nav__icon {
    background: var(--teal-100);
    color: var(--teal-700);
  }

  .app-profile__logout:hover {
    color: var(--danger);
  }
}

.app-nav__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}

.app-nav__label {
  overflow: hidden;
  font-size: 0.88rem;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.app-nav__item--active .app-nav__label {
  font-weight: 700;
}

.app-nav__caption {
  overflow: hidden;
  font-size: 0.7rem;
  color: var(--ink-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.app-nav__item--active .app-nav__caption {
  color: var(--teal-700);
}

/* ส่วนล่างของ drawer */
.app-drawer__footer {
  flex: none;
  padding: 10px;
  border-top: 1px solid var(--line);
}

.app-profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 4px 8px 8px;
  border-radius: var(--radius);
}

.app-profile__text {
  flex: 1 1 auto;
  min-width: 0;
}

.app-profile__name {
  overflow: hidden;
  font-size: 0.92rem;
  font-weight: 700;
  line-height: 1.35;
  color: var(--ink);
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ตำแหน่งยาว (เช่น "นักวิชาการคอมพิวเตอร์ปฏิบัติการ") → แสดงได้ 2 บรรทัด */
.app-profile__role {
  display: -webkit-box;
  margin-top: 1px;
  overflow: hidden;
  font-size: 0.76rem;
  line-height: 1.4;
  color: var(--ink-muted);
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.app-profile__logout {
  flex: none;
  color: var(--ink-muted);
}

.app-drawer__version {
  padding: 6px 4px 0;
  font-size: 0.66rem;
  color: #94a3b8;
  text-align: center;
}

/* โหมดย่อ (เดสก์ท็อป) — เหลือไอคอนอย่างเดียว */
.app-layout :deep(.q-drawer--mini) .app-brand {
  justify-content: center;
  padding-inline: 0;
}

.app-layout :deep(.q-drawer--mini) .app-brand__text,
.app-layout :deep(.q-drawer--mini) .app-nav__text,
.app-layout :deep(.q-drawer--mini) .app-profile__text,
.app-layout :deep(.q-drawer--mini) .app-profile .q-avatar,
.app-layout :deep(.q-drawer--mini) .app-drawer__version {
  display: none;
}

.app-layout :deep(.q-drawer--mini) .app-nav__heading {
  height: 1px;
  margin: 10px 14px;
  padding: 0;
  overflow: hidden;
  background: var(--line);
  color: transparent;
}

.app-layout :deep(.q-drawer--mini) .app-nav__item,
.app-layout :deep(.q-drawer--mini) .app-profile {
  justify-content: center;
  padding-inline: 0;
}

/* ═══════════════ แถบเมนูล่าง (มือถือ) ═══════════════ */
.app-tabbar {
  border-top: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.96);
  color: var(--ink-soft);
  backdrop-filter: saturate(160%) blur(10px);
  box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.06);
}

.app-tabbar__nav {
  display: flex;
  padding: 4px max(4px, env(safe-area-inset-right))
    calc(4px + env(safe-area-inset-bottom)) max(4px, env(safe-area-inset-left));
}

.app-tabbar__item {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  min-height: 56px;
  padding: 6px 2px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 0.7rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.app-tabbar__icon {
  padding: 2px 14px;
  border-radius: 999px;
  transition: background-color 0.15s;
}

.app-tabbar__label {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.app-tabbar__item--active {
  color: var(--teal-700);
}

.app-tabbar__item--active .app-tabbar__icon {
  background: var(--teal-100);
}

.app-tabbar__item:active .app-tabbar__icon {
  background: var(--surface-muted);
}

.app-tabbar__item:focus-visible {
  outline: 2px solid var(--teal-600);
  outline-offset: -2px;
}

/* ═══════════════ แถบสถานะ (แท็บเล็ต / เดสก์ท็อป) ═══════════════ */
.app-footer {
  border-top: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.92);
  color: var(--ink-muted);
  backdrop-filter: saturate(160%) blur(10px);
}

.app-footer__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
  padding: 0 20px env(safe-area-inset-bottom);
  font-size: 0.74rem;
}

.app-footer__left,
.app-footer__right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  white-space: nowrap;
}

.app-footer__left {
  overflow: hidden;
}

.app-footer__right {
  flex: none;
}

.app-footer__brand {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  color: var(--teal-800);
}

.app-footer__ellipsis {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.app-footer__sep {
  color: #cbd5e1;
}

.app-footer__status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}

.app-footer__status.is-online {
  color: var(--teal-700);
}

.app-footer__status.is-offline {
  color: var(--danger);
}

.app-footer__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 18%, transparent);
}

.is-online .app-footer__dot {
  animation: app-pulse 2.4s ease-in-out infinite;
}

.app-footer__time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}

.app-footer__version {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--surface-muted);
  color: var(--ink-soft);
  font-weight: 600;
}

@keyframes app-pulse {
  50% {
    box-shadow: 0 0 0 5px color-mix(in srgb, currentColor 6%, transparent);
  }
}

/* ═══════════════ แบนเนอร์ออฟไลน์ (มือถือ) ═══════════════ */
.app-offline-banner {
  position: fixed;
  top: calc(56px + env(safe-area-inset-top) + 8px);
  left: 50%;
  z-index: 2001;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: calc(100vw - 24px);
  padding: 6px 14px;
  border-radius: 999px;
  background: #fdecec;
  color: var(--danger);
  font-size: 0.76rem;
  font-weight: 600;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
  transform: translateX(-50%);
}

.app-offline-enter-active,
.app-offline-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}

.app-offline-enter-from,
.app-offline-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}

/* ═══════════════ เปลี่ยนหน้า ═══════════════ */
.app-page-enter-active,
.app-page-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
}

.app-page-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.app-page-leave-to {
  opacity: 0;
}

/* ═══════════════ ยืนยันออกจากระบบ ═══════════════ */
.app-confirm {
  width: 100%;
  max-width: 400px;
  border-radius: 18px !important;
}

/* มือถือ: bottom sheet กดง่ายด้วยนิ้วโป้ง */
.app-confirm--sheet {
  max-width: none;
  padding-bottom: env(safe-area-inset-bottom);
  border-radius: 20px 20px 0 0 !important;
}

.app-confirm__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 26px 22px 12px;
  text-align: center;
}

.app-confirm__icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #fdecec;
  color: var(--danger);
  box-shadow: 0 0 0 8px rgba(253, 236, 236, 0.5);
}

.app-confirm__title {
  margin: 6px 0 0;
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: normal;
}

.app-confirm__text {
  margin: 0;
  font-size: 0.86rem;
  color: var(--ink-soft);
  overflow-wrap: anywhere;
}

.app-confirm__actions {
  justify-content: flex-end;
  gap: 6px;
  padding: 12px 16px 16px;
}

/* มือถือ: ปุ่มเต็มความกว้าง ปุ่มหลักอยู่บน */
.app-confirm--sheet .app-confirm__actions {
  flex-direction: column-reverse;
  align-items: stretch;
  gap: 8px;
}

.app-confirm--sheet .app-confirm__btn {
  min-height: 46px;
  margin: 0 !important;
}

/* ═══════════════ Responsive ═══════════════ */

/* แท็บเล็ต: ซ่อนวันที่ + ชื่อผู้ใช้ในหัว (ยังเห็นใน drawer / เมนูผู้ใช้) */
@media (max-width: 1023.98px) {
  .app-toolbar__date,
  .app-user-btn__text,
  .app-user-btn__caret,
  .app-footer__hide-md {
    display: none;
  }

  .app-footer__inner {
    padding-inline: 14px;
  }
}

/* มือถือ */
@media (max-width: 599.98px) {
  .app-layout {
    --header-h: 56px;
  }

  .app-toolbar {
    gap: 6px;
    padding-inline: max(6px, env(safe-area-inset-left))
      max(6px, env(safe-area-inset-right));
  }

  .app-toolbar__title-icon {
    padding: 6px;
  }

  .app-toolbar__caption {
    display: none;
  }

  .app-toolbar__page {
    font-size: 0.98rem;
  }

  .app-user-btn {
    padding: 4px;
  }

  /* แถบล่าง 5 ปุ่ม: ลดช่องว่างให้พอดีจอแคบ */
  .app-tabbar__item {
    font-size: 0.68rem;
  }

  .app-tabbar__icon {
    padding: 2px 12px;
  }
}

/* จอเล็กมาก (≤ 360px) */
@media (max-width: 360px) {
  .app-tabbar__item {
    font-size: 0.64rem;
  }

  .app-tabbar__icon {
    padding: 2px 8px;
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .app-toolbar__menu,
  .app-profile__logout,
  .app-user-btn {
    min-width: 44px;
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .is-online .app-footer__dot {
    animation: none;
  }

  .app-nav__item,
  .app-nav__icon,
  .app-tabbar__icon,
  .app-page-enter-active,
  .app-page-leave-active,
  .app-offline-enter-active,
  .app-offline-leave-active {
    transition: none;
  }
}

/* =====================================================================
        ภาษาออกแบบเดียวกับทุกหน้า — ทับสไตล์ด้านบน ไม่เปลี่ยน layout / พฤติกรรม
        ===================================================================== */

/* ----- Header: ขาวเรียบ ชื่อหน้าใช้ Anuphan ----- */
.app-header {
  border-bottom-color: var(--line);
  background: rgba(255, 255, 255, 0.92);
}

.app-toolbar__title-icon {
  border-radius: 50%;
  background: var(--teal-100);
  color: var(--lobule);
}

.app-toolbar__page {
  font-family: var(--display);
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--ink);
}

.app-toolbar__caption {
  font-size: 0.8125rem;
}

.app-toolbar__date {
  border: 1px solid var(--line);
  background: transparent;
  color: var(--ink-soft);
  font-size: 0.8125rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.app-toolbar__date .q-icon {
  color: var(--teal-700);
}

.app-user-btn__name {
  font-size: 0.875rem;
  font-weight: 600;
}

.app-user-btn__role {
  font-size: 0.75rem;
}

.app-avatar {
  background: var(--teal-100);
  color: var(--lobule);
  font-family: var(--display);
  font-weight: 700;
}

/* ----- เมนูข้าง: แผงเขียวหยกเข้ม + ลายหกเหลี่ยมจาง ๆ ด้านล่าง ----- */
.app-layout :deep(.app-drawer) {
  border-right: 0;
  background: linear-gradient(180deg, var(--lobule) 0%, var(--lobule-2) 100%);
  color: rgba(255, 255, 255, 0.78);
}

.app-drawer__inner {
  position: relative;
  isolation: isolate;
}

.app-drawer__inner::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='59' viewBox='0 0 24.25 42'%3E%3Cpath d='M12.12 0 24.25 7v14l-12.13 7L0 21V7zM12.12 28v14' fill='none' stroke='%23ffffff' stroke-opacity='.06' stroke-width='.8'/%3E%3C/svg%3E")
    0 0 / 34px 59px;
  -webkit-mask-image: linear-gradient(180deg, transparent 35%, #000 100%);
  mask-image: linear-gradient(180deg, transparent 35%, #000 100%);
  content: "";
  pointer-events: none;
}

.app-brand {
  gap: 10px;
  border-bottom-color: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.app-brand:focus-visible {
  outline-color: var(--jade-light);
}

.app-brand__logo {
  width: 40px;
  height: 40px;
  border-radius: 0;
  background: none;
  color: var(--jade-light);
  box-shadow: none;
}

.app-brand__name {
  font-family: var(--display);
  font-size: 1.3125rem;
  font-weight: 700;
  letter-spacing: normal;
  line-height: 1.2;
}

.app-brand__plus {
  color: var(--ochre-glow);
}

.app-brand__sub {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.6);
}

.app-nav__heading {
  padding: 14px 12px 6px;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: normal;
  color: rgba(255, 255, 255, 0.5);
}

.app-nav__item {
  min-height: 52px;
  color: rgba(255, 255, 255, 0.78);
}

.app-nav__item:focus-visible {
  outline-color: var(--jade-light);
}

.app-nav__icon {
  border-radius: 50%;
  background: transparent;
  color: rgba(255, 255, 255, 0.66);
}

.app-nav__label {
  font-size: 0.9375rem;
  font-weight: 500;
}

.app-nav__caption {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.5);
}

/* หน้าปัจจุบัน: พื้นเขียวหยกโปร่ง + เส้นเขียวหยกอ่อนด้านซ้าย */
.app-nav__item--active {
  background: rgba(95, 211, 189, 0.13);
  color: #fff;
}

.app-nav__item--active::before {
  left: -10px;
  width: 3px;
  background: var(--jade-light);
}

.app-nav__item--active .app-nav__icon {
  background: rgba(95, 211, 189, 0.16);
  color: var(--jade-light);
  box-shadow: none;
}

.app-nav__item--active .app-nav__label {
  font-weight: 600;
}

.app-nav__item--active .app-nav__caption {
  color: rgba(255, 255, 255, 0.66);
}

@media (hover: hover) {
  .app-nav__item:hover {
    background: rgba(255, 255, 255, 0.06);
    color: #fff;
  }

  .app-nav__item:hover:not(.app-nav__item--active) .app-nav__icon {
    background: rgba(255, 255, 255, 0.06);
    color: #fff;
  }

  .app-profile__logout:hover {
    color: #ffb3b3;
  }
}

.app-drawer__footer {
  border-top-color: rgba(255, 255, 255, 0.08);
}

.app-profile__name {
  font-family: var(--display);
  font-size: 0.9375rem;
  font-weight: 600;
  color: #fff;
}

.app-profile__role {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.6);
}

.app-profile__logout {
  color: rgba(255, 255, 255, 0.66);
}

.app-drawer .app-avatar,
.app-profile .app-avatar {
  background: var(--jade-light);
  color: var(--lobule);
}

.app-drawer__version {
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.4);
}

/* โหมดย่อ: เส้นคั่นกลุ่มบนพื้นเข้ม */
.app-layout :deep(.q-drawer--mini) .app-nav__heading {
  background: rgba(255, 255, 255, 0.1);
}

.app-layout :deep(.q-drawer--mini) .app-nav__item--active::before {
  left: -10px;
}

/* ----- แถบเมนูล่าง (มือถือ) ----- */
.app-tabbar {
  border-top-color: var(--line);
  box-shadow: none;
}

.app-tabbar__item {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.app-tabbar__item--active {
  color: var(--lobule);
  font-weight: 600;
}

.app-tabbar__item--active .app-tabbar__icon {
  background: var(--teal-100);
  color: var(--lobule);
}

/* ----- แถบสถานะ (แท็บเล็ต / เดสก์ท็อป) ----- */
.app-footer__inner {
  font-size: 0.8125rem;
}

.app-footer__brand {
  gap: 0;
  font-family: var(--display);
  font-weight: 700;
  color: var(--lobule);
}

.app-footer__plus {
  margin-right: 8px;
  color: #c8870a;
}

.app-footer__appname {
  font-family: var(--font);
  font-weight: 500;
  color: var(--ink-soft);
}

.app-footer__sep {
  color: var(--line);
}

.app-footer__status.is-online {
  color: var(--teal-700);
}

/* จุดออนไลน์นิ่ง ไม่กะพริบ (ขยับเฉพาะตอนสถานะเปลี่ยน) */
.is-online .app-footer__dot {
  animation: none;
}

.app-footer__version {
  background: transparent;
  border: 1px solid var(--line);
  font-weight: 500;
}

/* ----- ยืนยันออกจากระบบ ----- */
.app-confirm__title {
  font-family: var(--display);
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--ink);
}

.app-confirm__text {
  font-size: 0.9375rem;
}

.app-confirm__icon {
  box-shadow: none;
}

/* มือถือ */
@media (max-width: 599.98px) {
  .app-toolbar__page {
    font-size: 1.0625rem;
  }

  .app-tabbar__item {
    font-size: 0.75rem;
  }
}

@media (max-width: 360px) {
  .app-tabbar__item {
    font-size: 0.75rem;
  }
}
</style>

<!--
       สไตล์ของ q-menu / q-tooltip ซึ่ง teleport ไปที่ <body> (อยู่นอก .app-layout)
       → ใช้ style ไม่ scoped และใส่ค่าสีตรง ๆ เพราะ CSS variable ของ .app-layout ส่งไปไม่ถึง
     -->
<style>
.app-nav__tooltip {
  background: #042f2e;
  font-size: 0.8rem;
}

.app-user-menu {
  min-width: 240px;
  max-width: min(320px, calc(100vw - 24px));
  border-radius: 14px;
}

.app-user-menu__head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
}

.app-user-menu__info {
  min-width: 0;
}

.app-user-menu__name {
  font-size: 0.92rem;
  font-weight: 700;
  color: #0f172a;
  overflow-wrap: anywhere;
}

.app-user-menu__meta {
  font-size: 0.74rem;
  line-height: 1.4;
  color: #64748b;
  overflow-wrap: anywhere;
}

.app-user-menu .app-avatar {
  flex: none;
  background: #e0f2fe;
  color: #0369a1;
  font-size: 20px;
  font-weight: 700;
}

.app-user-menu__list {
  padding: 6px;
}

.app-user-menu__item--danger {
  min-height: 44px;
  border-radius: 8px;
  color: #c62828;
}

/* ภาษาออกแบบเดียวกับทุกหน้า */
.app-nav__tooltip {
  background: #0b3b34;
  font-family:
    "IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai",
    system-ui, sans-serif;
  font-size: 0.8125rem;
}

.app-user-menu {
  font-family:
    "IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai",
    system-ui, sans-serif;
  box-shadow: 0 12px 32px -12px rgba(11, 59, 52, 0.35);
}

.app-user-menu__head {
  background: #0b3b34;
}

.app-user-menu__name {
  font-family: "Anuphan", "IBM Plex Sans Thai", system-ui, sans-serif;
  font-size: 1rem;
  font-weight: 600;
  color: #fff;
}

.app-user-menu__meta {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.66);
}

.app-user-menu .app-avatar {
  background: #5fd3bd;
  color: #0b3b34;
  font-family: "Anuphan", "IBM Plex Sans Thai", system-ui, sans-serif;
}
</style>

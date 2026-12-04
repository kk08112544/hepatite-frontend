<template>
  <q-page class="hp-page">
    <div class="hp-container">
      <!-- ===================== Header ===================== -->
      <header class="hp-header">
        <div class="hp-header__icon" aria-hidden="true">
          <q-icon name="coronavirus" size="24px" />
        </div>
        <div class="hp-header__text">
          <p class="hp-header__eyebrow">Viral Hepatitis · ICD-10 B15–B19</p>
          <h1 class="hp-header__title">ผู้ป่วยไวรัสตับอักเสบ</h1>
          <p class="hp-header__sub">
            รายการ visit ที่มีการวินิจฉัยไวรัสตับอักเสบ ทั้งวินิจฉัยหลัก (PDx)
            และวินิจฉัยรอง
          </p>
        </div>
        <div class="hp-header__side">
          <span class="hp-header__badge">
            <q-icon name="event" size="15px" />
            {{ fyLabel }}
          </span>
        </div>
      </header>

      <!-- ===================== กรองตามชนิด ===================== -->
      <div class="hp-types" role="group" aria-label="กรองตามชนิดไวรัสตับอักเสบ">
        <button
          v-for="t in HEPATITIS_TYPES"
          :key="t.code"
          type="button"
          class="hp-types__card"
          :class="{ 'hp-types__card--active': selectedIcd === t.code }"
          :aria-pressed="selectedIcd === t.code"
          @click="toggleIcd(t.code)"
        >
          <span class="hp-types__top">
            <span class="hp-types__code">{{ t.code }}</span>
            <q-icon
              :name="
                selectedIcd === t.code
                  ? 'check_circle'
                  : 'radio_button_unchecked'
              "
              size="18px"
              class="hp-types__check"
            />
          </span>
          <span class="hp-types__label">{{ t.label }}</span>
        </button>
      </div>

      <!-- ===================== รายการ ===================== -->
      <section class="hp-card" aria-labelledby="hp-list-title">
        <div class="hp-card__header">
          <h2 id="hp-list-title" class="hp-card__title">
            รายการ Visit
            <span class="hp-card__count">{{ formatCount(total) }} รายการ</span>
            <q-chip
              v-if="selectedIcd"
              dense
              removable
              class="hp-filter-chip"
              @remove="selectedIcd = null"
            >
              {{ selectedIcd }} · {{ hepatitisLabel(selectedIcd) }}
            </q-chip>
          </h2>
          <q-btn
            flat
            dense
            round
            icon="refresh"
            color="grey-7"
            aria-label="โหลดใหม่"
            :loading="loading"
            @click="reload"
          >
            <q-tooltip>โหลดใหม่</q-tooltip>
          </q-btn>
        </div>

        <div class="hp-filter-row">
          <q-input
            v-model="searchQuery"
            dense
            outlined
            clearable
            debounce="400"
            placeholder="ค้นหา VN, HN หรือเลขบัตรประชาชน..."
            class="hp-search"
          >
            <template #prepend>
              <q-icon name="search" size="18px" class="hp-muted" />
            </template>
          </q-input>

          <q-select
            v-model="financialYear"
            :options="fyOptions"
            emit-value
            map-options
            dense
            outlined
            options-dense
            label="ปีงบประมาณ"
            class="hp-fy"
          >
            <template #prepend>
              <q-icon name="event" size="18px" class="hp-muted" />
            </template>
            <template #selected>
              <span class="hp-fy__value">
                <template v-if="financialYear === ALL_FY">ทั้งหมด</template>
                <template v-else>
                  {{ toBuddhistYear(financialYear) }}
                  <span v-if="financialYear === CURRENT_FY" class="hp-fy__badge"
                    >ปัจจุบัน</span
                  >
                </template>
              </span>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section>
                  <q-item-label class="hp-fy__value">
                    {{ opt.label }}
                    <span v-if="opt.value === CURRENT_FY" class="hp-fy__badge"
                      >ปัจจุบัน</span
                    >
                  </q-item-label>
                  <q-item-label caption>{{ opt.range }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>
        </div>

        <q-table
          v-model:pagination="pagination"
          flat
          :rows="rows"
          :columns="columns"
          row-key="vn"
          :grid="isMobile"
          :rows-per-page-options="[10, 20, 50, 100]"
          :rows-per-page-label="isMobile ? 'ต่อหน้า:' : 'แถวต่อหน้า:'"
          :loading="loading"
          class="hp-table"
          @request="onRequest"
        >
          <template #loading>
            <q-inner-loading showing>
              <q-spinner-dots size="32px" color="primary" />
            </q-inner-loading>
          </template>

          <template #no-data>
            <div class="hp-empty" role="status">
              <span class="hp-empty__icon" aria-hidden="true">
                <q-icon
                  :name="hasFilters ? 'search_off' : 'inventory_2'"
                  size="28px"
                />
              </span>
              <div class="hp-empty__title">{{ emptyText }}</div>
              <div v-if="hasFilters" class="hp-empty__hint">
                ลองเปลี่ยนคำค้นหา ชนิดไวรัส หรือปีงบประมาณ
              </div>
            </div>
          </template>

          <!-- ---------- คอมพิวเตอร์ / แท็บเล็ต ---------- -->
          <template #body="props">
            <q-tr
              :props="props"
              class="hp-row"
              tabindex="0"
              @click="openView(props.row)"
              @keydown.enter="openView(props.row)"
            >
              <q-td key="no" :props="props" class="hp-td-no">
                {{ rowNumber(props.pageIndex) }}
              </q-td>
              <q-td key="vstdate" :props="props" class="hp-num">
                {{ formatDate(props.row.vstdate) }}
              </q-td>
              <q-td key="vn" :props="props" class="hp-mono">{{
                props.row.vn
              }}</q-td>
              <q-td key="patient" :props="props">
                <div class="hp-stack">
                  <span class="hp-name">{{ props.row.name }}</span>
                  <span class="hp-sub"
                    >HN <span class="hp-mono">{{ props.row.hn }}</span></span
                  >
                </div>
              </q-td>
              <q-td key="age" :props="props" class="hp-num">{{
                ageYearsText(props.row)
              }}</q-td>
              <q-td key="sex" :props="props">
                <span
                  v-if="props.row.sex"
                  class="hp-sex"
                  :class="`hp-sex--${props.row.sex}`"
                >
                  {{ sexText(props.row.sex) }}
                </span>
                <span v-else class="hp-muted">—</span>
              </q-td>
              <q-td key="hepatitis" :props="props">
                <div class="hp-tags">
                  <span
                    v-for="code in props.row.hepatitisCodes"
                    :key="code"
                    class="hp-chip hp-chip--code hp-chip--accent"
                  >
                    {{ code }}
                    <q-tooltip>{{ hepatitisLabel(code) }}</q-tooltip>
                  </span>
                </div>
              </q-td>
              <q-td key="pdx" :props="props">
                <span
                  v-if="props.row.pdx"
                  class="hp-chip hp-chip--code"
                  :class="dxClass(props.row.pdx)"
                >
                  {{ props.row.pdx }}
                </span>
                <span v-else class="hp-muted">—</span>
              </q-td>
              <q-td key="pttype" :props="props">
                <div class="hp-stack hp-pttype">
                  <span class="hp-name hp-pttype__name">
                    {{ props.row.pttypeName ?? "—" }}
                    <q-tooltip v-if="props.row.pttypeName">{{
                      props.row.pttypeName
                    }}</q-tooltip>
                  </span>
                  <span class="hp-sub hp-mono">
                    {{ props.row.pttype ?? "—" }} · {{ props.row.pcode ?? "—" }}
                  </span>
                </div>
              </q-td>
              <q-td key="income" :props="props" class="hp-num hp-income">
                {{ formatMoney(props.row.money.income) }}
              </q-td>
            </q-tr>
          </template>

          <!-- ---------- มือถือ: การ์ด ---------- -->
          <template #item="props">
            <div class="col-12">
              <article
                class="hp-mcard"
                tabindex="0"
                :aria-label="`${props.row.name} VN ${props.row.vn}`"
                @click="openView(props.row)"
                @keydown.enter="openView(props.row)"
              >
                <span class="hp-mcard__no"
                  >#{{ rowNumber(props.pageIndex) }}</span
                >
                <div class="hp-mcard__head">
                  <span class="hp-name">{{ props.row.name }}</span>
                  <span class="hp-sub">
                    HN <span class="hp-mono">{{ props.row.hn }}</span>
                    <template v-if="props.row.sex">
                      ·
                      <span class="hp-sex" :class="`hp-sex--${props.row.sex}`">
                        {{ sexText(props.row.sex) }}
                      </span>
                    </template>
                    · {{ ageYearsText(props.row) }}
                  </span>
                </div>

                <div class="hp-tags hp-mcard__codes">
                  <span
                    v-for="code in props.row.hepatitisCodes"
                    :key="code"
                    class="hp-chip hp-chip--code hp-chip--accent"
                  >
                    {{ code }}
                  </span>
                  <span
                    v-if="
                      props.row.pdx &&
                      !props.row.hepatitisCodes.includes(props.row.pdx)
                    "
                    class="hp-mcard__pdx"
                  >
                    PDx
                    <span class="hp-chip hp-chip--code hp-chip--info">{{
                      props.row.pdx
                    }}</span>
                  </span>
                </div>

                <dl class="hp-mcard__meta">
                  <div>
                    <dt>วันที่รับบริการ</dt>
                    <dd>{{ formatDate(props.row.vstdate) }}</dd>
                  </div>
                  <div>
                    <dt>VN</dt>
                    <dd class="hp-mono">{{ props.row.vn }}</dd>
                  </div>
                  <div class="hp-mcard__meta-full">
                    <dt>สิทธิ</dt>
                    <dd class="hp-ellipsis">
                      {{ props.row.pttypeName ?? "—" }}
                    </dd>
                  </div>
                </dl>

                <div class="hp-mcard__foot">
                  <span class="hp-sub">ค่าใช้จ่าย</span>
                  <span class="hp-mcard__money hp-num">
                    ฿{{ formatMoney(props.row.money.income) }}
                  </span>
                </div>
              </article>
            </div>
          </template>
        </q-table>
      </section>
    </div>

    <!-- ===================== Dialog รายละเอียด ===================== -->
    <q-dialog
      v-model="viewOpen"
      :maximized="isMobile"
      :transition-show="isMobile ? 'slide-up' : 'scale'"
      :transition-hide="isMobile ? 'slide-down' : 'scale'"
    >
      <q-card v-if="viewing" class="hp-dialog">
        <q-card-section class="hp-dialog__header">
          <span class="hp-dialog__icon" aria-hidden="true">
            <q-icon name="person" size="22px" />
          </span>
          <div class="hp-dialog__heading">
            <h2 class="hp-dialog__title">{{ viewing.name }}</h2>
            <div class="hp-dialog__sub">
              VN {{ viewing.vn }} · HN {{ viewing.hn }} ·
              {{ formatDate(viewing.vstdate) }}
            </div>
          </div>
          <q-btn v-close-popup flat round dense icon="close" aria-label="ปิด" />
        </q-card-section>

        <q-card-section class="hp-dialog__body">
          <h3 class="hp-section">
            <q-icon name="coronavirus" size="16px" /> การวินิจฉัยไวรัสตับอักเสบ
          </h3>
          <ul class="hp-dxlist">
            <li
              v-for="code in viewing.hepatitisCodes"
              :key="code"
              class="hp-dxlist__item"
            >
              <span class="hp-chip hp-chip--code hp-chip--accent">{{
                code
              }}</span>
              <span class="hp-value">{{ hepatitisLabel(code) }}</span>
              <span class="hp-label">
                {{
                  code === viewing.pdx ? "วินิจฉัยหลัก (PDx)" : "วินิจฉัยรอง"
                }}
              </span>
            </li>
          </ul>

          <h3 class="hp-section">
            <q-icon name="person" size="16px" /> ข้อมูลผู้ป่วย
          </h3>
          <div class="hp-grid">
            <div class="hp-field">
              <span class="hp-label">เลขบัตรประชาชน</span>
              <span class="hp-value hp-mono">{{ maskCid(viewing.cid) }}</span>
            </div>
            <div class="hp-field">
              <span class="hp-label">อายุ</span>
              <span class="hp-value">{{ ageFullText(viewing) }}</span>
            </div>
            <div class="hp-field">
              <span class="hp-label">เพศ</span>
              <span class="hp-value">{{ sexText(viewing.sex) }}</span>
            </div>
            <div class="hp-field">
              <span class="hp-label">คลินิก</span>
              <span class="hp-value">{{ viewing.clinic ?? "—" }}</span>
            </div>
            <div class="hp-field hp-field--full">
              <span class="hp-label">แพ้ยา</span>
              <span
                class="hp-value"
                :class="{ 'hp-text-danger': viewing.drugAllergy }"
              >
                {{ viewing.drugAllergy ?? "ไม่มีประวัติ" }}
              </span>
            </div>
          </div>

          <h3 class="hp-section">
            <q-icon name="local_hospital" size="16px" /> การรับบริการ
          </h3>
          <div class="hp-grid">
            <div class="hp-field hp-field--full">
              <span class="hp-label">สิทธิที่ใช้ใน visit นี้</span>
              <span class="hp-value">
                {{ viewing.pttypeName ?? "—" }}
                <span class="hp-muted hp-mono">
                  ({{ viewing.pttype ?? "—" }} / {{ viewing.pcode ?? "—" }})
                </span>
              </span>
            </div>
            <div v-if="viewing.currentPttype" class="hp-field hp-field--full">
              <span class="hp-label">สิทธิปัจจุบันของผู้ป่วย</span>
              <span class="hp-value">
                {{ viewing.currentPttype.name ?? "—" }}
                <span class="hp-muted hp-mono"
                  >({{ viewing.currentPttype.code }})</span
                >
              </span>
            </div>
            <div class="hp-field">
              <span class="hp-label">แผนก (spclty)</span>
              <span class="hp-value">{{ viewing.spclty ?? "—" }}</span>
            </div>
            <div class="hp-field">
              <span class="hp-label">แพทย์ผู้วินิจฉัย</span>
              <span class="hp-value">{{ viewing.doctor ?? "—" }}</span>
            </div>
            <div class="hp-field">
              <span class="hp-label">มารับบริการในปีนี้</span>
              <span class="hp-value">{{ viewing.countInYear }} ครั้ง</span>
            </div>
          </div>

          <h3 class="hp-section">
            <q-icon name="list_alt" size="16px" /> การวินิจฉัยทั้งหมด / หัตถการ
          </h3>
          <div class="hp-field">
            <span class="hp-label">Dx ทั้งหมด</span>
            <span class="hp-tags">
              <span
                v-for="code in viewing.diagnoses"
                :key="code"
                class="hp-chip hp-chip--code"
                :class="dxClass(code)"
              >
                {{ code }}
              </span>
            </span>
          </div>
          <div class="hp-field">
            <span class="hp-label">หัตถการ (ICD-9)</span>
            <span v-if="viewing.procedures.length" class="hp-tags">
              <span
                v-for="code in viewing.procedures"
                :key="code"
                class="hp-chip hp-chip--code hp-chip--success"
              >
                {{ code }}
              </span>
            </span>
            <span v-else class="hp-muted">—</span>
          </div>

          <h3 class="hp-section">
            <q-icon name="payments" size="16px" /> ค่าใช้จ่าย (บาท)
          </h3>
          <div class="hp-money">
            <div v-for="m in moneyItems" :key="m.label" class="hp-money__box">
              <span class="hp-money__value" :class="m.className">{{
                formatMoney(m.value)
              }}</span>
              <span class="hp-label">{{ m.label }}</span>
            </div>
          </div>
        </q-card-section>

        <q-card-actions align="right" class="hp-dialog__actions">
          <q-btn
            v-close-popup
            unelevated
            no-caps
            color="grey-3"
            text-color="grey-9"
            label="ปิด"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch
} from "vue";
import { useQuasar, type QTableColumn } from "quasar";
import { isAxiosError, isCancel } from "axios";
import { api } from "@/boot/axios";

const $q = useQuasar();

/** < 768px = มือถือ (ใช้การ์ดแทนตาราง) */
const isMobile = computed(() => $q.screen.width < 768);

/* =====================================================================
 * ICD-10 ไวรัสตับอักเสบ (B15–B19)
 * ===================================================================== */

const HEPATITIS_TYPES = [
  { code: "B15", label: "ไวรัสตับอักเสบ เอ เฉียบพลัน" },
  { code: "B16", label: "ไวรัสตับอักเสบ บี เฉียบพลัน" },
  { code: "B17", label: "ไวรัสตับอักเสบเฉียบพลันอื่น (รวม ซี)" },
  { code: "B18", label: "ไวรัสตับอักเสบเรื้อรัง (บี / ซี)" },
  { code: "B19", label: "ไวรัสตับอักเสบ ไม่ระบุชนิด" }
] as const;

type HepatitisPrefix = (typeof HEPATITIS_TYPES)[number]["code"];

const HEPATITIS_LABELS = new Map<string, string>(
  HEPATITIS_TYPES.map(t => [t.code, t.label])
);

/** "B181" → "B18" */
const icdPrefix = (code: string): string =>
  code.trim().toUpperCase().slice(0, 3);

function isHepatitis(code: string | null | undefined): boolean {
  return !!code && HEPATITIS_LABELS.has(icdPrefix(code));
}

/** ชื่อกลุ่มจากรหัสเต็มหรือ prefix */
function hepatitisLabel(code: string | null | undefined): string {
  return code ? (HEPATITIS_LABELS.get(icdPrefix(code)) ?? "") : "";
}

/** ไวรัสตับอักเสบใช้สีหลักของหน้า รหัสอื่นสีน้ำเงิน */
const dxClass = (code: string): string =>
  isHepatitis(code) ? "hp-chip--accent" : "hp-chip--info";

/* =====================================================================
 * วันที่ / ปีงบประมาณ (ทำงานกับ 'YYYY-MM-DD' ตามเวลาไทย กันวันเลื่อน)
 * ===================================================================== */

const TH_MONTHS = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค."
];

const toBuddhistYear = (year: number): number => year + 543;

/** วันนี้ตามเวลาไทย 'YYYY-MM-DD' */
const todayYmd = (): string =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

/** ISO / 'YYYY-MM-DD...' → "5 พ.ย. 2569" (ตัดสตริงตรง ๆ ไม่ผ่าน timezone) */
function formatDate(value: string | null | undefined): string {
  const m = value?.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "—";
  return `${Number(m[3])} ${TH_MONTHS[Number(m[2]) - 1]} ${toBuddhistYear(Number(m[1]))}`;
}

/** ปีงบแรกที่มีข้อมูล (backend เริ่ม 1 ต.ค. 2566 = ปีงบ 2567) */
const FIRST_FY = 2024;
/** ค่าพิเศษ "ทุกปีงบ" (ใช้ 0 แทน null เพราะ q-select มอง null เป็นยังไม่เลือก) */
const ALL_FY = 0;

/** ปีงบปัจจุบัน (ค.ศ.): ต.ค.–ธ.ค. นับเป็นปีงบถัดไป */
const CURRENT_FY = (() => {
  const [year, month] = todayYmd().split("-").map(Number) as [number, number];
  return month >= 10 ? year + 1 : year;
})();

const fyOptions = [
  {
    label: "ทุกปีงบ",
    range: `ต.ค. ${toBuddhistYear(FIRST_FY - 1)} – ปัจจุบัน`,
    value: ALL_FY
  },
  ...Array.from({ length: Math.max(CURRENT_FY - FIRST_FY + 1, 0) }, (_, i) => {
    const be = toBuddhistYear(CURRENT_FY - i);
    return {
      label: `ปีงบ ${be}`,
      range: `ต.ค. ${be - 1} – ก.ย. ${be}`,
      value: CURRENT_FY - i
    };
  })
];

/* =====================================================================
 * ฟอร์แมต
 * ===================================================================== */

type Sex = "1" | "2";

function normalizeSex(sex: unknown): Sex | null {
  const s = String(sex ?? "").trim();
  return s === "1" || s === "2" ? s : null;
}

function sexText(sex: Sex | null): string {
  if (sex === "1") return "ชาย";
  if (sex === "2") return "หญิง";
  return "ไม่ระบุ";
}

/** ปิดบางหลักเลขบัตรประชาชน: 1-2345-xxxxx-67-8 */
function maskCid(cid: string | null): string {
  if (!cid) return "—";
  if (!/^\d{13}$/.test(cid)) return cid;
  return `${cid[0]}-${cid.slice(1, 5)}-xxxxx-${cid.slice(10, 12)}-${cid[12]}`;
}

const moneyFormatter = new Intl.NumberFormat("th-TH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const formatMoney = (n: number): string => moneyFormatter.format(n);
const formatCount = (n: number): string => n.toLocaleString("th-TH");

/** ตัดช่องว่าง ถ้าว่างคืน null */
function nonEmpty(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

/** ข้อความ error จาก API (NestJS ส่ง message เป็น string หรือ string[]) */
function errorMessage(err: unknown, fallback: string): string {
  if (isAxiosError<{ message?: string | string[] }>(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg) && msg.length) return msg.join(", ");
    if (typeof msg === "string" && msg) return msg;
    return fallback;
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

/* =====================================================================
 * Types: API (GET /visit) → ข้อมูลหน้าจอ
 * ===================================================================== */

type DxSlot = "dx0" | "dx1" | "dx2" | "dx3" | "dx4" | "dx5";
type OpSlot = "op0" | "op1" | "op2" | "op3" | "op4" | "op5";

type ApiVisit = {
  vn: string;
  hn: string | null;
  cid: string | null;
  vstdate: string | null;
  sex: string | null;
  age_y: number | null;
  age_m: number | null;
  age_d: number | null;
  /** สิทธิที่ใช้ใน visit นี้ */
  pttype: string | null;
  pttype_name: string | null;
  pcode: string | null;
  spclty: string | null;
  dx_doctor: string | null;
  pdx: string | null;
  income: number | null;
  paid_money: number | null;
  uc_money: number | null;
  inc_drug: number | null;
  count_in_year: number | null;
  patient: {
    hn: string | null;
    pname: string | null;
    fname: string | null;
    lname: string | null;
    clinic: string | null;
    drugallergy: string | null;
    /** สิทธิปัจจุบันของผู้ป่วย */
    pttype: string | null;
    pttype_name: string | null;
  } | null;
} & Record<DxSlot | OpSlot, string | null>;

interface ApiVisitResponse {
  vnstat: {
    data: ApiVisit[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface Visit {
  vn: string;
  hn: string;
  cid: string | null;
  vstdate: string | null;
  sex: Sex | null;
  age: { years: number | null; months: number | null; days: number | null };
  name: string;
  clinic: string | null;
  drugAllergy: string | null;
  /** สิทธิที่ใช้ใน visit นี้ */
  pttype: string | null;
  pttypeName: string | null;
  pcode: string | null;
  /** สิทธิปัจจุบันของผู้ป่วย (มีค่าเฉพาะเมื่อต่างจากสิทธิของ visit) */
  currentPttype: { code: string; name: string | null } | null;
  spclty: string | null;
  doctor: string | null;
  countInYear: number;
  pdx: string | null;
  /** pdx + dx0–dx5 ไม่ซ้ำ */
  diagnoses: string[];
  /** เฉพาะรหัสไวรัสตับอักเสบ */
  hepatitisCodes: string[];
  procedures: string[];
  money: { income: number; paid: number; claim: number; drug: number };
}

/** ตัดค่าว่างและรหัสซ้ำ (คงลำดับเดิม) */
const uniqueCodes = (values: (string | null)[]): string[] => [
  ...new Set(values.map(nonEmpty).filter((c): c is string => c !== null))
];

const num = (v: number | null | undefined): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** แปลงข้อมูลครั้งเดียวตอนโหลด ไม่ต้องคำนวณใหม่ทุกครั้งที่ render */
function toVisit(a: ApiVisit): Visit {
  const p = a.patient;
  const diagnoses = uniqueCodes([
    a.pdx,
    a.dx0,
    a.dx1,
    a.dx2,
    a.dx3,
    a.dx4,
    a.dx5
  ]);
  const currentCode = nonEmpty(p?.pttype);

  return {
    vn: a.vn,
    hn: a.hn ?? p?.hn ?? "",
    cid: a.cid,
    vstdate: a.vstdate,
    sex: normalizeSex(a.sex),
    age: { years: a.age_y, months: a.age_m, days: a.age_d },
    name: p
      ? `${p.pname ?? ""}${p.fname ?? ""} ${p.lname ?? ""}`.trim() || "—"
      : "—",
    clinic: nonEmpty(p?.clinic),
    drugAllergy: nonEmpty(p?.drugallergy),
    pttype: nonEmpty(a.pttype),
    pttypeName: nonEmpty(a.pttype_name),
    pcode: nonEmpty(a.pcode),
    currentPttype:
      currentCode && currentCode !== nonEmpty(a.pttype)
        ? { code: currentCode, name: nonEmpty(p?.pttype_name) }
        : null,
    spclty: nonEmpty(a.spclty),
    doctor: nonEmpty(a.dx_doctor),
    countInYear: num(a.count_in_year),
    pdx: nonEmpty(a.pdx),
    diagnoses,
    hepatitisCodes: diagnoses.filter(isHepatitis),
    procedures: uniqueCodes([a.op0, a.op1, a.op2, a.op3, a.op4, a.op5]),
    money: {
      income: num(a.income),
      paid: num(a.paid_money),
      claim: num(a.uc_money),
      drug: num(a.inc_drug)
    }
  };
}

const ageYearsText = (v: Visit): string =>
  v.age.years == null ? "—" : `${v.age.years} ปี`;

function ageFullText(v: Visit): string {
  const { years, months, days } = v.age;
  return years == null
    ? "—"
    : `${years} ปี ${months ?? 0} เดือน ${days ?? 0} วัน`;
}

/* =====================================================================
 * ตัวกรอง
 * ===================================================================== */

const searchQuery = ref<string | null>("");
const selectedIcd = ref<HepatitisPrefix | null>(null);
/** เริ่มต้นแสดงทุกปีงบ */
const financialYear = ref<number>(ALL_FY);

const fyLabel = computed(() =>
  financialYear.value === ALL_FY
    ? "ทุกปีงบประมาณ"
    : `ปีงบประมาณ ${toBuddhistYear(financialYear.value)}`
);

const hasFilters = computed(
  () => !!searchQuery.value?.trim() || !!selectedIcd.value
);

const emptyText = computed(() => {
  if (hasFilters.value) return "ไม่พบรายการที่ตรงกับเงื่อนไข";
  return financialYear.value === ALL_FY
    ? "ยังไม่มีข้อมูลผู้ป่วยไวรัสตับอักเสบ"
    : `ยังไม่มีข้อมูลผู้ป่วยไวรัสตับอักเสบใน${fyLabel.value}`;
});

function toggleIcd(code: HepatitisPrefix): void {
  selectedIcd.value = selectedIcd.value === code ? null : code;
}

/* =====================================================================
 * ตาราง (แบ่งหน้าฝั่ง server)
 * ===================================================================== */

const columns: QTableColumn<Visit>[] = [
  { name: "no", label: "#", field: "vn", align: "left" },
  {
    name: "vstdate",
    label: "วันที่รับบริการ",
    field: "vstdate",
    align: "left"
  },
  { name: "vn", label: "VN", field: "vn", align: "left" },
  { name: "patient", label: "ผู้ป่วย", field: "hn", align: "left" },
  { name: "age", label: "อายุ", field: r => r.age.years, align: "left" },
  { name: "sex", label: "เพศ", field: "sex", align: "left" },
  {
    name: "hepatitis",
    label: "รหัสไวรัสตับอักเสบ",
    field: "hepatitisCodes",
    align: "left"
  },
  { name: "pdx", label: "PDx", field: "pdx", align: "left" },
  { name: "pttype", label: "สิทธิ", field: "pttypeName", align: "left" },
  {
    name: "income",
    label: "ค่าใช้จ่าย (บาท)",
    field: r => r.money.income,
    align: "right"
  }
];

const rows = shallowRef<Visit[]>([]);
const total = ref(0);
const loading = ref(false);
const pagination = ref({ page: 1, rowsPerPage: 10, rowsNumber: 0 });

/** ยกเลิกคำขอเก่าเมื่อมีคำขอใหม่ (กันผลเก่าทับผลใหม่) */
let controller: AbortController | null = null;

async function reload(): Promise<void> {
  controller?.abort();
  const current = new AbortController();
  controller = current;
  loading.value = true;

  try {
    const { data } = await api.get<ApiVisitResponse>("/visit", {
      signal: current.signal,
      params: {
        page: pagination.value.page,
        limit: pagination.value.rowsPerPage,
        search: searchQuery.value?.trim() || undefined,
        financialYear:
          financialYear.value === ALL_FY ? undefined : financialYear.value,
        icd: selectedIcd.value ?? undefined
      }
    });
    if (current.signal.aborted) return;

    const result = data?.vnstat;
    if (!result || !Array.isArray(result.data))
      throw new Error("API /visit ตอบกลับข้อมูลไม่ถูกต้อง");

    rows.value = result.data.map(toVisit);
    total.value = Number(result.total) || 0;
    pagination.value = {
      page: Number(result.page) || pagination.value.page,
      rowsPerPage: Number(result.limit) || pagination.value.rowsPerPage,
      rowsNumber: total.value
    };
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    console.error("โหลดข้อมูลไวรัสตับอักเสบไม่สำเร็จ", err);
    $q.notify({
      type: "negative",
      message: errorMessage(err, "โหลดข้อมูลไวรัสตับอักเสบไม่สำเร็จ")
    });
    rows.value = [];
    total.value = 0;
    pagination.value.rowsNumber = 0;
  } finally {
    if (controller === current) {
      loading.value = false;
      controller = null;
    }
  }
}

function onRequest(props: {
  pagination: { page: number; rowsPerPage: number };
}): void {
  pagination.value.page = props.pagination.page;
  pagination.value.rowsPerPage = props.pagination.rowsPerPage;
  void reload();
}

/** ลำดับต่อเนื่องข้ามหน้า (pageIndex เริ่ม 0) */
function rowNumber(pageIndex: number): number {
  return (
    (pagination.value.page - 1) * pagination.value.rowsPerPage + pageIndex + 1
  );
}

/** เปลี่ยนตัวกรอง → กลับหน้า 1 */
watch([searchQuery, selectedIcd, financialYear], () => {
  pagination.value.page = 1;
  void reload();
});

onMounted(() => void reload());
onBeforeUnmount(() => controller?.abort());

/* =====================================================================
 * Dialog รายละเอียด
 * ===================================================================== */

const viewOpen = ref(false);
const viewing = shallowRef<Visit | null>(null);

function openView(row: Visit): void {
  viewing.value = row;
  viewOpen.value = true;
}

const moneyItems = computed(() => {
  const m = viewing.value?.money;
  if (!m) return [];
  return [
    { label: "ค่าใช้จ่ายรวม", value: m.income, className: "hp-text-accent" },
    { label: "ผู้ป่วยชำระ", value: m.paid, className: "hp-text-warning" },
    { label: "เบิกตามสิทธิ", value: m.claim, className: "hp-text-info" },
    { label: "ค่ายา", value: m.drug, className: "" }
  ];
});
</script>

<!--
  สไตล์ไม่ใช้ scoped เพราะ q-dialog ถูก teleport ไปที่ body และต้องแต่ง element ภายในของ q-table
  ทุกคลาสขึ้นต้นด้วย hp- จึงไม่ชนกับหน้าอื่น
-->
<style>
.hp-page,
.hp-dialog {
  --hp-bg: #f4f6f9;
  --hp-surface: #fff;
  --hp-surface-alt: #f8fafc;
  --hp-border: #e4e8ee;
  --hp-divider: #eef1f5;
  --hp-text: #111827;
  --hp-text-body: #334155;
  --hp-text-strong: #475569;
  --hp-text-subtle: #64748b;
  --hp-text-muted: #7c8798;
  --hp-text-faint: #9aa4b2;
  --hp-danger: #c62828;
  --hp-success: #15803d;
  --hp-success-bg: #e8f7ee;
  --hp-warning: #b45309;
  --hp-info: #0369a1;
  --hp-info-bg: #e3f2fd;
  --hp-neutral-bg: #f1f5f9;
  --hp-accent: #c2410c;
  --hp-accent-strong: #9a3412;
  --hp-accent-soft: #ffedd5;
  --hp-accent-faint: #fff7ed;
  --hp-accent-border: #fdba74;
  --hp-radius: 14px;
  --hp-radius-sm: 10px;
  --hp-shadow-sm:
    0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.05);
  --hp-shadow-md:
    0 4px 12px rgba(15, 23, 42, 0.06), 0 1px 3px rgba(15, 23, 42, 0.05);
  --hp-font:
    "IBM Plex Sans Thai", "Sarabun", "Noto Sans Thai", system-ui, sans-serif;
  --hp-mono: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;

  font-family: var(--hp-font);
  color: var(--hp-text-body);
}

/* ===================== Layout ===================== */
.hp-page {
  min-height: 100%;
  padding: 24px 20px 48px;
  background:
    radial-gradient(
      1200px 320px at 0% -120px,
      var(--hp-accent-faint),
      transparent 70%
    ),
    var(--hp-bg);
}

.hp-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1360px;
  margin: 0 auto;
}

/* ----- Header ----- */
.hp-header {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  padding: 20px 22px;
  overflow: hidden;
  background: linear-gradient(
    120deg,
    var(--hp-accent-faint) 0%,
    var(--hp-surface) 55%
  );
  border: 1px solid var(--hp-border);
  border-radius: var(--hp-radius);
  box-shadow: var(--hp-shadow-sm);
}

.hp-header::after {
  content: "";
  position: absolute;
  top: -60px;
  right: -40px;
  width: 200px;
  height: 200px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    var(--hp-accent-soft) 0%,
    transparent 70%
  );
  opacity: 0.7;
  pointer-events: none;
}

.hp-header__icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: linear-gradient(
    135deg,
    var(--hp-accent),
    var(--hp-accent-strong)
  );
  color: #fff;
  box-shadow: 0 6px 16px rgba(194, 65, 12, 0.3);
}

.hp-header__text {
  min-width: 0;
}

.hp-header__eyebrow {
  margin: 0 0 2px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--hp-accent);
}

.hp-header__title {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: normal;
  color: var(--hp-text);
}

.hp-header__sub {
  margin: 4px 0 0;
  max-width: 70ch;
  font-size: 0.82rem;
  line-height: 1.5;
  color: var(--hp-text-subtle);
}

.hp-header__side {
  position: relative;
  z-index: 1;
}

.hp-header__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--hp-surface);
  border: 1px solid var(--hp-accent-soft);
  color: var(--hp-accent-strong);
  font-size: 0.78rem;
  font-weight: 600;
  white-space: nowrap;
}

/* ----- ตัวกรองชนิด ----- */
.hp-types {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.hp-types__card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 12px 14px;
  background: var(--hp-surface);
  border: 1px solid var(--hp-border);
  border-radius: var(--hp-radius);
  box-shadow: var(--hp-shadow-sm);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s,
    background 0.15s;
}

.hp-types__card:hover {
  border-color: var(--hp-accent-border);
  box-shadow: var(--hp-shadow-md);
  transform: translateY(-1px);
}

.hp-types__card:focus-visible {
  outline: 2px solid var(--hp-accent);
  outline-offset: 2px;
}

.hp-types__card--active {
  background: var(--hp-accent-faint);
  border-color: var(--hp-accent);
  box-shadow: 0 0 0 3px var(--hp-accent-soft);
}

.hp-types__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.hp-types__code {
  padding: 1px 8px;
  border-radius: 6px;
  background: var(--hp-accent-soft);
  color: var(--hp-accent-strong);
  font-family: var(--hp-mono);
  font-size: 0.82rem;
  font-weight: 700;
}

.hp-types__check {
  color: var(--hp-border);
}

.hp-types__card--active .hp-types__check {
  color: var(--hp-accent);
}

.hp-types__label {
  font-size: 0.78rem;
  font-weight: 500;
  line-height: 1.4;
  color: var(--hp-text-body);
}

/* ----- Card รายการ ----- */
.hp-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 18px 20px;
  background: var(--hp-surface);
  border: 1px solid var(--hp-border);
  border-radius: var(--hp-radius);
  box-shadow: var(--hp-shadow-sm);
}

.hp-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.hp-card__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--hp-text);
}

.hp-card__count {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--hp-neutral-bg);
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--hp-text-subtle);
}

.hp-filter-chip {
  margin: 0;
  background: var(--hp-accent-soft) !important;
  color: var(--hp-accent-strong) !important;
  font-size: 0.74rem;
  font-weight: 600;
}

.hp-filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.hp-search {
  flex: 1 1 320px;
  min-width: 0;
  max-width: 560px;
}

.hp-fy {
  flex: 0 0 200px;
}

.hp-fy__value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  white-space: nowrap;
}

.hp-fy__badge {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--hp-accent-faint, #fff7ed);
  color: var(--hp-accent, #c2410c);
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.5;
}

/* ----- Table ----- */
.hp-table.q-table__card {
  border: 1px solid var(--hp-divider);
  border-radius: var(--hp-radius-sm);
  overflow: hidden;
}

.hp-table thead tr {
  background: var(--hp-surface-alt);
}

.hp-table thead th {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--hp-text-subtle);
  white-space: nowrap;
  border-bottom: 1px solid var(--hp-border);
}

.hp-table tbody td {
  font-size: 0.84rem;
  color: var(--hp-text-body);
  border-color: var(--hp-divider);
  vertical-align: middle;
}

.hp-table .q-table__bottom {
  border-top: 1px solid var(--hp-divider);
  font-size: 0.78rem;
  color: var(--hp-text-subtle);
}

.hp-table.q-table--grid {
  border: 0;
}

.hp-table.q-table--grid .q-table__grid-content {
  gap: 10px;
}

.hp-table.q-table--grid .q-table__bottom {
  border-top: 0;
  padding: 8px 0 0;
}

.hp-table .text-primary {
  color: var(--hp-accent) !important;
}

.hp-row {
  cursor: pointer;
  transition: background 0.12s;
}

.hp-row td:first-child {
  box-shadow: inset 3px 0 0 transparent;
  transition: box-shadow 0.12s;
}

.hp-row:hover {
  background: var(--hp-accent-faint);
}

.hp-row:hover td:first-child {
  box-shadow: inset 3px 0 0 var(--hp-accent);
}

.hp-row:focus-visible {
  outline: 2px solid var(--hp-accent);
  outline-offset: -2px;
}

.hp-td-no {
  width: 56px;
  color: var(--hp-text-faint);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.hp-pttype {
  max-width: 220px;
}

.hp-pttype__name {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hp-income {
  font-weight: 600;
  color: var(--hp-text);
}

/* ----- Empty ----- */
.hp-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 44px 16px;
  text-align: center;
}

.hp-empty__icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--hp-accent-faint);
  color: var(--hp-accent);
}

.hp-empty__title {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--hp-text-strong);
}

.hp-empty__hint {
  font-size: 0.78rem;
  color: var(--hp-text-muted);
}

/* ----- Mobile card ----- */
.hp-mcard {
  position: relative;
  width: 100%;
  padding: 14px;
  background: var(--hp-surface);
  border: 1px solid var(--hp-border);
  border-radius: var(--hp-radius);
  box-shadow: var(--hp-shadow-sm);
  cursor: pointer;
  transition:
    transform 0.15s,
    box-shadow 0.15s;
}

.hp-mcard::before {
  content: "";
  position: absolute;
  inset: 12px auto 12px 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--hp-accent);
}

.hp-mcard:active {
  transform: scale(0.995);
  box-shadow: var(--hp-shadow-md);
}

.hp-mcard:focus-visible {
  outline: 2px solid var(--hp-accent);
  outline-offset: 2px;
}

.hp-mcard__no {
  position: absolute;
  top: 12px;
  right: 14px;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--hp-text-faint);
}

.hp-mcard__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-right: 36px;
}

.hp-mcard__codes {
  margin-top: 10px;
}

.hp-mcard__pdx {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--hp-text-muted);
}

.hp-mcard__meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
  margin: 12px 0 0;
  padding: 10px 12px;
  background: var(--hp-surface-alt);
  border-radius: var(--hp-radius-sm);
}

.hp-mcard__meta dt {
  font-size: 0.68rem;
  color: var(--hp-text-muted);
}

.hp-mcard__meta dd {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--hp-text);
}

.hp-mcard__meta-full {
  grid-column: 1 / -1;
  min-width: 0;
}

.hp-mcard__foot {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 10px;
}

.hp-mcard__money {
  font-size: 1rem;
  font-weight: 700;
  color: var(--hp-text);
}

/* ===================== Primitives ===================== */
.hp-mono {
  font-family: var(--hp-mono);
  font-size: 0.8rem;
}

.hp-muted {
  color: var(--hp-text-faint);
}

.hp-num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.hp-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hp-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.hp-name {
  font-weight: 600;
  color: var(--hp-text);
}

.hp-sub {
  font-size: 0.74rem;
  color: var(--hp-text-muted);
}

.hp-label {
  font-size: 0.72rem;
  color: var(--hp-text-muted);
}

.hp-value {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--hp-text);
  word-break: break-word;
}

.hp-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.hp-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--hp-neutral-bg);
  font-size: 0.76rem;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
}

.hp-chip--code {
  font-family: var(--hp-mono);
  letter-spacing: 0.02em;
}

.hp-chip--accent {
  background: var(--hp-accent-soft);
  color: var(--hp-accent-strong);
}

.hp-chip--info {
  background: #eef4ff;
  color: #1e4fb8;
}

.hp-chip--success {
  background: var(--hp-success-bg);
  color: var(--hp-success);
}

.hp-sex {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.6;
}

.hp-sex--1 {
  background: var(--hp-info-bg);
  color: var(--hp-info);
}

.hp-sex--2 {
  background: #fce7f3;
  color: #be185d;
}

.hp-text-danger {
  color: var(--hp-danger) !important;
}

.hp-text-accent {
  color: var(--hp-accent);
}

.hp-text-warning {
  color: var(--hp-warning);
}

.hp-text-info {
  color: var(--hp-info);
}

/* ===================== Dialog ===================== */
.q-dialog__inner--minimized > .hp-dialog {
  max-width: 760px;
}

.hp-dialog {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 760px;
  border-radius: 18px !important;
}

.hp-dialog__header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--hp-divider);
}

.hp-dialog__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--hp-accent-soft);
  color: var(--hp-accent);
}

.hp-dialog__heading {
  flex: 1 1 auto;
  min-width: 0;
}

.hp-dialog__title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--hp-text);
}

.hp-dialog__sub {
  margin-top: 2px;
  font-size: 0.78rem;
  color: var(--hp-text-muted);
}

.hp-dialog__body {
  display: grid;
  flex: 1 1 auto;
  grid-auto-rows: max-content;
  gap: 14px;
  max-height: 72vh;
  padding: 18px 20px;
  overflow-y: auto;
}

.hp-dialog__actions {
  padding: 12px 16px;
  border-top: 1px solid var(--hp-divider);
  background: var(--hp-surface-alt);
}

.hp-section {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0 0;
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--hp-text);
}

.hp-section .q-icon {
  color: var(--hp-accent);
}

.hp-section::after {
  content: "";
  flex: 1 1 auto;
  height: 1px;
  background: var(--hp-divider);
}

.hp-section:first-child {
  margin-top: 0;
}

.hp-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 20px;
}

.hp-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 4px 0;
}

.hp-field--full {
  grid-column: 1 / -1;
}

.hp-dxlist {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.hp-dxlist__item {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  background: var(--hp-accent-faint);
  border: 1px solid var(--hp-accent-soft);
  border-radius: 8px;
}

.hp-money {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.hp-money__box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--hp-border);
  border-radius: var(--hp-radius-sm);
  background: var(--hp-surface-alt);
}

.hp-money__value {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--hp-text);
  font-variant-numeric: tabular-nums;
}

/* ===================== Responsive ===================== */
@media (max-width: 1023px) {
  .hp-types {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .hp-page {
    padding: 14px 12px 32px;
  }

  .hp-header {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 12px;
    padding: 16px;
  }

  .hp-header__icon {
    width: 44px;
    height: 44px;
    border-radius: 12px;
  }

  .hp-header__title {
    font-size: 1.08rem;
  }

  .hp-header__side {
    grid-column: 1 / -1;
  }

  /* ตัวกรองชนิด: เลื่อนแนวนอน ประหยัดพื้นที่ */
  .hp-types {
    display: flex;
    gap: 8px;
    margin: 0 -12px;
    padding: 2px 12px 6px;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }

  .hp-types::-webkit-scrollbar {
    display: none;
  }

  .hp-types__card {
    flex: 0 0 168px;
    padding: 10px 12px;
    scroll-snap-align: start;
  }

  .hp-types__card:hover {
    transform: none;
  }

  .hp-card {
    padding: 14px;
    border-radius: 12px;
  }

  .hp-search,
  .hp-fy {
    flex: 1 1 100%;
    max-width: none;
  }

  .hp-search input {
    font-size: 16px; /* กัน iOS zoom ตอนโฟกัส */
  }

  .hp-grid {
    grid-template-columns: 1fr;
  }

  .hp-dialog {
    max-width: none;
  }

  .q-dialog__inner--maximized > .hp-dialog {
    border-radius: 0 !important;
  }

  .hp-dialog__body {
    max-height: none;
    padding: 16px;
  }

  .hp-dialog__actions {
    padding-bottom: calc(12px + env(safe-area-inset-bottom));
  }

  .hp-dxlist__item {
    grid-template-columns: auto 1fr;
  }

  .hp-money {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .hp-types__card,
  .hp-row,
  .hp-mcard {
    transition: none;
  }
}
</style>

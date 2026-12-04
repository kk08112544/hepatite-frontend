<template>
  <q-page class="ct-page">
    <div class="ct-container">
      <!-- ===== Header ===== -->
      <div class="ct-header-card">
        <div class="ct-header-icon">
          <q-icon name="contact_phone" size="22px" />
        </div>
        <div class="ct-header-text">
          <div class="ct-header-title">
            รายชื่อติดตามผู้ป่วยผลบวก
            <span class="ct-header-title-en">(Positive Contacts)</span>
          </div>
          <div class="ct-header-sub">
            ผู้ป่วยที่ผลตรวจครั้งล่าสุดของ HBs-Ag, Anti-HCV หรือ HCV viral load
            เป็นบวก พร้อมข้อมูลติดต่อ
          </div>
        </div>
      </div>

      <!-- ===== Summary by lab item ===== -->
      <div class="ct-type-row">
        <button
          v-for="opt in labItemOptions"
          :key="opt.value"
          type="button"
          class="ct-type-card"
          :class="{ 'ct-type-card--active': labItemCode === opt.value }"
          @click="toggleItem(opt.value)"
        >
          <span class="ct-type-code">รหัส {{ opt.value }}</span>
          <span class="ct-type-label">{{ opt.label }}</span>
        </button>
      </div>

      <!-- ===== List card ===== -->
      <div class="ct-card">
        <div class="ct-card-header">
          <div class="ct-card-title">
            รายชื่อผู้ป่วย
            <span class="ct-card-count"
              >{{ total.toLocaleString() }} รายการ</span
            >
            <q-chip
              v-if="labItemCode"
              dense
              removable
              class="ct-filter-chip"
              @remove="labItemCode = null"
            >
              {{ itemLabel(labItemCode) }}
            </q-chip>
          </div>
          <q-btn
            flat
            dense
            round
            icon="refresh"
            :loading="loading"
            class="ct-refresh-btn"
            @click="fetchContacts"
          >
            <q-tooltip>โหลดใหม่</q-tooltip>
          </q-btn>
        </div>

        <div class="ct-filter-row">
          <q-input
            v-model="searchQuery"
            dense
            outlined
            clearable
            debounce="400"
            placeholder="ค้นหา HN, เลขบัตร, ชื่อ-สกุล, เบอร์โทร..."
            class="ct-search-input"
          >
            <template #prepend>
              <q-icon name="search" size="18px" class="ct-muted" />
            </template>
          </q-input>

          <!-- ช่วงวันที่สั่งตรวจ -->
          <q-input
            :model-value="dateRangeText"
            dense
            outlined
            readonly
            label="วันที่สั่งตรวจ"
            class="ct-date-input"
          >
            <template #prepend>
              <q-icon
                name="event"
                size="18px"
                class="ct-muted cursor-pointer"
              />
            </template>
            <template #append>
              <q-icon
                v-if="dateRange"
                name="close"
                size="18px"
                class="cursor-pointer"
                @click.stop="dateRange = null"
              />
            </template>

            <q-popup-proxy
              cover
              transition-show="scale"
              transition-hide="scale"
            >
              <q-date
                v-model="dateRange"
                range
                mask="YYYY-MM-DD"
                :locale="thaiLocale"
                today-btn
                minimal
              >
                <div class="ct-date-presets">
                  <q-btn
                    v-for="p in datePresets"
                    :key="p.label"
                    flat
                    dense
                    no-caps
                    size="sm"
                    color="primary"
                    :label="p.label"
                    @click="applyPreset(p.days)"
                  />
                </div>
                <div class="row items-center justify-end q-gutter-sm q-mt-xs">
                  <q-btn
                    v-close-popup
                    flat
                    no-caps
                    label="ล้าง"
                    color="grey-7"
                    @click="dateRange = null"
                  />
                  <q-btn
                    v-close-popup
                    flat
                    no-caps
                    label="ตกลง"
                    color="primary"
                  />
                </div>
              </q-date>
            </q-popup-proxy>
          </q-input>
        </div>

        <q-table
          flat
          :rows="rows"
          :columns="columns"
          :row-key="rowKey"
          :pagination="pagination"
          @update:pagination="onPaginationUpdate"
          :rows-per-page-options="[10, 20, 50, 100]"
          rows-per-page-label="แถวต่อหน้า:"
          :loading="loading"
          class="ct-table"
          @request="onRequest"
        >
          <template #loading>
            <q-inner-loading showing>
              <q-spinner-dots size="32px" color="primary" />
            </q-inner-loading>
          </template>

          <template #no-data>
            <div class="ct-empty">
              <q-icon
                :name="hasFilters ? 'search_off' : 'inventory_2'"
                size="28px"
                class="ct-muted"
              />
              <div class="ct-empty-title">
                {{
                  hasFilters
                    ? "ไม่พบรายการที่ตรงกับเงื่อนไข"
                    : "ไม่มีผู้ป่วยที่ผลล่าสุดเป็นบวก"
                }}
              </div>
            </div>
          </template>

          <template #body="props">
            <q-tr :props="props" class="ct-row" @click="openView(props.row)">
              <q-td key="no" :props="props" class="ct-td-no">
                {{ props.rowIndex + 1 }}
              </q-td>

              <q-td key="order_date" :props="props" class="ct-nowrap">
                {{ formatDate(props.row.order_date) }}
              </q-td>

              <q-td key="patient" :props="props">
                <div class="ct-stack">
                  <span class="ct-strong">{{ fullName(props.row) }}</span>
                  <span class="ct-sub">
                    HN <span class="ct-mono">{{ props.row.hn }}</span>
                    <template v-if="ageText(props.row.birthday)">
                      · {{ ageText(props.row.birthday) }}</template
                    >
                    <template v-if="sexLabel(props.row.sex)">
                      · {{ sexLabel(props.row.sex) }}</template
                    >
                  </span>
                </div>
              </q-td>

              <q-td key="lab" :props="props">
                <div class="ct-stack">
                  <span class="ct-strong">
                    {{
                      props.row.lab_items_name_ref ||
                      itemLabel(props.row.lab_items_code)
                    }}
                  </span>
                  <span class="ct-result-pos">
                    <q-icon name="warning" size="13px" />
                    {{ props.row.lab_order_result }}
                  </span>
                </div>
              </q-td>

              <q-td key="phone" :props="props">
                <div class="ct-phones">
                  <a
                    v-for="tel in patientPhones(props.row)"
                    :key="tel"
                    :href="`tel:${digits(tel)}`"
                    class="ct-phone"
                    @click.stop
                  >
                    <q-icon name="call" size="13px" />
                    {{ formatPhone(tel) }}
                  </a>
                  <span v-if="!patientPhones(props.row).length" class="ct-muted"
                    >ไม่มีเบอร์</span
                  >
                </div>
              </q-td>

              <q-td key="inform" :props="props">
                <div v-if="props.row.informname" class="ct-stack">
                  <span>
                    {{ props.row.informname }}
                    <span v-if="props.row.informrelation" class="ct-sub"
                      >({{ props.row.informrelation }})</span
                    >
                  </span>
                  <a
                    v-if="props.row.informtel"
                    :href="`tel:${digits(props.row.informtel)}`"
                    class="ct-phone ct-phone--soft"
                    @click.stop
                  >
                    <q-icon name="call" size="13px" />
                    {{ formatPhone(props.row.informtel) }}
                  </a>
                </div>
                <span v-else class="ct-muted">—</span>
              </q-td>
            </q-tr>
          </template>
        </q-table>
      </div>
    </div>

    <!-- ===== View dialog ===== -->
    <q-dialog v-model="viewOpen">
      <q-card v-if="viewing" class="ct-dialog">
        <q-card-section class="ct-dialog-header">
          <div>
            <div class="ct-dialog-title">{{ fullName(viewing) }}</div>
            <div class="ct-dialog-sub">
              HN {{ viewing.hn }} · VN {{ viewing.vn || "—" }}
            </div>
          </div>
          <q-btn flat round dense icon="close" v-close-popup />
        </q-card-section>

        <q-card-section class="ct-dialog-body">
          <!-- ผลตรวจ -->
          <div class="ct-hero">
            <q-icon name="warning" size="28px" />
            <div>
              <div class="ct-hero-value">
                {{
                  viewing.lab_items_name_ref ||
                  itemLabel(viewing.lab_items_code)
                }}:
                {{ viewing.lab_order_result }}
              </div>
              <div class="ct-hero-label">
                เลขที่สั่งตรวจ {{ viewing.lab_order_number }} · สั่งตรวจ
                {{ formatDate(viewing.order_date) }} · รายงานผล
                {{ formatDate(viewing.report_date) }}
              </div>
            </div>
          </div>

          <!-- ผู้ป่วย -->
          <div class="ct-section-title">
            <q-icon name="person" size="16px" /> ข้อมูลผู้ป่วย
          </div>
          <div class="ct-grid">
            <div class="ct-field">
              <span class="ct-label">เลขบัตรประชาชน</span>
              <span class="ct-value ct-mono">{{ maskCid(viewing.cid) }}</span>
            </div>
            <div class="ct-field">
              <span class="ct-label">เพศ / อายุ</span>
              <span class="ct-value">
                {{ sexLabel(viewing.sex) || "—" }}
                <template v-if="ageText(viewing.birthday)">
                  · {{ ageText(viewing.birthday) }}</template
                >
              </span>
            </div>
            <div class="ct-field ct-field--full">
              <span class="ct-label">ที่อยู่</span>
              <span class="ct-value">{{ addressText(viewing) }}</span>
            </div>
          </div>

          <!-- ติดต่อผู้ป่วย -->
          <div class="ct-section-title">
            <q-icon name="call" size="16px" /> เบอร์ติดต่อผู้ป่วย
          </div>
          <div class="ct-contact-list">
            <div
              v-for="item in phoneItems(viewing)"
              :key="item.label"
              class="ct-contact-item"
            >
              <div class="ct-stack">
                <span class="ct-label">{{ item.label }}</span>
                <span class="ct-value ct-mono">{{
                  formatPhone(item.tel)
                }}</span>
              </div>
              <div class="ct-contact-actions">
                <q-btn
                  flat
                  dense
                  round
                  icon="content_copy"
                  size="sm"
                  @click="copyText(item.tel)"
                >
                  <q-tooltip>คัดลอก</q-tooltip>
                </q-btn>
                <q-btn
                  unelevated
                  dense
                  no-caps
                  color="positive"
                  icon="call"
                  label="โทร"
                  size="sm"
                  :href="`tel:${digits(item.tel)}`"
                />
              </div>
            </div>
            <div v-if="!phoneItems(viewing).length" class="ct-muted">
              ไม่มีเบอร์โทรในระบบ
            </div>
          </div>

          <!-- ผู้ติดต่อฉุกเฉิน -->
          <div class="ct-section-title">
            <q-icon name="family_restroom" size="16px" /> ผู้ติดต่อฉุกเฉิน
          </div>
          <div v-if="viewing.informname" class="ct-grid">
            <div class="ct-field">
              <span class="ct-label">ชื่อ</span>
              <span class="ct-value">{{ viewing.informname }}</span>
            </div>
            <div class="ct-field">
              <span class="ct-label">ความสัมพันธ์</span>
              <span class="ct-value">{{ viewing.informrelation || "—" }}</span>
            </div>
            <div class="ct-field ct-field--full">
              <span class="ct-label">ที่อยู่</span>
              <span class="ct-value">{{ viewing.informaddr || "—" }}</span>
            </div>
            <div
              v-if="viewing.informtel"
              class="ct-contact-item ct-field--full"
            >
              <div class="ct-stack">
                <span class="ct-label">เบอร์โทร</span>
                <span class="ct-value ct-mono">{{
                  formatPhone(viewing.informtel)
                }}</span>
              </div>
              <div class="ct-contact-actions">
                <q-btn
                  flat
                  dense
                  round
                  icon="content_copy"
                  size="sm"
                  @click="copyText(viewing.informtel)"
                >
                  <q-tooltip>คัดลอก</q-tooltip>
                </q-btn>
                <q-btn
                  unelevated
                  dense
                  no-caps
                  color="positive"
                  icon="call"
                  label="โทร"
                  size="sm"
                  :href="`tel:${digits(viewing.informtel)}`"
                />
              </div>
            </div>
          </div>
          <div v-else class="ct-muted">ไม่มีข้อมูลผู้ติดต่อฉุกเฉิน</div>
        </q-card-section>

        <q-card-actions align="right" class="ct-dialog-actions">
          <q-btn flat no-caps label="ปิด" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { copyToClipboard, useQuasar, type QTableProps } from "quasar";
import type { AxiosError } from "axios";
import { api } from "../boot/axios";

/* ===================== รายการแล็บ ===================== */

const labItemOptions = [
  { label: "HBs-Ag (ICT)", value: 228 },
  { label: "Anti-HCV (ICT)", value: 230 },
  { label: "HCV viral load", value: 897 }
];

function itemLabel(code: number): string {
  return labItemOptions.find(o => o.value === code)?.label ?? `รหัส ${code}`;
}

/* ===================== Types (ตรงกับ GET /contact) ===================== */

interface ContactRow {
  lab_order_number: number;
  lab_items_code: number;
  lab_items_name_ref: string | null;
  lab_order_result: string | null;
  order_date: string | null;
  report_date: string | null;
  vn: string | null;
  hn: string;
  pname: string | null;
  fname: string | null;
  lname: string | null;
  cid: string | null;
  sex: string | null;
  birthday: string | null;
  mobile_phone_number: string | null;
  hometel: string | null;
  worktel: string | null;
  addrpart: string | null;
  moopart: string | null;
  road: string | null;
  tmbpart: string | null;
  amppart: string | null;
  chwpart: string | null;
  po_code: string | null;
  informname: string | null;
  informrelation: string | null;
  informtel: string | null;
  informaddr: string | null;
}

interface ContactResponse {
  contact: {
    data: ContactRow[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/* ===================== State ===================== */

const $q = useQuasar();

const rows = ref<ContactRow[]>([]);
const total = ref(0);
const loading = ref(false);

const searchQuery = ref<string | null>("");
const labItemCode = ref<number | null>(null);

type DateRange = string | { from: string; to: string } | null;
const dateRange = ref<DateRange>(null);

const dateFrom = computed(() =>
  !dateRange.value
    ? undefined
    : typeof dateRange.value === "string"
      ? dateRange.value
      : dateRange.value.from
);
const dateTo = computed(() =>
  !dateRange.value
    ? undefined
    : typeof dateRange.value === "string"
      ? dateRange.value
      : dateRange.value.to
);

const dateRangeText = computed(() => {
  if (!dateFrom.value) return "";
  if (dateFrom.value === dateTo.value) return formatDate(dateFrom.value);
  return `${formatDate(dateFrom.value)} – ${formatDate(dateTo.value ?? null)}`;
});

const hasFilters = computed(
  () =>
    !!searchQuery.value?.trim() ||
    labItemCode.value !== null ||
    !!dateRange.value
);

const pagination = ref({
  page: 1,
  rowsPerPage: 10,
  rowsNumber: 0
});

function onPaginationUpdate(p: { page?: number; rowsPerPage?: number }): void {
  pagination.value = {
    ...pagination.value,
    page: p.page ?? pagination.value.page,
    rowsPerPage: p.rowsPerPage ?? pagination.value.rowsPerPage
  };
}

// 1 คนอาจผลบวกได้หลายรายการแล็บ -> ใช้ hn + รหัสแล็บเป็น key
const rowKey = (row: ContactRow) => `${row.hn}-${row.lab_items_code}`;

const columns: QTableProps["columns"] = [
  { name: "no", label: "ลำดับ", field: "hn", align: "left" },
  {
    name: "order_date",
    label: "วันที่สั่งตรวจ",
    field: "order_date",
    align: "left"
  },
  { name: "patient", label: "ผู้ป่วย", field: "hn", align: "left" },
  {
    name: "lab",
    label: "ผลตรวจล่าสุด",
    field: "lab_order_result",
    align: "left"
  },
  { name: "phone", label: "เบอร์ผู้ป่วย", field: "hometel", align: "left" },
  {
    name: "inform",
    label: "ผู้ติดต่อฉุกเฉิน",
    field: "informname",
    align: "left"
  }
];

function toggleItem(code: number): void {
  labItemCode.value = labItemCode.value === code ? null : code;
}

/* ===================== Date picker ===================== */

const datePresets = [
  { label: "7 วัน", days: 6 },
  { label: "30 วัน", days: 29 },
  { label: "90 วัน", days: 89 },
  { label: "1 ปี", days: 364 }
];

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function applyPreset(days: number): void {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - days);
  dateRange.value = { from: toYmd(from), to: toYmd(to) };
}

const thaiLocale = {
  days: ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"],
  daysShort: ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"],
  months: [
    "มกราคม",
    "กุมภาพันธ์",
    "มีนาคม",
    "เมษายน",
    "พฤษภาคม",
    "มิถุนายน",
    "กรกฎาคม",
    "สิงหาคม",
    "กันยายน",
    "ตุลาคม",
    "พฤศจิกายน",
    "ธันวาคม"
  ],
  monthsShort: [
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
  ],
  firstDayOfWeek: 0
};

/* ===================== Data loading ===================== */

async function fetchContacts(): Promise<void> {
  loading.value = true;
  try {
    const { data } = await api.get<ContactResponse>("/contact", {
      params: {
        page: pagination.value.page,
        limit: pagination.value.rowsPerPage,
        search: searchQuery.value?.trim() || undefined,
        lab_items_code: labItemCode.value ?? undefined,
        date_from: dateFrom.value,
        date_to: dateTo.value
      }
    });

    const result = data?.contact;
    if (!result || !Array.isArray(result.data)) {
      console.warn("[contact] response ไม่ถูกต้อง:", data);
      throw new Error("API /contact ตอบกลับข้อมูลไม่ถูกต้อง");
    }

    rows.value = result.data;
    total.value = result.total;
    pagination.value.rowsNumber = result.total;
  } catch (err) {
    console.error("โหลดรายชื่อติดต่อไม่สำเร็จ", err);
    const error = err as AxiosError<{ message?: string | string[] }>;
    const msg = error.response?.data?.message;
    $q.notify({
      type: "negative",
      message: Array.isArray(msg)
        ? msg.join(", ")
        : (msg ??
          (err instanceof Error ? err.message : "โหลดรายชื่อติดต่อไม่สำเร็จ"))
    });
  } finally {
    loading.value = false;
  }
}

function onRequest(props: {
  pagination: { page: number; rowsPerPage: number };
}): void {
  pagination.value.page = props.pagination.page;
  pagination.value.rowsPerPage = props.pagination.rowsPerPage;
  void fetchContacts();
}

watch([searchQuery, labItemCode, dateRange], () => {
  pagination.value.page = 1;
  void fetchContacts();
});

onMounted(() => {
  void fetchContacts();
});

/* ===================== View dialog ===================== */

const viewOpen = ref(false);
const viewing = ref<ContactRow | null>(null);

function openView(row: ContactRow): void {
  viewing.value = row;
  viewOpen.value = true;
}

/* ===================== Phone helpers ===================== */

function digits(tel: string | null): string {
  return (tel ?? "").replace(/[^\d+]/g, "");
}

// 0812345678 -> 081-234-5678, 075270508 -> 075-270-508
function formatPhone(tel: string | null): string {
  const d = digits(tel);
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 9) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return tel ?? "";
}

// เบอร์ผู้ป่วยไม่ซ้ำ (mobile, บ้าน, ที่ทำงาน)
function phoneItems(row: ContactRow): { label: string; tel: string }[] {
  const list = [
    { label: "มือถือ", tel: row.mobile_phone_number },
    { label: "บ้าน", tel: row.hometel },
    { label: "ที่ทำงาน", tel: row.worktel }
  ];
  const seen = new Set<string>();
  return list.filter((i): i is { label: string; tel: string } => {
    const d = digits(i.tel);
    if (d.length < 6 || seen.has(d)) return false;
    seen.add(d);
    return true;
  });
}

function patientPhones(row: ContactRow): string[] {
  return phoneItems(row).map(i => i.tel);
}

async function copyText(text: string | null): Promise<void> {
  if (!text) return;
  try {
    await copyToClipboard(text);
    $q.notify({ type: "positive", message: "คัดลอกแล้ว", timeout: 1200 });
  } catch {
    $q.notify({ type: "negative", message: "คัดลอกไม่สำเร็จ" });
  }
}

/* ===================== Formatting ===================== */

function fullName(row: ContactRow): string {
  const lname = row.lname && row.lname !== "-" ? row.lname : "";
  return `${row.pname ?? ""}${row.fname ?? ""} ${lname}`.trim() || "—";
}

function sexLabel(sex: string | null): string {
  if (sex === "1") return "ชาย";
  if (sex === "2") return "หญิง";
  return "";
}

// อ่านแค่ YYYY-MM-DD ไม่แปลง timezone -> วันไม่เลื่อน
function formatDate(value: string | null): string {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return value;
  return new Date(y, m - 1, d).toLocaleDateString("th-TH", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

function ageText(birthday: string | null): string {
  if (!birthday) return "";
  const [y, m, d] = birthday.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d))
    age--;
  return age >= 0 ? `${age} ปี` : "";
}

function maskCid(cid: string | null): string {
  if (!cid || cid.length !== 13) return cid || "—";
  return `${cid[0]}-${cid.slice(1, 5)}-xxxxx-${cid.slice(10, 12)}-${cid[12]}`;
}

function addressText(row: ContactRow): string {
  const parts = [
    row.addrpart?.trim(),
    row.moopart?.trim() ? `หมู่ ${row.moopart.trim()}` : "",
    row.road?.trim() ? `ถ.${row.road.trim()}` : "",
    row.po_code?.trim() ? `รหัสไปรษณีย์ ${row.po_code.trim()}` : ""
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : "—";
}
</script>

<style scoped>
.ct-page {
  background: #f5f7fa;
  padding: 20px 16px 40px;
}

.ct-container {
  max-width: 1320px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ----- Header ----- */
.ct-header-card {
  background: #fff;
  border: 1px solid #e6e9ee;
  border-radius: 14px;
  padding: 18px 20px;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  align-items: center;
  gap: 16px;
}

.ct-header-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: #fdecec;
  color: #c62828;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ct-header-title {
  font-size: 1rem;
  font-weight: 800;
  color: #1a1f27;
}

.ct-header-title-en {
  font-weight: 600;
  color: #6b7280;
}

.ct-header-sub {
  font-size: 0.8rem;
  color: #8a94a3;
  margin-top: 4px;
}

/* ----- Type cards ----- */
.ct-type-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.ct-type-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  background: #fff;
  border: 1px solid #e6e9ee;
  border-radius: 12px;
  padding: 12px 14px;
  cursor: pointer;
  text-align: left;
  font: inherit;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.ct-type-card:hover {
  border-color: #f2a3a3;
}

.ct-type-card--active {
  background: #fff5f5;
  border-color: #c62828;
}

.ct-type-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.74rem;
  font-weight: 700;
  color: #c62828;
}

.ct-type-label {
  font-size: 0.86rem;
  font-weight: 700;
  color: #1a1f27;
}

.ct-filter-chip {
  background: #fff5f5;
  color: #c62828;
  font-size: 0.74rem;
  font-weight: 600;
}

/* ----- Card ----- */
.ct-card {
  background: #fff;
  border: 1px solid #e6e9ee;
  border-radius: 12px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ct-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ct-card-title {
  font-size: 0.92rem;
  font-weight: 800;
  color: #1a1f27;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.ct-card-count {
  font-size: 0.78rem;
  font-weight: 600;
  color: #8a94a3;
}

.ct-refresh-btn {
  color: #6b7280;
}

/* ----- Filters ----- */
.ct-filter-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.ct-search-input {
  flex: 1 1 320px;
  max-width: 480px;
}

.ct-date-input {
  flex: 0 1 300px;
  min-width: 240px;
}

.ct-date-input :deep(input) {
  cursor: pointer;
}

.ct-date-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  border-top: 1px solid #eef0f3;
  padding-top: 6px;
}

/* ----- Table ----- */
.ct-table :deep(thead tr) {
  background: #eef1f6;
}

.ct-table :deep(thead th) {
  font-size: 0.74rem;
  font-weight: 700;
  color: #4b5563;
  white-space: nowrap;
}

.ct-table :deep(tbody td) {
  font-size: 0.84rem;
  color: #374151;
  border-color: #eef0f3;
  vertical-align: top;
}

.ct-row {
  cursor: pointer;
}

.ct-row:hover {
  background: #f8fafc;
}

.ct-td-no {
  color: #8a94a3;
  font-weight: 600;
  width: 48px;
}

.ct-nowrap {
  white-space: nowrap;
}

.ct-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.8rem;
}

.ct-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ct-strong {
  font-weight: 600;
  color: #1a1f27;
}

.ct-sub {
  font-size: 0.74rem;
  color: #8a94a3;
}

.ct-result-pos {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  width: fit-content;
  font-size: 0.74rem;
  font-weight: 700;
  border-radius: 6px;
  padding: 2px 8px;
  background: #fdecec;
  color: #c62828;
}

.ct-phones {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ct-phone {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  width: fit-content;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.8rem;
  font-weight: 600;
  color: #137a4b;
  background: #e9f7ef;
  border-radius: 6px;
  padding: 2px 8px;
  text-decoration: none;
  white-space: nowrap;
}

.ct-phone:hover {
  background: #d5f0e1;
}

.ct-phone--soft {
  color: #1e4fb8;
  background: #eef4ff;
}

.ct-phone--soft:hover {
  background: #dce8ff;
}

.ct-muted {
  color: #9aa3b2;
}

.ct-empty {
  width: 100%;
  padding: 36px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.ct-empty-title {
  font-size: 0.86rem;
  font-weight: 700;
  color: #4b5563;
}

/* ----- Dialog ----- */
.ct-dialog {
  width: 100%;
  max-width: 620px;
}

.ct-dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  border-bottom: 1px solid #eef0f3;
}

.ct-dialog-title {
  font-size: 1rem;
  font-weight: 800;
  color: #1a1f27;
}

.ct-dialog-sub {
  font-size: 0.78rem;
  color: #8a94a3;
  margin-top: 2px;
}

.ct-dialog-body {
  max-height: 70vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ct-dialog-actions {
  border-top: 1px solid #eef0f3;
}

.ct-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  border-radius: 12px;
  padding: 14px 16px;
  background: #fdecec;
  color: #c62828;
}

.ct-hero-value {
  font-size: 1.05rem;
  font-weight: 800;
}

.ct-hero-label {
  font-size: 0.76rem;
  opacity: 0.85;
}

.ct-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  font-weight: 800;
  color: #4b5563;
  padding-top: 8px;
  border-top: 1px dashed #e6e9ee;
}

.ct-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 16px;
}

.ct-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 0;
}

.ct-field--full {
  grid-column: 1 / -1;
}

.ct-label {
  font-size: 0.72rem;
  color: #8a94a3;
}

.ct-value {
  font-size: 0.86rem;
  font-weight: 600;
  color: #1a1f27;
}

.ct-contact-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ct-contact-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border: 1px solid #e6e9ee;
  border-radius: 8px;
  padding: 8px 10px;
  background: #fafbfc;
}

.ct-contact-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* ----- Responsive ----- */
@media (max-width: 599px) {
  .ct-page {
    padding: 14px 10px 28px;
  }

  .ct-type-row {
    grid-template-columns: 1fr;
  }

  .ct-search-input,
  .ct-date-input {
    flex: 1 1 100%;
    max-width: none;
  }

  .ct-grid {
    grid-template-columns: 1fr;
  }
}
</style>

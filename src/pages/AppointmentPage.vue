<template>
  <q-page class="ap-page">
    <!-- วัดความกว้างจริงของหน้า (เมนูข้างอาจกินพื้นที่ไปแล้ว) -->
    <q-resize-observer :debounce="50" @resize="onPageResize" />

    <div class="ap-container" :aria-busy="loading">
      <!-- ===================== Hero + ตัวกรอง (แบบเดียวกับ Dashboard / รายชื่อผู้ป่วย) ===================== -->
      <header class="ap-hero">
        <div class="ap-hero__top">
          <div class="ap-hero__text">
            <p class="ap-brand">
              <span class="ap-brand__mark"
                >HepCare<span aria-hidden="true">+</span></span
              >
              <span class="ap-brand__tag">นัดหมายคลินิก</span>
            </p>
            <h1 class="ap-hero__title">
              <span>นัดหมายผู้ป่วย</span><span>ตรวจแล็บไวรัสตับอักเสบ</span>
            </h1>
            <p class="ap-hero__sub">
              นัดของสมาชิกคลินิกไวรัสตับอักเสบ ({{ CLINIC_CODE }})
              นับตั้งแต่วันลงทะเบียนคลินิก — 1 แถวต่อ 1 เลขที่นัด
              พร้อมยาและการมาตามนัด
              <span class="ap-hero__range">
                <q-icon name="event" size="14px" />
                {{ fyLabel
                }}<template v-if="searchQuery?.trim()"> · ตามคำค้นหา</template>
              </span>
            </p>
          </div>

          <!-- ตัวชี้วัด (ทั้งชุดตามตัวกรอง) -->
          <div class="ap-hero__kpis">
            <div v-for="k in kpis" :key="k.key" class="ap-kpi">
              <span class="ap-kpi__label">{{ k.label }}</span>
              <span class="ap-kpi__value">
                <q-skeleton
                  v-if="loading && !rows.length"
                  type="text"
                  width="56px"
                  dark
                />
                <template v-else-if="k.rate === null">—</template>
                <template v-else>{{ k.rate }}<small>%</small></template>
              </span>
              <span class="ap-kpi__note">{{ k.note }}</span>
            </div>
          </div>
        </div>

        <!-- แผงโปร่ง: [ปีงบ][↻] -->
        <div class="ap-hero-filter">
          <!-- พิมพ์ค้นหาได้: "2568", "68", "2025" (ค.ศ.), "ปัจจุบัน", "ทั้งหมด" -->
          <q-select
            v-model="financialYear"
            :options="fyOptions"
            emit-value
            map-options
            dense
            outlined
            options-dense
            use-input
            hide-selected
            fill-input
            input-debounce="0"
            label="ปีงบประมาณ"
            bg-color="white"
            class="ap-hero-filter__fy"
            @filter="filterFy"
          >
            <template #prepend>
              <q-icon name="event" size="18px" class="ap-muted" />
            </template>
            <template v-if="financialYear === CURRENT_FY" #append>
              <span class="ap-fy__badge">ปัจจุบัน</span>
            </template>
            <template #no-option>
              <q-item dense>
                <q-item-section class="ap-muted"
                  >ไม่พบปีงบประมาณที่ค้นหา</q-item-section
                >
              </q-item>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section>
                  <q-item-label class="ap-fy__value">
                    {{ opt.label }}
                    <span v-if="opt.value === CURRENT_FY" class="ap-fy__badge"
                      >ปัจจุบัน</span
                    >
                  </q-item-label>
                  <q-item-label caption>{{ opt.range }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>
          <q-btn
            flat
            round
            icon="refresh"
            aria-label="โหลดใหม่"
            class="ap-hero-filter__refresh"
            :loading="loading || totalsLoading"
            @click="reloadAll"
          >
            <q-tooltip>โหลดใหม่</q-tooltip>
          </q-btn>
        </div>
      </header>

      <!-- ===================== การ์ดสรุป (กดการ์ด → ตารางแสดงเฉพาะสถานะนั้น · กดซ้ำ / นัดทั้งหมด = ดูทั้งหมด) ===================== -->
      <div
        class="ap-stats"
        :class="{
          'is-refreshing': loading && rows.length,
          'ap-stats--filtering': !!statusFilter
        }"
        aria-live="polite"
      >
        <div
          v-for="s in stats"
          :key="s.key"
          class="ap-stat"
          :class="[
            `ap-stat--${s.tone}`,
            `ap-stat--k-${s.key}`,
            {
              'is-active': isStatActive(s),
              'is-dim': isStatDim(s),
              'is-static': !s.filterable
            }
          ]"
          :role="s.filterable ? 'button' : undefined"
          :tabindex="s.filterable ? 0 : undefined"
          :aria-pressed="s.filterable ? isStatActive(s) : undefined"
          :aria-label="`${s.label} ${formatCount(s.value)} นัด — ${statCta(s)}`"
          @click="pickStat(s)"
          @keydown.enter.prevent="pickStat(s)"
          @keydown.space.prevent="pickStat(s)"
        >
          <div class="ap-stat__head">
            <span class="ap-stat__label">{{ s.label }}</span>
            <span class="ap-stat__icon" aria-hidden="true"
              ><q-icon :name="s.icon" size="20px"
            /></span>
          </div>
          <q-skeleton
            v-if="loading && !rows.length"
            type="text"
            width="72px"
            height="40px"
          />
          <span v-else class="ap-stat__value">{{ shownValue(s.key) }}</span>
          <span class="ap-stat__unit">
            {{ s.unit
            }}<template v-if="s.share !== null">
              · <b>{{ s.share }}%</b></template
            >
            · {{ s.hint }}
          </span>
          <span
            v-if="s.share !== null"
            class="ap-stat__meter"
            aria-hidden="true"
          >
            <span :style="{ width: `${clampPct(s.share)}%` }" />
          </span>
          <span v-if="s.filterable" class="ap-stat__cta" aria-hidden="true">
            <q-icon
              :name="isStatActive(s) ? 'filter_alt' : 'touch_app'"
              size="14px"
            />
            {{ statCta(s) }}
          </span>
        </div>
      </div>

      <!-- ===================== รายการ ===================== -->
      <section ref="listRef" class="ap-card" aria-labelledby="ap-list-title">
        <div class="ap-card__header">
          <h2 id="ap-list-title" class="ap-card__title">
            <span class="ap-card__title-icon" aria-hidden="true"
              ><q-icon name="list_alt" size="18px"
            /></span>
            รายการนัด
            <span class="ap-card__count">{{ formatCount(total) }} นัด</span>
          </h2>
          <div class="ap-filter-row ap-card__search">
            <q-input
              v-model="searchQuery"
              dense
              outlined
              clearable
              debounce="400"
              :placeholder="
                isCardView
                  ? 'ค้นหา HN, VN, ชื่อ, เลขบัตร...'
                  : 'ค้นหา HN, VN, ชื่อ-สกุล, เลขบัตร, เบอร์โทร...'
              "
              aria-label="ค้นหา HN, VN, ชื่อ-สกุล หรือเลขบัตรประชาชน"
              class="ap-search"
            >
              <template #prepend>
                <q-icon name="search" size="18px" class="ap-muted" />
              </template>
            </q-input>
          </div>
        </div>

        <!-- กรองตามสถานะนัด (db2) — กดซ้ำ = ยกเลิก · มือถือเลื่อนแนวนอน -->
        <div class="ap-status-tabs" role="group" aria-label="กรองตามสถานะนัด">
          <button
            type="button"
            class="ap-status-tab"
            :class="{ 'is-active': !statusFilter }"
            :aria-pressed="!statusFilter"
            @click="statusFilter = null"
          >
            <q-icon name="apps" size="16px" /> ทุกสถานะ
            <span
              v-if="statusCount(null) !== null"
              class="ap-status-tab__count"
              >{{ formatCount(statusCount(null) ?? 0) }}</span
            >
          </button>
          <button
            v-for="s in STATUS_OPTIONS"
            :key="s.value"
            type="button"
            class="ap-status-tab"
            :class="[
              `ap-status-tab--${s.tone}`,
              { 'is-active': statusFilter === s.value }
            ]"
            :aria-pressed="statusFilter === s.value"
            @click="statusFilter = statusFilter === s.value ? null : s.value"
          >
            <q-icon :name="s.icon" size="16px" /> {{ s.label }}
            <span
              v-if="statusCount(s.value) !== null"
              class="ap-status-tab__count"
              :class="{ 'ap-status-tab__count--zero': !statusCount(s.value) }"
              >{{ formatCount(statusCount(s.value) ?? 0) }}</span
            >
          </button>
          <button
            type="button"
            class="ap-status-tab ap-status-tab--none"
            :class="{ 'is-active': statusFilter === NO_STATUS }"
            :aria-pressed="statusFilter === NO_STATUS"
            @click="
              statusFilter = statusFilter === NO_STATUS ? null : NO_STATUS
            "
          >
            <q-icon name="help_outline" size="16px" /> ยังไม่มีสถานะ
            <span
              v-if="noStatusCount() !== null"
              class="ap-status-tab__count"
              :class="{ 'ap-status-tab__count--zero': !noStatusCount() }"
              >{{ formatCount(noStatusCount() ?? 0) }}</span
            >
          </button>
        </div>

        <div class="ap-legend" aria-label="คำอธิบายสี">
          <span><i class="ap-dot ap-dot--danger" /> Positive / เสี่ยงสูง</span>
          <span><i class="ap-dot ap-dot--warning" /> ก้ำกึ่ง / ผลอื่น ๆ</span>
          <span><i class="ap-dot ap-dot--success" /> Negative / เสี่ยงต่ำ</span>
          <span><i class="ap-dot" /> ค่าตัวเลข / รอผล</span>
        </div>

        <!-- สถานะที่เลือกจากการ์ด / แท็บ (แบบเดียวกับหน้าผลแล็บ) -->
        <div
          v-if="currentStatus"
          class="ap-filterbar"
          :class="`ap-stat--${currentStatus.tone}`"
          role="status"
        >
          <span class="ap-filterbar__icon" aria-hidden="true">
            <q-icon :name="currentStatus.icon" size="18px" />
          </span>
          <span class="ap-filterbar__text">
            <span class="ap-filterbar__label">แสดงเฉพาะ</span>
            <b>{{ currentStatus.label }}</b>
            <span class="ap-filterbar__count">
              <template v-if="loading">กำลังโหลด…</template>
              <template v-else
                >{{ formatCount(total) }} นัด · {{ fyLabel }}</template
              >
            </span>
          </span>
          <q-btn
            flat
            dense
            no-caps
            icon="close"
            label="ดูทั้งหมด"
            class="ap-filterbar__clear"
            aria-label="ล้างตัวกรองสถานะ แสดงนัดทั้งหมด"
            @click="statusFilter = null"
          />
        </div>

        <q-table
          :pagination="pagination"
          @update:pagination="onPaginationUpdate"
          flat
          :rows="rows"
          :columns="columns"
          row-key="oapp_id"
          :grid="isCardView"
          :visible-columns="visibleColumns"
          :rows-per-page-options="[10, 20, 50, 100]"
          :rows-per-page-label="isCompact ? 'ต่อหน้า:' : 'แถวต่อหน้า:'"
          :pagination-label="paginationLabel"
          :loading="loading"
          class="ap-table"
          @request="onRequest"
        >
          <template #loading>
            <q-inner-loading v-if="rows.length" showing>
              <q-spinner-dots size="32px" color="primary" />
            </q-inner-loading>
          </template>

          <template #no-data>
            <div v-if="loading" class="ap-skeletons" aria-hidden="true">
              <div v-for="i in 4" :key="i" class="ap-skeleton-row">
                <q-skeleton type="QAvatar" size="38px" />
                <div class="ap-skeleton-row__lines">
                  <q-skeleton type="text" width="35%" />
                  <q-skeleton type="text" width="65%" />
                </div>
              </div>
            </div>
            <div v-else class="ap-empty" role="status">
              <span class="ap-empty__icon" aria-hidden="true">
                <q-icon
                  :name="hasSearch ? 'search_off' : 'event_busy'"
                  size="28px"
                />
              </span>
              <div class="ap-empty__title">{{ emptyText }}</div>
              <div v-if="hasSearch" class="ap-empty__hint">
                ลองเปลี่ยนคำค้นหา สถานะนัด หรือปีงบประมาณ
              </div>
              <q-btn
                v-if="statusFilter"
                flat
                no-caps
                icon="close"
                label="ดูนัดทั้งหมด"
                class="ap-empty__btn"
                @click="statusFilter = null"
              />
            </div>
          </template>

          <!-- ---------- เดสก์ท็อป ≥ 1024px ---------- -->
          <template #body="props">
            <q-tr
              :props="props"
              class="ap-row"
              :class="{ 'ap-row--alert': props.row.has_positive }"
              tabindex="0"
              :aria-label="`ดูนัด ${props.row.oapp_id} ${fullName(props.row)}`"
              @click="openView(props.row)"
              @keydown.enter.self="openView(props.row)"
              @keydown.space.self.prevent="openView(props.row)"
            >
              <q-td key="no" :props="props" class="ap-td-no">{{
                rowNumber(props.pageIndex)
              }}</q-td>

              <q-td key="patient" :props="props">
                <div class="ap-person">
                  <span
                    class="ap-avatar"
                    :class="`ap-avatar--${props.row.sex ?? 'x'}`"
                    aria-hidden="true"
                  >
                    {{ initialOf(props.row) }}
                  </span>
                  <div class="ap-stack">
                    <span class="ap-name">
                      {{ fullName(props.row) }}
                      <q-icon
                        v-if="props.row.has_positive"
                        name="warning"
                        size="15px"
                        class="ap-text-danger"
                      >
                        <q-tooltip>มีผล Positive</q-tooltip>
                      </q-icon>
                    </span>
                    <span class="ap-sub">
                      HN <span class="ap-mono">{{ props.row.hn }}</span>
                      <template v-if="props.row.sex">
                        ·
                        <span
                          class="ap-sex"
                          :class="`ap-sex--${props.row.sex}`"
                          >{{ sexText(props.row.sex) }}</span
                        >
                      </template>
                      <template v-if="props.row.birthday">
                        · {{ ageText(props.row.birthday) }}</template
                      >
                    </span>
                    <span v-if="props.row.regdate" class="ap-sub ap-regdate">
                      <q-icon name="how_to_reg" size="12px" /> ลงทะเบียนคลินิก
                      {{ formatDate(props.row.regdate) }}
                    </span>
                    <span v-if="props.row.hep_drug" class="ap-hepdrug">
                      <q-icon name="medication" size="13px" />
                      {{ props.row.hep_drug.short }} ·
                      {{ props.row.hep_drug.qtyText }}
                      <q-tooltip class="ap-tooltip">
                        {{ props.row.hep_drug.name }} ·
                        {{ props.row.hep_drug.whenText }}
                      </q-tooltip>
                    </span>
                    <span v-if="!isWide" class="ap-sub ap-doctor">
                      <q-icon name="medical_services" size="12px" />
                      {{ props.row.doctor_name }}
                    </span>
                  </div>
                </div>
              </q-td>

              <!-- วันที่ออกนัด (vstdate) + VN ที่ออกนัด -->
              <q-td key="vstdate" :props="props">
                <div class="ap-stack">
                  <span class="ap-issued">
                    <q-icon name="today" size="14px" />
                    {{ formatDate(props.row.vstdate) }}
                  </span>
                  <span class="ap-sub">
                    <template v-if="props.row.vn"
                      >VN
                      <span class="ap-mono">{{ props.row.vn }}</span></template
                    >
                    <template v-else>ไม่ผูก VN</template>
                  </span>
                </div>
              </q-td>

              <q-td key="nextdate" :props="props">
                <div class="ap-stack">
                  <span class="ap-appt">
                    <q-icon name="event" size="14px" />
                    {{ formatDate(props.row.nextdate) }}
                    <span class="ap-appt__time">{{
                      timeText(props.row.nexttime)
                    }}</span>
                  </span>
                  <span class="ap-badges">
                    <span
                      v-if="props.row.rel"
                      class="ap-rel"
                      :class="`ap-rel--${props.row.rel.tone}`"
                    >
                      {{ props.row.rel.text }}
                    </span>
                    <span
                      v-if="props.row.appt_status"
                      class="ap-status"
                      :class="`ap-status--${props.row.appt_status.tone}`"
                    >
                      <q-icon :name="props.row.appt_status.icon" size="12px" />
                      {{ props.row.appt_status.label }}
                      <span v-if="props.row.note3" class="ap-status__note"
                        >: {{ props.row.note3 }}</span
                      >
                      <q-tooltip class="ap-tooltip">
                        {{
                          props.row.note3
                            ? `${props.row.appt_status.label}: ${props.row.note3}`
                            : "สถานะนัดที่บันทึก"
                        }}
                      </q-tooltip>
                    </span>
                  </span>
                  <!-- มาตามนัด / มาตรวจแล็บวันนัด: VN + ผลตรวจของวันนั้น -->
                  <span
                    v-if="props.row.attended || props.row.day_vn"
                    class="ap-sub ap-text-ok"
                  >
                    <q-icon name="how_to_reg" size="13px" />
                    {{ props.row.attended ? "มาตามนัด" : "มาตรวจแล็บวันนัด" }}
                    <template v-if="props.row.day_vn"
                      >· VN
                      <span class="ap-mono">{{
                        props.row.day_vn
                      }}</span></template
                    >
                  </span>
                  <span
                    v-if="props.row.day_labs.length"
                    class="ap-daylabs"
                    aria-label="ผลตรวจวันนัด"
                  >
                    <span
                      v-for="cell in props.row.day_labs"
                      :key="cell.code"
                      class="ap-chip ap-chip--sm ap-num"
                      :class="`ap-chip--${cell.lab?.tone ?? 'outline'}`"
                    >
                      {{ cell.short }} <b>{{ cell.lab?.text }}</b>
                      <q-tooltip class="ap-tooltip"
                        >{{ cell.label }} · สั่งตรวจ
                        {{ formatDate(cell.lab?.order_date) }}</q-tooltip
                      >
                    </span>
                  </span>
                  <span class="ap-sub"
                    >นัด
                    <span class="ap-mono">{{ props.row.oapp_id }}</span></span
                  >
                </div>
              </q-td>

              <q-td key="doctor" :props="props">
                <span class="ap-doctor">{{ props.row.doctor_name }}</span>
              </q-td>

              <q-td key="actions" :props="props" class="ap-td-actions">
                <!-- ทุกแถว → แก้ไข (หน้าแก้ไขนัดแก้ได้เฉพาะสถานะ) -->
                <q-btn
                  flat
                  dense
                  round
                  size="sm"
                  icon="edit"
                  color="primary"
                  aria-label="แก้ไขนัด"
                  @click.stop="openEdit(props.row)"
                >
                  <q-tooltip
                    >แก้ไขนัด · ออกนัดโดย
                    {{ props.row.app_user || "ไม่ระบุ" }}</q-tooltip
                  >
                </q-btn>
                <q-icon
                  name="chevron_right"
                  size="20px"
                  class="ap-row__chevron"
                  aria-hidden="true"
                />
              </q-td>
            </q-tr>
          </template>

          <!-- ---------- มือถือ / แท็บเล็ต < 1024px: การ์ด (กริดปรับคอลัมน์ตามความกว้าง) ---------- -->
          <template #item="props">
            <div class="ap-mcard-cell">
              <article
                class="ap-mcard"
                :class="{
                  'ap-mcard--alert': props.row.has_positive,
                  'ap-mcard--today': props.row.rel?.tone === 'today'
                }"
                tabindex="0"
                :aria-label="`ดูนัด ${props.row.oapp_id} ${fullName(props.row)} ${props.row.appt_status?.label ?? ''}`"
                @click="openView(props.row)"
                @keydown.enter.self="openView(props.row)"
                @keydown.space.self.prevent="openView(props.row)"
              >
                <span class="ap-mcard__no"
                  >#{{ rowNumber(props.pageIndex) }}</span
                >

                <div class="ap-mcard__head">
                  <span
                    class="ap-avatar"
                    :class="`ap-avatar--${props.row.sex ?? 'x'}`"
                    aria-hidden="true"
                  >
                    {{ initialOf(props.row) }}
                  </span>
                  <div class="ap-stack">
                    <span class="ap-name">
                      {{ fullName(props.row) }}
                      <q-icon
                        v-if="props.row.has_positive"
                        name="warning"
                        size="14px"
                        class="ap-text-danger"
                      />
                    </span>
                    <span class="ap-sub">
                      HN <span class="ap-mono">{{ props.row.hn }}</span>
                      <template v-if="props.row.sex">
                        ·
                        <span
                          class="ap-sex"
                          :class="`ap-sex--${props.row.sex}`"
                          >{{ sexText(props.row.sex) }}</span
                        >
                      </template>
                      <template v-if="props.row.birthday">
                        · {{ ageText(props.row.birthday) }}</template
                      >
                    </span>
                  </div>
                </div>

                <div class="ap-mcard__meta">
                  <span class="ap-appt">
                    <q-icon name="event" size="14px" />
                    {{ formatDate(props.row.nextdate) }}
                    <span class="ap-appt__time">{{
                      timeText(props.row.nexttime)
                    }}</span>
                  </span>
                  <span
                    v-if="props.row.rel"
                    class="ap-rel"
                    :class="`ap-rel--${props.row.rel.tone}`"
                  >
                    {{ props.row.rel.text }}
                  </span>
                  <span
                    v-if="props.row.appt_status"
                    class="ap-status"
                    :class="`ap-status--${props.row.appt_status.tone}`"
                  >
                    <q-icon :name="props.row.appt_status.icon" size="12px" />
                    {{ props.row.appt_status.label }}
                    <span v-if="props.row.note3" class="ap-status__note"
                      >: {{ props.row.note3 }}</span
                    >
                  </span>
                  <span class="ap-mcard__oapp"
                    ><q-icon name="tag" size="14px" /> นัด
                    <span class="ap-mono">{{ props.row.oapp_id }}</span></span
                  >
                  <span class="ap-mcard__oapp">
                    <q-icon name="today" size="14px" /> ออกนัด
                    {{ formatDate(props.row.vstdate) }}
                  </span>
                  <span
                    v-if="props.row.attended || props.row.day_vn"
                    class="ap-mcard__oapp ap-text-ok"
                  >
                    <q-icon name="how_to_reg" size="14px" />
                    {{ props.row.attended ? "มาตามนัด" : "มาตรวจแล็บวันนัด" }}
                    <template v-if="props.row.day_vn"
                      >VN
                      <span class="ap-mono">{{
                        props.row.day_vn
                      }}</span></template
                    >
                  </span>
                </div>

                <!-- ผลตรวจวันนัด -->
                <div
                  v-if="props.row.day_labs.length"
                  class="ap-daylabs ap-daylabs--card"
                  aria-label="ผลตรวจวันนัด"
                >
                  <span
                    v-for="cell in props.row.day_labs"
                    :key="cell.code"
                    class="ap-chip ap-chip--sm ap-num"
                    :class="`ap-chip--${cell.lab?.tone ?? 'outline'}`"
                  >
                    {{ cell.short }} <b>{{ cell.lab?.text }}</b>
                  </span>
                </div>

                <div v-if="props.row.hep_drug" class="ap-mcard__hepdrug">
                  <span class="ap-hepdrug">
                    <q-icon name="medication" size="13px" />
                    {{ props.row.hep_drug.short }} ·
                    {{ props.row.hep_drug.qtyText }}
                  </span>
                  <span class="ap-sub">{{ props.row.hep_drug.whenText }}</span>
                </div>

                <div class="ap-mcard__doctor">
                  <q-icon name="medical_services" size="14px" />
                  {{ props.row.doctor_name }}
                </div>

                <div class="ap-mcard__foot">
                  <div class="ap-mcard__actions">
                    <a
                      v-if="props.row.phone"
                      :href="`tel:${props.row.phone}`"
                      class="ap-call-btn"
                      aria-label="โทรหาผู้ป่วย"
                      @click.stop
                      @keydown.stop
                    >
                      <q-icon name="call" size="15px" /> โทร
                    </a>
                    <q-btn
                      flat
                      dense
                      no-caps
                      icon="edit"
                      label="แก้ไข"
                      color="primary"
                      class="ap-view-btn"
                      aria-label="แก้ไขนัด"
                      @click.stop="openEdit(props.row)"
                      @keydown.stop
                    />
                  </div>
                </div>
              </article>
            </div>
          </template>
        </q-table>
      </section>
    </div>

    <!-- ===================== Dialog: รายละเอียดนัด ===================== -->
    <q-dialog
      v-model="viewOpen"
      :maximized="isMobile"
      :transition-show="isMobile ? 'slide-up' : 'scale'"
      :transition-hide="isMobile ? 'slide-down' : 'scale'"
    >
      <q-card
        v-if="viewing"
        class="ap-dialog"
        role="dialog"
        aria-labelledby="ap-view-title"
      >
        <q-card-section class="ap-dialog__header">
          <span
            class="ap-avatar ap-avatar--lg"
            :class="`ap-avatar--${viewing.sex ?? 'x'}`"
            aria-hidden="true"
          >
            {{ initialOf(viewing) }}
          </span>
          <div class="ap-dialog__heading">
            <h2 id="ap-view-title" class="ap-dialog__title">
              {{ fullName(viewing) }}
            </h2>
            <div class="ap-dialog__sub">
              HN {{ viewing.hn }} · VN ที่ออกนัด {{ viewing.vn || "—" }}
            </div>
            <div class="ap-dialog__chips">
              <span class="ap-tag"
                ><q-icon name="tag" size="13px" /> นัด
                {{ viewing.oapp_id }}</span
              >
              <span
                v-if="viewing.rel"
                class="ap-rel"
                :class="`ap-rel--${viewing.rel.tone}`"
                >{{ viewing.rel.text }}</span
              >
              <span
                v-if="viewing.appt_status"
                class="ap-status"
                :class="[
                  `ap-status--${viewing.appt_status.tone}`,
                  { 'ap-status--wrap': viewing.note3 }
                ]"
              >
                <q-icon :name="viewing.appt_status.icon" size="12px" />
                {{ viewing.appt_status.label }}
                <span v-if="viewing.note3" class="ap-status__note"
                  >: {{ viewing.note3 }}</span
                >
              </span>
            </div>
          </div>
          <q-btn v-close-popup flat round dense icon="close" aria-label="ปิด" />
        </q-card-section>

        <q-card-section class="ap-dialog__body">
          <!-- วันนัด -->
          <h3 class="ap-section"><q-icon name="event" size="16px" /> วันนัด</h3>
          <div
            class="ap-when"
            :class="{ 'ap-when--attended': viewing.attended }"
          >
            <div
              class="ap-datebox"
              :class="{ 'ap-datebox--attended': viewing.attended }"
            >
              <span class="ap-datebox__day">{{ dayOf(viewing.nextdate) }}</span>
              <span class="ap-datebox__month">{{
                monthYearOf(viewing.nextdate)
              }}</span>
            </div>
            <div class="ap-stack ap-when__text">
              <span class="ap-when__date">
                {{ formatDateLong(viewing.nextdate) }}
                <template v-if="viewing.nexttime">
                  · {{ timeText(viewing.nexttime) }}</template
                >
              </span>
              <span class="ap-when__line">
                <q-icon name="medical_services" size="14px" />
                {{ viewing.doctor_name }} · ออกนัดเมื่อ
                {{ formatDate(viewing.vstdate) }}
              </span>
              <span v-if="viewing.app_cause" class="ap-when__line">
                <q-icon name="assignment" size="14px" /> สาเหตุนัด:
                {{ viewing.app_cause }}
              </span>
              <span v-if="viewing.contact_point" class="ap-when__line">
                <q-icon name="place" size="14px" /> จุดติดต่อ:
                {{ viewing.contact_point }}
              </span>
              <span v-if="viewing.attended" class="ap-when__line ap-text-ok">
                <q-icon name="how_to_reg" size="14px" /> มาตามนัดแล้ว
                <template v-if="viewing.attended_vitals?.vsttime">
                  เวลา {{ timeText(viewing.attended_vitals.vsttime) }}
                </template>
                <template v-if="viewing.attended_vn">
                  (VN <span class="ap-mono">{{ viewing.attended_vn }}</span
                  >)
                </template>
              </span>
            </div>
          </div>

          <!-- ผลตรวจวันนัด (สั่งตรวจวันที่ = วันนัด · รวมใบสั่งล่วงหน้า / มาเจาะเลือดอย่างเดียว) -->
          <template
            v-if="
              viewing.attended ||
              viewing.attended_labCount ||
              viewing.attended_has_score
            "
          >
            <h3 class="ap-section">
              <q-icon name="biotech" size="16px" /> ผลตรวจวันนัด
              <span class="ap-section__note">
                <template v-if="viewing.day_vn"
                  >VN <span class="ap-mono">{{ viewing.day_vn }}</span> ·
                </template>
                {{ viewing.attended_labCount }} รายการ
              </span>
            </h3>
            <div v-if="viewing.attended_labCount" class="ap-boxes ap-boxes--3">
              <div
                v-for="cell in attendedCells(viewing)"
                :key="cell.code"
                class="ap-box"
                :class="`ap-box--${cell.lab?.tone ?? 'outline'}`"
              >
                <span class="ap-label">{{ cell.label }}</span>
                <span class="ap-box__value">{{ cell.lab?.text ?? "—" }}</span>
                <span class="ap-label"
                  >สั่งตรวจ {{ formatDate(cell.lab?.order_date) }}</span
                >
              </div>
            </div>
            <div v-else class="ap-notice">
              <q-icon name="info" size="16px" />
              ยังไม่มีผลตรวจของวันนัด (ยังไม่ได้สั่งแล็บ หรือรอผล)
            </div>
            <div
              v-if="viewing.attended_has_score"
              class="ap-boxes ap-boxes--3 ap-boxes--gap"
            >
              <div
                v-for="s in viewing.attended_scoreCells"
                :key="s.key"
                class="ap-box"
                :class="`ap-box--${s.tone}`"
              >
                <span class="ap-label">{{ s.label }} (วันนัด)</span>
                <span class="ap-box__value">{{ s.text }}</span>
                <span class="ap-label">{{ s.levelText }}</span>
              </div>
              <div class="ap-box ap-box--score">
                <span class="ap-label">คำนวณจาก</span>
                <span class="ap-box__value ap-box__value--sm">{{
                  viewing.attended_score_inputs
                }}</span>
              </div>
            </div>
          </template>

          <!-- ยารักษาไวรัสตับอักเสบ (icode 1670002) -->
          <template v-if="viewing.hep_drug">
            <h3 class="ap-section">
              <q-icon name="medication" size="16px" /> ยารักษาไวรัสตับอักเสบ
            </h3>
            <div class="ap-hepdrug-box">
              <span class="ap-hepdrug-box__icon" aria-hidden="true"
                ><q-icon name="medication" size="22px"
              /></span>
              <div class="ap-stack">
                <span class="ap-name">{{ viewing.hep_drug.name }}</span>
                <span class="ap-sub">
                  <template v-if="viewing.hep_drug.detail"
                    >{{ viewing.hep_drug.detail }} · </template
                  >{{ viewing.hep_drug.whenText }}
                </span>
              </div>
              <span class="ap-chip ap-chip--neutral ap-num">{{
                viewing.hep_drug.qtyText
              }}</span>
            </div>
          </template>

          <!-- ยาและค่าบริการ (ไม่รวมยาตับอักเสบที่แสดงด้านบนแล้ว) -->
          <!-- <h3 class="ap-section">
            <q-icon name="medication" size="16px" /> ยาและค่าบริการ
            <span class="ap-section__note">{{ viewing.items.length }} รายการ</span>
          </h3>
          <ul v-if="viewing.items.length" class="ap-history">
            <li v-for="it in viewing.items" :key="it.key" class="ap-history__item" :class="`ap-history__item--${it.kind}`">
              <div class="ap-history__main">
                <div class="ap-stack">
                  <span class="ap-name">{{ it.name }}</span>
                  <span class="ap-sub">
                    {{ ITEM_KIND_TEXT[it.kind] }}<template v-if="it.detail"> · {{ it.detail }}</template>
                  </span>
                </div>
                <span class="ap-chip ap-chip--neutral ap-num">{{ it.qtyText }}</span>
              </div>
            </li>
          </ul>
          <div v-else class="ap-notice">
            <q-icon name="info" size="16px" />
            {{ viewing.hep_drug ? "ไม่มีรายการยาหรือค่าบริการอื่นใน VN นี้" : "ไม่มีรายการยาหรือค่าบริการใน VN นี้" }}
          </div> -->

          <!-- สัญญาณชีพ -->
          <template v-if="viewVitals.length">
            <h3 class="ap-section">
              <q-icon name="monitor_heart" size="16px" /> สัญญาณชีพ
            </h3>
            <div class="ap-vitals">
              <section
                v-for="v in viewVitals"
                :key="v.key"
                class="ap-vital"
                :class="`ap-vital--${v.key}`"
              >
                <header class="ap-vital__head">
                  <span class="ap-vital__title">{{ v.title }}</span>
                  <span class="ap-sub">
                    {{ formatDate(v.data.vstdate) }} ·
                    {{ timeText(v.data.vsttime) }} · VN
                    <span class="ap-mono">{{ v.data.vn || "—" }}</span>
                  </span>
                </header>
                <div class="ap-vital__items">
                  <div class="ap-field">
                    <span class="ap-label">ความดัน</span
                    ><span class="ap-value">{{ bpText(v.data) }}</span>
                  </div>
                  <div class="ap-field">
                    <span class="ap-label">ชีพจร</span>
                    <span class="ap-value">{{
                      numText(v.data.pulse, "ครั้ง/นาที")
                    }}</span>
                  </div>
                  <div class="ap-field">
                    <span class="ap-label">อุณหภูมิ</span>
                    <span class="ap-value">{{
                      numText(v.data.temperature, "°C")
                    }}</span>
                  </div>
                  <div class="ap-field">
                    <span class="ap-label">น้ำหนัก</span
                    ><span class="ap-value">{{
                      numText(v.data.bw, "กก.")
                    }}</span>
                  </div>
                </div>
              </section>
            </div>
          </template>

          <!-- ผู้ป่วย -->
          <h3 class="ap-section">
            <q-icon name="person" size="16px" /> ข้อมูลผู้ป่วย
          </h3>
          <div class="ap-grid">
            <div class="ap-field">
              <span class="ap-label">HN</span
              ><span class="ap-value ap-mono">{{ viewing.hn }}</span>
            </div>
            <div class="ap-field">
              <span class="ap-label">เลขบัตรประชาชน</span>
              <span class="ap-value ap-mono">{{ maskCid(viewing.cid) }}</span>
            </div>
            <div class="ap-field">
              <span class="ap-label">เพศ</span>
              <span class="ap-value">
                <span
                  v-if="viewing.sex"
                  class="ap-sex"
                  :class="`ap-sex--${viewing.sex}`"
                  >{{ sexText(viewing.sex) }}</span
                >
                <span v-else class="ap-muted">ไม่ระบุ</span>
              </span>
            </div>
            <div class="ap-field">
              <span class="ap-label">วันเกิด (อายุ)</span>
              <span class="ap-value">
                {{ formatDate(viewing.birthday) }}
                <span v-if="viewing.birthday" class="ap-muted"
                  >({{ ageText(viewing.birthday) }})</span
                >
              </span>
            </div>
            <div class="ap-field">
              <span class="ap-label">เบอร์มือถือ</span>
              <span class="ap-value">
                <a
                  v-if="viewing.mobile_phone_number"
                  :href="`tel:${viewing.mobile_phone_number}`"
                  class="ap-link"
                >
                  {{ formatPhone(viewing.mobile_phone_number) }}
                </a>
                <span v-else class="ap-muted">ไม่มีข้อมูล</span>
              </span>
            </div>
            <div class="ap-field">
              <span class="ap-label">เบอร์บ้าน</span>
              <span class="ap-value">
                <a
                  v-if="viewing.hometel"
                  :href="`tel:${viewing.hometel}`"
                  class="ap-link"
                >
                  {{ formatPhone(viewing.hometel) }}
                </a>
                <span v-else class="ap-muted">ไม่มีข้อมูล</span>
              </span>
            </div>
            <div class="ap-field">
              <span class="ap-label">ผู้ออกนัด</span
              ><span class="ap-value">{{ viewing.app_user || "—" }}</span>
            </div>
            <div class="ap-field">
              <span class="ap-label">ลงทะเบียนคลินิก {{ CLINIC_CODE }}</span>
              <span class="ap-value">
                <template v-if="viewing.regdate">{{
                  formatDate(viewing.regdate)
                }}</template>
                <span v-else class="ap-muted">ไม่มีข้อมูล</span>
              </span>
            </div>
            <div class="ap-field ap-field--full">
              <span class="ap-label">ที่อยู่</span>
              <span class="ap-value">
                <template v-if="viewing.informaddr">{{
                  viewing.informaddr
                }}</template>
                <span v-else class="ap-muted">ไม่มีข้อมูล</span>
              </span>
            </div>
          </div>

          <template v-if="viewing.notes">
            <h3 class="ap-section">
              <q-icon name="sticky_note_2" size="16px" /> หมายเหตุถึงผู้ป่วย
            </h3>
            <div class="ap-notice ap-notice--warn ap-notes">
              {{ viewing.notes }}
            </div>
          </template>
        </q-card-section>

        <q-card-actions class="ap-dialog__actions ap-dialog__actions--nowrap">
          <span class="ap-readonly">
            <q-icon name="person" size="14px" />
            ออกนัดโดย {{ viewing.app_user || "ไม่ระบุ" }}
          </span>
          <q-space />
          <q-btn
            v-if="viewing.phone"
            flat
            no-caps
            icon="call"
            :label="isMobile ? undefined : 'โทรหาผู้ป่วย'"
            aria-label="โทรหาผู้ป่วย"
            color="primary"
            :href="`tel:${viewing.phone}`"
          />
          <q-btn
            unelevated
            no-caps
            icon="edit"
            label="แก้ไข"
            aria-label="แก้ไขนัด"
            class="ap-btn-primary"
            @click="openEdit(viewing, true)"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- ===================== Dialog: ยืนยันลบ ===================== -->
    <q-dialog v-model="confirmOpen" persistent>
      <q-card
        v-if="deleteTarget"
        class="ap-dialog ap-dialog--sm"
        role="alertdialog"
        aria-labelledby="ap-delete-title"
      >
        <q-card-section class="ap-confirm">
          <span class="ap-confirm__icon" aria-hidden="true"
            ><q-icon name="delete_forever" size="28px"
          /></span>
          <h2 id="ap-delete-title" class="ap-dialog__title">ยืนยันการลบนัด</h2>
          <dl class="ap-confirm__detail">
            <div>
              <dt>เลขที่นัด</dt>
              <dd class="ap-mono">{{ deleteTarget.oapp_id }}</dd>
            </div>
            <div>
              <dt>ผู้ป่วย</dt>
              <dd>
                {{ fullName(deleteTarget) }}
                <span class="ap-muted"
                  >(HN <span class="ap-mono">{{ deleteTarget.hn }}</span
                  >)</span
                >
              </dd>
            </div>
            <div>
              <dt>วันนัด</dt>
              <dd>
                {{ formatDateLong(deleteTarget.nextdate) }}
                <template v-if="deleteTarget.nexttime">
                  · {{ timeText(deleteTarget.nexttime) }}</template
                >
              </dd>
            </div>
          </dl>
          <p class="ap-confirm__warn">
            <q-icon name="error_outline" size="16px" /> ลบแล้วไม่สามารถกู้คืนได้
          </p>
        </q-card-section>
        <q-card-actions align="right" class="ap-dialog__actions">
          <q-btn
            v-close-popup
            flat
            no-caps
            label="ยกเลิก"
            :disable="deleting"
          />
          <q-btn
            unelevated
            no-caps
            icon="delete"
            label="ลบนัด"
            class="ap-btn-danger"
            :loading="deleting"
            @click="confirmDelete(deleteTarget)"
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
  reactive,
  ref,
  shallowRef,
  watch
} from "vue";
import { useRouter } from "vue-router";
import { useQuasar, type QSelect, type QTableColumn } from "quasar";
import { isAxiosError, isCancel } from "axios";
import { api } from "../boot/axios";

/* #####################################################################
 * ส่วนที่ 1: types + ฟังก์ชันล้วน (pure) — ไม่มี state / ไม่เรียก API
 ##################################################################### */

/* =====================================================================
 * วันที่ — ทำงานกับสตริง 'YYYY-MM-DD' ตามเวลาไทย
 * คอลัมน์ DATE ของ MySQL มาเป็น ISO UTC เที่ยงคืน → ตัด 10 ตัวแรกตรง ๆ กันวันเลื่อน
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
const TH_MONTHS_LONG = [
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
];
const TH_DAYS = [
  "อาทิตย์",
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์"
];

interface DateParts {
  y: number;
  m: number;
  d: number;
}

const toBuddhistYear = (year: number): number => year + 543;

/** วันนี้ตามเวลาไทย 'YYYY-MM-DD' */
const todayYmd = (): string =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

/** ISO / 'YYYY-MM-DD...' → 'YYYY-MM-DD' หรือ null */
function ymdOf(value: string | null | undefined): string | null {
  const ymd = value?.slice(0, 10) ?? "";
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : null;
}

function partsOf(value: string | null | undefined): DateParts | null {
  const ymd = ymdOf(value);
  if (!ymd) return null;
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  return { y, m, d };
}

const utcMs = (p: DateParts): number => Date.UTC(p.y, p.m - 1, p.d);
/** "5 พ.ย. 2569" */
function formatDate(value: string | null | undefined): string {
  const p = partsOf(value);
  return p ? `${p.d} ${TH_MONTHS[p.m - 1]} ${toBuddhistYear(p.y)}` : "—";
}

/** "วันพฤหัสบดีที่ 5 พฤศจิกายน 2569" */
function formatDateLong(value: string | null | undefined): string {
  const p = partsOf(value);
  if (!p) return "—";
  const weekday = TH_DAYS[new Date(utcMs(p)).getUTCDay()];
  return `วัน${weekday}ที่ ${p.d} ${TH_MONTHS_LONG[p.m - 1]} ${toBuddhistYear(p.y)}`;
}

const dayOf = (value: string | null | undefined): string =>
  partsOf(value)?.d.toString() ?? "—";

/** "พ.ย. 69" */
function monthYearOf(value: string | null | undefined): string {
  const p = partsOf(value);
  return p
    ? `${TH_MONTHS[p.m - 1]} ${String(toBuddhistYear(p.y)).slice(-2)}`
    : "";
}

/** คลินิกไวรัสตับอักเสบใน HOSxP (clinicmember.clinic) */
const CLINIC_CODE = "022";

/**
 * เวลา → 'HH:mm' หรือ null
 * รับได้ทั้ง "10:35:00" (backend ใหม่) และ "1970-01-01T10:35:00.000Z" (backend เก่า / TIME ที่ Prisma ส่งเป็น Date)
 * ไม่แปลง timezone — คอลัมน์ TIME ไม่มีโซนเวลา ตัวเลขที่เก็บคือเวลาไทยอยู่แล้ว
 */
function hmOf(value: string | null | undefined): string | null {
  const m = /(?:^|T)(\d{2}):(\d{2})/.exec(value ?? "");
  return m ? `${m[1]}:${m[2]}` : null;
}

/** "10:35:00" → "10:35 น." */
const timeText = (value: string | null | undefined): string => {
  const hm = hmOf(value);
  return hm ? `${hm} น.` : "ไม่ระบุเวลา";
};

/** app_user ที่บันทึกผิดจากบั๊กเดิม ("undefined" / "[object Object]") ถือว่าไม่มี */
function cleanAppUser(value: string | null | undefined): string | null {
  const v = nonEmpty(value);
  return v && v !== "undefined" && v !== "null" && v !== "[object Object]"
    ? v
    : null;
}

/** วันนัดเทียบกับวันนี้ → ป้าย "วันนี้" / "พรุ่งนี้" / "อีก 3 วัน" / "5 วันที่แล้ว" */
type RelTone = "today" | "soon" | "future" | "past";

interface RelDay {
  text: string;
  tone: RelTone;
}

function relDay(value: string | null | undefined): RelDay | null {
  const p = partsOf(value);
  const t = partsOf(todayYmd());
  if (!p || !t) return null;
  const diff = Math.round((utcMs(p) - utcMs(t)) / 86_400_000);
  if (diff === 0) return { text: "วันนี้", tone: "today" };
  if (diff === 1) return { text: "พรุ่งนี้", tone: "soon" };
  if (diff > 1)
    return { text: `อีก ${diff} วัน`, tone: diff <= 7 ? "soon" : "future" };
  if (diff === -1) return { text: "เมื่อวาน", tone: "past" };
  return { text: `${-diff} วันที่แล้ว`, tone: "past" };
}

/** อายุเต็มปีเทียบกับวันนี้ */
function ageText(birthday: string | null | undefined): string {
  const b = partsOf(birthday);
  const t = partsOf(todayYmd());
  if (!b || !t) return "—";
  let age = t.y - b.y;
  if (t.m < b.m || (t.m === b.m && t.d < b.d)) age--;
  return age >= 0 ? `${age} ปี` : "—";
}

/* =====================================================================
 * ปีงบประมาณ: 1 ต.ค. (ปีก่อน) – 30 ก.ย. — ค่าในโค้ดเป็น ค.ศ.
 * ===================================================================== */

/** ปีงบแรกที่มีข้อมูล (backend เริ่ม 1 ต.ค. 2566 = ปีงบ 2567) */
const FIRST_FY = 2024;
/** "ทุกปีงบ" (ใช้ 0 แทน null เพราะ q-select มอง null เป็นยังไม่เลือก) */
const ALL_FY = 0;

const CURRENT_FY = (() => {
  const p = partsOf(todayYmd())!;
  return p.m >= 10 ? p.y + 1 : p.y;
})();

interface FyOption {
  label: string;
  range: string;
  value: number;
  /** คำที่ใช้ค้นหา (ไม่รวมช่วงวันที่ เพราะพิมพ์ "2568" จะไปตรงปีงบ 2569 ที่เริ่ม ต.ค. 2568 ด้วย) */
  keywords: string;
}

const FY_OPTIONS: FyOption[] = [
  {
    label: "ทุกปีงบ",
    range: `ต.ค. ${toBuddhistYear(FIRST_FY - 1)} – ปัจจุบัน`,
    value: ALL_FY,
    keywords: "ทุกปีงบ ทั้งหมด all"
  },
  ...Array.from({ length: Math.max(CURRENT_FY - FIRST_FY + 1, 0) }, (_, i) => {
    const ce = CURRENT_FY - i;
    const be = toBuddhistYear(ce);
    return {
      label: `ปีงบ ${be}`,
      range: `ต.ค. ${be - 1} – ก.ย. ${be}`,
      value: ce,
      keywords: `${be} ${ce}${ce === CURRENT_FY ? " ปัจจุบัน" : ""}`
    };
  })
];

/** ตัวเลือกที่กรองตามคำที่พิมพ์ */
const fyOptions = shallowRef<FyOption[]>(FY_OPTIONS);

/** ตัดคำนำหน้าที่ผู้ใช้มักพิมพ์ ("ปีงบประมาณ 2568", "พ.ศ.2568") + แปลงเลขไทยเป็นอารบิก */
function normalizeFyQuery(text: string): string {
  return text
    .toLowerCase()
    .replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 0x0e50))
    .replace(/ปีงบประมาณ|ปีงบ|พ\.ศ\.|ค\.ศ\./g, "")
    .replace(/\s+/g, "");
}

function filterFy(
  text: string,
  update: (fn: () => void, after?: (ref: QSelect) => void) => void
): void {
  const q = normalizeFyQuery(text);
  update(
    () => {
      fyOptions.value = q
        ? FY_OPTIONS.filter(o => o.keywords.toLowerCase().includes(q))
        : FY_OPTIONS;
    },
    // พิมพ์แล้วไฮไลต์ตัวแรกไว้ — กด Enter เลือกได้เลย
    ref => {
      if (q && ref.options && ref.options.length > 0) {
        ref.setOptionIndex(-1);
        ref.moveOptionSelection(1, true);
      }
    }
  );
}

const fyLabelOf = (fy: number): string =>
  fy === ALL_FY ? "ทุกปีงบประมาณ" : `ปีงบประมาณ ${toBuddhistYear(fy)}`;

/* =====================================================================
 * ฟอร์แมตทั่วไป
 * ===================================================================== */

type Sex = "1" | "2";

interface PersonName {
  pname: string | null;
  fname: string | null;
  lname: string | null;
}

function fullName(p: PersonName | null | undefined): string {
  if (!p) return "—";
  return `${p.pname ?? ""}${p.fname ?? ""} ${p.lname ?? ""}`.trim() || "—";
}

/** อักษรย่อจากชื่อจริง (ไม่ใช่คำนำหน้า) สำหรับอวาตาร์ — ข้ามสระหน้า เ แ โ ใ ไ */
function initialOf(p: PersonName | null | undefined): string {
  const name = (p?.fname ?? "").trim().replace(/^[เแโใไ]/, "");
  return name.charAt(0) || "?";
}

function normalizeSex(sex: unknown): Sex | null {
  const s = String(sex ?? "").trim();
  return s === "1" || s === "2" ? s : null;
}

const sexText = (sex: Sex | null): string =>
  sex === "1" ? "ชาย" : sex === "2" ? "หญิง" : "ไม่ระบุ";

/** 1-2345-xxxxx-67-8 */
function maskCid(cid: string | null | undefined): string {
  if (!cid) return "—";
  if (!/^\d{13}$/.test(cid)) return cid;
  return `${cid[0]}-${cid.slice(1, 5)}-xxxxx-${cid.slice(10, 12)}-${cid[12]}`;
}

/** 0812345678 → 081-234-5678 */
function formatPhone(phone: string): string {
  const p = phone.replace(/\D/g, "");
  if (p.length === 10) return `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`;
  if (p.length === 9) return `${p.slice(0, 2)}-${p.slice(2, 5)}-${p.slice(5)}`;
  return phone;
}

// สร้าง Intl ครั้งเดียว (toLocaleString สร้างใหม่ทุกครั้งที่เรียก)
const countFmt = new Intl.NumberFormat("th-TH");

const formatCount = (n: number): string => countFmt.format(n);

function nonEmpty(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

function toNumberOrNull(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * ชื่อแพทย์ HOSxP "ชื่อ  สกุล,ตำแหน่ง"
 *   คำย่อ (พญ / นพ / ทพ / ภก ...) → "พญ.ชื่อ สกุล"
 *   คำเต็ม (พยาบาล / เภสัชกร ...)  → "ชื่อ สกุล (พยาบาล)"
 */
function cleanDoctorName(name: string | null | undefined): string {
  if (!name) return "—";
  const [person = "", title = ""] = name
    .split(",")
    .map(s => s.replace(/\s+/g, " ").trim());
  if (!title) return person || "—";
  if (!person) return title;
  const isAbbr = title.replace(/\./g, "").length <= 4;
  return isAbbr
    ? `${title.endsWith(".") ? title : `${title}.`}${person}`
    : `${person} (${title})`;
}

/** ข้อความ error จาก API (NestJS ส่ง message เป็น string หรือ string[]) */
function errorMessage(err: unknown, fallback: string): string {
  if (isAxiosError<{ message?: string | string[] }>(err)) {
    if (err.response?.status === 401)
      return "เซสชันหมดอายุหรือยังไม่ได้เข้าสู่ระบบ";
    if (err.response?.status === 403)
      return err.response.data?.message?.toString() || "ไม่มีสิทธิ์ทำรายการนี้";
    const msg = err.response?.data?.message;
    if (Array.isArray(msg) && msg.length) return msg.join(", ");
    if (typeof msg === "string" && msg) return msg;
    return fallback;
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

/* =====================================================================
 * Types จาก API
 * ===================================================================== */

interface ApiLabHead {
  order_date: string | null;
  lab_order:
    | {
        lab_order_number: number;
        lab_items_code: number | string;
        lab_order_result: string | null;
        lab_items_name_ref: string | null;
        order_date: string | null;
      }[]
    | null;
  /** ยา/ค่าบริการของ VN เดียวกับใบสั่งนี้ */
  opitemrece?: ApiOpitemrece[] | null;
}

interface ApiPatient extends PersonName {
  hn: string;
  cid: string | null;
  mobile_phone_number: string | null;
  /** เบอร์บ้าน */
  hometel?: string | null;
  informaddr: string | null;
  birthday: string | null;
  sex: string | null;
}

interface ApiDoctor {
  code: string;
  name: string | null;
  licenseno: string | null;
}

/** ซักประวัติ / สัญญาณชีพ (opdscreen) */
interface VitalSign {
  vn: string | null;
  hn: string | null;
  vstdate: string | null;
  vsttime: string | null;
  bpd: number | null;
  bps: number | null;
  bw: number | null;
  pulse: number | null;
  temperature: number | null;
}

/** ผลคำนวณจาก db2.labResult (ผูกกับ VN ที่ออกนัด) */
interface LabScore {
  /** FIB-4 (เก็บในคอลัมน์ FIB-A) */
  fib_a: number | string | null;
  apri: number | string | null;
  ast: number | null;
  alt: number | null;
  /** /µL เช่น 267000 */
  plt: number | null;
}

interface ApiOpitemrece {
  hos_guid: string;
  vn: string | null;
  icode: string | null;
  qty: number | null;
  drugusage: string | null;
  vstdate: string | null;
  vsttime: string | null;
  drugitem: {
    icode: string;
    name: string | null;
    strength: string | null;
    units: string | null;
    unitprice: number | null;
    dosageform: string | null;
  } | null;
  nondrugitem: { icode: string; name: string | null } | null;
}

/** ยารักษาไวรัสตับอักเสบ (opitemrece icode 1670002) — backend เลือกให้ 1 รายการ */
type ApiHepDrug = Omit<ApiOpitemrece, "nondrugitem">;

interface ApiAppointment {
  oapp_id: number;
  hn: string | null;
  vn: string | null;
  vstdate: string | null;
  nextdate: string | null;
  nexttime: string | null;
  doctor: string | null;
  app_cause: string | null;
  app_user: string | null;
  contact_point: string | null;
  note1: string | null;
  note2: string | null;
  patient: ApiPatient | null;
  /** backend เดิม */
  doctorProfile?: ApiDoctor | null;
  /** backend ใหม่ (toResponse: doctor_info → doctorInfo) */
  doctorInfo?: ApiDoctor | null;
  /** วันลงทะเบียนคลินิก 038 ครั้งแรก (clinicmember.regdate) */
  regdate?: string | null;
  /** backend ใหม่: แถว db2.appointment ทั้งก้อน (หรือรหัสสถานะ) */
  status?: ApiStatusRecord | string | null;
  lab_head: ApiLabHead[] | null;
  lab_result?: LabScore | null;
  /** visit ที่ออกนัด + visit วันที่นัด */
  opdscreen?: VitalSign[] | null;
  /** ยารักษาไวรัสตับอักเสบ: visit ที่มาตามนัด → visit อื่นในวันนัด → visit ที่ออกนัด */
  hepDrug?: ApiHepDrug | null;
  /** backend: มี visit วันนัด (ไม่ใช่ VN ที่ออกนัด) */
  attended?: boolean | null;
  /** VN ที่มาตามนัด */
  attended_vn?: string | null;
  /** ผลตรวจวันนัด (ใบสั่งที่สั่งตรวจวันที่ = วันนัด) */
  attended_lab_head?: ApiLabHead[] | null;
  /** FIB-4 / APRI ของวันนัด */
  attended_lab_result?: LabScore | null;
  /** VN ของวันนัด (มาตามนัด → ใบสั่งแล็บวันนัด) */
  lab_day_vn?: string | null;
  /** สถานะนัดที่บันทึกใน db2 (SCHEDULED ...) */
  appointment_status?: string | null;
  /** ข้อความไทยจาก backend เช่น "อยู่ระหว่างการนัด" */
  appointment_status_label?: string | null;
  /** รายละเอียดสถานะ "อื่นๆ" (db2.appointment.note3) */
  note3?: string | null;
}

/** แถว db2.appointment — ชื่อฟิลด์ต่างกันตามรุ่น backend จึงรับไว้หลายชื่อ */
interface ApiStatusRecord {
  status?: string | null;
  appointmentStatus?: string | null;
  appointment_status?: string | null;
  label?: string | null;
  appointment_status_label?: string | null;
  note3?: string | null;
  comment?: string | null;
}

/** แพทย์ของนัด (รองรับทั้งชื่อเดิม / ชื่อใหม่) */
const doctorOf = (a: ApiAppointment): ApiDoctor | null =>
  a.doctorProfile ?? a.doctorInfo ?? null;

/** สถานะนัด + ข้อความ + รายละเอียด "อื่นๆ" จาก API ทั้งรูปแบบเดิมและใหม่ */
function statusOf(a: ApiAppointment): {
  code: string | null;
  label: string | null;
  note: string | null;
} {
  const s = a.status;
  const rec: ApiStatusRecord | null = s && typeof s === "object" ? s : null;
  return {
    code:
      a.appointment_status ??
      (typeof s === "string" ? s : null) ??
      rec?.status ??
      rec?.appointmentStatus ??
      rec?.appointment_status ??
      null,
    label: nonEmpty(
      a.appointment_status_label ?? rec?.appointment_status_label ?? rec?.label
    ),
    note: nonEmpty(a.note3 ?? rec?.note3 ?? rec?.comment)
  };
}

interface ApiAppointmentPage {
  data: ApiAppointment[];
  total: number;
  page: number;
  limit: number;
}

/* =====================================================================
 * ผลแล็บ
 * ===================================================================== */

/** ต้องตรงกับ LAB_FILTER ฝั่ง backend */
const LAB_ITEMS = [
  { code: 228, label: "HBs-Ag (ICT)", short: "HBs-Ag", group: "screen" },
  { code: 230, label: "Anti-HCV (ICT)", short: "Anti-HCV", group: "screen" },
  { code: 897, label: "HCV viral load", short: "HCV VL", group: "screen" },
  { code: 99, label: "SGOT (AST)", short: "AST", group: "liver" },
  { code: 100, label: "SGPT (ALT)", short: "ALT", group: "liver" },
  { code: 11, label: "PLT Count", short: "PLT", group: "liver" }
] as const;

type ResultKind = "positive" | "negative" | "pending" | "value" | "other";
type Tone = "danger" | "success" | "warning" | "outline" | "neutral";

const RESULT_TONE: Record<ResultKind, Tone> = {
  positive: "danger",
  negative: "success",
  pending: "outline",
  value: "neutral",
  other: "warning"
};

const RESULT_ICON: Record<ResultKind, string> = {
  positive: "warning",
  negative: "check_circle",
  pending: "schedule",
  value: "",
  other: "info"
};

function resultKind(result: string | null | undefined): ResultKind {
  const r = result?.trim().toLowerCase();
  if (!r) return "pending";
  // ตรวจ negative ก่อน เพราะ "not detected" มีคำว่า detected
  if (
    r.startsWith("neg") ||
    ["non-reactive", "nonreactive", "not reactive"].includes(r) ||
    r.includes("not detect") ||
    r.includes("undetect")
  ) {
    return "negative";
  }
  if (r.startsWith("pos") || r === "reactive" || r === "detected")
    return "positive";
  // ตัวเลขล้วน (AST / ALT / PLT) → สีกลาง
  if (/^[<>]?\s*\d[\d,]*(\.\d+)?$/.test(r)) return "value";
  return "other"; // เช่น ค่า HCV viral load
}

interface AppointmentLab {
  code: number;
  order_date: string | null;
  /** ข้อความที่แสดง ("รอผล" เมื่อยังไม่มีผล) */
  text: string;
  positive: boolean;
  tone: Tone;
  icon: string;
}

function toLab(
  code: number,
  result: string | null,
  orderDate: string | null
): AppointmentLab {
  const kind = resultKind(result);
  return {
    code,
    order_date: orderDate,
    text: result?.trim() || "รอผล",
    positive: kind === "positive",
    tone: RESULT_TONE[kind],
    icon: RESULT_ICON[kind]
  };
}

/** 1 ช่องผลแล็บ (เรียงตาม LAB_ITEMS) — lab = null คือไม่ได้ตรวจ */
interface LabCell {
  code: number;
  label: string;
  short: string;
  /** screen = ผลคัดกรองไวรัส, liver = ค่าตับ (ใช้คำนวณ FIB-4 / APRI) */
  group: "screen" | "liver";
  lab: AppointmentLab | null;
}

/* =====================================================================
 * FIB-4 / APRI
 * เกณฑ์ทั่วไป ใช้ระบายสีเท่านั้น — การแปลผลจริงขึ้นกับแพทย์
 *   FIB-4: < 1.30 ต่ำ, 1.30–2.67 ก้ำกึ่ง, > 2.67 สูง
 *   APRI : < 0.5 ต่ำ, 0.5–1.5 ก้ำกึ่ง, > 1.5 สูง
 * ===================================================================== */

type ScoreKey = "fib4" | "apri";
type ScoreLevel = "low" | "mid" | "high" | "none";

const SCORE_OPTIONS = [
  { key: "fib4", label: "FIB-4", low: 1.3, high: 2.67 },
  { key: "apri", label: "APRI", low: 0.5, high: 1.5 }
] as const satisfies readonly {
  key: ScoreKey;
  label: string;
  low: number;
  high: number;
}[];

const SCORE_LEVEL_TEXT: Record<ScoreLevel, string> = {
  low: "ความเสี่ยงต่ำ",
  mid: "ก้ำกึ่ง",
  high: "ความเสี่ยงสูง",
  none: "ยังไม่มีผล"
};

const SCORE_LEVEL_TONE: Record<ScoreLevel, Tone> = {
  low: "success",
  mid: "warning",
  high: "danger",
  none: "outline"
};

interface ScoreCell {
  key: ScoreKey;
  label: string;
  value: number | null;
  /** "1.23" / "—" */
  text: string;
  /** "ความเสี่ยงต่ำ" ... */
  levelText: string;
  tone: Tone;
}

function toScoreCell(
  r: LabScore | null | undefined,
  opt: (typeof SCORE_OPTIONS)[number]
): ScoreCell {
  const value = toNumberOrNull(opt.key === "fib4" ? r?.fib_a : r?.apri);
  const level: ScoreLevel =
    value === null
      ? "none"
      : value < opt.low
        ? "low"
        : value > opt.high
          ? "high"
          : "mid";
  return {
    key: opt.key,
    label: opt.label,
    value,
    text: value === null ? "—" : value.toFixed(2),
    levelText: SCORE_LEVEL_TEXT[level],
    tone: SCORE_LEVEL_TONE[level]
  };
}

/** "AST 32 · ALT 41 · PLT 267,000" */
function scoreInputsText(r: LabScore | null | undefined): string {
  if (!r) return "";
  const plt = r.plt != null ? Number(r.plt).toLocaleString("en-US") : "—";
  return `AST ${r.ast ?? "—"} · ALT ${r.alt ?? "—"} · PLT ${plt}`;
}

/** หัวคอลัมน์คะแนน (ใช้ในตาราง) */

/* =====================================================================
 * การมาตามนัด — ใช้ attended / attended_vn จาก backend (ไม่แสดงเป็นป้าย)
 * ใช้แสดงสัญญาณชีพวันที่มาตามนัด และเติม VN ตอน "ออกนัดใหม่"
 * ===================================================================== */

function attendanceFromApi(a: ApiAppointment, opd: readonly VitalSign[]) {
  const attended = a.attended === true;
  const attendedVn = attended ? (a.attended_vn ?? null) : null;
  return {
    attended,
    attended_vn: attendedVn,
    attended_vitals: attendedVn
      ? (opd.find(o => o.vn === attendedVn) ?? null)
      : null
  };
}

/* =====================================================================
 * สถานะนัดที่เจ้าหน้าที่บันทึก (db2.appointment · enum AppointmentStatus)
 * API ส่งเป็นรหัส (SCHEDULED ...) — ข้อความไทยตรงกับ @map ใน schema
 * ===================================================================== */

const APPOINTMENT_STATUSES = [
  "SCHEDULED",
  "IN_TREATMENT",
  "WAITING_DRUG",
  "ATTENDED",
  "MISSED",
  "CURED",
  "OTHER"
] as const;

type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
type StatusTone =
  | "info"
  | "treat"
  | "warning"
  | "success"
  | "danger"
  | "accent"
  | "neutral";

interface StatusMeta {
  value: AppointmentStatus;
  label: string;
  icon: string;
  tone: StatusTone;
}

const STATUS_META: Record<AppointmentStatus, StatusMeta> = {
  SCHEDULED: {
    value: "SCHEDULED",
    label: "อยู่ระหว่างการนัด",
    icon: "event_note",
    tone: "info"
  },
  IN_TREATMENT: {
    value: "IN_TREATMENT",
    label: "อยู่ระหว่างการรักษา",
    icon: "healing",
    tone: "treat"
  },
  WAITING_DRUG: {
    value: "WAITING_DRUG",
    label: "รอรับยา",
    icon: "hourglass_top",
    tone: "warning"
  },
  ATTENDED: {
    value: "ATTENDED",
    label: "มาตามนัด",
    icon: "how_to_reg",
    tone: "success"
  },
  MISSED: {
    value: "MISSED",
    label: "ขาดนัด",
    icon: "person_off",
    tone: "danger"
  },
  CURED: {
    value: "CURED",
    label: "รักษาหาย",
    icon: "verified",
    tone: "accent"
  },
  OTHER: {
    value: "OTHER",
    label: "อื่นๆ",
    icon: "more_horiz",
    tone: "neutral"
  }
};

/** ตัวเลือกของ q-select (ฟอร์ม / ตัวกรอง) */
const STATUS_OPTIONS = APPOINTMENT_STATUSES.map(s => STATUS_META[s]);

/** ตัวกรองพิเศษ: นัดที่ยังไม่มีสถานะ (ยังไม่มีใน db2.appointment) → ส่ง no_status=true */
const NO_STATUS = "NONE" as const;
type StatusFilter = AppointmentStatus | typeof NO_STATUS;

const isAppointmentStatus = (v: unknown): v is AppointmentStatus =>
  typeof v === "string" &&
  (APPOINTMENT_STATUSES as readonly string[]).includes(v);

/**
 * สถานะจาก API → ค่าในแถว (ไม่มี / ไม่รู้จัก = null → ไม่แสดงป้าย)
 * ข้อความ: ใช้ของ backend ถ้ามี ไม่มีก็ใช้ข้อความไทยในหน้าเว็บ (backend ใหม่ส่งแค่รหัส)
 */
function toApptStatus(
  code: string | null,
  label: string | null
): {
  appointment_status: AppointmentStatus | null;
  appt_status: StatusMeta | null;
} {
  if (!isAppointmentStatus(code))
    return { appointment_status: null, appt_status: null };
  return {
    appointment_status: code,
    appt_status: {
      ...STATUS_META[code],
      label: label ?? STATUS_META[code].label
    }
  };
}

/* =====================================================================
 * ยา / ค่าบริการ
 * ===================================================================== */

type ItemKind = "drug" | "nondrug" | "unknown";

const ITEM_KIND_ORDER: Record<ItemKind, number> = {
  drug: 0,
  nondrug: 1,
  unknown: 2
};

interface OpItem {
  key: string;
  kind: ItemKind;
  name: string;
  /** "500 mg · TAB · วิธีใช้ 0011" */
  detail: string;
  /** "30 TAB" */
  qtyText: string;
}

function toOpItem(o: ApiOpitemrece, index: number): OpItem {
  const d = o.drugitem;
  const n = o.nondrugitem;
  const icode = o.icode ?? "";
  const qty = toNumberOrNull(o.qty);
  const units = nonEmpty(d?.units);
  const usage = nonEmpty(o.drugusage);
  return {
    key: o.hos_guid || `${icode}-${index}`,
    kind: d ? "drug" : n ? "nondrug" : "unknown",
    name: nonEmpty(d?.name ?? n?.name) ?? `รหัส ${icode || "—"}`,
    detail: [
      nonEmpty(d?.strength),
      nonEmpty(d?.dosageform),
      usage ? `วิธีใช้ ${usage}` : null
    ]
      .filter(Boolean)
      .join(" · "),
    qtyText:
      qty == null ? "—" : `${formatCount(qty)}${units ? ` ${units}` : ""}`
  };
}

/** ยารักษาไวรัสตับอักเสบที่แสดงบนหน้าจอ */
interface HepDrug {
  /** VN ที่รับยา (ใช้นับ VN ไม่ซ้ำเมื่อไม่มี /appointment/total) */
  vn: string | null;
  /** ชื่อเต็ม เช่น "SOF/VEL (GPO-HepC)" */
  name: string;
  /** ชื่อย่อในตาราง (ตัดวงเล็บท้าย) เช่น "SOF/VEL" */
  short: string;
  /** "400+100 mg. · TABLETS" */
  detail: string;
  /** "84 เม็ด" */
  qtyText: string;
  /** "รับเมื่อ 4 พ.ย. 2569 (วันที่ออกนัด)" */
  whenText: string;
}

function toHepDrug(
  d: ApiHepDrug | null | undefined,
  issuedVn: string | null
): HepDrug | null {
  if (!d) return null;
  const name = nonEmpty(d.drugitem?.name) ?? `รหัส ${d.icode ?? "—"}`;
  const qty = toNumberOrNull(d.qty);
  const units = nonEmpty(d.drugitem?.units);
  const where =
    d.vn && issuedVn && d.vn === issuedVn ? "วันที่ออกนัด" : "วันนัด";
  return {
    vn: d.vn,
    name,
    short: name.replace(/\s*\(.*\)\s*$/, "") || name,
    detail: [nonEmpty(d.drugitem?.strength), nonEmpty(d.drugitem?.dosageform)]
      .filter(Boolean)
      .join(" · "),
    qtyText:
      qty == null ? "—" : `${formatCount(qty)}${units ? ` ${units}` : ""}`,
    whenText: `รับเมื่อ ${formatDate(d.vstdate)} (${where})`
  };
}

/* =====================================================================
 * แถวหน้าจอ (1 แถว = 1 เลขที่นัด) — คำนวณทุกอย่างครั้งเดียวตอนโหลด
 * ===================================================================== */

interface Appointment extends PersonName {
  oapp_id: number;
  hn: string;
  vn: string;
  vstdate: string | null;
  nextdate: string | null;
  nexttime: string | null;
  /** วันนัดเทียบกับวันนี้ (คำนวณตอนโหลด) */
  rel: RelDay | null;
  /** รหัสแพทย์ */
  doctor: string | null;
  /** ชื่อแพทย์ที่จัดรูปแล้ว */
  doctor_name: string;
  app_cause: string | null;
  app_user: string | null;
  contact_point: string | null;
  note1: string | null;
  note2: string | null;
  /** note1 + note2 */
  notes: string;

  cid: string | null;
  mobile_phone_number: string | null;
  /** เบอร์บ้าน */
  hometel: string | null;
  /** เบอร์ที่ใช้โทร: มือถือก่อน ไม่มีใช้เบอร์บ้าน */
  phone: string | null;
  informaddr: string | null;
  birthday: string | null;
  sex: Sex | null;

  /** backend: มาตามนัดแล้ว */
  attended: boolean;
  attended_vn: string | null;
  /** visit ที่ออกนัด */
  vitals: VitalSign | null;
  /** visit ที่มาตามนัด */
  attended_vitals: VitalSign | null;

  /** ทุกรายการตามลำดับ LAB_ITEMS (dialog รายละเอียดนัด) */
  labCells: LabCell[];
  labCount: number;
  has_positive: boolean;
  scoreCells: ScoreCell[];
  has_score: boolean;
  score_inputs: string;

  /** ผลตรวจวันนัด (เรียงตาม LAB_ITEMS · ยังไม่มี = ช่องว่าง) */
  attended_labCells: LabCell[];
  attended_labCount: number;
  attended_scoreCells: ScoreCell[];
  attended_has_score: boolean;
  attended_score_inputs: string;
  /** VN ของวันนัด (มาตามนัด / มาตรวจแล็บวันนัด) — ไม่มี = null */
  day_vn: string | null;
  /** ผลตรวจวันนัดที่มีผล (ตาราง / การ์ด) */
  day_labs: LabCell[];

  /** ยารักษาไวรัสตับอักเสบ (icode 1670002) — ไม่มี = null */
  hep_drug: HepDrug | null;
  /** วันลงทะเบียนคลินิก 038 'YYYY-MM-DD' */
  regdate: string | null;
  /** สถานะนัดที่บันทึก (db2) — ยังไม่มีแถวใน db2 = null */
  appointment_status: AppointmentStatus | null;
  /** ป้ายของสถานะนัด (ข้อความ / ไอคอน / สี) — ไม่มีสถานะ = null (ไม่แสดงป้าย) */
  appt_status: StatusMeta | null;
  /** รายละเอียดสถานะ "อื่นๆ" */
  note3: string | null;
  /** ยา/ค่าบริการอื่น (ไม่รวม hep_drug ที่แสดงแยกแล้ว) */
  items: OpItem[];
}

/**
 * lab_head[].lab_order[] → ช่องผลแล็บตามลำดับ LAB_ITEMS (ผลล่าสุดของแต่ละรายการ)
 * ใช้ทั้งแล็บของ visit ที่ออกนัด และแล็บของ visit ที่มาตามนัด
 */
function toLabCells(heads: readonly ApiLabHead[] | null | undefined): {
  labs: AppointmentLab[];
  labCells: LabCell[];
} {
  const labs: AppointmentLab[] = [];
  for (const h of heads ?? []) {
    for (const o of h.lab_order ?? []) {
      labs.push(
        toLab(
          Number(o.lab_items_code),
          o.lab_order_result,
          o.order_date ?? h.order_date
        )
      );
    }
  }
  // ใหม่ → เก่า → find ได้ผลครั้งล่าสุดของแต่ละรายการ
  labs.sort((x, y) => (y.order_date ?? "").localeCompare(x.order_date ?? ""));
  const labCells: LabCell[] = LAB_ITEMS.map(item => ({
    ...item,
    lab: labs.find(l => l.code === item.code) ?? null
  }));
  return { labs, labCells };
}

/** ช่องผลตรวจวันนัดที่มีผลจริง (dialog) */
const attendedCells = (row: Appointment): LabCell[] =>
  row.attended_labCells.filter(c => c.lab !== null);

function toAppointment(a: ApiAppointment): Appointment {
  const { labs, labCells } = toLabCells(a.lab_head);
  const scoreCells = SCORE_OPTIONS.map(opt => toScoreCell(a.lab_result, opt));

  // ผลตรวจวันนัด (backend: ใบสั่งของ HN ที่สั่งตรวจวันที่ = วันนัด — ไม่ขึ้นกับการซักประวัติ)
  const attendedLabs = toLabCells(a.attended_lab_head);
  const attendedScoreCells = SCORE_OPTIONS.map(opt =>
    toScoreCell(a.attended_lab_result, opt)
  );

  // ยาอยู่ใน lab_head[].opitemrece — ใบสั่งใน VN เดียวกันได้ชุดเดียวกัน จึงตัดซ้ำด้วย hos_guid
  const opitems = new Map<string, ApiOpitemrece>();
  for (const h of a.lab_head ?? []) {
    for (const o of h.opitemrece ?? []) {
      const key =
        o.hos_guid || `${o.vn ?? ""}-${o.icode ?? ""}-${o.vsttime ?? ""}`;
      if (!opitems.has(key)) opitems.set(key, o);
    }
  }
  // ยาตับอักเสบแสดงในหัวข้อของตัวเองแล้ว → ไม่ให้ซ้ำในรายการยาและค่าบริการ
  if (a.hepDrug?.hos_guid) opitems.delete(a.hepDrug.hos_guid);

  const items = Array.from(opitems.values())
    .map(toOpItem)
    .sort(
      (x, y) =>
        ITEM_KIND_ORDER[x.kind] - ITEM_KIND_ORDER[y.kind] ||
        x.name.localeCompare(y.name, "th")
    );

  const p = a.patient;
  const hn = p?.hn ?? a.hn ?? "";
  const opd = a.opdscreen ?? [];
  const attendance = attendanceFromApi(a, opd);
  const st = statusOf(a);
  const hm = hmOf(a.nexttime);

  return {
    oapp_id: a.oapp_id,
    hn,
    vn: a.vn ?? "",
    vstdate: ymdOf(a.vstdate),
    nextdate: ymdOf(a.nextdate),
    nexttime: hm ? `${hm}:00` : null,
    rel: relDay(a.nextdate),
    doctor: a.doctor,
    doctor_name: cleanDoctorName(doctorOf(a)?.name),
    app_cause: a.app_cause,
    app_user: cleanAppUser(a.app_user),
    contact_point: a.contact_point ?? null,
    note1: a.note1,
    note2: a.note2,
    notes: [a.note1, a.note2]
      .map(n => n?.trim())
      .filter(Boolean)
      .join("\n"),

    pname: p?.pname ?? null,
    fname: p?.fname ?? null,
    lname: p?.lname ?? null,
    cid: p?.cid ?? null,
    mobile_phone_number: nonEmpty(p?.mobile_phone_number),
    hometel: nonEmpty(p?.hometel),
    phone: nonEmpty(p?.mobile_phone_number) ?? nonEmpty(p?.hometel),
    informaddr: nonEmpty(p?.informaddr),
    birthday: p?.birthday ?? null,
    sex: normalizeSex(p?.sex),

    ...attendance,
    vitals: a.vn ? (opd.find(o => o.vn === a.vn) ?? null) : null,

    labCells,
    labCount: labs.length,
    has_positive: labs.some(l => l.positive),
    scoreCells,
    has_score: scoreCells.some(s => s.value !== null),
    score_inputs: scoreInputsText(a.lab_result),

    attended_labCells: attendedLabs.labCells,
    attended_labCount: attendedLabs.labs.length,
    attended_scoreCells: attendedScoreCells,
    attended_has_score: attendedScoreCells.some(s => s.value !== null),
    attended_score_inputs: scoreInputsText(a.attended_lab_result),
    day_vn:
      nonEmpty(a.lab_day_vn) ??
      (a.attended === true ? nonEmpty(a.attended_vn) : null),
    day_labs: attendedLabs.labCells.filter(c => c.lab !== null),

    hep_drug: toHepDrug(a.hepDrug, a.vn),
    regdate: ymdOf(a.regdate),
    ...toApptStatus(st.code, st.label),
    note3: st.note,
    items
  };
}

/** การ์ดสัญญาณชีพ: วันที่ออกนัด + วันที่มาตามนัด (VN เดียวกัน → การ์ดเดียว) */
function vitalCards(
  row: Appointment
): { key: "issue" | "attend"; title: string; data: VitalSign }[] {
  const { vitals, attended_vitals: attended } = row;
  const same = !!vitals && !!attended && vitals.vn === attended.vn;
  const cards: { key: "issue" | "attend"; title: string; data: VitalSign }[] =
    [];
  if (vitals)
    cards.push({
      key: "issue",
      title: same ? "วันที่ออกนัด / มาตามนัด" : "วันที่ออกนัด",
      data: vitals
    });
  if (attended && !same)
    cards.push({ key: "attend", title: "วันที่มาตามนัด", data: attended });
  return cards;
}

const bpText = (v: VitalSign): string =>
  v.bps != null && v.bpd != null ? `${v.bps}/${v.bpd} mmHg` : "—";
const numText = (n: number | null, unit: string): string =>
  n != null ? `${n} ${unit}` : "—";

/* #####################################################################
 * ส่วนที่ 2: รายชื่อแพทย์ — โหลดทั้งหมดครั้งเดียวจาก GET /doctor/* แล้วกรองในหน้า
 ##################################################################### */

const ALL_DOCTORS_TERM = "*";

/** ไม่สนช่องว่างซ้อน / ตัวพิมพ์ */
const normalize = (s: string): string =>
  s.replace(/\s+/g, " ").trim().toLowerCase();

interface DoctorOption {
  value: string;
  /** ชื่อที่จัดรูปแล้ว (สั้น ไม่ถูกตัดในช่อง) */
  label: string;
  licenseno: string | null;
  /** ชื่อ + รหัส + เลขใบอนุญาต สำหรับค้น */
  search: string;
}

async function searchDoctors(term: string): Promise<ApiDoctor[]> {
  const { data } = await api.get<{ doctor: ApiDoctor[] | ApiDoctor | null }>(
    `/doctor/${encodeURIComponent(term)}`
  );
  const doctor = data?.doctor;
  // กัน backend คืนแพทย์คนเดียวเป็น object แทน array
  return Array.isArray(doctor) ? doctor : doctor ? [doctor] : [];
}

function useDoctors() {
  const doctorMap = shallowRef(new Map<string, ApiDoctor>());
  const filterTerm = ref("");
  const loading = ref(false);
  /** โหลดครบแล้วหรือยัง (ไม่สำเร็จ = false → ลองใหม่ตอนเปิด dropdown ครั้งถัดไป) */
  const allLoaded = ref(false);
  let allRequest: Promise<void> | null = null;
  let seq = 0;

  /** รวมรายชื่อ — ข้อมูลใหม่เติมช่องที่ของเดิมว่างอยู่ */
  function merge(list: readonly (ApiDoctor | null | undefined)[]): void {
    const next = new Map(doctorMap.value);
    let changed = false;
    for (const d of list) {
      if (!d?.code) continue;
      const old = next.get(d.code);
      if (!old || (!old.licenseno && d.licenseno) || (!old.name && d.name)) {
        next.set(d.code, { ...old, ...d });
        changed = true;
      }
    }
    if (changed) doctorMap.value = next;
  }

  /** เรียกซ้ำระหว่างกำลังโหลด = รอ request เดิม */
  function loadAll(): Promise<void> {
    if (allLoaded.value) return Promise.resolve();
    allRequest ??= (async () => {
      loading.value = true;
      try {
        const found = await searchDoctors(ALL_DOCTORS_TERM);
        merge(found);
        allLoaded.value = found.length > 0;
        if (!found.length)
          console.warn(
            `[doctor] GET /doctor/${ALL_DOCTORS_TERM} ได้ผลว่าง — ใช้การค้นตามคำแทน`
          );
      } catch (err) {
        console.warn("[doctor] โหลดรายชื่อแพทย์ไม่สำเร็จ", err);
      } finally {
        loading.value = false;
        allRequest = null;
      }
    })();
    return allRequest;
  }

  const options = computed<DoctorOption[]>(() =>
    Array.from(doctorMap.value.values())
      .map(d => {
        const label = cleanDoctorName(d.name);
        return {
          value: d.code,
          label: label === "—" ? `รหัส ${d.code}` : label,
          licenseno: d.licenseno,
          search: normalize(
            `${label} ${d.name ?? ""} ${d.code} ${d.licenseno ?? ""}`
          )
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label, "th"))
  );

  function match(term: string): DoctorOption[] {
    const f = normalize(term);
    return f ? options.value.filter(o => o.search.includes(f)) : options.value;
  }

  const filteredOptions = computed(() => match(filterTerm.value));

  /**
   * @filter ของ q-select
   * ว่าง → แสดงทั้งหมด / พิมพ์ → กรองในหน้า, ไม่เจอ → ค้นผ่าน API แล้วรวมเข้ารายชื่อ
   */
  async function onFilter(
    val: string,
    update: (fn: () => void) => void
  ): Promise<void> {
    const current = ++seq;
    const term = val.trim();
    await loadAll();

    if (term && (!allLoaded.value || !match(term).length)) {
      loading.value = true;
      try {
        const found = await searchDoctors(term);
        if (current === seq) merge(found);
      } catch (err) {
        console.warn("[doctor] ค้นหาแพทย์ไม่สำเร็จ", err);
      } finally {
        if (current === seq) loading.value = false;
      }
    }

    if (current === seq) update(() => (filterTerm.value = term));
  }

  /** รู้รายชื่อครบแล้ว และไม่มีรหัสนี้ (ใช้ validate กันพิมพ์ผิด) */
  const isUnknown = (code: string): boolean =>
    allLoaded.value && !doctorMap.value.has(code);

  /** ข้อความใต้ช่อง: "รหัส 123 · ใบอนุญาต ว.4567" */
  function hintOf(code: string): string {
    const d = code ? doctorMap.value.get(code) : undefined;
    if (!d) return code ? `รหัส ${code}` : "พิมพ์ชื่อ รหัส หรือเลขใบอนุญาต";
    return `รหัส ${d.code}${d.licenseno ? ` · ใบอนุญาต ${d.licenseno}` : ""}`;
  }

  return { loading, filteredOptions, merge, onFilter, isUnknown, hintOf };
}

/* #####################################################################
 * ส่วนที่ 3: หน้าจอ
 ##################################################################### */

const $q = useQuasar();

/**
 * จุดเปลี่ยน layout — ต้องตรงกับ @container / @media ใน <style>
 *
 * หน้าเพจวัดจาก "ความกว้างของหน้าเอง" ไม่ใช่ความกว้างจอ เพราะเมนูข้าง (MainLayout)
 * อาจกินพื้นที่ไปแล้ว เช่น จอ 1280 + เมนู 300 = หน้าเหลือ 980
 *   page < compact : แบบมือถือ (ปุ่มเพิ่มนัดลอย, ตัวกรองซ้อนกัน)
 *   page < table   : แสดงเป็นการ์ด
 *   page ≥ wide    : แสดงคอลัมน์แพทย์แยก (เล็กกว่านี้แสดงใต้ชื่อผู้ป่วย)
 * dialog เต็มจอวัดจากความกว้างจอ (dialog ลอยทับทั้งจอ ไม่ได้อยู่ในหน้า)
 */
const BREAKPOINTS = {
  compact: 600,
  table: 1040,
  wide: 1280,
  phone: 768
} as const;

/** ความกว้างของ q-page (เริ่มจากความกว้างจอ จนกว่า resize observer จะวัดได้) */
const pageWidth = ref($q.screen.width);
function onPageResize(size: { width: number }): void {
  if (size.width > 0) pageWidth.value = size.width;
}

const isCompact = computed(() => pageWidth.value < BREAKPOINTS.compact);
const isCardView = computed(() => pageWidth.value < BREAKPOINTS.table);
const isWide = computed(() => pageWidth.value >= BREAKPOINTS.wide);
/** จอโทรศัพท์ — dialog เต็มจอ / ปุ่มใน dialog เหลือแค่ไอคอน */
const isMobile = computed(() => $q.screen.width < BREAKPOINTS.phone);

const doctors = useDoctors();

/* =====================================================================
 * รายการนัด (แบ่งหน้าฝั่ง server)
 * ===================================================================== */

const searchQuery = ref<string | null>("");
const financialYear = ref<number>(ALL_FY);

const fyLabel = computed(() => fyLabelOf(financialYear.value));
/** กรองตามสถานะนัด (null = ทุกสถานะ · NO_STATUS = ยังไม่มีสถานะ) */
const statusFilter = ref<StatusFilter | null>(null);

const hasSearch = computed(
  () => !!searchQuery.value?.trim() || !!statusFilter.value
);
const emptyText = computed(() => {
  if (statusFilter.value && !searchQuery.value?.trim()) {
    const label =
      statusFilter.value === NO_STATUS
        ? "ยังไม่มีสถานะ"
        : STATUS_META[statusFilter.value].label;
    return `ไม่พบนัดสถานะ "${label}" ใน${fyLabel.value}`;
  }
  if (hasSearch.value) return "ไม่พบนัดที่ตรงกับเงื่อนไข";
  return financialYear.value === ALL_FY
    ? "ยังไม่มีข้อมูลนัด"
    : `ยังไม่มีนัดใน${fyLabel.value}`;
});

const rows = shallowRef<Appointment[]>([]);
const total = ref(0);
const loading = ref(false);
const pagination = ref({ page: 1, rowsPerPage: 10, rowsNumber: 0 });

/**
 * q-table ส่ง pagination ทั้งก้อน (มี sortBy / descending และ rowsNumber เป็น optional)
 * เก็บเฉพาะ page / rowsPerPage — rowsNumber มาจาก server เท่านั้น
 */
function onPaginationUpdate(p: { page?: number; rowsPerPage?: number }): void {
  pagination.value = {
    ...pagination.value,
    page: p.page ?? pagination.value.page,
    rowsPerPage: p.rowsPerPage ?? pagination.value.rowsPerPage
  };
}

/**
 * ตัวกรองที่ส่งให้ทั้ง /appointment และ /appointment/total (ต้องตรงกันเสมอ)
 * ชื่อ param ต้องตรงกับ PaginationAppointmentDto: search / status / no_status / financialYear (ค.ศ.)
 */
const filterParams = () => ({
  search: searchQuery.value?.trim() || undefined,
  status:
    statusFilter.value && statusFilter.value !== NO_STATUS
      ? statusFilter.value
      : undefined,
  no_status: statusFilter.value === NO_STATUS ? true : undefined,
  financialYear:
    financialYear.value === ALL_FY ? undefined : financialYear.value
});

/** ยกเลิกคำขอเก่าเมื่อมีคำขอใหม่ (พิมพ์ค้นเร็ว ๆ ผลไม่สลับกัน) */
let listController: AbortController | null = null;

async function reload(): Promise<void> {
  listController?.abort();
  const current = new AbortController();
  listController = current;
  loading.value = true;

  try {
    const { data } = await api.get<{ appointment: ApiAppointmentPage }>(
      "/appointment",
      {
        signal: current.signal,
        params: {
          page: pagination.value.page,
          limit: pagination.value.rowsPerPage,
          ...filterParams()
        }
      }
    );
    if (current.signal.aborted) return;

    const result = data?.appointment;
    if (!result || !Array.isArray(result.data))
      throw new Error("API /appointment ตอบกลับข้อมูลไม่ถูกต้อง");

    doctors.merge(result.data.map(doctorOf));
    rows.value = result.data.map(toAppointment);
    total.value = Number(result.total) || 0;
    pagination.value = {
      page: Number(result.page) || pagination.value.page,
      rowsPerPage: Number(result.limit) || pagination.value.rowsPerPage,
      rowsNumber: total.value
    };
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    console.error("โหลดข้อมูลนัดไม่สำเร็จ", err);
    $q.notify({
      type: "negative",
      message: errorMessage(err, "โหลดข้อมูลนัดไม่สำเร็จ"),
      actions: [
        { label: "ลองใหม่", color: "white", handler: () => void reload() }
      ]
    });
    rows.value = [];
    total.value = 0;
    pagination.value.rowsNumber = 0;
  } finally {
    if (listController === current) {
      loading.value = false;
      listController = null;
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

/** ลำดับต่อเนื่องข้ามหน้า */
const rowNumber = (pageIndex: number): number =>
  (pagination.value.page - 1) * pagination.value.rowsPerPage + pageIndex + 1;

const paginationLabel = (first: number, end: number, all: number): string =>
  `${formatCount(first)}–${formatCount(end)} จาก ${formatCount(all)}`;

/* ----- ยอดรวมทั้งชุด (การ์ดสรุป / KPI) — แบบเดียวกับ /lab-order/total -----
 * โหลดเมื่อตัวกรองเปลี่ยน / หลังเพิ่ม-แก้-ลบนัด (ไม่ต้องโหลดตอนเปลี่ยนหน้า)
 * backend ยังไม่มี GET /appointment/total (404) → ใช้ตัวเลขจากรายการในหน้านี้แทน */

interface AppointmentTotals {
  /** นัดทั้งหมดตามตัวกรอง */
  total: number;
  /** ผู้ป่วยไม่ซ้ำ HN */
  patients: number;
  /** ยังไม่มา และวันนัดอยู่ในวันนี้ – อีก 7 วัน */
  soon: number;
  attended: number;
  missed: number;
  upcoming: number;
  /** นัดที่ visit มีผล Positive / Reactive / Detected */
  positive: number;
  /** VN ไม่ซ้ำที่ได้ยาไวรัสตับอักเสบ (visit ที่ออกนัด + visit วันนัด) */
  hep_drug_vns?: number;
  /** จำนวนครั้งที่จ่ายยาไวรัสตับอักเสบ (แถว opitemrece ไม่ซ้ำ) */
  hep_drug_times?: number;
  /** จำนวนนัดที่มียาไวรัสตับอักเสบ (= นัดที่ "อยู่ระหว่างการรับยา") */
  hep_drug_appointments?: number;
  /** จำนวนนัดแต่ละสถานะ (ตาม search + ปีงบ · ไม่สนตัวกรองสถานะ) */
  by_status?: Partial<Record<AppointmentStatus, number>>;
  /** นัดทุกสถานะ (ตาม search + ปีงบ) — ตัวเลขของแท็บ "ทุกสถานะ" */
  by_status_total?: number;
  /** นัดที่ยังไม่มีสถานะ (ยังไม่มีใน db2.appointment) — ตาม search + ปีงบ */
  no_status?: number;
}

type AppointmentTotalsResponse =
  | AppointmentTotals
  | {
      appointment?: AppointmentTotals;
      data?: AppointmentTotals;
      message?: string;
    };

const isTotals = (v: unknown): v is AppointmentTotals =>
  !!v &&
  typeof v === "object" &&
  typeof (v as { total?: unknown }).total === "number" &&
  "attended" in v;

function unwrapTotals(
  res: AppointmentTotalsResponse | null | undefined
): AppointmentTotals | null {
  if (!res) return null;
  if (isTotals(res)) return res;
  const inner =
    "appointment" in res
      ? res.appointment
      : "data" in res
        ? res.data
        : undefined;
  return isTotals(inner) ? inner : null;
}

const totals = shallowRef<AppointmentTotals | null>(null);
const totalsLoading = ref(false);
/** false = backend ไม่มี endpoint ยอดรวม (ไม่ต้องเรียกซ้ำทุกครั้งที่เปลี่ยนตัวกรอง) */
let totalsSupported = true;
let totalsController: AbortController | null = null;

async function loadTotals(): Promise<void> {
  if (!totalsSupported) return;
  totalsController?.abort();
  const current = new AbortController();
  totalsController = current;
  totalsLoading.value = true;
  try {
    const { data } = await api.get<AppointmentTotalsResponse>(
      "/appointment/total",
      {
        signal: current.signal,
        params: filterParams()
      }
    );
    if (current.signal.aborted) return;
    totals.value = unwrapTotals(data);
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    // 404 = ยังไม่มี endpoint → ใช้ตัวเลขในหน้านี้ตลอด (ไม่แจ้งเตือน)
    if (isAxiosError(err) && err.response?.status === 404)
      totalsSupported = false;
    else console.error("โหลดยอดรวมนัดไม่สำเร็จ", err);
    totals.value = null;
  } finally {
    if (totalsController === current) {
      totalsLoading.value = false;
      totalsController = null;
    }
  }
}

/**
 * ตัวเลขบนแท็บสถานะ (null = ทุกสถานะ)
 * ไม่มีข้อมูลจาก /appointment/total → null = ไม่แสดงตัวเลข
 */
function statusCount(status: AppointmentStatus | null): number | null {
  const t = totals.value;
  if (!t?.by_status) return null;
  if (status === null) {
    return (
      t.by_status_total ??
      Object.values(t.by_status).reduce((sum, n) => sum + (n ?? 0), 0)
    );
  }
  return t.by_status[status] ?? 0;
}

/** ตัวเลขบนแท็บ "ยังไม่มีสถานะ" (ไม่มีข้อมูลจาก /appointment/total → null) */
function noStatusCount(): number | null {
  return statusCount(null) === null ? null : statusCounts.value.none;
}

function reloadAll(): void {
  void reload();
  void loadTotals();
}

watch([searchQuery, financialYear, statusFilter], () => {
  pagination.value.page = 1;
  reloadAll();
});

onMounted(reloadAll);
onBeforeUnmount(() => {
  listController?.abort();
  totalsController?.abort();
});

/* ----- คอลัมน์ ----- */

const WIDE_ONLY = new Set(["doctor"]);

const columns: QTableColumn<Appointment>[] = [
  { name: "no", label: "#", field: "oapp_id", align: "center" },
  { name: "patient", label: "ผู้ป่วย", field: "hn", align: "left" },
  { name: "vstdate", label: "วันที่ออกนัด", field: "vstdate", align: "left" },
  { name: "nextdate", label: "วันนัด", field: "nextdate", align: "left" },
  { name: "doctor", label: "แพทย์ผู้นัด", field: "doctor_name", align: "left" },
  { name: "actions", label: "", field: "oapp_id", align: "right" }
];

const visibleColumns = computed(() =>
  columns.map(c => c.name).filter(name => isWide.value || !WIDE_ONLY.has(name))
);

/* ----- การ์ดสรุป + ตัวชี้วัดใน hero (ทั้งชุดจาก /appointment/total · ไม่มี endpoint = นับในหน้านี้) ----- */

/** % ทศนิยม 1 ตำแหน่ง — ไม่มีตัวหาร = null */
const pct = (part: number, whole: number): number | null =>
  whole ? Math.round((part / whole) * 1000) / 10 : null;
const clampPct = (v: number): number => Math.min(Math.max(v, 0), 100);

type StatTone =
  | "teal"
  | "info"
  | "green"
  | "orange"
  | "rose"
  | "indigo"
  | "amber"
  | "slate";

/** สีของสถานะนัด → สีการ์ด */
const STATUS_STAT_TONE: Record<StatusTone, StatTone> = {
  info: "info",
  treat: "indigo",
  warning: "amber",
  success: "green",
  danger: "rose",
  accent: "teal",
  neutral: "slate"
};

interface StatCard {
  key: string;
  label: string;
  value: number;
  unit: string;
  /** % ของรายการในหน้านี้ (null = ไม่แสดงแถบ) */
  share: number | null;
  /** ต่อท้ายหน่วย */
  hint: string;
  icon: string;
  tone: StatTone;
  /** สถานะที่การ์ดนี้แทน (null = นัดทั้งหมด · NO_STATUS = ยังไม่มีสถานะ) */
  status: StatusFilter | null;
  /** กดแล้วกรองรายการได้ */
  filterable: boolean;
}

/** ยอดของการ์ด: จาก /appointment/total (ทั้งชุดตามตัวกรอง) หรือ นับจากรายการในหน้านี้ */
const summary = computed(() => {
  const t = totals.value;
  if (t) {
    return {
      scope: "ตามตัวกรอง",
      count: t.total,
      patients: t.patients,
      soon: t.soon,
      attended: t.attended,
      missed: t.missed,
      due: t.attended + t.missed,
      positive: t.positive,
      hepDrugVns: t.hep_drug_vns ?? 0,
      hepDrugTimes: t.hep_drug_times ?? 0,
      hepDrugAppointments: t.hep_drug_appointments ?? 0
    };
  }
  const list = rows.value;
  const count = (fn: (r: Appointment) => boolean): number =>
    list.filter(fn).length;
  // ไม่มี /appointment/total: นับได้แค่ "มาแล้ว" จาก backend · ไม่มาตามนัด ต้องมาจาก /appointment/total
  const attended = count(r => r.attended);
  const missed = 0;
  // ในหน้านี้: backend ส่งยามาให้นัดละ 1 รายการ → นับได้แค่ประมาณ
  const hepRows = list.filter(r => r.hep_drug);
  return {
    scope: "ในหน้านี้",
    count: list.length,
    patients: new Set(list.map(r => r.hn).filter(Boolean)).size,
    // นับ "ภายใน 7 วัน" ได้จาก /appointment/total เท่านั้น (หน้าเว็บไม่คำนวณสถานะเอง)
    soon: 0,
    attended,
    missed,
    /** นัดที่ถึงกำหนดแล้ว (มา + ไม่มา) — ใช้คิด % มาตามนัด */
    due: attended + missed,
    positive: count(r => r.has_positive),
    hepDrugVns: new Set(hepRows.map(r => r.hep_drug?.vn).filter(Boolean)).size,
    hepDrugTimes: hepRows.length,
    hepDrugAppointments: hepRows.length
  };
});

/**
 * จำนวนนัดแต่ละสถานะ (การ์ดสรุป)
 * มี /appointment/total → by_status (ตาม search + ปีงบ ไม่สนแท็บสถานะ)
 * ไม่มี → นับจากรายการในหน้านี้
 */
const statusCounts = computed(() => {
  const all = statusCount(null);
  if (all !== null) {
    const t = totals.value;
    // backend เก่าไม่มี no_status → คิดจาก ทั้งหมด − ผลรวมทุกสถานะ
    const withStatus = APPOINTMENT_STATUSES.reduce(
      (sum, st) => sum + (statusCount(st) ?? 0),
      0
    );
    return {
      scope: "ตามตัวกรอง",
      all,
      of: (st: AppointmentStatus) => statusCount(st) ?? 0,
      none: t?.no_status ?? Math.max(all - withStatus, 0)
    };
  }
  const list = rows.value;
  return {
    scope: "ในหน้านี้",
    all: list.length,
    of: (st: AppointmentStatus) =>
      list.filter(r => r.appointment_status === st).length,
    none: list.filter(r => r.appointment_status === null).length
  };
});

/** 9 การ์ด: นัดทั้งหมด + 1 ใบต่อ 1 สถานะ + ยังไม่มีสถานะ (กดการ์ด = กรองรายการ) */
const stats = computed<StatCard[]>(() => {
  const c = statusCounts.value;
  return [
    {
      key: "total",
      label: "นัดทั้งหมด",
      value: c.all,
      unit: "นัด",
      share: null,
      hint: fyLabel.value,
      icon: "event_note",
      tone: "teal",
      status: null,
      filterable: true
    },
    ...STATUS_OPTIONS.map((m): StatCard => {
      const value = c.of(m.value);
      return {
        key: m.value,
        label: m.label,
        value,
        unit: "นัด",
        share: pct(value, c.all),
        hint: `ของนัด${c.scope}`,
        icon: m.icon,
        tone: STATUS_STAT_TONE[m.tone],
        status: m.value,
        filterable: true
      };
    }),
    {
      key: "no_status",
      label: "ยังไม่มีสถานะ",
      value: c.none,
      unit: "นัด",
      share: pct(c.none, c.all),
      hint: `ของนัด${c.scope}`,
      icon: "help_outline",
      tone: "orange",
      status: NO_STATUS,
      filterable: true
    }
  ];
});

/** การ์ดที่ตรงกับตัวกรองสถานะปัจจุบัน ("นัดทั้งหมด" ไม่ไฮไลต์ — เหมือนหน้าผลแล็บ) */
const isStatActive = (s: StatCard): boolean =>
  s.filterable &&
  statusFilter.value !== null &&
  s.status === statusFilter.value;
/** เลือกสถานะอยู่ → การ์ดอื่นจางลง (ชี้ / โฟกัสแล้วชัดขึ้น) */
const isStatDim = (s: StatCard): boolean =>
  !!statusFilter.value && !isStatActive(s);

/** ข้อความใต้การ์ด (แบบเดียวกับหน้าผลแล็บ) */
function statCta(s: StatCard): string {
  if (s.status === null)
    return statusFilter.value ? "กดเพื่อดูทั้งหมด" : "กำลังแสดงทั้งหมด";
  return isStatActive(s) ? "แสดงอยู่ · กดซ้ำเพื่อดูทั้งหมด" : "กดเพื่อดูรายการ";
}

/** สถานะที่กำลังกรอง (แถบเหนือตาราง) — ใช้การ์ดเดียวกันเพื่อให้ชื่อ / ไอคอน / สีตรงกัน */
const currentStatus = computed(() =>
  statusFilter.value
    ? (stats.value.find(s => s.status === statusFilter.value) ?? null)
    : null
);

/** รายการนัด (เลื่อนไปหาเมื่อกดการ์ด) */
const listRef = ref<HTMLElement | null>(null);

/** กดการ์ด: นัดทั้งหมด = ล้างตัวกรอง · การ์ดสถานะ / ยังไม่มีสถานะ = กรอง (กดซ้ำ = ยกเลิก) */
function pickStat(s: StatCard): void {
  if (!s.filterable) return;
  statusFilter.value =
    s.status === null || s.status === statusFilter.value ? null : s.status;
  // พาไปที่รายการ (มือถือการ์ดอยู่ไกล · เดสก์ท็อปเลื่อนแค่พอให้เห็น)
  requestAnimationFrame(() =>
    listRef.value?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: isCardView.value ? "start" : "nearest"
    })
  );
}

const kpis = computed(() => {
  const p = summary.value;
  return [
    {
      key: "attend",
      label: "มาตามนัด",
      rate: pct(p.attended, p.due),
      note: p.due
        ? `${formatCount(p.attended)} / ${formatCount(p.due)} นัดที่ถึงกำหนด`
        : "ยังไม่มีนัดที่ถึงกำหนด"
    }
  ];
});

/* ----- ตัวเลขบนการ์ดนับขึ้น (ค่าเดิม → ค่าใหม่) ----- */

const COUNT_UP_MS = 900;
const shown = reactive<Record<string, number>>({});
const rafIds = new Map<string, number>();

const prefersReducedMotion = (): boolean =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

function countUp(key: string, target: number): void {
  const prev = rafIds.get(key);
  if (prev !== undefined) cancelAnimationFrame(prev);
  rafIds.delete(key);

  const from = shown[key] ?? 0;
  if (
    from === target ||
    prefersReducedMotion() ||
    document.visibilityState === "hidden"
  ) {
    shown[key] = target;
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min((now - start) / COUNT_UP_MS, 1);
    shown[key] = Math.round(from + (target - from) * (1 - Math.pow(1 - t, 3))); // ease-out
    if (t < 1) rafIds.set(key, requestAnimationFrame(step));
    else rafIds.delete(key);
  };
  rafIds.set(key, requestAnimationFrame(step));
}

const shownValue = (key: string): string => formatCount(shown[key] ?? 0);

watch(
  () => stats.value.map(s => [s.key, s.value] as const),
  pairs => {
    for (const [k, v] of pairs) countUp(k, v);
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  rafIds.forEach(id => cancelAnimationFrame(id));
  rafIds.clear();
});

/* =====================================================================
 * Dialog รายละเอียด
 * ===================================================================== */

const viewOpen = ref(false);
const viewing = shallowRef<Appointment | null>(null);

/* =====================================================================
 * สิทธิ์แก้ไข / ลบ: เฉพาะผู้ออกนัด (oapp.app_user = localStorage "name")
 * หน้าเว็บแค่ซ่อนปุ่ม — backend ต้องตรวจซ้ำเสมอ (PATCH / DELETE ตอบ 403)
 * ===================================================================== */

/** key ที่อาจเก็บชื่อผู้ใช้ไว้ตรง ๆ */
const NAME_KEYS = [
  "name",
  "fullname",
  "fullName",
  "userName",
  "username",
  "displayName"
] as const;
/** key ที่อาจเก็บข้อมูลผู้ใช้เป็น JSON */
const USER_JSON_KEYS = [
  "user",
  "auth",
  "profile",
  "userInfo",
  "currentUser"
] as const;
/** key ที่อาจเก็บ JWT (payload.name = ค่าเดียวกับที่ backend บันทึกลง app_user) */
const TOKEN_KEYS = ["token", "access_token", "accessToken", "jwt"] as const;

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? sessionStorage.getItem(key);
  } catch {
    return null; // บางเบราว์เซอร์ / โหมดส่วนตัวอ่าน storage ไม่ได้
  }
}

/** ชื่อจาก object ผู้ใช้ (รองรับหลายชื่อฟิลด์) */
function nameFromObject(o: unknown): string[] {
  if (!o || typeof o !== "object") return [];
  const r = o as Record<string, unknown>;
  const inner =
    r.user && typeof r.user === "object" ? nameFromObject(r.user) : [];
  return [
    r.name,
    r.fullname,
    r.fullName,
    r.displayName,
    r.username,
    ...inner
  ].filter((v): v is string => typeof v === "string" && !!v.trim());
}

/** payload ของ JWT (ไม่ตรวจลายเซ็น — ใช้แค่ซ่อน/แสดงปุ่ม) */
function jwtPayload(token: string | null): unknown {
  const part = token?.replace(/^Bearer\s+/i, "").split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)); // ถอดภาษาไทย (UTF-8) ให้ถูก
  } catch {
    return null;
  }
}

/** ชื่อผู้ใช้ที่ล็อกอิน — ทุกแหล่งที่หาเจอ (ตรงกับแหล่งไหนก็ถือว่าเป็นคนเดียวกัน) */
function readUserNames(): string[] {
  const names: string[] = [];
  for (const k of NAME_KEYS) {
    const v = safeGet(k);
    if (v?.trim()) names.push(v);
  }
  for (const k of USER_JSON_KEYS) {
    try {
      names.push(...nameFromObject(JSON.parse(safeGet(k) ?? "null")));
    } catch {
      /* ไม่ใช่ JSON */
    }
  }
  for (const k of TOKEN_KEYS)
    names.push(...nameFromObject(jwtPayload(safeGet(k))));
  return Array.from(new Set(names.map(n => n.trim())));
}

const currentUserNames = ref<string[]>(readUserNames());
/** ชื่อแรกที่หาเจอ (แสดงผล / debug) */
const currentUserName = computed(() => currentUserNames.value[0] ?? "");

/** ล็อกอิน / ออกจากระบบในแท็บอื่น → อัปเดตสิทธิ์ทันที */
function onStorage(): void {
  currentUserNames.value = readUserNames();
}
onMounted(() => window.addEventListener("storage", onStorage));
onBeforeUnmount(() => window.removeEventListener("storage", onStorage));

/** คำนำหน้าชื่อที่อาจมี / ไม่มีในค่าใดค่าหนึ่ง */
const NAME_PREFIX =
  /^(นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|mr\.?|mrs\.?|ms\.?|miss)\s*/i;

/** เทียบชื่อแบบไม่สนช่องว่างซ้อน / ตัวพิมพ์ / คำนำหน้า */
function normalizeName(name: string | null | undefined): string {
  return (name ?? "")
    .replace(/[​-‍﻿]/g, "") // ตัวอักษรล่องหน (zero-width)
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(NAME_PREFIX, "");
}

/** ชื่อผู้ใช้ที่ล็อกอิน (ทุกแหล่ง) หลัง normalize */
const myNames = computed(
  () => new Set(currentUserNames.value.map(normalizeName).filter(Boolean))
);

/** ผู้ใช้ที่ล็อกอินเป็นผู้ออกนัดนี้ → แก้ไข / ลบได้ (ไม่มีผู้ออกนัด = ดูอย่างเดียว) */
function canManage(row: Appointment | null | undefined): boolean {
  const owner = normalizeName(row?.app_user);
  return !!owner && myNames.value.has(owner);
}

// ช่วยตรวจ: ดูใน Console (F12) ว่าชื่อที่ใช้เทียบเป็นค่าอะไร
console.info(
  "[appointment] ชื่อผู้ใช้ที่ใช้เทียบสิทธิ์ =",
  currentUserNames.value
);

function openView(row: Appointment): void {
  console.info(
    "[appointment] ผู้ออกนัด =",
    JSON.stringify(row.app_user),
    "· แก้ไขได้ =",
    canManage(row)
  );
  viewing.value = row;
  viewOpen.value = true;
}

const viewVitals = computed(() =>
  viewing.value ? vitalCards(viewing.value) : []
);

/* =====================================================================
 * ลบนัด (DELETE /appointment/:oapp_id)
 * ===================================================================== */

const confirmOpen = ref(false);
const deleteTarget = shallowRef<Appointment | null>(null);
/** เลขที่นัดที่กำลังลบ (ให้ปุ่มของแถวนั้นหมุน) */
const deletingId = ref<number | null>(null);
const deleting = computed(() => deletingId.value !== null);

function askDelete(row: Appointment | null): void {
  if (!row || deleting.value || !canManage(row)) return;
  deleteTarget.value = row;
  confirmOpen.value = true;
}

async function confirmDelete(row: Appointment): Promise<void> {
  if (deleting.value) return;
  deletingId.value = row.oapp_id;
  try {
    const { data } = await api.delete<{ message?: string }>(
      `/appointment/${row.oapp_id}`
    );
    confirmOpen.value = false;
    deleteTarget.value = null;
    viewOpen.value = false;
    viewing.value = null;
    $q.notify({
      type: "positive",
      icon: "delete",
      message: data?.message ?? "ลบนัดสำเร็จ",
      caption: `เลขที่นัด ${row.oapp_id}`
    });
    // ลบแถวสุดท้ายของหน้าที่ไม่ใช่หน้าแรก → ถอยกลับ 1 หน้า
    if (rows.value.length <= 1 && pagination.value.page > 1)
      pagination.value.page -= 1;
    reloadAll();
  } catch (err) {
    // dialog ยืนยันเปิดค้างไว้ ให้ลองใหม่หรือยกเลิกได้
    console.error("ลบนัดไม่สำเร็จ", err);
    $q.notify({
      type: "negative",
      message: errorMessage(err, "ลบนัดไม่สำเร็จ")
    });
  } finally {
    deletingId.value = null;
  }
}

/* =====================================================================
 * เพิ่ม / แก้ไขนัด — แยกเป็นหน้าของตัวเอง (AppointmentCreatePage / EditAppointmentPage)
 * ===================================================================== */

/** path ของหน้าเพิ่มนัด — ปรับให้ตรงกับ router/routes.ts */
const APPOINTMENT_CREATE_PATH = "/appointment/create";
const router = useRouter();

/**
 * เพิ่มนัด → ไปหน้าเพิ่มนัด (AppointmentCreatePage)
 * - ไม่ส่งแถว = นัดใหม่ว่าง ๆ
 * - ส่งแถว ("ออกนัดใหม่") = ส่ง HN / แพทย์ / สาเหตุ / หมายเหตุ / เวลา จากนัดเดิมไปทาง query
 *   ถ้ามาตามนัดแล้ว ใช้ VN ของ visit ที่มาตามนัดเป็นครั้งที่ออกนัด
 */
function openCreate(from?: Appointment | null): void {
  const query: Record<string, string> = {};
  if (from) {
    const seed: Record<string, string | null | undefined> = {
      hn: from.hn,
      doctor: from.doctor,
      app_cause: from.app_cause,
      contact_point: from.contact_point,
      note1: from.note1,
      nexttime: from.nexttime?.slice(0, 5),
      ...(from.attended && from.attended_vn
        ? { vn: from.attended_vn, vstdate: ymdOf(from.nextdate) }
        : {})
    };
    for (const [k, v] of Object.entries(seed))
      if (v?.trim()) query[k] = v.trim();
  }
  viewOpen.value = false;
  void router.push({ path: APPOINTMENT_CREATE_PATH, query });
}

/** ปุ่ม "ดู" → หน้าแก้ไขนัดแบบดูอย่างเดียว (?mode=view — ฟอร์มถูกล็อก บันทึกไม่ได้) */
function openReadonly(row: Appointment): void {
  viewOpen.value = false;
  void router.push({
    path: `/appointment/edit/${row.oapp_id}`,
    query: { mode: "view" }
  });
}

/** แก้ไขนัด → ไปหน้าแก้ไขนัด (EditAppointmentPage) · ทุกแถวกดได้ (หน้าแก้ไขแก้ได้เฉพาะสถานะ) */
function openEdit(row: Appointment, _fromView = false): void {
  viewOpen.value = false;
  void router.push(`/appointment/edit/${row.oapp_id}`);
}
</script>

<!-- ฟอนต์: Anuphan (หัวข้อ/ตัวเลข) + IBM Plex Sans Thai Looped (เนื้อหา) — ชุดเดียวกับ Dashboard
     ถ้าเครื่องใช้งานออกอินเทอร์เน็ตไม่ได้ ใช้ @fontsource/anuphan + @fontsource/ibm-plex-sans-thai-looped แทน -->
<style>
@import url("https://fonts.googleapis.com/css2?family=Anuphan:wght@500;600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600;700&display=swap");
</style>

<!--
  สไตล์ชุดเดียวกับหน้า Lab Order (คลาส lo-) — หน้านี้ใช้ ap- จึงไม่ชนกัน
  ไม่ใช้ scoped เพราะ q-dialog ถูก teleport ไปที่ body และต้องแต่ง element ภายในของ q-table / q-field
  จุดเปลี่ยน: < 768 มือถือ · < 1024 การ์ด · ≥ 1440 จอกว้าง (ตรงกับ BREAKPOINTS ใน <script>)
-->
<style>
.ap-page,
.ap-dialog,
.ap-tooltip {
  --ap-bg: #edf2f0;
  --ap-surface: #fff;
  --ap-surface-alt: #f5f8f7;
  --ap-border: #d8e2de;
  --ap-divider: #e6edea;
  --ap-text: #14261f;
  --ap-text-body: #2f443b;
  --ap-text-strong: #3b4f46;
  --ap-text-subtle: #4f6158;
  --ap-text-muted: #5f7168;
  --ap-text-faint: #8a9a92;
  --ap-heading: #14261f;
  --ap-danger: #c62828;
  --ap-danger-bg: #fdecec;
  --ap-danger-border: #f6c4c4;
  --ap-success: #15803d;
  --ap-success-bg: #e8f7ee;
  --ap-success-border: #b9e4c9;
  --ap-warning: #8a5a00;
  --ap-warning-bg: #fbf0d8;
  --ap-warning-border: #ecd39a;
  --ap-info: #0369a1;
  --ap-info-bg: #e0f2fe;
  --ap-info-border: #bae0f7;
  --ap-score: #1e3a8a;
  --ap-score-bg: #eef4ff;
  --ap-score-border: #d6e2fb;
  --ap-neutral: #64748b;
  --ap-neutral-bg: #f1f5f9;
  --ap-accent: #0e7c6b;
  --ap-accent-strong: #0b3b34;
  --ap-accent-soft: #dcefe9;
  --ap-accent-faint: #f0f7f4;
  --ap-accent-border: #a9d6cb;
  /* อยู่ระหว่างการรับยา (โทนเดียวกับป้ายยา SOF/VEL) */
  --ap-treat: #3730a3;
  --ap-treat-bg: #eef2ff;
  --ap-treat-border: #c7d7fe;
  --ap-radius: 16px;
  --ap-radius-sm: 10px;
  --ap-shadow-sm:
    0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.05);
  --ap-shadow-md: 0 10px 24px rgba(15, 23, 42, 0.08);
  --ap-font:
    "IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai",
    "Sarabun", system-ui, sans-serif;
  --ap-display:
    "Anuphan", "IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif;
  --ap-lobule: #0b3b34;
  --ap-lobule-2: #0f4b42;
  --ap-jade-light: #5fd3bd;
  --ap-ochre-glow: #f2c14e;
  --ap-mono: var(--ap-font);

  font-family: var(--ap-font);
  color: var(--ap-text-body);
}

/* ปุ่ม / สปินเนอร์ color="primary" ใช้สีหลักของหน้า */
.ap-page .text-primary,
.ap-dialog .text-primary {
  color: var(--ap-accent) !important;
}

.ap-btn-primary {
  border-radius: 10px;
  background: var(--ap-accent, #0f766e) !important;
  color: #fff !important;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(15, 118, 110, 0.3);
}

.ap-btn-danger {
  border-radius: 10px;
  background: var(--ap-danger, #c62828) !important;
  color: #fff !important;
  font-weight: 600;
}

.ap-tooltip {
  font-size: 0.76rem;
  line-height: 1.5;
  color: #fff;
}
/* หน้าเป็น container — เนื้อหาปรับตามพื้นที่จริงที่หน้าได้ (หลังหักเมนูข้าง) ไม่ใช่ตามความกว้างจอ */
.ap-page {
  min-height: 100%;
  background: var(--ap-bg);
  container: ap-page / inline-size;
}

.ap-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px 24px 48px;
}

/* ----- Hero (แบบเดียวกับ Dashboard / รายชื่อผู้ป่วย) ----- */
.ap-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px 24px 18px;
  overflow: hidden;
  border-radius: 20px;
  background: linear-gradient(125deg, #0b3d3a 0%, #0f766e 55%, #14a196 100%);
  color: #fff;
  box-shadow: 0 12px 28px rgba(15, 118, 110, 0.22);
  isolation: isolate;
}

.ap-hero::before,
.ap-hero::after {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  content: "";
  pointer-events: none;
}

.ap-hero::before {
  top: -90px;
  right: -60px;
  width: 280px;
  height: 280px;
  background: radial-gradient(
    circle,
    rgba(94, 234, 212, 0.35) 0%,
    transparent 70%
  );
}

.ap-hero::after {
  bottom: -120px;
  left: 30%;
  width: 320px;
  height: 320px;
  background: radial-gradient(
    circle,
    rgba(255, 255, 255, 0.1) 0%,
    transparent 70%
  );
}

.ap-hero__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.ap-hero__text {
  min-width: 0;
}

.ap-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #99f6e4;
}

.ap-hero__eyebrow .q-icon {
  color: #fda4af;
}

.ap-hero__title {
  margin: 0;
  font-size: clamp(1.2rem, 1rem + 1vw, 1.65rem);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: normal;
}

.ap-hero__sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  max-width: 80ch;
  margin: 6px 0 0;
  font-size: 0.84rem;
  line-height: 1.5;
  color: #ccfbf1;
}

.ap-hero__range {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-size: 0.76rem;
  font-weight: 600;
}

.ap-hero__kpis {
  display: grid;
  flex: none;
  grid-template-columns: repeat(auto-fit, 200px);
  gap: 10px;
}

.ap-kpi {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(6px);
}

.ap-kpi__label {
  overflow: hidden;
  font-size: 0.74rem;
  font-weight: 600;
  color: #ccfbf1;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ap-kpi__value {
  font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2rem);
  font-weight: 800;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.ap-kpi__value small {
  margin-left: 2px;
  font-size: 0.55em;
  font-weight: 700;
  opacity: 0.85;
}

.ap-kpi__note {
  overflow: hidden;
  font-size: 0.7rem;
  color: #a7f3d0;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ตัวกรองในแผงขาวโปร่งของ hero: [ปีงบ][+ เพิ่มนัด][↻] */
.ap-hero-filter {
  display: grid;
  grid-template-areas: "fy add refresh";
  grid-template-columns: minmax(0, 320px) auto auto;
  align-items: center;
  justify-content: start;
  gap: 12px;
  padding: 10px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.12);
}

.ap-hero-filter__fy {
  grid-area: fy;
  min-width: 0;
}

/* ปุ่มขาวบนพื้น hero */
.ap-hero-filter__add {
  grid-area: add;
  height: 40px;
  padding: 0 16px;
}

.ap-btn-light {
  border-radius: 10px;
  background: #fff !important;
  color: var(--ap-accent-strong) !important;
  font-weight: 700;
  box-shadow: 0 2px 8px rgba(11, 61, 58, 0.18);
}

.ap-btn-light:hover {
  background: var(--ap-accent-faint) !important;
}

.ap-hero-filter .q-field--outlined .q-field__control {
  border-radius: 10px;
}

.ap-hero-filter .q-field--outlined .q-field__control::before {
  border-color: transparent;
}

.ap-hero-filter__fy .q-field__native,
.ap-hero-filter__fy .q-field__input {
  min-width: 0;
  font-weight: 600;
  text-overflow: ellipsis;
}

/* ปุ่มวงกลมพื้นโปร่ง ให้เห็นชัดบนพื้น hero */
.ap-hero-filter__refresh {
  grid-area: refresh;
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

.ap-hero-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.26);
}

/* ระหว่างโหลดใหม่ (มีข้อมูลเก่าอยู่แล้ว): จางลงแทนการแสดง skeleton ซ้ำ */
.is-refreshing {
  opacity: 0.55;
  transition: opacity 0.2s ease;
}

/* ----- การ์ดสรุป: นัดทั้งหมด + 7 สถานะ + ยังไม่มีสถานะ = 9 ใบ → แถวละ 3 (3 × 3) -----
 * ใช้ selector ที่เจาะจงกว่า (.ap-container > .ap-stats) เพราะสไตล์ไม่ scoped —
 * หน้าอื่นที่ใช้คลาส .ap-stats (แถวละ 3) อาจโหลดทีหลังแล้วทับ */
.ap-container > .ap-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.ap-container > .ap-stats > .ap-stat {
  grid-column: auto;
}

/* หน้าแคบ (< 700): แถวละ 2 → ใบสุดท้าย (ใบที่ 9) เต็มแถว ไม่มีช่องโหว่ */
@container ap-page (max-width: 699px) {
  .ap-container > .ap-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .ap-container > .ap-stats > .ap-stat:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
}

/* การ์ดกดได้ (กรองตามสถานะ) */
.ap-stat {
  cursor: pointer;
  outline: none;
}

.ap-stat:focus-visible {
  box-shadow:
    0 0 0 3px var(--tone-bg),
    0 0 0 5px var(--tone);
}

.ap-stat:active {
  transform: scale(0.98);
}

/* การ์ดที่เลือก (แบบเดียวกับหน้าผลแล็บ) */
.ap-stat.is-active {
  border-color: var(--tone);
  background: linear-gradient(
    160deg,
    var(--ap-surface) 45%,
    color-mix(in srgb, var(--tone-bg) 70%, #fff)
  );
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--tone) 18%, transparent),
    var(--ap-shadow-md);
}

.ap-stat.is-active::before {
  inset: 0 auto 0 0;
  width: 5px;
  border-radius: 0;
}

.ap-stat.is-active .ap-stat__icon {
  background: var(--tone);
  color: #fff;
}

.ap-stat.is-active .ap-stat__cta {
  color: var(--tone);
}

/* ระหว่างกรอง: การ์ดอื่นจางลงเล็กน้อย */
.ap-stat.is-dim {
  opacity: 0.72;
}

.ap-stat.is-dim:hover,
.ap-stat.is-dim:focus-visible {
  opacity: 1;
}

/* ข้อความใต้การ์ด: "กดเพื่อดูรายการ" / "แสดงอยู่" */
.ap-stat__cta {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--ap-text-faint);
  transition: color 0.15s ease;
}

@media (hover: hover) {
  .ap-stat:not(.is-static):hover {
    border-color: color-mix(in srgb, var(--tone) 35%, var(--ap-border));
  }

  .ap-stat:hover .ap-stat__cta {
    color: var(--tone);
  }
}

/* แถบบอกสถานะที่กำลังแสดง (เหนือตาราง) — สีมาจากคลาส ap-stat--<tone> */
.ap-filterbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 10px 10px 10px 12px;
  border: 1px solid color-mix(in srgb, var(--tone, #0d9488) 30%, #fff);
  border-left: 4px solid var(--tone, #0d9488);
  border-radius: 12px;
  background: color-mix(in srgb, var(--tone-bg, #ccfbf1) 45%, #fff);
  animation: ap-filterbar-in 0.2s ease;
}

@keyframes ap-filterbar-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}

.ap-filterbar__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--tone, #0d9488);
  color: #fff;
}

.ap-filterbar__text {
  display: flex;
  flex: 1 1 220px;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-width: 0;
  font-size: 0.84rem;
  color: var(--ap-text);
}

.ap-filterbar__label {
  font-size: 0.74rem;
  color: var(--ap-text-muted);
}

.ap-filterbar__text b {
  color: var(--tone, #0d9488);
}

.ap-filterbar__count {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--ap-text-strong);
  font-variant-numeric: tabular-nums;
}

.ap-filterbar__clear {
  margin-left: auto;
  border-radius: 8px;
  color: var(--tone, #0d9488);
  font-weight: 700;
}

.ap-empty__btn {
  margin-top: 6px;
  color: var(--ap-accent);
}

@container ap-page (max-width: 599px) {
  .ap-filterbar__clear {
    width: 100%;
    border: 1px solid color-mix(in srgb, var(--tone, #0d9488) 30%, #fff);
    background: #fff;
  }
}

/* การ์ดที่กดกรองไม่ได้ (ยังไม่มีสถานะ) */
.ap-stat.is-static {
  cursor: default;
}

.ap-stat {
  --tone: #0d9488;
  --tone-bg: #ccfbf1;
  --tone-strong: #0b3d3a;

  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 16px 18px;
  overflow: hidden;
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  border-radius: var(--ap-radius);
  box-shadow: var(--ap-shadow-sm);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

/* เส้นสีด้านซ้าย + แสงจาง ๆ มุมขวาบน */
.ap-stat::before {
  position: absolute;
  inset: 14px auto 14px 0;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--tone);
  content: "";
}

.ap-stat::after {
  position: absolute;
  top: -40px;
  right: -40px;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--tone-bg) 0%, transparent 70%);
  content: "";
  pointer-events: none;
}

@media (hover: hover) {
  .ap-stat:hover {
    transform: translateY(-2px);
    box-shadow: var(--ap-shadow-md);
  }
}

.ap-stat--info {
  --tone: #0284c7;
  --tone-bg: #e0f2fe;
  --tone-strong: #075985;
}

.ap-stat--rose {
  --tone: #e11d48;
  --tone-bg: #ffe4e9;
  --tone-strong: #9f1239;
}

.ap-stat--green {
  --tone: #16a34a;
  --tone-bg: #dcfce7;
  --tone-strong: #137a4b;
}

.ap-stat--orange {
  --tone: #ea580c;
  --tone-bg: #ffedd5;
  --tone-strong: #b45309;
}

.ap-stat--indigo {
  --tone: #4f46e5;
  --tone-bg: #eef2ff;
  --tone-strong: #3730a3;
}

.ap-stat--amber {
  --tone: #d97706;
  --tone-bg: #fef3c7;
  --tone-strong: #92400e;
}

.ap-stat--slate {
  --tone: #64748b;
  --tone-bg: #f1f5f9;
  --tone-strong: #334155;
}

.ap-stat__head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  min-height: 2.6em;
}

.ap-stat__label {
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--ap-text-strong);
  overflow-wrap: anywhere;
}

.ap-stat__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--tone-bg);
  color: var(--tone);
}

.ap-stat__value {
  position: relative;
  z-index: 1;
  font-size: clamp(1.6rem, 1.2rem + 1.6vw, 2.25rem);
  font-weight: 800;
  line-height: 1.1;
  color: var(--tone-strong);
  font-variant-numeric: tabular-nums;
}

.ap-stat__unit {
  position: relative;
  z-index: 1;
  overflow: hidden;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--ap-text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ap-stat__unit b {
  color: var(--tone);
}

.ap-stat__meter {
  height: 5px;
  margin-top: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--ap-divider);
}

.ap-stat__meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--tone);
  transition: width 0.8s ease;
}

/* ----- Card รายการ ----- */
.ap-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 18px 20px;
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  border-radius: var(--ap-radius);
  box-shadow: var(--ap-shadow-sm);
}

.ap-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

/* ช่องค้นหาที่หัวการ์ด */
.ap-card__search {
  flex: 0 1 640px;
  flex-wrap: nowrap;
  min-width: 0;
}

.ap-card__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--ap-heading);
}

.ap-card__title-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--ap-accent-faint);
  color: var(--ap-accent);
}

.ap-card__count {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--ap-accent-faint);
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--ap-accent);
}

.ap-filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.ap-search {
  flex: 1 1 auto;
  min-width: 0;
}

/* ----- ช่องค้นหา / ตัวกรอง: สูงเท่ากัน 44px, ขอบอ่อน, โฟกัสเป็นวงแสงสีหลัก ----- */
.ap-filter-row .q-field--outlined .q-field__control {
  height: 44px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 12px;
  background: var(--ap-surface);
  transition: box-shadow 0.15s ease;
}

.ap-filter-row .q-field--outlined .q-field__marginal {
  height: 44px;
}

/* เส้นขอบของ Quasar อยู่ใน ::before (ปกติ) / ::after (โฟกัส) */
.ap-filter-row .q-field--outlined .q-field__control::before {
  border-color: var(--ap-border);
  transition: border-color 0.15s ease;
}

.ap-filter-row .q-field--outlined:hover .q-field__control::before {
  border-color: var(--ap-accent-border);
}

.ap-filter-row .q-field--outlined.q-field--focused .q-field__control {
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.14);
}

.ap-filter-row .q-field--outlined.q-field--focused .q-field__control::after {
  border-width: 1.5px;
  border-color: var(--ap-accent);
}

.ap-filter-row .q-field--focused .q-field__prepend .q-icon {
  color: var(--ap-accent);
}

/* ป้ายลอย ("ปีงบประมาณ") ให้อ่านง่าย ไม่ชิดค่าด้านล่าง */
.ap-filter-row .q-field--dense .q-field__label {
  top: 12px;
  font-size: 0.86rem;
  color: var(--ap-text-muted);
}

.ap-filter-row .q-field--dense.q-field--float .q-field__label {
  transform: translateY(-48%) scale(0.78);
}

.ap-filter-row .q-field__native,
.ap-filter-row .q-field__input {
  font-size: 0.88rem;
  color: var(--ap-text);
}

.ap-filter-row .q-field__native::placeholder {
  color: var(--ap-text-faint);
  opacity: 1;
}

.ap-fy__value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  white-space: nowrap;
}

.ap-fy__badge {
  padding: 1px 7px;
  border-radius: 999px;
  background: #effaf8;
  color: #0f766e;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.5;
}

.ap-dot {
  display: inline-block;
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #cbd5e1;
}

.ap-dot--danger {
  background: var(--ap-danger);
}

.ap-dot--success {
  background: var(--ap-success);
}

.ap-dot--warning {
  background: #d97706;
}

.ap-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-top: -4px;
  font-size: 0.72rem;
  color: var(--ap-text-muted);
}

.ap-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

/* ----- Table ----- */
.ap-table.q-table__card {
  border: 1px solid var(--ap-divider);
  border-radius: 12px;
  overflow: hidden;
}

.ap-table thead tr {
  background: var(--ap-surface-alt);
}

/* ช่องห่างแนวนอนแคบกว่าค่าเริ่มต้นของ Quasar (16px) ให้ตารางพอดีข้างเมนู */
.ap-table thead th,
.ap-table tbody td {
  padding-right: 10px;
  padding-left: 10px;
}

.ap-table thead th:first-child,
.ap-table tbody td:first-child {
  padding-left: 14px;
}

.ap-table thead th {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--ap-text-subtle);
  white-space: nowrap;
  border-bottom: 1px solid var(--ap-border);
}

.ap-table tbody td {
  height: 64px;
  padding-top: 10px;
  padding-bottom: 10px;
  font-size: 0.84rem;
  color: var(--ap-text-body);
  border-color: var(--ap-divider);
  vertical-align: middle;
}

.ap-table tbody tr:nth-child(even) {
  background: #fcfdfd;
}

.ap-table .q-table__bottom {
  border-top: 1px solid var(--ap-divider);
  font-size: 0.78rem;
  color: var(--ap-text-subtle);
}

.ap-table.q-table--grid {
  border: 0;
  box-shadow: none;
}

/* การ์ด: กริดปรับจำนวนคอลัมน์ตามความกว้าง (มือถือ 1 / แท็บเล็ต 2) */
.ap-table.q-table--grid .q-table__grid-content {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: 12px;
}

.ap-table.q-table--grid .q-table__bottom {
  border-top: 0;
  padding: 8px 0 0;
}

.ap-mcard-cell {
  min-width: 0;
}

.ap-row {
  cursor: pointer;
  transition: background 0.12s;
}

.ap-row td:first-child {
  box-shadow: inset 3px 0 0 transparent;
  transition: box-shadow 0.12s;
}

.ap-row:hover,
.ap-table tbody tr.ap-row:nth-child(even):hover {
  background: var(--ap-accent-faint);
}

.ap-row:hover td:first-child {
  box-shadow: inset 3px 0 0 var(--ap-accent);
}

.ap-row--alert td:first-child,
.ap-row--alert:hover td:first-child {
  box-shadow: inset 3px 0 0 var(--ap-danger);
}

.ap-row:focus-visible {
  outline: 2px solid var(--ap-accent);
  outline-offset: -2px;
}

.ap-row__chevron {
  margin-left: 2px;
  color: #cbd5e1;
  vertical-align: middle;
  transition:
    color 0.12s,
    transform 0.12s;
}

.ap-row:hover .ap-row__chevron {
  color: var(--ap-accent);
  transform: translateX(2px);
}

.ap-td-no {
  width: 44px;
  color: var(--ap-text-faint);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.ap-td-actions {
  width: 96px;
  white-space: nowrap;
}

/* ผู้ป่วย + อวาตาร์ */
.ap-person {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ap-avatar {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--ap-neutral-bg);
  color: var(--ap-text-subtle);
  font-size: 0.95rem;
  font-weight: 700;
}

.ap-avatar--1 {
  background: #e0f2fe;
  color: #0369a1;
}

.ap-avatar--2 {
  background: #fce7f3;
  color: #be185d;
}

.ap-avatar--lg {
  width: 44px;
  height: 44px;
  font-size: 1.1rem;
}

.ap-doctor {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* วันนัด */
.ap-appt {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border: 1px solid var(--ap-accent-border);
  border-radius: 8px;
  background: var(--ap-accent-faint);
  color: var(--ap-accent-strong);
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.ap-appt .q-icon {
  color: var(--ap-accent);
}

/* ผลตรวจวันนัดในตาราง / การ์ด: ชิปเรียงต่อกัน ขึ้นบรรทัดใหม่เมื่อเต็ม */
.ap-daylabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  max-width: 340px;
}

.ap-daylabs .ap-chip b {
  font-weight: 800;
}

.ap-daylabs--card {
  max-width: none;
  margin-top: 6px;
}

/* กล่องผลชุดที่ 2 ต่อกันในหัวข้อเดียว (FIB-4 / APRI ของวันที่มาตามนัด) */
.ap-boxes--gap {
  margin-top: 8px;
}

/* วันที่ออกนัด (vstdate) — โทนกลาง ไม่แย่งความเด่นกับวันนัด */
.ap-issued {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ap-text-strong);
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
}

.ap-issued .q-icon {
  color: var(--ap-text-muted);
}

.ap-appt__time {
  padding-left: 6px;
  border-left: 1px solid var(--ap-accent-border);
  font-weight: 600;
}

.ap-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border: 1px solid var(--ap-accent-border);
  border-radius: 8px;
  background: var(--ap-accent-faint);
  color: var(--ap-accent-strong);
  font-family: var(--ap-mono);
  font-size: 0.72rem;
  font-weight: 700;
}

/* ป้ายสถานะนัด + ป้ายการรับยา วางต่อกัน ขึ้นบรรทัดใหม่ได้เมื่อช่องแคบ */
.ap-badges {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}

/* สถานะนัดที่บันทึก (db2) — ป้ายเหลี่ยมมน แยกจากป้ายการมาตามนัด (วงรี) ให้ไม่สับสน */
.ap-status {
  --st: var(--ap-neutral);
  --st-bg: var(--ap-neutral-bg);
  --st-border: #dbe2ea;

  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px;
  border: 1px solid var(--st-border);
  border-radius: 6px;
  background: var(--st-bg);
  color: var(--st);
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
}

.ap-status--info {
  --st: var(--ap-info);
  --st-bg: var(--ap-info-bg);
  --st-border: var(--ap-info-border);
}

.ap-status--treat {
  --st: var(--ap-treat);
  --st-bg: var(--ap-treat-bg);
  --st-border: var(--ap-treat-border);
}

.ap-status--warning {
  --st: var(--ap-warning);
  --st-bg: var(--ap-warning-bg);
  --st-border: var(--ap-warning-border);
}

.ap-status--success {
  --st: var(--ap-success);
  --st-bg: var(--ap-success-bg);
  --st-border: var(--ap-success-border);
}

.ap-status--danger {
  --st: var(--ap-danger);
  --st-bg: var(--ap-danger-bg);
  --st-border: var(--ap-danger-border);
}

.ap-status--accent {
  --st: var(--ap-accent-strong);
  --st-bg: var(--ap-accent-soft);
  --st-border: var(--ap-accent-border);
}

/* รายละเอียดสถานะ "อื่นๆ" ต่อท้ายป้าย — ตัดด้วย … ในตาราง / การ์ด (ชี้เมาส์ดูเต็ม) */
.ap-status {
  max-width: 100%;
}

.ap-status__note {
  min-width: 0;
  max-width: 180px;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ใน dialog แสดงเต็ม ขึ้นบรรทัดใหม่ได้ */
.ap-status--wrap {
  white-space: normal;
}

.ap-status--wrap .ap-status__note {
  max-width: none;
  white-space: normal;
  overflow-wrap: anywhere;
}

/* ไอคอนวงกลมในรายการตัวเลือกของฟอร์ม */
.ap-status--icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 50%;
}

/* จุดสีในตัวกรองสถานะ */
.ap-status-opt {
  min-width: 22px;
}

.ap-status-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--ap-neutral);
}

.ap-status-dot--info {
  background: var(--ap-info);
}
.ap-status-dot--treat {
  background: #4f46e5;
}
.ap-status-dot--warning {
  background: #d97706;
}
.ap-status-dot--success {
  background: var(--ap-success);
}
.ap-status-dot--danger {
  background: var(--ap-danger);
}
.ap-status-dot--accent {
  background: var(--ap-accent);
}

.ap-status-filter {
  flex: 0 0 210px;
  min-width: 0;
}

/* ผลคัดกรองในตาราง: ชื่อรายการ | ผล ซ้อน 3 แถว */

.ap-chip--sm {
  max-width: 100%;
  padding: 1px 7px;
  overflow: hidden;
  border-radius: 6px;
  font-size: 0.72rem;
  text-overflow: ellipsis;
}

/* ----- แท็บกรองสถานะนัด ----- */
.ap-status-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ap-status-tab {
  --st: var(--ap-accent);
  --st-bg: var(--ap-accent-faint);
  --st-border: var(--ap-accent-border);

  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--ap-border);
  border-radius: 999px;
  background: var(--ap-surface);
  color: var(--ap-text-strong);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease,
    transform 0.1s ease;
}

.ap-status-tab .q-icon {
  color: var(--st);
}

.ap-status-tab--info {
  --st: var(--ap-info);
  --st-bg: var(--ap-info-bg);
  --st-border: var(--ap-info-border);
}
.ap-status-tab--treat {
  --st: var(--ap-treat);
  --st-bg: var(--ap-treat-bg);
  --st-border: var(--ap-treat-border);
}
.ap-status-tab--warning {
  --st: var(--ap-warning);
  --st-bg: var(--ap-warning-bg);
  --st-border: var(--ap-warning-border);
}
.ap-status-tab--success {
  --st: var(--ap-success);
  --st-bg: var(--ap-success-bg);
  --st-border: var(--ap-success-border);
}
.ap-status-tab--danger {
  --st: var(--ap-danger);
  --st-bg: var(--ap-danger-bg);
  --st-border: var(--ap-danger-border);
}
.ap-status-tab--accent {
  --st: var(--ap-accent-strong);
  --st-bg: var(--ap-accent-soft);
  --st-border: var(--ap-accent-border);
}
.ap-status-tab--neutral {
  --st: var(--ap-neutral);
  --st-bg: var(--ap-neutral-bg);
  --st-border: #dbe2ea;
}
.ap-status-tab--none {
  --st: #ea580c;
  --st-bg: #ffedd5;
  --st-border: #fed7aa;
}

@media (hover: hover) {
  .ap-status-tab:hover {
    border-color: var(--st-border);
    background: var(--st-bg);
  }
}

.ap-status-tab:active {
  transform: scale(0.97);
}

.ap-status-tab:focus-visible {
  outline: 2px solid var(--st);
  outline-offset: 2px;
}

/* แท็บที่เลือก: พื้นสีเข้มตามสถานะ */
.ap-status-tab.is-active {
  border-color: var(--st);
  background: var(--st);
  color: #fff;
  box-shadow: 0 4px 12px -4px var(--st);
}

.ap-status-tab.is-active .q-icon {
  color: #fff;
}

/* จำนวนนัดของแต่ละสถานะ */
.ap-status-tab__count {
  min-width: 22px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--st-bg);
  color: var(--st);
  font-size: 0.7rem;
  font-weight: 800;
  line-height: 1.6;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.ap-status-tab__count--zero {
  background: var(--ap-neutral-bg);
  color: var(--ap-text-faint);
}

.ap-status-tab.is-active .ap-status-tab__count {
  background: rgba(255, 255, 255, 0.24);
  color: #fff;
}

/* ----- ป้ายวันนัดเทียบวันนี้ ----- */
.ap-rel {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
}

.ap-rel--today {
  background: var(--ap-accent);
  color: #fff;
  box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.15);
  animation: ap-pulse 2s ease-in-out infinite;
}

.ap-rel--soon {
  background: var(--ap-info-bg);
  color: var(--ap-info);
}

.ap-rel--future {
  background: var(--ap-neutral-bg);
  color: var(--ap-text-subtle);
}

.ap-rel--past {
  background: transparent;
  color: var(--ap-text-faint);
  border: 1px dashed #d3d9e1;
}

@keyframes ap-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.15);
  }
  50% {
    box-shadow: 0 0 0 6px rgba(15, 118, 110, 0.05);
  }
}

/* การ์ดนัดวันนี้: ขอบสีหลัก + พื้นอ่อน */
.ap-mcard--today {
  border-color: var(--ap-accent-border);
  background: linear-gradient(
    160deg,
    var(--ap-accent-faint),
    var(--ap-surface) 45%
  );
}

/* ----- Loading / Empty ----- */
.ap-skeletons {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  padding: 18px 8px;
}

.ap-skeleton-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ap-skeleton-row__lines {
  flex: 1 1 auto;
}

.ap-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 48px 16px;
  text-align: center;
}

.ap-empty__icon {
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--ap-accent-faint);
  color: var(--ap-accent);
}

.ap-empty__title {
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--ap-text-strong);
}

.ap-empty__hint {
  font-size: 0.78rem;
  color: var(--ap-text-muted);
}

/* ----- การ์ด (มือถือ / แท็บเล็ต) ----- */
.ap-mcard {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  padding: 14px;
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  border-radius: var(--ap-radius);
  box-shadow: var(--ap-shadow-sm);
  cursor: pointer;
  transition:
    transform 0.15s,
    box-shadow 0.15s;
}

.ap-mcard::before {
  position: absolute;
  inset: 14px auto 14px 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--ap-accent);
  content: "";
}

.ap-mcard--alert::before {
  background: var(--ap-danger);
}

.ap-mcard:active {
  transform: scale(0.995);
  box-shadow: var(--ap-shadow-md);
}

@media (hover: hover) {
  .ap-mcard:hover {
    border-color: var(--ap-accent-border);
    box-shadow: var(--ap-shadow-md);
  }
}

.ap-mcard:focus-visible {
  outline: 2px solid var(--ap-accent);
  outline-offset: 2px;
}

.ap-mcard__no {
  position: absolute;
  top: 12px;
  right: 14px;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--ap-text-faint);
}

.ap-mcard__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-right: 36px;
}

.ap-mcard__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--ap-divider);
  font-size: 0.74rem;
  color: var(--ap-text-subtle);
}

.ap-mcard__oapp {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ap-mcard__oapp .q-icon {
  color: var(--ap-text-faint);
}

.ap-mcard__hepdrug {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 10px;
}

.ap-mcard__doctor {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 10px;
  overflow: hidden;
  font-size: 0.76rem;
  color: var(--ap-text-strong);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ap-mcard__doctor .q-icon {
  color: var(--ap-text-faint);
}

/* ดันส่วนท้ายลงล่างสุด ให้การ์ดในแถวเดียวกันปุ่มตรงกัน */
.ap-mcard__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 10px;
}

.ap-mcard__actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

.ap-call-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  margin-right: 4px;
  padding: 0 12px;
  border-radius: 8px;
  background: var(--ap-accent-faint);
  color: var(--ap-accent-strong);
  font-size: 0.76rem;
  font-weight: 700;
  text-decoration: none;
}

.ap-call-btn:hover {
  background: var(--ap-accent-soft);
}

/* ปุ่ม "ดู" (ไม่ใช่ผู้ออกนัด) */
.ap-view-btn {
  border-radius: 8px;
  padding: 0 10px;
  font-weight: 700;
}

/* ป้าย "ดูอย่างเดียว" ใน dialog */
.ap-readonly {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 4px 10px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--ap-neutral-bg);
  color: var(--ap-text-subtle);
  font-size: 0.74rem;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ap-fab {
  width: 56px;
  height: 56px;
  border-radius: 18px;
}

/* ===================== Primitives ===================== */
.ap-mono {
  font-family: var(--ap-mono);
  font-size: 0.8rem;
}

.ap-muted {
  color: var(--ap-text-faint);
}

.ap-num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ap-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.ap-name {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-weight: 700;
  color: var(--ap-text);
}

.ap-sub {
  font-size: 0.74rem;
  color: var(--ap-text-muted);
}

.ap-label {
  font-size: 0.72rem;
  color: var(--ap-text-muted);
}

.ap-value {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--ap-text);
  word-break: break-word;
}

.ap-link {
  color: var(--ap-accent);
  font-weight: 600;
  text-decoration: none;
}

.ap-link:hover {
  text-decoration: underline;
}

.ap-text-danger {
  color: var(--ap-danger);
}

.ap-text-ok {
  color: var(--ap-success);
}

.ap-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 7px;
  background: var(--ap-neutral-bg);
  color: var(--ap-neutral);
  font-size: 0.76rem;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
}

.ap-chip--success {
  background: var(--ap-success-bg);
  color: var(--ap-success);
}

.ap-chip--warning {
  background: var(--ap-warning-bg);
  color: var(--ap-warning);
}

.ap-chip--danger {
  background: var(--ap-danger-bg);
  color: var(--ap-danger);
}

.ap-chip--neutral {
  color: var(--ap-text-body);
}

/* ยารักษาไวรัสตับอักเสบ (SOF/VEL) */
.ap-hepdrug {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 1px 8px;
  border: 1px solid var(--ap-treat-border);
  border-radius: 999px;
  background: var(--ap-treat-bg);
  color: var(--ap-treat);
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ap-hepdrug-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--ap-treat-border);
  border-radius: 14px;
  background: linear-gradient(120deg, var(--ap-treat-bg), #fff 80%);
}

.ap-hepdrug-box .ap-stack {
  flex: 1 1 auto;
}

.ap-hepdrug-box__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: #4f46e5;
  color: #fff;
}

.ap-chip--outline {
  background: transparent;
  color: var(--ap-text-faint);
  border: 1px dashed #d3d9e1;
  font-weight: 500;
}

.ap-sex {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.6;
}

.ap-sex--1 {
  background: var(--ap-info-bg);
  color: var(--ap-info);
}

.ap-sex--2 {
  background: #fce7f3;
  color: #be185d;
}

/* ===================== Dialog ===================== */
.q-dialog__inner--minimized > .ap-dialog {
  max-width: 780px;
}

.q-dialog__inner--minimized > .ap-dialog--sm {
  max-width: 440px;
}

.ap-dialog {
  display: flex;
  flex-direction: column;
  width: 100%;
  border-radius: 18px !important;
}

.ap-dialog__header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--ap-divider);
  background: linear-gradient(
    120deg,
    var(--ap-accent-faint),
    var(--ap-surface) 70%
  );
}

.ap-dialog__heading {
  flex: 1 1 auto;
  min-width: 0;
}

.ap-dialog__title {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--ap-text);
}

.ap-dialog__sub {
  margin-top: 2px;
  font-size: 0.78rem;
  color: var(--ap-text-muted);
}

.ap-dialog__chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
}

.ap-dialog__body {
  display: grid;
  flex: 1 1 auto;
  grid-auto-rows: max-content;
  gap: 14px;
  max-height: 72vh;
  padding: 18px 20px;
  overflow-y: auto;
}

.ap-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 12px 16px;
  border-top: 1px solid var(--ap-divider);
  background: var(--ap-surface-alt);
}

.ap-dialog__actions--nowrap {
  flex-wrap: nowrap;
  align-items: center;
}

/* ปุ่มที่มีทั้งไอคอนและข้อความ: ไม่ให้ไอคอนตกไปอยู่บนข้อความเมื่อพื้นที่แคบ */
.ap-dialog__actions .q-btn__content {
  flex-wrap: nowrap;
  white-space: nowrap;
}

.ap-section {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0 0;
  font-size: 0.84rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--ap-text);
}

.ap-section > .q-icon:first-child {
  color: var(--ap-accent);
}

.ap-section::after {
  flex: 1 1 auto;
  height: 1px;
  background: var(--ap-divider);
  content: "";
}

.ap-section:first-child {
  margin-top: 0;
}

.ap-section__note {
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--ap-text-muted);
}

.ap-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 20px;
}

.ap-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 4px 0;
}

.ap-field--full {
  grid-column: 1 / -1;
}

/* วันนัด */
.ap-when {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 12px 14px;
  border: 1px solid var(--ap-accent-soft);
  border-radius: 14px;
  background: var(--ap-accent-faint);
}

.ap-when--attended {
  border-color: var(--ap-success-border);
  background: #f5fbf7;
}

.ap-when__text {
  flex: 1 1 auto;
}

.ap-when__line > .q-icon {
  margin-right: 4px;
  vertical-align: -2px;
}

.ap-when__date {
  font-size: 0.98rem;
  font-weight: 800;
  color: var(--ap-text);
}

/* ไอคอนอยู่บรรทัดเดียวกับข้อความเสมอ (inline-flex + wrap ทำให้ไอคอนหลุดไปอยู่บรรทัดเดียวโดด ๆ) */
.ap-when__line {
  display: block;
  line-height: 1.55;
  font-size: 0.78rem;
  color: var(--ap-text-strong);
}

.ap-when__line.ap-text-ok {
  color: var(--ap-success);
}

.ap-datebox {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: center;
  width: 56px;
  padding: 7px 0;
  border-radius: 12px;
  background: var(--ap-surface);
  border: 1px solid var(--ap-border);
  color: var(--ap-text-strong);
  line-height: 1.1;
}

.ap-datebox__day {
  font-size: 1.4rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.ap-datebox__month {
  font-size: 0.66rem;
  font-weight: 700;
}

.ap-datebox--attended {
  border-color: var(--ap-success-border);
  color: var(--ap-success);
}

/* กล่องผล */
.ap-boxes {
  display: grid;
  gap: 10px;
}

.ap-boxes--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.ap-box {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--ap-border);
  border-radius: 12px;
  background: var(--ap-surface-alt);
}

.ap-box__value {
  font-size: 1.08rem;
  font-weight: 800;
  color: var(--ap-text);
  font-variant-numeric: tabular-nums;
  word-break: break-word;
}

.ap-box__value--sm {
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.5;
}

.ap-box--success {
  background: var(--ap-success-bg);
  border-color: var(--ap-success-border);
}

.ap-box--success .ap-box__value {
  color: var(--ap-success);
}

.ap-box--warning {
  background: var(--ap-warning-bg);
  border-color: var(--ap-warning-border);
}

.ap-box--warning .ap-box__value {
  color: var(--ap-warning);
}

.ap-box--danger {
  background: var(--ap-danger-bg);
  border-color: var(--ap-danger-border);
}

.ap-box--danger .ap-box__value {
  color: var(--ap-danger);
}

.ap-box--outline {
  border-style: dashed;
}

.ap-box--outline .ap-box__value {
  color: var(--ap-text-faint);
}

.ap-box--score {
  background: #f5f8ff;
  border-color: var(--ap-score-border);
}

.ap-box--score .ap-box__value {
  color: var(--ap-score);
}

.ap-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px dashed #cbd5e1;
  border-radius: var(--ap-radius-sm);
  background: var(--ap-surface-alt);
  font-size: 0.78rem;
  color: var(--ap-text-subtle);
}

.ap-notice--warn {
  border: 0;
  border-left: 3px solid #d97706;
  background: var(--ap-warning-bg);
  color: #92400e;
}

.ap-notes {
  align-items: flex-start;
  font-size: 0.84rem;
  line-height: 1.6;
  white-space: pre-line;
}

/* ยา / ค่าบริการ */
.ap-history {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ap-history__item {
  padding: 10px 12px;
  border: 1px solid var(--ap-divider);
  border-left: 3px solid #cbd5e1;
  border-radius: var(--ap-radius-sm);
  background: var(--ap-surface-alt);
}

.ap-history__item--drug {
  border-left-color: var(--ap-accent);
}

.ap-history__item--nondrug {
  border-left-color: #d97706;
}

.ap-history__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

/* สัญญาณชีพ */
.ap-vitals {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
}

.ap-vital {
  padding: 12px;
  border: 1px solid var(--ap-border);
  border-radius: 14px;
  background: var(--ap-surface);
}

.ap-vital--attend {
  border-color: var(--ap-success-border);
  background: #f5fbf7;
}

.ap-vital__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 6px;
}

.ap-vital__title {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--ap-text);
}

.ap-vital__items {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 12px;
}

/* ยืนยัน */
.ap-confirm {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 24px 22px 16px;
  text-align: center;
}

.ap-confirm__icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--ap-danger-bg);
  color: var(--ap-danger);
  box-shadow: 0 0 0 8px rgba(253, 236, 236, 0.5);
}

.ap-confirm__detail {
  display: grid;
  gap: 6px;
  width: 100%;
  margin: 4px 0 0;
  padding: 12px 14px;
  border-radius: var(--ap-radius-sm);
  background: var(--ap-surface-alt);
  text-align: left;
}

.ap-confirm__detail div {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 8px;
}

.ap-confirm__detail dt {
  font-size: 0.74rem;
  color: var(--ap-text-muted);
}

.ap-confirm__detail dd {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--ap-text);
}

.ap-confirm__warn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ap-danger);
}

/* < 900: hero ซ้อนกัน · ค้นหาเต็มแถว (ตาราง ↔ การ์ด สลับที่ BREAKPOINTS.table ใน <script>) */
@container ap-page (max-width: 899px) {
  .ap-container {
    gap: 14px;
    padding: 18px 16px 40px;
  }

  .ap-hero__top {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .ap-hero__kpis {
    grid-template-columns: minmax(0, 1fr);
  }

  .ap-hero-filter {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }

  .ap-card__search {
    flex: 1 1 100%;
  }

  .ap-legend {
    margin-top: -6px;
  }
}

/* < compact (600): แบบมือถือ */
@container ap-page (max-width: 599px) {
  .ap-container {
    gap: 12px;
    padding: 12px 12px 96px;
  }

  .ap-hero {
    gap: 16px;
    padding: 18px 16px 16px;
    border-radius: 18px;
  }

  .ap-hero__eyebrow {
    font-size: 0.66rem;
  }

  .ap-hero__sub {
    font-size: 0.8rem;
  }

  /* มือถือใช้ปุ่มเพิ่มนัดลอย (FAB) แทน: [ปีงบ..........][↻] */
  .ap-hero-filter {
    grid-template-areas: "fy refresh";
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px;
  }

  .ap-hero-filter__add {
    display: none;
  }

  .ap-stat {
    padding: 14px;
  }

  .ap-stat__label {
    font-size: 0.8rem;
  }

  /* คำอธิบายใต้ตัวเลขขึ้นบรรทัดใหม่ได้ (การ์ดแคบ) */
  .ap-stat__unit {
    white-space: normal;
  }

  /* แท็บสถานะ: แถวเดียว เลื่อนแนวนอน (จางที่ขอบบอกว่ายังมีต่อ) */
  .ap-status-tabs {
    flex-wrap: nowrap;
    margin: 0 -12px;
    padding: 2px 12px 4px;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
    -webkit-mask-image: linear-gradient(
      90deg,
      transparent 0,
      #000 12px,
      #000 calc(100% - 24px),
      transparent
    );
    mask-image: linear-gradient(
      90deg,
      transparent 0,
      #000 12px,
      #000 calc(100% - 24px),
      transparent
    );
  }

  .ap-status-tabs::-webkit-scrollbar {
    display: none;
  }

  .ap-status-tab {
    scroll-snap-align: start;
  }

  .ap-card {
    gap: 12px;
    padding: 14px 12px;
    border-radius: 14px;
  }

  /* คำอธิบายสีย่อเป็น 2 คอลัมน์ (สีมีความหมาย ไม่ซ่อน) */
  .ap-legend {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px 10px;
    font-size: 0.68rem;
  }

  .ap-table .q-table__bottom {
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 12px;
    min-height: 0;
  }

  /* กัน iOS zoom ตอนโฟกัสช่องกรอก */
  .ap-card__search input,
  .ap-hero-filter input {
    font-size: 16px;
  }
}

/* หน้าแคบมาก (เช่น มือถือจอเล็ก หรือเมนูข้างเปิดค้าง) */
@container ap-page (max-width: 340px) {
  .ap-hero__kpis {
    grid-template-columns: minmax(0, 1fr);
  }

  .ap-legend {
    grid-template-columns: minmax(0, 1fr);
  }

  .ap-mcard__head {
    padding-right: 28px;
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .ap-hero-filter__add,
  .ap-call-btn {
    min-height: 44px;
  }

  .ap-hero-filter__refresh,
  .ap-mcard__actions .q-btn {
    min-width: 44px;
    min-height: 44px;
  }

  .ap-status-tab {
    min-height: 44px;
  }
}

/* dialog บนจอโทรศัพท์ (เต็มจอ) */
@media (max-width: 767px) {
  .ap-grid {
    grid-template-columns: 1fr;
  }

  .ap-boxes--3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ap-dialog {
    max-width: none;
  }

  .q-dialog__inner--maximized > .ap-dialog {
    border-radius: 0 !important;
  }

  .ap-dialog__header {
    padding: 14px 16px 12px;
  }

  .ap-dialog__body {
    max-height: none;
    padding: 16px;
  }

  .ap-dialog__actions {
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  }
}

@media (prefers-reduced-motion: reduce) {
  .ap-row,
  .ap-row td:first-child,
  .ap-row__chevron,
  .ap-stat,
  .ap-stat__meter span,
  .is-refreshing,
  .ap-mcard {
    transition: none;
  }

  .ap-mcard:active,
  .ap-status-tab:active,
  .ap-stat:active {
    transform: none;
  }

  .ap-stat__cta,
  .ap-filterbar {
    transition: none;
    animation: none;
  }

  .ap-status-tab {
    transition: none;
  }

  .ap-rel--today {
    animation: none;
  }
}

.ap-regdate {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #0f766e;
}

/* =====================================================================
   ภาษาออกแบบเดียวกับ Dashboard / หน้าผู้ป่วย / ผลแล็บ — ทับสไตล์ด้านบน ไม่เปลี่ยน layout
   ===================================================================== */
.ap-page {
  background: var(--ap-bg);
  -webkit-font-smoothing: antialiased;
}

/* =====================================================================
   ภาษาออกแบบเดียวกับ Dashboard: hero เขียวหยกเข้ม + ลาย lobule,
   หัวข้อ/ตัวเลข Anuphan, การ์ดสงบ (ไม่มีแสงเรือง / แถบสี / ยกตัวตอน hover)
   ===================================================================== */
.ap-hero {
  border-radius: 24px;
  background: linear-gradient(
    180deg,
    var(--ap-lobule) 0%,
    var(--ap-lobule-2) 100%
  );
  box-shadow: none;
}

.ap-hero::before {
  inset: 0;
  top: 0;
  right: 0;
  width: auto;
  height: auto;
  border-radius: 0;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='59' viewBox='0 0 24.25 42'%3E%3Cpath d='M12.12 0 24.25 7v14l-12.13 7L0 21V7zM12.12 28v14' fill='none' stroke='%23ffffff' stroke-opacity='.08' stroke-width='.8'/%3E%3C/svg%3E")
    0 0 / 34px 59px;
  -webkit-mask-image: linear-gradient(105deg, transparent 30%, #000 95%);
  mask-image: linear-gradient(105deg, transparent 30%, #000 95%);
}

.ap-hero::after {
  display: none;
}

.ap-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
  margin: 0 0 6px;
}

.ap-brand__mark {
  font-family: var(--ap-display);
  font-size: 1.0625rem;
  font-weight: 700;
  color: #fff;
}

.ap-brand__mark span {
  color: var(--ap-ochre-glow);
}

.ap-brand__tag {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.66);
}

.ap-kpi {
  border-color: rgba(255, 255, 255, 0.12);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.05);
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}

.ap-kpi__label {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.82);
}

.ap-kpi__value {
  font-family: var(--ap-display);
  font-weight: 700;
}

.ap-kpi__value small {
  font-family: var(--ap-font);
  font-weight: 600;
}

.ap-kpi__note {
  overflow: visible;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.66);
  white-space: normal;
}

.ap-kpi__note.is-gap {
  font-weight: 600;
  color: var(--ap-ochre-glow);
}

.ap-hero__title {
  font-family: var(--ap-display);
  font-size: clamp(1.4rem, 1.05rem + 1.4vw, 2.1rem);
  font-weight: 700;
  line-height: 1.35;
  color: #fff;
}

/* ตัดบรรทัดเป็นวลี ไม่ขาดกลางคำ */
.ap-hero__title > span {
  display: inline-block;
}

.ap-hero__sub {
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.76);
}

.ap-btn-primary {
  background: var(--ap-lobule) !important;
  box-shadow: none;
}

.ap-mono {
  font-size: inherit;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

.ap-name {
  font-weight: 600;
}

.ap-sub,
.ap-label {
  font-size: 0.8125rem;
}

.ap-value {
  font-size: 0.9375rem;
}

.ap-sex {
  font-size: 0.75rem;
}

.ap-sex--2 {
  background: #f9e6ee;
  color: #a3245a;
}

.ap-status {
  font-size: 0.75rem;
}

.ap-dialog__title {
  font-family: var(--ap-display);
  font-weight: 700;
}

/* ----- การ์ดตัวเลข: สงบลง สีของกลุ่มอยู่ที่ไอคอนและตัวเลข ----- */
.ap-stat {
  border-radius: 14px;
  box-shadow: none;
  transition:
    border-color 0.2s,
    background 0.2s,
    opacity 0.2s;
}

.ap-stat::before,
.ap-stat::after {
  display: none;
}

@media (hover: hover) {
  .ap-stat:hover {
    transform: none;
    box-shadow: none;
  }
}

.ap-stat__value {
  font-family: var(--ap-display);
  font-weight: 700;
}

.ap-stat__icon {
  border-radius: 10px;
}

/* ----- Hero ----- */
.ap-hero__range {
  padding: 0;
  border-radius: 0;
  background: none;
  color: #d3efe8;
  font-size: 0.875rem;
}

.ap-hero-filter {
  justify-self: start;
  width: min(100%, 460px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(0, 20, 17, 0.28);
}

.ap-hero-filter__refresh {
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: transparent;
}

.ap-hero-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.12);
}

.ap-fy__badge {
  background: var(--ap-accent-faint);
  color: var(--ap-accent);
  font-size: 0.75rem;
}

/* ----- การ์ดสรุป 9 ใบ: สีอยู่ที่ไอคอน ตัวเลข และแถบสัดส่วน ----- */
.ap-stat__label {
  font-size: 0.875rem;
}

.ap-stat__unit {
  font-size: 0.8125rem;
  font-weight: 500;
}

.ap-stat__unit b {
  color: var(--tone-strong);
}

.ap-stat__cta {
  font-size: 0.8125rem;
  color: var(--ap-text-muted);
}

/* รอรับยา = ต้องตามต่อ → เหลืองอมส้มชุดเดียวกับหน้าอื่น */
.ap-stat--amber {
  --tone: #c8870a;
  --tone-bg: #fbf0d8;
  --tone-strong: #8a5a00;
}

.ap-stat--teal {
  --tone: var(--ap-accent);
  --tone-bg: var(--ap-accent-soft);
  --tone-strong: var(--ap-lobule);
}

.ap-stat.is-active {
  border-color: var(--tone);
  background: color-mix(in srgb, var(--tone-bg) 55%, var(--ap-surface));
  box-shadow: inset 0 0 0 1px var(--tone);
}

.ap-stat.is-dim {
  opacity: 0.6;
}

.ap-filterbar {
  border-left-width: 1px;
  border-radius: 14px;
}

.ap-filterbar__label,
.ap-filterbar__count {
  font-size: 0.8125rem;
}

/* ----- การ์ดรายการ ----- */
.ap-card {
  border-radius: 18px;
  box-shadow: none;
}

.ap-card__title {
  font-family: var(--ap-display);
  font-size: 1.125rem;
  font-weight: 600;
}

.ap-card__title-icon {
  border-radius: 50%;
  background: var(--ap-accent-soft);
}

.ap-card__count {
  background: var(--ap-accent-soft);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--ap-accent-strong);
}

/* แท็บสถานะ: เลือกอยู่ = พื้นสีของสถานะ · "ทุกสถานะ" = เขียวหยกเข้ม */
.ap-status-tab {
  font-size: 0.875rem;
}

.ap-status-tab:not([class*="ap-status-tab--"]) {
  --st: var(--ap-lobule);
}

.ap-status-tab--warning {
  --st: #8a5a00;
}

.ap-status-tab.is-active {
  box-shadow: none;
}

.ap-status-tab__count {
  font-size: 0.75rem;
  font-weight: 700;
}

.ap-legend {
  font-size: 0.8125rem;
}

.ap-dot--warning {
  background: #c8870a;
}

/* ----- ตาราง ----- */
.ap-table.q-table__card {
  border-color: var(--ap-border);
  border-radius: 14px;
}

.ap-table thead th {
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: normal;
  color: var(--ap-text-muted);
}

.ap-table tbody td {
  font-size: 0.875rem;
}

.ap-table tbody tr:nth-child(even) {
  background: transparent;
}

.ap-row:hover,
.ap-table tbody tr.ap-row:nth-child(even):hover {
  background: var(--ap-accent-faint);
}

/* มีผล Positive: แถบแดงซ้าย (คงไว้) + พื้นแดงจางมาก */
.ap-row--alert,
.ap-table tbody tr.ap-row--alert:nth-child(even) {
  background: #fff8f8;
}

.ap-row__chevron {
  color: var(--ap-text-faint);
}

.ap-td-no {
  color: var(--ap-text-muted);
}

.ap-avatar {
  font-family: var(--ap-display);
  font-weight: 600;
}

.ap-avatar--1 {
  background: #e3effa;
  color: #0b5f93;
}

.ap-avatar--2 {
  background: #f9e6ee;
  color: #a3245a;
}

/* วันนัด: ตัวเลข Anuphan */
.ap-appt {
  border-color: var(--ap-accent-border);
  background: var(--ap-accent-faint);
  font-family: var(--ap-display);
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--ap-lobule);
}

.ap-appt__time {
  font-family: var(--ap-font);
  font-weight: 500;
}

.ap-issued {
  font-size: 0.875rem;
  font-weight: 500;
}

.ap-rel {
  font-size: 0.75rem;
}

/* วันนี้: เขียวหยกเข้มทึบ ไม่กะพริบ */
.ap-rel--today {
  background: var(--ap-lobule);
  box-shadow: none;
  animation: none;
}

.ap-rel--soon {
  background: var(--ap-accent-soft);
  color: var(--ap-accent-strong);
}

.ap-chip {
  font-size: 0.8125rem;
}

.ap-chip--sm {
  font-size: 0.75rem;
}

.ap-hepdrug {
  font-size: 0.75rem;
}

.ap-regdate {
  color: var(--ap-accent);
}

.ap-tag {
  font-size: 0.75rem;
}

.ap-empty__icon {
  background: var(--ap-surface-alt);
  box-shadow: inset 0 0 0 1px var(--ap-border);
  color: var(--ap-text-faint);
}

.ap-empty__title {
  font-family: var(--ap-display);
  font-size: 1.0625rem;
  font-weight: 600;
}

/* ----- การ์ด (หน้าแคบ): แถบสีเฉพาะนัดที่มีผล Positive ----- */
.ap-mcard {
  border-radius: 16px;
  box-shadow: none;
}

.ap-mcard::before {
  display: none;
}

.ap-mcard--alert {
  border-color: var(--ap-danger-border);
  background: #fffafa;
}

.ap-mcard--alert::before {
  display: block;
}

.ap-mcard--today {
  border-color: var(--ap-accent-border);
  background: var(--ap-accent-faint);
}

@media (hover: hover) {
  .ap-mcard:hover {
    border-color: var(--ap-accent-border);
    box-shadow: none;
  }
}

.ap-mcard__no {
  font-size: 0.75rem;
  color: var(--ap-text-muted);
}

.ap-mcard__meta,
.ap-mcard__doctor {
  font-size: 0.8125rem;
}

.ap-call-btn {
  font-size: 0.8125rem;
}

/* ----- Dialog รายละเอียดนัด ----- */

/* ----- หัว dialog: แถบเขียวหยกแบบเดียวกับ hero ----- */
.ap-dialog {
  overflow: hidden;
}

.ap-dialog__header {
  position: relative;
  isolation: isolate;
  border-bottom: 0;
  background: var(--ap-lobule);
  color: #fff;
}

.ap-dialog__header::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='59' viewBox='0 0 24.25 42'%3E%3Cpath d='M12.12 0 24.25 7v14l-12.13 7L0 21V7zM12.12 28v14' fill='none' stroke='%23ffffff' stroke-opacity='.08' stroke-width='.8'/%3E%3C/svg%3E")
    0 0 / 34px 59px;
  -webkit-mask-image: linear-gradient(105deg, transparent 40%, #000 100%);
  mask-image: linear-gradient(105deg, transparent 40%, #000 100%);
  content: "";
}

.ap-dialog__header .ap-dialog__title {
  color: #fff;
}

.ap-dialog__header .ap-dialog__sub {
  color: rgba(255, 255, 255, 0.72);
}

.ap-dialog__header > .q-btn {
  color: #fff;
}

.ap-dialog__header .ap-tag {
  border-color: rgba(255, 255, 255, 0.24);
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.ap-dialog__header .ap-rel--today {
  background: var(--ap-ochre-glow);
  color: var(--ap-lobule);
}

.ap-dialog__header .ap-rel--past {
  border-color: rgba(255, 255, 255, 0.3);
  color: rgba(255, 255, 255, 0.72);
}

.ap-section {
  font-family: var(--ap-display);
  font-size: 0.9375rem;
  font-weight: 600;
}

.ap-section__note {
  font-family: var(--ap-font);
  font-size: 0.8125rem;
}

.ap-when__date {
  font-family: var(--ap-display);
  font-size: 1.0625rem;
  font-weight: 700;
}

.ap-when__line {
  font-size: 0.875rem;
}

.ap-datebox {
  border: 0;
  background: var(--ap-lobule);
  color: #fff;
}

.ap-datebox__day {
  font-family: var(--ap-display);
  font-weight: 700;
}

.ap-datebox__month {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ap-jade-light);
}

.ap-datebox--attended {
  background: var(--ap-success);
}

.ap-datebox--attended .ap-datebox__month {
  color: #d8f3e1;
}

.ap-box__value {
  font-family: var(--ap-display);
  font-weight: 700;
}

.ap-box--score {
  background: var(--ap-surface-alt);
  border-color: var(--ap-border);
}

.ap-box--score .ap-box__value {
  color: var(--ap-text);
}

.ap-hepdrug-box {
  background: var(--ap-treat-bg);
}

.ap-vital__title {
  font-family: var(--ap-display);
  font-size: 0.9375rem;
  font-weight: 600;
}

.ap-notice,
.ap-readonly {
  font-size: 0.8125rem;
}

.ap-notice--warn {
  border-left-color: #c8870a;
  color: #6b4600;
}

/* มือถือ (หน้า < 600) */
@container ap-page (max-width: 599px) {
  .ap-hero__title {
    font-size: 1.45rem;
  }

  .ap-hero-filter {
    width: 100%;
  }

  .ap-legend {
    font-size: 0.8125rem;
  }
}
</style>

<template>
  <q-page class="lo-page">
    <!-- วัดความกว้างจริงของหน้า (เมนูข้างอาจกินพื้นที่ไปแล้ว) -->
    <q-resize-observer :debounce="50" @resize="onPageResize" />

    <div class="lo-container" :aria-busy="loading">
      <!-- ===================== Hero + ตัวกรอง (แบบเดียวกับ Dashboard / รายชื่อผู้ป่วย) ===================== -->
      <header class="lo-hero">
        <div class="lo-hero__top">
          <div class="lo-hero__text">
            <p class="lo-brand">
              <span class="lo-brand__mark"
                >HepCare<span aria-hidden="true">+</span></span
              >
              <span class="lo-brand__tag">ผลตรวจทางห้องปฏิบัติการ</span>
            </p>
            <h1 class="lo-hero__title">
              <span>ผลตรวจแล็บ</span><span>ไวรัสตับอักเสบ</span>
            </h1>
            <p class="lo-hero__sub">
              HBs-Ag, Anti-HCV, HCV viral load, ALT, AST และ CBC — 1 แถวต่อ 1
              ครั้งที่มารับบริการ (VN)
              <span class="lo-hero__range">
                <q-icon name="event" size="14px" />
                {{ fyLabel
                }}<template v-if="activeFilterText">
                  · {{ activeFilterText }}</template
                >
              </span>
            </p>
          </div>

          <!-- ตัวชี้วัด (จากรายการในหน้านี้) -->
          <div class="lo-hero__kpis">
            <div
              v-for="k in kpis"
              :key="k.key"
              class="lo-kpi"
              :class="`lo-kpi--${k.key}`"
            >
              <span class="lo-kpi__icon" aria-hidden="true"
                ><q-icon :name="k.icon" size="18px"
              /></span>
              <span class="lo-kpi__label">{{ k.label }}</span>
              <span class="lo-kpi__value">
                <q-skeleton
                  v-if="loading && !rows.length"
                  type="text"
                  width="56px"
                  dark
                />
                <template v-else-if="k.rate === null">—</template>
                <template v-else>{{ k.rate }}<small>%</small></template>
              </span>
              <span class="lo-kpi__bar" aria-hidden="true">
                <span :style="{ width: `${clampPct(k.rate ?? 0)}%` }" />
              </span>
              <span class="lo-kpi__note">{{ k.note }}</span>
            </div>
          </div>
        </div>
        <div
          class="lo-hero-filter"
          :class="{ 'lo-hero-filter--compact': !isPositiveFilter }"
        >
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
            class="lo-hero-filter__fy"
            @filter="filterFy"
          >
            <template #prepend>
              <q-icon name="event" size="18px" class="lo-muted" />
            </template>
            <template v-if="financialYear === CURRENT_FY" #append>
              <span class="lo-fy__badge">ปัจจุบัน</span>
            </template>
            <template #no-option>
              <q-item dense>
                <q-item-section class="lo-muted"
                  >ไม่พบปีงบประมาณที่ค้นหา</q-item-section
                >
              </q-item>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section>
                  <q-item-label class="lo-fy__value">
                    {{ opt.label }}
                    <span v-if="opt.value === CURRENT_FY" class="lo-fy__badge"
                      >ปัจจุบัน</span
                    >
                  </q-item-label>
                  <q-item-label caption>{{ opt.range }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <!-- เดือนในปีงบที่เลือก: พิมพ์ "ม.ค.", "มกรา", "มค", "1", "jan" ก็ได้ · ทุกปีงบ = เลือกไม่ได้ -->
          <q-select
            v-model="selectedMonth"
            :options="monthOptions"
            emit-value
            map-options
            dense
            outlined
            options-dense
            use-input
            hide-selected
            fill-input
            input-debounce="0"
            label="เดือน"
            bg-color="white"
            class="lo-hero-filter__month"
            @filter="filterMonth"
          >
            <template #prepend>
              <q-icon
                name="calendar_month"
                size="18px"
                :class="
                  selectedMonth === ALL_MONTH ? 'lo-muted' : 'lo-text-accent'
                "
              />
            </template>
            <template #no-option>
              <q-item dense>
                <q-item-section class="lo-muted"
                  >ไม่พบเดือนที่ค้นหา</q-item-section
                >
              </q-item>
            </template>
            <template #option="{ itemProps, opt }">
              <!-- หัวกลุ่มปีงบ (ตอนเลือกทุกปีงบ) -->
              <q-item-label v-if="opt.header" header class="lo-month-group">
                {{ opt.label }}
                <span class="lo-month-group__range">{{ opt.range }}</span>
              </q-item-label>
              <q-item v-else v-bind="itemProps" dense>
                <q-item-section>
                  <q-item-label class="lo-fy__value">{{
                    opt.label
                  }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <q-select
            v-model="resultFilter"
            :options="RESULT_FILTERS"
            emit-value
            map-options
            dense
            outlined
            options-dense
            label="ผลตรวจ"
            bg-color="white"
            class="lo-hero-filter__result"
          >
            <template #prepend>
              <span class="lo-dot" :class="`lo-dot--${currentResult.tone}`" />
            </template>
            <template #selected>
              <span class="lo-fy__value">{{ currentResult.label }}</span>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section avatar class="lo-dot-avatar">
                  <span class="lo-dot" :class="`lo-dot--${opt.tone}`" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="lo-fy__value">{{
                    opt.label
                  }}</q-item-label>
                  <q-item-label caption>{{ opt.caption }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <!-- รายการตรวจ: ทั้งหมด / HBs-Ag (228) / Anti-HCV (230) -->
          <q-select
            v-model="hepFilter"
            :options="HEP_FILTERS"
            emit-value
            map-options
            dense
            outlined
            options-dense
            label="รายการตรวจ"
            bg-color="white"
            class="lo-hero-filter__hep"
          >
            <template #prepend>
              <q-icon
                :name="currentHep.icon"
                size="18px"
                :class="hepFilter === ALL_HEP ? 'lo-muted' : 'lo-text-accent'"
              />
            </template>
            <template #selected>
              <span class="lo-fy__value">{{ currentHep.label }}</span>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section avatar class="lo-dot-avatar">
                  <q-icon
                    :name="opt.icon"
                    size="18px"
                    :class="
                      opt.value === ALL_HEP ? 'lo-muted' : 'lo-text-accent'
                    "
                  />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="lo-fy__value">{{
                    opt.label
                  }}</q-item-label>
                  <q-item-label caption>{{ opt.caption }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <!-- HCV Viral Load: แสดงทั้งหมด / ตรวจแล้ว / ยังไม่ได้ตรวจ / ไม่แสดงผล — แสดงตอนเลือกผล Positive หรือ อื่นๆ -->
          <q-select
            v-if="isPositiveFilter"
            v-model="vlFilter"
            :options="VL_FILTERS"
            emit-value
            map-options
            dense
            outlined
            options-dense
            label="HCV Viral Load"
            bg-color="white"
            class="lo-hero-filter__vl"
          >
            <template #prepend>
              <q-icon :name="currentVl.icon" size="18px" class="lo-muted" />
            </template>
            <template #selected>
              <span class="lo-fy__value">{{ currentVl.label }}</span>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section avatar class="lo-dot-avatar">
                  <q-icon :name="opt.icon" size="18px" class="lo-muted" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="lo-fy__value">{{
                    opt.label
                  }}</q-item-label>
                  <q-item-label caption>{{ opt.caption }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <!-- ALT / AST / PLT: แสดงทั้งหมด / ตรวจครบแล้ว / ยังไม่ครบ / ไม่แสดงผล — แสดงตอนเลือกผล Positive หรือ อื่นๆ -->
          <q-select
            v-if="isPositiveFilter"
            v-model="extraFilter"
            :options="EXTRA_FILTERS"
            emit-value
            map-options
            dense
            outlined
            options-dense
            label="ALT / AST / PLT"
            bg-color="white"
            class="lo-hero-filter__extra"
          >
            <template #prepend>
              <q-icon :name="currentExtra.icon" size="18px" class="lo-muted" />
            </template>
            <template #selected>
              <span class="lo-fy__value">{{ currentExtra.label }}</span>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section avatar class="lo-dot-avatar">
                  <q-icon :name="opt.icon" size="18px" class="lo-muted" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="lo-fy__value">{{
                    opt.label
                  }}</q-item-label>
                  <q-item-label caption>{{ opt.caption }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <q-btn
            flat
            round
            icon="refresh"
            aria-label="โหลดใหม่"
            class="lo-hero-filter__refresh"
            :loading="loading || totalsLoading"
            @click="reloadAll"
          >
            <q-tooltip>โหลดใหม่</q-tooltip>
          </q-btn>
        </div>
      </header>

      <!-- ===================== การ์ดสรุป (กดการ์ด → ตารางแสดงเฉพาะกลุ่มนั้น · กดซ้ำ = ดูทั้งหมด) ===================== -->
      <div
        class="lo-stats"
        :class="{ 'lo-stats--filtering': !!cardFilter }"
        aria-live="polite"
      >
        <div
          v-for="c in summaryCards"
          :key="c.key"
          class="lo-stat"
          :class="[
            `lo-stat--${c.tone}`,
            `lo-stat--k-${c.key}`,
            {
              'lo-stat--active': cardFilter === c.key,
              'is-refreshing': c.refreshing
            }
          ]"
          role="button"
          tabindex="0"
          :aria-pressed="cardFilter === c.key"
          :aria-label="`${c.label} ${shownValue(c.countKey)} ${c.unit} — ${cardCta(c.key)}`"
          @click="selectCard(c.key)"
          @keydown.enter.prevent="selectCard(c.key)"
          @keydown.space.prevent="selectCard(c.key)"
        >
          <div class="lo-stat__head">
            <span class="lo-stat__label">{{ c.label }}</span>
            <span class="lo-stat__icon" aria-hidden="true"
              ><q-icon :name="c.icon" size="20px"
            /></span>
          </div>
          <q-skeleton v-if="c.loading" type="text" width="72px" height="40px" />
          <span v-else class="lo-stat__value">{{
            shownValue(c.countKey)
          }}</span>
          <span class="lo-stat__unit">
            <template v-if="c.loading">กำลังโหลด…</template>
            <template v-else>
              {{ c.unit
              }}<template v-if="c.share !== null">
                · <b>{{ c.share }}%</b></template
              >
              · {{ c.hint }}
            </template>
          </span>
          <span
            v-if="c.share !== null"
            class="lo-stat__meter"
            aria-hidden="true"
          >
            <span :style="{ width: `${clampPct(c.share)}%` }" />
          </span>
          <span class="lo-stat__cta" aria-hidden="true">
            <q-icon
              :name="cardFilter === c.key ? 'filter_alt' : 'touch_app'"
              size="14px"
            />
            {{ cardCta(c.key) }}
          </span>
        </div>
      </div>

      <!-- ===================== รายการ ===================== -->
      <section ref="listRef" class="lo-card" aria-labelledby="lo-list-title">
        <div class="lo-card__header">
          <h2 id="lo-list-title" class="lo-card__title">
            <span class="lo-card__title-icon"
              ><q-icon name="list_alt" size="18px"
            /></span>
            รายการตรวจ (แยกตามใบสั่ง)
            <!-- 1 แถว = 1 ใบสั่ง (lab_order_number) · VN เดียวมีได้หลายใบสั่ง → จำนวนแถวอาจมากกว่า "ครั้งที่ตรวจ (VN)" -->
            <span class="lo-card__count">
              {{ formatCount(total) }} ใบสั่ง<template
                v-if="!cardFilter && totals && totals.visits !== total"
              >
                · {{ formatCount(totals.visits) }} ครั้ง (VN)</template
              >
            </span>
          </h2>
          <q-input
            v-model="searchQuery"
            dense
            outlined
            clearable
            debounce="400"
            :placeholder="
              isCardView
                ? 'ค้นหา HN, VN, ชื่อ, เลขบัตร, เลขที่สั่งตรวจ'
                : 'ค้นหา HN, VN, ชื่อ-สกุล, เลขบัตร หรือเลขที่สั่งตรวจ'
            "
            aria-label="ค้นหา HN, VN, ชื่อ-สกุล, เลขบัตรประชาชน หรือเลขที่สั่งตรวจ"
            class="lo-search lo-card__search"
          >
            <template #prepend>
              <q-icon name="search" size="18px" class="lo-muted" />
            </template>
          </q-input>
          <q-btn
            unelevated
            no-caps
            icon="download"
            :label="exportLabel"
            class="lo-btn-primary lo-card__export"
            :loading="exporting"
            :disable="exporting || loading || total === 0"
            @click="exportExcel"
          >
            <template #loading>
              <q-spinner size="16px" class="q-mr-sm" />
              {{ exportLabel }}
            </template>
            <q-tooltip
              >ดาวน์โหลดรายการตรวจทั้งหมดตามตัวกรองปัจจุบัน (ทุกหน้า) เป็นไฟล์
              Excel</q-tooltip
            >
          </q-btn>
        </div>

        <div class="lo-legend" aria-label="คำอธิบายสี">
          <span><i class="lo-dot lo-dot--positive" /> Positive / Reactive</span>
          <span
            ><i class="lo-dot lo-dot--other" /> ผลอื่น ๆ (เช่น viral load)</span
          >
          <span
            ><i class="lo-dot lo-dot--negative" /> Negative / Non-reactive</span
          >
          <span><i class="lo-dot lo-dot--all" /> ค่าตัวเลข / รอผล</span>
        </div>

        <!-- กลุ่มที่เลือกจากการ์ดสรุป -->
        <div
          v-if="cardFilter"
          class="lo-filterbar"
          :class="`lo-filterbar--${currentCard?.tone ?? 'teal'}`"
          role="status"
        >
          <span class="lo-filterbar__icon" aria-hidden="true">
            <q-icon :name="currentCard?.icon ?? 'filter_alt'" size="18px" />
          </span>
          <span class="lo-filterbar__text">
            <span class="lo-filterbar__label">แสดงเฉพาะ</span>
            <b>{{ currentCard?.label ?? CARD_LABELS[cardFilter] }}</b>
            <span class="lo-filterbar__count">
              <template v-if="loading">กำลังโหลด…</template>
              <template v-else
                >{{ formatCount(total) }} ใบสั่ง · {{ fyLabel }}</template
              >
            </span>
          </span>
          <q-btn
            flat
            dense
            no-caps
            icon="close"
            label="ดูทั้งหมด"
            class="lo-filterbar__clear"
            aria-label="ล้างตัวกรองการ์ด แสดงรายการทั้งหมด"
            @click="selectCard(null)"
          />
        </div>

        <q-table
          :pagination="pagination"
          @update:pagination="onPaginationUpdate"
          flat
          :rows="rows"
          :columns="columns"
          row-key="visit_key"
          :grid="isCardView"
          :visible-columns="visibleColumns"
          :rows-per-page-options="[10, 20, 50, 100]"
          :rows-per-page-label="isMobile ? 'ต่อหน้า:' : 'แถวต่อหน้า:'"
          :loading="loading"
          class="lo-table"
          @request="onRequest"
        >
          <template #loading>
            <q-inner-loading showing>
              <q-spinner-dots size="32px" color="primary" />
            </q-inner-loading>
          </template>

          <template #no-data>
            <!-- โหลดไม่สำเร็จ (ไม่ใช่ "ไม่มีข้อมูล") -->
            <div v-if="listError" class="lo-empty" role="alert">
              <span
                class="lo-empty__icon lo-empty__icon--error"
                aria-hidden="true"
              >
                <q-icon name="cloud_off" size="28px" />
              </span>
              <div class="lo-empty__title">โหลดข้อมูลไม่สำเร็จ</div>
              <div class="lo-empty__hint">{{ listError }}</div>
              <q-btn
                flat
                no-caps
                icon="refresh"
                label="ลองใหม่"
                class="lo-empty__btn"
                @click="reloadAll"
              />
            </div>
            <div v-else class="lo-empty" role="status">
              <span class="lo-empty__icon" aria-hidden="true">
                <q-icon
                  :name="hasFilters ? 'search_off' : 'inventory_2'"
                  size="28px"
                />
              </span>
              <div class="lo-empty__title">{{ emptyText }}</div>
              <div v-if="hasFilters" class="lo-empty__hint">
                ลองเปลี่ยนคำค้นหาหรือตัวกรอง
              </div>
              <q-btn
                v-if="cardFilter"
                flat
                no-caps
                icon="close"
                label="ดูรายการทั้งหมด"
                class="lo-empty__btn"
                @click="selectCard(null)"
              />
            </div>
          </template>

          <!-- ---------- คอมพิวเตอร์ / แท็บเล็ต ---------- -->
          <template #body="props">
            <q-tr
              :props="props"
              class="lo-row"
              :class="{ 'lo-row--alert': props.row.has_positive }"
              tabindex="0"
              :aria-label="`ดูผลตรวจ ${view(props.row).name} VN ${props.row.vn ?? '—'}`"
              @click="openView(props.row)"
              @keydown.enter.self="openView(props.row)"
              @keydown.space.self.prevent="openView(props.row)"
            >
              <q-td key="no" :props="props" class="lo-td-no">
                {{ rowNumber(props.pageIndex) }}
              </q-td>

              <q-td key="patient" :props="props">
                <div class="lo-patient">
                  <span
                    class="lo-avatar"
                    :class="`lo-avatar--${props.row.sex ?? 'x'}`"
                    aria-hidden="true"
                  >
                    {{ view(props.row).initial }}
                  </span>
                  <div class="lo-stack">
                    <span class="lo-name">
                      {{ view(props.row).name }}
                      <q-icon
                        v-if="props.row.has_positive"
                        name="warning"
                        size="15px"
                        class="lo-text-danger"
                      >
                        <q-tooltip>มีผล Positive</q-tooltip>
                      </q-icon>
                    </span>
                    <span class="lo-sub">
                      HN <span class="lo-mono">{{ props.row.hn }}</span>
                      <template v-if="props.row.sex">
                        ·
                        <span
                          class="lo-sex"
                          :class="`lo-sex--${props.row.sex}`"
                          >{{ sexText(props.row.sex) }}</span
                        >
                      </template>
                      <template v-if="view(props.row).age">
                        · {{ view(props.row).age }}</template
                      >
                    </span>
                    <span class="lo-sub"
                      >VN
                      <span class="lo-mono">{{
                        props.row.vn || "—"
                      }}</span></span
                    >
                    <!-- แถวที่ไม่มีผลคัดกรองของตัวเอง → บอกว่าตรวจตามผลคัดกรองครั้งไหน -->
                    <span v-if="roundScreeningOf(props.row)" class="lo-round">
                      <q-icon name="history" size="12px" />
                      ตามผลคัดกรอง
                      {{ formatDate(roundScreeningOf(props.row)!.date) }} ·
                      {{ roundScreeningText(props.row) }}
                    </span>
                    <!-- Anti-HCV เคยบวก → ผลล่าสุดเป็นลบ = รักษาหายแล้ว (ระดับ HN) -->
                    <span v-if="props.row.anti_hcv_cured" class="lo-cured">
                      <q-icon name="health_and_safety" size="13px" /> Anti-HCV
                      รักษาหายแล้ว
                      <q-tooltip class="lo-tooltip">{{
                        curedText(props.row)
                      }}</q-tooltip>
                    </span>
                    <!-- Anti-HCV บวก + ตรวจ HCV viral load แล้ว → กดดูหลักฐาน (pop up) -->
                    <button
                      v-if="props.row.viral_load && vlFilter !== 'hide'"
                      type="button"
                      class="lo-vl-link"
                      :class="
                        props.row.viral_load.has_result
                          ? 'lo-vl-link--done'
                          : 'lo-vl-link--wait'
                      "
                      :aria-label="`ดูหลักฐานการตรวจ HCV viral load ใบสั่ง ${props.row.viral_load.lab_order_number}`"
                      @click.stop="openViralLoad(props.row)"
                      @keydown.enter.stop
                      @keydown.space.stop
                    >
                      <q-icon
                        :name="
                          props.row.viral_load.has_result
                            ? 'verified'
                            : 'schedule'
                        "
                        size="14px"
                      />
                      {{
                        props.row.viral_load.has_result
                          ? "ตรวจ HCV VL แล้ว"
                          : "สั่ง HCV VL แล้ว · รอผล"
                      }}
                      <q-icon
                        name="open_in_new"
                        size="12px"
                        class="lo-vl-link__ext"
                      />
                    </button>
                    <!-- ตรวจครบทุกรายการ (ระดับผู้ป่วย) → บอกว่าตรวจอะไรไปแล้วบ้าง -->
                    <template v-if="workupComplete(props.row)">
                      <span class="lo-refer">
                        <q-icon name="fact_check" size="13px" /> ตรวจครบแล้ว
                        <q-tooltip class="lo-tooltip"
                          >ผู้ป่วยตรวจครบทุกรายการแล้ว:
                          {{ workupText(props.row) }}</q-tooltip
                        >
                      </span>
                      <span
                        v-if="workupInRow(props.row).length"
                        class="lo-workup"
                        aria-label="รายการที่ตรวจในใบสั่งนี้"
                      >
                        <span
                          v-for="i in workupInRow(props.row)"
                          :key="i.key"
                          class="lo-workup__item"
                        >
                          <q-icon name="check" size="11px" />{{ i.label }}
                        </span>
                      </span>
                    </template>
                    <span
                      v-else-if="
                        props.row.refer_ready && extraFilter !== 'hide'
                      "
                      class="lo-refer"
                    >
                      <q-icon name="fact_check" size="13px" /> ตรวจ ALT AST PLT
                      ครบแล้ว
                      <q-tooltip class="lo-tooltip"
                        >ผลไวรัสตับอักเสบเป็นบวก และตรวจ ALT / AST / PLT
                        ครบแล้ว</q-tooltip
                      >
                    </span>
                  </div>
                </div>
              </q-td>

              <!-- เลขใบสั่งตรวจ -->
              <q-td key="orders" :props="props">
                <div class="lo-stack">
                  <span class="lo-orders-inline">
                    <span
                      v-for="r in view(props.row).orderRanges"
                      :key="r"
                      class="lo-order"
                    >
                      <q-icon name="receipt_long" size="14px" />
                      {{ r }}
                    </span>
                    <span
                      v-if="!view(props.row).orderRanges.length"
                      class="lo-muted"
                      >—</span
                    >
                  </span>
                  <span class="lo-sub">
                    {{ view(props.row).orderNumbers.length }} ใบสั่ง ·
                    {{ formatDate(props.row.order_date) }}
                  </span>
                </div>
                <q-tooltip
                  v-if="view(props.row).orderNumbers.length > 1"
                  class="lo-tooltip"
                >
                  ใบสั่งใน VN นี้: {{ view(props.row).orderNumbers.join(", ") }}
                </q-tooltip>
              </q-td>

              <q-td
                v-for="cell in view(props.row).cells"
                :key="`lab${cell.code}`"
                :props="props"
              >
                <span
                  v-if="cell.lab"
                  class="lo-chip lo-num"
                  :class="`lo-chip--${cell.tone}`"
                >
                  <q-icon v-if="cell.icon" :name="cell.icon" size="14px" />
                  {{ cell.text }}
                  <q-tooltip class="lo-tooltip">
                    {{ labName(cell.lab) }} · ใบสั่ง
                    {{ cell.lab.lab_order_number }} ·
                    {{ formatDate(cell.lab.order_date) }}
                    <template v-if="cell.lab.lab_items_normal_value_ref">
                      <br />ค่าปกติ {{ cell.lab.lab_items_normal_value_ref }}
                    </template>
                  </q-tooltip>
                </span>
                <span v-else class="lo-muted" aria-label="ไม่ได้ตรวจ">—</span>
              </q-td>

              <q-td key="lab_count" :props="props">
                <span class="lo-count">{{ props.row.lab_count }}</span>
              </q-td>

              <q-td key="actions" :props="props" class="lo-td-actions">
                <q-icon
                  name="chevron_right"
                  size="20px"
                  class="lo-row__chevron"
                  aria-hidden="true"
                />
              </q-td>
            </q-tr>
          </template>

          <!-- ---------- มือถือ / แท็บเล็ต: การ์ดราย VN (กริดปรับจำนวนคอลัมน์ตามความกว้าง) ---------- -->
          <template #item="props">
            <div class="lo-mcard-cell">
              <article
                class="lo-mcard"
                :class="{ 'lo-mcard--alert': props.row.has_positive }"
                tabindex="0"
                :aria-label="`ดูผลตรวจ ${view(props.row).name} VN ${props.row.vn ?? '—'}`"
                @click="openView(props.row)"
                @keydown.enter.self="openView(props.row)"
                @keydown.space.self.prevent="openView(props.row)"
              >
                <span class="lo-mcard__no"
                  >#{{ rowNumber(props.pageIndex) }}</span
                >

                <div class="lo-mcard__head">
                  <span
                    class="lo-avatar"
                    :class="`lo-avatar--${props.row.sex ?? 'x'}`"
                    aria-hidden="true"
                  >
                    {{ view(props.row).initial }}
                  </span>
                  <div class="lo-stack">
                    <span class="lo-name">
                      {{ view(props.row).name }}
                      <q-icon
                        v-if="props.row.has_positive"
                        name="warning"
                        size="14px"
                        class="lo-text-danger"
                      />
                    </span>
                    <span class="lo-sub">
                      HN <span class="lo-mono">{{ props.row.hn }}</span>
                      <template v-if="props.row.sex">
                        ·
                        <span
                          class="lo-sex"
                          :class="`lo-sex--${props.row.sex}`"
                          >{{ sexText(props.row.sex) }}</span
                        >
                      </template>
                      <template v-if="view(props.row).age">
                        · {{ view(props.row).age }}</template
                      >
                    </span>
                  </div>
                </div>

                <div class="lo-mcard__meta">
                  <span
                    ><q-icon name="tag" size="14px" /> VN
                    <span class="lo-mono">{{ props.row.vn || "—" }}</span></span
                  >
                  <span
                    v-for="r in view(props.row).orderRanges"
                    :key="r"
                    class="lo-order lo-order--sm"
                  >
                    <q-icon name="receipt_long" size="13px" />
                    {{ r }}
                  </span>
                  <span
                    ><q-icon name="event" size="14px" />
                    {{ formatDate(props.row.order_date) }}</span
                  >
                  <span v-if="roundScreeningOf(props.row)" class="lo-round">
                    <q-icon name="history" size="12px" />
                    ตามผลคัดกรอง
                    {{ formatDate(roundScreeningOf(props.row)!.date) }} ·
                    {{ roundScreeningText(props.row) }}
                  </span>
                  <!-- Anti-HCV เคยบวก → ผลล่าสุดเป็นลบ = รักษาหายแล้ว (ระดับ HN) -->
                  <span v-if="props.row.anti_hcv_cured" class="lo-cured">
                    <q-icon name="health_and_safety" size="13px" /> Anti-HCV
                    รักษาหายแล้ว
                    <q-tooltip class="lo-tooltip">{{
                      curedText(props.row)
                    }}</q-tooltip>
                  </span>
                  <button
                    v-if="props.row.viral_load && vlFilter !== 'hide'"
                    type="button"
                    class="lo-vl-link"
                    :class="
                      props.row.viral_load.has_result
                        ? 'lo-vl-link--done'
                        : 'lo-vl-link--wait'
                    "
                    :aria-label="`ดูหลักฐานการตรวจ HCV viral load ใบสั่ง ${props.row.viral_load.lab_order_number}`"
                    @click.stop="openViralLoad(props.row)"
                    @keydown.enter.stop
                    @keydown.space.stop
                  >
                    <q-icon
                      :name="
                        props.row.viral_load.has_result
                          ? 'verified'
                          : 'schedule'
                      "
                      size="14px"
                    />
                    {{
                      props.row.viral_load.has_result
                        ? "ตรวจ HCV VL แล้ว"
                        : "สั่ง HCV VL แล้ว · รอผล"
                    }}
                    <q-icon
                      name="open_in_new"
                      size="12px"
                      class="lo-vl-link__ext"
                    />
                  </button>
                  <!-- ตรวจครบทุกรายการ (ระดับผู้ป่วย) → บอกว่าตรวจอะไรไปแล้วบ้าง -->
                  <template v-if="workupComplete(props.row)">
                    <span class="lo-refer">
                      <q-icon name="fact_check" size="13px" /> ตรวจครบแล้ว
                      <q-tooltip class="lo-tooltip"
                        >ผู้ป่วยตรวจครบทุกรายการแล้ว:
                        {{ workupText(props.row) }}</q-tooltip
                      >
                    </span>
                    <span
                      v-if="workupInRow(props.row).length"
                      class="lo-workup"
                      aria-label="รายการที่ตรวจในใบสั่งนี้"
                    >
                      <span
                        v-for="i in workupInRow(props.row)"
                        :key="i.key"
                        class="lo-workup__item"
                      >
                        <q-icon name="check" size="11px" />{{ i.label }}
                      </span>
                    </span>
                  </template>
                  <span
                    v-else-if="props.row.refer_ready && extraFilter !== 'hide'"
                    class="lo-refer"
                  >
                    <q-icon name="fact_check" size="13px" /> ตรวจ ALT AST PLT
                    ครบแล้ว
                    <q-tooltip class="lo-tooltip"
                      >ผลไวรัสตับอักเสบเป็นบวก และตรวจ ALT / AST / PLT
                      ครบแล้ว</q-tooltip
                    >
                  </span>
                </div>

                <div class="lo-mcard__labs">
                  <div
                    v-for="cell in view(props.row).cells"
                    :key="cell.code"
                    class="lo-mcard__lab"
                  >
                    <span class="lo-mcard__lab-name">{{ cell.short }}</span>
                    <span
                      v-if="cell.lab"
                      class="lo-chip lo-num"
                      :class="`lo-chip--${cell.tone}`"
                    >
                      {{ cell.text }}
                    </span>
                    <span v-else class="lo-muted">ไม่ได้ตรวจ</span>
                  </div>
                </div>
              </article>
            </div>
          </template>
        </q-table>
      </section>
    </div>

    <!-- ===================== Dialog: ผลแล็บใน VN ===================== -->
    <q-dialog
      v-model="viewOpen"
      :maximized="isMobile"
      :transition-show="isMobile ? 'slide-up' : 'scale'"
      :transition-hide="isMobile ? 'slide-down' : 'scale'"
    >
      <q-card
        v-if="viewing"
        class="lo-dialog"
        role="dialog"
        aria-labelledby="lo-view-title"
      >
        <q-card-section class="lo-dialog__header">
          <span
            class="lo-avatar lo-avatar--lg"
            :class="`lo-avatar--${viewing.sex ?? 'x'}`"
            aria-hidden="true"
          >
            {{ view(viewing).initial }}
          </span>
          <div class="lo-dialog__heading">
            <h2 id="lo-view-title" class="lo-dialog__title">
              {{ view(viewing).name }}
            </h2>
            <div class="lo-dialog__sub">
              HN {{ viewing.hn }} · VN {{ viewing.vn || "—" }} ·
              {{ formatDate(viewing.order_date) }}
              {{ formatTime(viewing.order_time) }}
            </div>
            <div class="lo-dialog__orders">
              <span
                v-for="n in view(viewing).orderNumbers"
                :key="n"
                class="lo-order lo-order--sm"
              >
                <q-icon name="receipt_long" size="13px" /> {{ n }}
              </span>
            </div>
          </div>
          <q-btn v-close-popup flat round dense icon="close" aria-label="ปิด" />
        </q-card-section>

        <q-card-section class="lo-dialog__body">
          <!-- ผลล่าสุดแต่ละรายการ -->
          <h3 class="lo-section">
            <q-icon name="biotech" size="16px" /> สรุปผลตรวจ
          </h3>
          <div class="lo-boxes lo-boxes--3">
            <div
              v-for="b in viewBoxes"
              :key="b.code"
              class="lo-box"
              :class="`lo-box--${b.tone}`"
            >
              <span class="lo-label">{{ b.label }}</span>
              <span class="lo-box__value">{{ b.value }}</span>
              <span class="lo-label">{{ b.note }}</span>
            </div>
          </div>

          <!-- ตรวจครบทุกรายการ (ระดับผู้ป่วย) -->
          <div
            v-if="workupComplete(viewing)"
            class="lo-notice lo-notice--refer"
          >
            <q-icon name="fact_check" size="16px" />
            <span> <b>ตรวจครบแล้ว</b> — {{ workupText(viewing) }} </span>
          </div>

          <!-- ตรวจ ALT / AST / PLT ครบแล้ว -->
          <div
            v-else-if="viewing.refer_ready"
            class="lo-notice lo-notice--refer"
          >
            <q-icon name="fact_check" size="16px" />
            <span>
              <b>ตรวจ ALT AST PLT ครบแล้ว</b> — ผลไวรัสตับอักเสบเป็นบวก
              <template v-if="viewing.latest_lab_result">
                · FIB-A {{ formatScore(viewing.latest_lab_result.fib_a) }} ·
                APRI {{ formatScore(viewing.latest_lab_result.apri) }}
              </template>
            </span>
          </div>

          <!-- Anti-HCV รักษาหายแล้ว (เคยบวก → ผลล่าสุดเป็นลบ) -->
          <div v-if="viewing.anti_hcv_cured" class="lo-notice lo-notice--cured">
            <q-icon name="health_and_safety" size="16px" />
            <span>{{ curedText(viewing) }} — ไม่ต้องตรวจ HCV viral load</span>
          </div>

          <!-- หลักฐานการตรวจ HCV viral load (Anti-HCV บวก) -->
          <div v-if="viewing.viral_load" class="lo-notice lo-notice--vl">
            <q-icon name="biotech" size="16px" />
            <span>
              Anti-HCV บวก — ผู้ป่วย{{
                viewing.viral_load.has_result ? "ตรวจ" : "สั่งตรวจ"
              }}
              HCV viral load แล้ว ({{
                formatDate(viewing.viral_load.order_date)
              }})
            </span>
            <button
              v-if="viewing.viral_load"
              type="button"
              class="lo-vl-link"
              :class="
                viewing.viral_load.has_result
                  ? 'lo-vl-link--done'
                  : 'lo-vl-link--wait'
              "
              :aria-label="`ดูหลักฐานการตรวจ HCV viral load ใบสั่ง ${viewing.viral_load.lab_order_number}`"
              @click.stop="openViralLoad(viewing)"
              @keydown.enter.stop
              @keydown.space.stop
            >
              <q-icon
                :name="viewing.viral_load.has_result ? 'verified' : 'schedule'"
                size="14px"
              />
              {{
                viewing.viral_load.has_result
                  ? "ตรวจ HCV VL แล้ว"
                  : "สั่ง HCV VL แล้ว · รอผล"
              }}
              <q-icon name="open_in_new" size="12px" class="lo-vl-link__ext" />
            </button>
          </div>

          <!-- FIB-A / APRI -->
          <h3 class="lo-section">
            <q-icon name="monitor_heart" size="16px" /> FIB-A / APRI
          </h3>
          <div v-if="viewing.latest_lab_result" class="lo-boxes lo-boxes--3">
            <div class="lo-box lo-box--score">
              <span class="lo-label">FIB-A</span>
              <span class="lo-box__value">{{
                formatScore(viewing.latest_lab_result.fib_a)
              }}</span>
            </div>
            <div class="lo-box lo-box--score">
              <span class="lo-label">APRI</span>
              <span class="lo-box__value">{{
                formatScore(viewing.latest_lab_result.apri)
              }}</span>
            </div>
            <div class="lo-box lo-box--score">
              <span class="lo-label">VN</span>
              <span class="lo-box__value lo-mono">{{
                viewing.latest_lab_result.vn
              }}</span>
            </div>
          </div>
          <div v-else class="lo-notice">
            <q-icon name="info" size="16px" />
            {{
              viewing.vn
                ? "ยังไม่มีการบันทึกค่า FIB-A / APRI ของ VN นี้"
                : "ใบสั่งที่ไม่มี VN บันทึก FIB-A / APRI ไม่ได้"
            }}
          </div>

          <!-- ผู้ป่วย -->
          <h3 class="lo-section">
            <q-icon name="person" size="16px" /> ข้อมูลผู้ป่วย
          </h3>
          <div class="lo-grid">
            <div class="lo-field">
              <span class="lo-label">HN</span>
              <span class="lo-value lo-mono">{{ viewing.hn }}</span>
            </div>
            <div class="lo-field">
              <span class="lo-label">เลขบัตรประชาชน</span>
              <span class="lo-value lo-mono">{{ maskCid(viewing.cid) }}</span>
            </div>
            <div class="lo-field">
              <span class="lo-label">เพศ</span>
              <span class="lo-value">
                <span
                  v-if="viewing.sex"
                  class="lo-sex"
                  :class="`lo-sex--${viewing.sex}`"
                  >{{ sexText(viewing.sex) }}</span
                >
                <span v-else class="lo-muted">ไม่ระบุ</span>
              </span>
            </div>
            <div class="lo-field">
              <span class="lo-label">วันเกิด (อายุ)</span>
              <span class="lo-value">
                {{ formatDate(viewing.birthday) }}
                <span v-if="view(viewing).age" class="lo-muted"
                  >({{ view(viewing).age }})</span
                >
              </span>
            </div>
          </div>

          <!-- ผลตรวจใน VN แยกตามใบสั่ง -->
          <h3 class="lo-section">
            <q-icon name="science" size="16px" /> ผลตรวจใน VN นี้
            <span class="lo-section__note">
              {{ viewingLabs.length }} รายการ ·
              {{ viewingOrders.length }} ใบสั่ง
            </span>
          </h3>
          <div class="lo-orders">
            <section
              v-for="o in viewingOrders"
              :key="o.number"
              class="lo-order-card"
            >
              <header class="lo-order-card__head">
                <span class="lo-order">
                  <q-icon name="receipt_long" size="14px" /> ใบสั่ง
                  {{ o.number }}
                </span>
                <span class="lo-sub">
                  สั่ง {{ formatDate(o.orderDate) }}
                  {{ formatTime(o.orderTime) }}
                  ·
                  <template v-if="o.reportDate"
                    >รายงาน {{ formatDate(o.reportDate) }}
                    {{ formatTime(o.reportTime) }}</template
                  >
                  <template v-else>ยังไม่รายงานผล</template>
                </span>
              </header>
              <ul class="lo-history">
                <li
                  v-for="lab in o.labs"
                  :key="labKey(lab)"
                  class="lo-history__item"
                  :class="`lo-history__item--${labTone(lab)}`"
                >
                  <div class="lo-history__main">
                    <div class="lo-stack">
                      <span class="lo-name">{{ labName(lab) }}</span>
                      <span class="lo-sub">
                        <template v-if="lab.lab_items_normal_value_ref"
                          >ค่าปกติ {{ lab.lab_items_normal_value_ref }} ·
                        </template>
                        <span
                          :class="
                            lab.confirm === 'Y' ? 'lo-text-ok' : 'lo-text-wait'
                          "
                        >
                          {{
                            lab.confirm === "Y"
                              ? "ยืนยันผลแล้ว"
                              : "ยังไม่ยืนยัน"
                          }}
                        </span>
                      </span>
                    </div>
                    <div class="lo-history__right">
                      <span
                        class="lo-chip lo-num"
                        :class="`lo-chip--${labTone(lab)}`"
                      >
                        <q-icon
                          v-if="labIcon(lab)"
                          :name="labIcon(lab)"
                          size="14px"
                        />
                        {{ resultText(lab) }}
                      </span>
                    </div>
                  </div>
                  <div v-if="lab.lab_order_remark" class="lo-history__remark">
                    <q-icon name="notes" size="14px" />
                    {{ lab.lab_order_remark }}
                  </div>
                </li>
              </ul>
            </section>
          </div>
        </q-card-section>

        <q-card-actions align="right" class="lo-dialog__actions">
          <q-btn v-close-popup flat no-caps label="ปิด" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- ===================== Dialog: หลักฐานการตรวจ HCV viral load ===================== -->
    <q-dialog v-model="vlOpen" :maximized="isMobile">
      <q-card
        v-if="vlViewing?.viral_load"
        class="lo-dialog lo-vle"
        role="dialog"
        aria-labelledby="lo-vle-title"
      >
        <q-card-section class="lo-dialog__header">
          <span class="lo-vle__icon" aria-hidden="true"
            ><q-icon name="biotech" size="22px"
          /></span>
          <div class="lo-dialog__heading">
            <h2 id="lo-vle-title" class="lo-dialog__title">
              หลักฐานการตรวจ HCV viral load
            </h2>
            <div class="lo-dialog__sub">
              {{ view(vlViewing).name }} · HN
              <span class="lo-mono">{{ vlViewing.hn }}</span>
            </div>
          </div>
          <q-btn v-close-popup flat round dense icon="close" aria-label="ปิด" />
        </q-card-section>

        <q-card-section class="lo-dialog__body">
          <div
            class="lo-vle__result"
            :class="
              vlViewing.viral_load.has_result
                ? 'lo-vle__result--done'
                : 'lo-vle__result--wait'
            "
          >
            <span class="lo-label">{{
              vlViewing.viral_load.lab_items_name_ref || "HCV viral load"
            }}</span>
            <span class="lo-vle__value">
              {{
                vlViewing.viral_load.has_result
                  ? vlViewing.viral_load.result
                  : "ยังไม่ลงผล"
              }}
            </span>
            <span class="lo-vle__status">
              <q-icon
                :name="
                  vlViewing.viral_load.has_result ? 'check_circle' : 'schedule'
                "
                size="14px"
              />
              {{
                vlViewing.viral_load.has_result
                  ? "ลงผลแล้ว"
                  : "สั่งตรวจแล้ว รอผล"
              }}
              <template v-if="vlViewing.viral_load.confirm === 'Y'">
                · ยืนยันผลแล้ว</template
              >
            </span>
          </div>

          <div class="lo-grid">
            <div class="lo-field">
              <span class="lo-label">เลขที่ใบสั่ง</span>
              <span class="lo-value lo-mono">{{
                vlViewing.viral_load.lab_order_number
              }}</span>
            </div>
            <div class="lo-field">
              <span class="lo-label">VN</span>
              <span class="lo-value lo-mono">{{
                vlViewing.viral_load.vn || "—"
              }}</span>
            </div>
            <div class="lo-field">
              <span class="lo-label">วันที่สั่งตรวจ</span>
              <span class="lo-value">
                {{ formatDate(vlViewing.viral_load.order_date) }}
                {{ formatTime(vlViewing.viral_load.order_time) }}
              </span>
            </div>
            <div class="lo-field">
              <span class="lo-label">วันที่รายงานผล</span>
              <span class="lo-value">
                {{ formatDate(vlViewing.viral_load.report_date) }}
                {{ formatTime(vlViewing.viral_load.report_time) }}
              </span>
            </div>
            <div class="lo-field">
              <span class="lo-label">สั่งตรวจครั้งแรก</span>
              <span class="lo-value">{{
                formatDate(vlViewing.viral_load.first_order_date)
              }}</span>
            </div>
            <div class="lo-field">
              <span class="lo-label">จำนวนครั้งที่สั่งตรวจ</span>
              <span class="lo-value"
                >{{ vlViewing.viral_load.order_count }} ครั้ง</span
              >
            </div>
            <div
              v-if="vlViewing.viral_load.remark"
              class="lo-field lo-field--full"
            >
              <span class="lo-label">หมายเหตุ</span>
              <span class="lo-value">{{ vlViewing.viral_load.remark }}</span>
            </div>
          </div>

          <div v-if="vlViewing.viral_load.order_count > 1" class="lo-notice">
            <q-icon name="info" size="16px" />
            ผู้ป่วยเคยสั่งตรวจ {{ vlViewing.viral_load.order_count }} ครั้ง —
            แสดงใบสั่งล่าสุดที่ลงผลแล้ว
          </div>
        </q-card-section>

        <q-card-actions align="right" class="lo-dialog__actions">
          <q-btn v-close-popup flat no-caps label="ปิด" />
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
import { useQuasar, type QSelect, type QTableColumn } from "quasar";
import { isAxiosError, isCancel } from "axios";
import { api } from "../boot/axios";
import * as XLSX from "xlsx";

const $q = useQuasar();

/**
 * จุดเปลี่ยน layout — ต้องตรงกับ @container lo-page / @media ใน <style>
 *
 * หน้าเพจวัดจาก "ความกว้างของหน้าเอง" ไม่ใช่ความกว้างจอ เพราะเมนูข้างกินพื้นที่ได้
 * (จอ 1280 + เมนู 300 = หน้าเหลือ 980 → ตาราง 12 คอลัมน์แคบเกิน ใช้การ์ดแทน)
 *   page < desktop : การ์ดแทนตาราง
 *   page ≥ wide    : แสดงคอลัมน์ "จำนวนผล"
 * dialog วัดจากความกว้างจอ (dialog ลอยทับทั้งจอ ไม่ได้อยู่ในหน้า)
 *   screen < tablet : dialog เต็มจอ
 */
const BREAKPOINTS = { tablet: 768, desktop: 1024, wide: 1360 } as const;

/** ความกว้างของ q-page (เริ่มจากความกว้างจอ จนกว่า resize observer จะวัดได้) */
const pageWidth = ref($q.screen.width);
function onPageResize(size: { width: number }): void {
  if (size.width > 0) pageWidth.value = size.width;
}

/** จอโทรศัพท์ — dialog เต็มจอ */
const isMobile = computed(() => $q.screen.width < BREAKPOINTS.tablet);
/** การ์ดแทนตาราง */
const isCardView = computed(() => pageWidth.value < BREAKPOINTS.desktop);
const isWide = computed(() => pageWidth.value >= BREAKPOINTS.wide);

/* =====================================================================
 * รายการแล็บ / ตัวกรอง
 * ===================================================================== */

/** รหัสแล็บประกอบใน HOSxP (ใช้แสดงคอลัมน์ + เครื่องคำนวณ APRI / FIB-4) */
const PLT_CODE = 11; // PLT Count (กลุ่มย่อย 12 = CBC)
const AST_CODE = 99;
const ALT_CODE = 100;

const LAB_ITEMS = [
  { code: 228, label: "HBs-Ag (ICT)", short: "HBs-Ag" },
  { code: 230, label: "Anti-HCV (ICT)", short: "Anti-HCV" },
  { code: 897, label: "HCV viral load", short: "HCV VL" },
  { code: ALT_CODE, label: "ALT", short: "ALT" },
  { code: AST_CODE, label: "AST", short: "AST" },
  { code: PLT_CODE, label: "PLT Count", short: "PLT" }
] as const;

const itemLabel = (code: number): string =>
  LAB_ITEMS.find(o => o.code === code)?.label ?? `รหัส ${code}`;

/** ลำดับแสดงของแต่ละรหัสแล็บ = ลำดับใน LAB_ITEMS (รหัสที่ไม่อยู่ในรายการไปท้ายสุด) */
const LAB_RANK = new Map<number, number>(
  LAB_ITEMS.map((item, i) => [item.code, i])
);
const labRank = (code: number): number =>
  LAB_RANK.get(code) ?? LAB_ITEMS.length;

type DotTone = "all" | "positive" | "negative" | "other";

/** ?viral_load= ของ backend */
const VL_FILTERS: {
  label: string;
  value: string;
  icon: string;
  caption: string;
}[] = [
  {
    label: "แสดงทั้งหมด",
    value: "",
    icon: "biotech",
    caption: "ไม่กรองตามการตรวจ HCV viral load"
  },
  {
    label: "ตรวจแล้ว",
    value: "done",
    icon: "verified",
    caption: "Anti-HCV บวก และเคยสั่งตรวจ HCV viral load"
  },
  {
    label: "ยังไม่ได้ตรวจ",
    value: "not_done",
    icon: "pending",
    caption: "Anti-HCV บวก แต่ยังไม่เคยสั่งตรวจ"
  },
  {
    label: "ไม่แสดงผล",
    value: "hide",
    icon: "visibility_off",
    caption: "ซ่อน HCV viral load — ใบสั่งเดียวกันแสดงเฉพาะ HBs-Ag / Anti-HCV"
  }
];

/** ?extra_labs= ของ backend (ระดับ VN — ดูผลทุกใบสั่งของ VN เหมือน "ตรวจ ALT AST PLT ครบแล้ว") */
const EXTRA_FILTERS: {
  label: string;
  value: string;
  icon: string;
  caption: string;
}[] = [
  {
    label: "แสดงทั้งหมด",
    value: "",
    icon: "science",
    caption: "ไม่กรองตามการตรวจ ALT / AST / PLT"
  },
  {
    label: "ตรวจครบแล้ว",
    value: "complete",
    icon: "fact_check",
    caption: "ตรวจครบตามที่ต้องตรวจ (ผลลบไม่ต้องตรวจ ALT / AST / PLT)"
  },
  {
    label: "ยังไม่ครบ",
    value: "incomplete",
    icon: "pending_actions",
    caption: "ยังไม่ได้ตรวจ / ตรวจไม่ครบ 3 รายการ / สั่งแล้วยังไม่ลงผล"
  },
  {
    label: "ไม่แสดงผล",
    value: "hide",
    icon: "visibility_off",
    caption: "ซ่อน ALT / AST / PLT — ใบสั่งเดียวกันแสดงเฉพาะ HBs-Ag / Anti-HCV"
  }
];

/** ?lab_order_result= ของ backend (คำอธิบายตรงกับกฎ POSITIVE_RESULT / NEGATIVE_RESULT ของ backend) */
const RESULT_FILTERS: {
  label: string;
  value: string;
  tone: DotTone;
  caption: string;
}[] = [
  { label: "ทุกผล", value: "", tone: "all", caption: "แสดงทุกผลตรวจ" },
  {
    label: "Positive",
    value: "Positive",
    tone: "positive",
    caption: "Positive / Reactive / Detected"
  },
  {
    label: "Negative",
    value: "Negative",
    tone: "negative",
    caption: "Negative / Non-Reactive / Not Detected"
  },
  {
    label: "อื่นๆ",
    value: "Other",
    tone: "other",
    caption: "ผลที่ไม่ใช่ Positive / Negative หรือรอผล"
  }
];

/** ?hepatitis_code= ของ backend · 0 = ทั้งหมด (q-select มอง null เป็นยังไม่เลือก) */
const ALL_HEP = 0;
const HEP_FILTERS: {
  label: string;
  value: number;
  icon: string;
  caption: string;
}[] = [
  {
    label: "ทั้งหมด",
    value: ALL_HEP,
    icon: "biotech",
    caption: "ไม่กรองตามรายการตรวจ"
  },
  {
    label: "HBs-Ag",
    value: 228,
    icon: "science",
    caption: "เฉพาะผู้ที่ตรวจ HBs-Ag (รหัส 228)"
  },
  {
    label: "Anti-HCV",
    value: 230,
    icon: "science",
    caption: "เฉพาะผู้ที่ตรวจ Anti-HCV (รหัส 230)"
  }
];

/* =====================================================================
 * วันที่ — ทำงานกับสตริง 'YYYY-MM-DD' ตามเวลาไทย (กันวันเลื่อนตาม timezone เครื่อง)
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

/** "YYYY-MM-DD" หรือ ISO (UTC เที่ยงคืน) → { y, m, d } */
function partsOf(
  value: string | null | undefined
): { y: number; m: number; d: number } | null {
  const ymd = value?.slice(0, 10) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  return { y, m, d };
}

/** "5 พ.ย. 2569" */
function formatDate(value: string | null | undefined): string {
  const p = partsOf(value);
  return p ? `${p.d} ${TH_MONTHS[p.m - 1]} ${toBuddhistYear(p.y)}` : "—";
}

/** "HH:mm:ss" หรือ ISO → "HH:mm น." */
function formatTime(value: string | null | undefined): string {
  if (!value) return "";
  if (/^\d{2}:\d{2}/.test(value)) return `${value.slice(0, 5)} น.`;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} น.`;
}

/** อายุเต็มปี ณ วันที่ at (ไม่ระบุ = วันนี้) */
function ageAt(
  birthday: string | null | undefined,
  at?: string | null
): number | null {
  const b = partsOf(birthday);
  const t = partsOf(at) ?? partsOf(todayYmd());
  if (!b || !t) return null;
  let age = t.y - b.y;
  if (t.m < b.m || (t.m === b.m && t.d < b.d)) age--;
  return age >= 0 ? age : null;
}

function ageText(birthday: string | null | undefined): string {
  const age = ageAt(birthday);
  return age === null ? "" : `${age} ปี`;
}

/* ----- ปีงบประมาณ: 1 ต.ค. (ปีก่อน) – 30 ก.ย. ค่าในโค้ดเป็น ค.ศ. ----- */

/** ปีงบแรกที่มีข้อมูล (backend เริ่ม 1 ต.ค. 2566 = ปีงบ 2567) */
const FIRST_FY = 2024;
/** ค่าพิเศษ "ทุกปีงบ" (ใช้ 0 แทน null เพราะ q-select มอง null เป็นยังไม่เลือก) */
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

/* =====================================================================
 * ฟอร์แมต / แจ้งเตือน
 * ===================================================================== */

interface PersonName {
  pname: string | null;
  fname: string | null;
  lname: string | null;
}

function fullName(p: PersonName | null | undefined): string {
  if (!p) return "—";
  return `${p.pname ?? ""}${p.fname ?? ""} ${p.lname ?? ""}`.trim() || "—";
}

/** อักษรย่อจากชื่อจริง (ไม่ใช่คำนำหน้า) — ข้ามสระหน้า เ แ โ ใ ไ */
function initialOf(p: PersonName | null | undefined): string {
  const name = (p?.fname ?? "").trim().replace(/^[เแโใไ]/, "");
  return name.charAt(0) || "?";
}

function sexText(sex: string | null): string {
  if (sex === "1") return "ชาย";
  if (sex === "2") return "หญิง";
  return "";
}

/** ปิดบางหลักเลขบัตรประชาชน: 1-2345-xxxxx-67-8 */
function maskCid(cid: string | null): string {
  if (!cid) return "—";
  if (!/^\d{13}$/.test(cid)) return cid;
  return `${cid[0]}-${cid.slice(1, 5)}-xxxxx-${cid.slice(10, 12)}-${cid[12]}`;
}

// สร้าง formatter ครั้งเดียว (toLocaleString สร้าง Intl ใหม่ทุกครั้งที่เรียก)
const countFmt = new Intl.NumberFormat("th-TH");
const scoreFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

const formatCount = (n: number): string => countFmt.format(n);

/** FIB-A / APRI: ทศนิยมไม่เกิน 2 ตำแหน่ง, ไม่มีค่า = — */
function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value)))
    return "—";
  return scoreFmt.format(Number(value));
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

/**
 * แจ้งเตือน — ใช้ $q.notify ถ้าเปิด plugin Notify ไว้ ไม่งั้น fallback เป็น console / alert
 * (ถ้าเรียก $q.notify ที่ไม่มีอยู่ตรง ๆ จะ throw ทำให้โค้ดหลังจากนั้น เช่น ปิด dialog ไม่ทำงาน)
 */
function notify(type: "positive" | "negative", message: string): void {
  try {
    if (typeof $q.notify === "function") {
      $q.notify({ type, message });
      return;
    }
  } catch (e) {
    console.warn("[notify]", e);
  }
  if (type === "negative") window.alert(message);
  else console.info(message);
}

/* =====================================================================
 * Types (ตรงกับ ResponseLabVisitDto)
 * ===================================================================== */

/** FIB-A / APRI ของ VN (db2.LabResult — 1 VN = 1 ค่า) */
interface LabResultScore {
  id: number;
  vn: string;
  fib_a: number | null;
  apri: number | null;
}

/** ผลแล็บ 1 รายการ (ผลล่าสุดของรหัสนั้นใน VN) */
interface LabResultItem {
  lab_order_number: number;
  lab_items_code: number;
  lab_items_sub_group_code: number | null;
  lab_items_name_ref: string | null;
  lab_order_result: string | null;
  lab_items_normal_value_ref: string | null;
  lab_order_remark: string | null;
  abnormal_result: string | null;
  confirm: string | null;
  laborder_date: string | null;
  vn: string | null;
  order_date: string | null;
  order_time: string | null;
  report_date: string | null;
  report_time: string | null;
}

/** หลักฐานการตรวจ HCV viral load (ViralLoadEvidenceDto) — ใบสั่ง viral load ล่าสุดที่ลงผลแล้ว */
interface ViralLoadEvidence {
  lab_order_number: number;
  vn: string | null;
  order_date: string | null;
  order_time: string | null;
  report_date: string | null;
  report_time: string | null;
  lab_items_name_ref: string | null;
  /** null = ยังไม่ลงผล */
  result: string | null;
  remark: string | null;
  has_result: boolean;
  confirm: string | null;
  /** จำนวนครั้งที่ HN นี้เคยสั่ง viral load */
  order_count: number;
  first_order_date: string | null;
}

/** 1 แถว = 1 ใบสั่ง (VN เดียวกันแต่คนละใบสั่ง แยกแถว) */
interface LabVisitRow extends PersonName {
  /** key ไม่ซ้ำของแถว "<hn>|<vn>|<lab_order_number>" */
  visit_key: string;
  /** เลขใบสั่งของแถวนี้ */
  lab_order_number: number;
  /** null = ใบสั่งที่ไม่มี VN (บันทึก FIB-A / APRI ไม่ได้) */
  vn: string | null;
  /** วัน/เวลาของใบสั่งนี้ */
  order_date: string | null;
  order_time: string | null;
  order_count: number;
  hn: string;
  cid: string | null;
  sex: string | null;
  birthday: string | null;
  lab_count: number;
  latest_date: string | null;
  has_positive: boolean;
  /** ผลล่าสุดของแต่ละรายการ key = lab_items_code (JSON ส่งมาเป็น string) */
  latest_by_item: Record<string, LabResultItem>;
  has_lab_result: boolean;
  /** FIB-A / APRI ของ VN นี้ — ยังไม่บันทึก = null */
  latest_lab_result: LabResultScore | null;
  /** Anti-HCV บวก + เคยสั่งตรวจ HCV viral load แล้ว (backend รุ่นก่อนไม่มี = undefined) */
  viral_load_done?: boolean;
  /** หลักฐานการตรวจ HCV viral load — null = ไม่มี / ยังไม่เคยสั่งตรวจ */
  viral_load?: ViralLoadEvidence | null;
  /** Anti-HCV เคยบวก → ผลล่าสุดเป็นลบ = รักษาหายแล้ว (ระดับ HN · backend รุ่นก่อนไม่มี = undefined) */
  anti_hcv_cured?: {
    positive_date: string | null;
    cured_date: string | null;
  } | null;
  /** ผลบวก + ตรวจ ALT / AST / PLT ครบแล้ว (backend รุ่นก่อนไม่มี = undefined) */
  refer_ready?: boolean;
  /** ผู้ป่วยตรวจอะไรไปแล้วบ้าง (ระดับ HN — ทุก VN) · backend รุ่นก่อนไม่มี = undefined */
  workup?: Workup | null;
}

/** 1 รายการใน workup ของผู้ป่วย */
interface WorkupItem {
  key: "hbsag" | "anti_hcv" | "hcv_vl" | "alt" | "ast" | "plt";
  label: string;
  /** ต้องตรวจไหม (HCV VL = เฉพาะ Anti-HCV เคยบวก) */
  required: boolean;
  /** มีผลแล้ว */
  done: boolean;
  last_date: string | null;
}

interface Workup {
  /** ตรวจครบทุกรายการที่ต้องตรวจ */
  complete: boolean;
  items: WorkupItem[];
  /** ผลคัดกรองของรอบนี้ (backend รุ่นก่อนไม่มี = undefined) */
  screening?: {
    date: string;
    results: {
      key: "hbsag" | "anti_hcv";
      label: string;
      result: string | null;
    }[];
  } | null;
}

interface LabOrderResponse {
  labOrder: {
    data: LabVisitRow[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

function normalizeRow(row: LabVisitRow): LabVisitRow {
  const score = row.latest_lab_result ?? null;
  return {
    ...row,
    sex: row.sex === "1" || row.sex === "2" ? row.sex : null,
    latest_by_item: row.latest_by_item ?? {},
    latest_lab_result: score,
    has_lab_result: !!score,
    viral_load: row.viral_load ?? null,
    refer_ready: row.refer_ready === true,
    workup: row.workup ?? null
  };
}

/* =====================================================================
 * แปลผลแล็บ
 * ===================================================================== */

type ResultKind = "positive" | "negative" | "pending" | "value" | "other";
type Tone = "danger" | "success" | "warning" | "outline" | "neutral";

function resultKind(result: string | null | undefined): ResultKind {
  const r = result?.trim().toLowerCase();
  if (!r) return "pending";
  // ตรวจ negative ก่อน เพราะ "not detected" มีคำว่า detected
  if (
    r.startsWith("neg") ||
    r.startsWith("non-reactive") ||
    r.startsWith("nonreactive") ||
    r.includes("not detect") ||
    r.includes("undetect")
  ) {
    return "negative";
  }
  if (r.startsWith("pos") || r.startsWith("reactive") || r === "detected")
    return "positive";
  // ค่าตัวเลขล้วน (ALT / AST / PLT) → สีกลาง ไม่ใช่ผลผิดปกติ
  if (/^[<>]?\s*\d[\d,]*(\.\d+)?$/.test(r)) return "value";
  return "other"; // เช่น ค่า HCV viral load
}

const RESULT_ICON: Record<ResultKind, string> = {
  positive: "warning",
  negative: "check_circle",
  pending: "schedule",
  value: "",
  other: "info"
};

const RESULT_TONE: Record<ResultKind, Tone> = {
  positive: "danger",
  negative: "success",
  pending: "outline",
  value: "neutral",
  other: "warning"
};

const labTone = (lab: LabResultItem): Tone =>
  RESULT_TONE[resultKind(lab.lab_order_result)];
const labIcon = (lab: LabResultItem): string =>
  RESULT_ICON[resultKind(lab.lab_order_result)];
const resultText = (lab: LabResultItem): string =>
  lab.lab_order_result?.trim() || "รอผล";
const labName = (lab: LabResultItem): string =>
  lab.lab_items_name_ref || itemLabel(lab.lab_items_code);

/** ผลล่าสุดของรายการแล็บ (null = VN นี้ไม่ได้ตรวจรายการนี้) */
const latestOf = (row: LabVisitRow, code: number): LabResultItem | null =>
  row.latest_by_item?.[String(code)] ?? null;

/**
 * ผลล่าสุดทุกรายการใน VN เรียงตามรายการแล็บ (LAB_ITEMS)
 * HBs-Ag → Anti-HCV → HCV VL → ALT → AST → PLT (รหัสอื่นเรียงตามรหัสต่อท้าย)
 */
const labsOf = (row: LabVisitRow): LabResultItem[] =>
  Object.values(row.latest_by_item ?? {}).sort(
    (a, b) =>
      labRank(a.lab_items_code) - labRank(b.lab_items_code) ||
      a.lab_items_code - b.lab_items_code
  );

const labKey = (lab: LabResultItem): string =>
  `${lab.lab_order_number}-${lab.lab_items_code}`;

/**
 * รายการที่ตรวจแล้ว (มีผล) และ "ต้องตรวจ" ของผู้ป่วย — แสดงเมื่อ workup ครบ
 * ไม่นับรายการที่ไม่ต้องตรวจ (เช่น ผลคัดกรองลบ → ALT / AST / PLT ไม่ต้องตรวจ)
 * แม้จะมีผลจากใบสั่งอื่น — กันป้าย "ตรวจครบแล้ว" แสดง ALT / AST ของคนผลลบ
 */
const workupDone = (row: LabVisitRow): WorkupItem[] =>
  row.workup?.items.filter(i => i.done && i.required) ?? [];

/**
 * รายการที่ใช้ผลจากรอบก่อนได้ (ไม่ต้องตรวจซ้ำทุกรอบ)
 * HCV VL ตรวจครั้งเดียวหลัง Anti-HCV บวกครั้งแรก — ถ้าต้องการให้ตรวจใหม่ทุกรอบ ให้ลบออกจากชุดนี้
 */
const WORKUP_ANY_ROUND = new Set<WorkupItem["key"]>(["hcv_vl"]);

/** รายการนี้ตรวจในรอบนี้ไหม (ผลล่าสุดตั้งแต่วันคัดกรองของรอบ) */
function doneInRound(row: LabVisitRow, i: WorkupItem): boolean {
  if (!i.done) return false;
  if (WORKUP_ANY_ROUND.has(i.key)) return true;
  const start = row.workup?.screening?.date?.slice(0, 10);
  if (!start || !i.last_date) return true; // backend รุ่นก่อนไม่มีข้อมูลรอบ → เชื่อ backend
  return i.last_date.slice(0, 10) >= start;
}

/**
 * ตรวจครบทุกรายการที่ต้องตรวจ "ภายในรอบเดียวกัน"
 * backend นับ complete จากประวัติทั้งหมดของ HN (เช่น AST ปี 2568 + ALT / PLT ปี 2569 = ครบ)
 * จึงเช็กซ้ำว่าแต่ละรายการตรวจในรอบนี้จริง
 */
const workupComplete = (row: LabVisitRow): boolean =>
  !!row.workup?.complete &&
  row.workup.items.every(i => !i.required || doneInRound(row, i));

/** รหัสแล็บของแต่ละรายการใน workup (ตรงกับ LAB_ITEMS) */
const WORKUP_CODE: Record<WorkupItem["key"], number> = {
  hbsag: 228,
  anti_hcv: 230,
  hcv_vl: 897,
  alt: ALT_CODE,
  ast: AST_CODE,
  plt: PLT_CODE
};

/**
 * แถวที่ไม่มีผลคัดกรองของตัวเอง (เช่น ใบสั่ง ALT / AST / PLT) → ผลคัดกรองของรอบที่ตรวจตาม
 * แสดงเป็นบรรทัดใต้ชื่อ (ไม่ใส่ในคอลัมน์ — คอลัมน์แสดงเฉพาะผลของใบสั่งนั้น)
 */
const roundScreeningOf = (row: LabVisitRow) => {
  const sc = row.workup?.screening;
  if (!sc || !sc.results.length) return null;
  if (latestOf(row, 228) || latestOf(row, 230)) return null;
  return sc;
};

/** "HBs-Ag Negative · Anti-HCV Reactive" (ยังไม่ลงผล = รอผล) */
const roundScreeningText = (row: LabVisitRow): string =>
  (roundScreeningOf(row)?.results ?? [])
    .map(r => `${r.label} ${r.result ?? "รอผล"}`)
    .join(" · ");

/** "Anti-HCV บวก 10 ต.ค. 66 → ลบ 16 ม.ค. 68 · รักษาหายแล้ว" */
const curedText = (row: LabVisitRow): string => {
  const c = row.anti_hcv_cured;
  if (!c) return "";
  const pos = c.positive_date ? ` ${formatDate(c.positive_date)}` : "";
  const neg = c.cured_date ? ` ${formatDate(c.cured_date)}` : "";
  return `Anti-HCV บวก${pos} → ผลล่าสุดเป็นลบ${neg} · รักษาหายแล้ว`;
};

/**
 * รายการที่ตรวจในแถวนี้ (ใบสั่งนี้) — ใช้แสดง chip ใต้ป้าย "ตรวจครบแล้ว"
 * รายการทั้งหมดของผู้ป่วยดูได้ใน tooltip ของป้าย
 */
const workupInRow = (row: LabVisitRow): WorkupItem[] =>
  workupDone(row).filter(i => !!latestOf(row, WORKUP_CODE[i.key]));

/** "HBs-Ag 5 พ.ค. 2569 · Anti-HCV 5 พ.ค. 2569 · ..." (tooltip) */
const workupText = (row: LabVisitRow): string =>
  workupDone(row)
    .map(i => `${i.label} ${formatDate(i.last_date)}`)
    .join(" · ");

/* ----- เลขใบสั่งตรวจ (lab_order_number) ของ VN ----- */

/** เลขใบสั่งไม่ซ้ำ เรียงน้อย → มาก (จากผลล่าสุดของแต่ละรายการ) */
function orderNumbersOf(row: LabVisitRow): number[] {
  return Array.from(new Set(labsOf(row).map(l => l.lab_order_number))).sort(
    (a, b) => a - b
  );
}

/**
 * รวมเลขใบสั่งที่ต่อเนื่องกันเป็นช่วง
 *   [1184556, 1184557, 1184558]  → ["1184556 - 1184558"]
 *   [1184556, 1184557, 1184619]  → ["1184556 - 1184557", "1184619"]
 *   [1196760]                    → ["1196760"]
 */
function orderRanges(row: LabVisitRow): string[] {
  const ranges: string[] = [];
  let start: number | null = null;
  let prev: number | null = null;

  const push = () => {
    if (start === null || prev === null) return;
    ranges.push(start === prev ? String(start) : `${start} - ${prev}`);
  };

  for (const n of orderNumbersOf(row)) {
    if (prev !== null && n === prev + 1) {
      prev = n;
      continue;
    }
    push();
    start = n;
    prev = n;
  }
  push();
  return ranges;
}

/** ข้อความเดียว (ใช้เรียง / export) เช่น "1184556 - 1184557, 1184619" */
function orderRangeText(row: LabVisitRow): string {
  return orderRanges(row).join(", ") || "—";
}

/* ----- ข้อมูลสำหรับแสดงผลต่อแถว ----- */

interface LabCell {
  code: number;
  short: string;
  lab: LabResultItem | null;
  tone: Tone;
  icon: string;
  text: string;
}

/** ค่าที่ template ใช้ซ้ำหลายจุดต่อแถว — คำนวณครั้งเดียว แทนการเรียก sort / filter ทุกครั้งที่ render */
interface RowView {
  name: string;
  initial: string;
  age: string;
  orderNumbers: number[];
  orderRanges: string[];
  cells: LabCell[];
}

function buildView(row: LabVisitRow): RowView {
  return {
    name: fullName(row),
    initial: initialOf(row),
    age: ageText(row.birthday),
    orderNumbers: orderNumbersOf(row),
    orderRanges: orderRanges(row),
    cells: LAB_ITEMS.map(item => {
      const lab = latestOf(row, item.code);
      return {
        code: item.code,
        short: item.short,
        lab,
        tone: lab ? labTone(lab) : "outline",
        icon: lab ? labIcon(lab) : "",
        text: lab ? resultText(lab) : ""
      };
    })
  };
}

/* =====================================================================
 * ตัวกรอง + ตาราง (แบ่งหน้าฝั่ง server)
 * ===================================================================== */

const searchQuery = ref<string | null>("");
/** เริ่มต้นแสดงทุกปีงบ */
const financialYear = ref<number>(ALL_FY);
const resultFilter = ref<string>("");
/** "" = แสดงทั้งหมด · done = ตรวจ HCV Viral Load แล้ว · not_done = ยังไม่ได้ตรวจ · hide = ไม่แสดงผล */
const vlFilter = ref<string>("");
/** "" = แสดงทั้งหมด · complete = ALT / AST / PLT ครบ · incomplete = ยังไม่ครบ (รวมที่สั่งแล้วรอผล) · hide = ไม่แสดงผล */
const extraFilter = ref<string>("");
/** รายการตรวจที่เลือก (228 = HBs-Ag / 230 = Anti-HCV) · ALL_HEP = ทั้งหมด */
const hepFilter = ref<number>(ALL_HEP);
const currentHep = computed(
  () => HEP_FILTERS.find(o => o.value === hepFilter.value) ?? HEP_FILTERS[0]!
);

/* ----- เดือนตามปีงบ (ต.ค. → ก.ย.) ----- */

/**
 * ค่าของเดือน = ปีงบ ค.ศ. × 100 + เดือน (เช่น 202610 = ต.ค. ของปีงบ 2026 / 2569 = ต.ค. 2568)
 * เก็บปีงบไว้ในค่าด้วย → เลือกเดือนตอน "ทุกปีงบ" ได้ (จะตั้งปีงบให้อัตโนมัติ)
 * ALL_MONTH = ทั้งปีงบ (0 แทน null เหมือน ALL_FY)
 */
const ALL_MONTH = 0;
const selectedMonth = ref<number>(ALL_MONTH);

const monthKey = (fy: number, m: number): number => fy * 100 + m;
const fyOfKey = (key: number): number => Math.floor(key / 100);
const monthOfKey = (key: number): number => key % 100;

const TH_MONTHS_FULL = [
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
const EN_MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec"
];
const FISCAL_MONTH_ORDER = [10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** ปี ค.ศ. ของเดือน m ในปีงบ fy (ต.ค.–ธ.ค. อยู่ปีก่อน) */
const yearOfMonth = (fy: number, m: number): number => (m >= 10 ? fy - 1 : fy);

/** "ตุลาคม 2568" ของค่าเดือน */
const monthText = (key: number): string => {
  const fy = fyOfKey(key);
  const m = monthOfKey(key);
  return `${TH_MONTHS_FULL[m - 1]} ${toBuddhistYear(yearOfMonth(fy, m))}`;
};

interface MonthOption {
  label: string;
  range: string;
  value: number;
  keywords: string;
  /** หัวกลุ่มปีงบ (เลือกไม่ได้) — ใช้ตอน "ทุกปีงบ" */
  header?: boolean;
  disable?: boolean;
  fy?: number;
}

const ALL_MONTH_OPTION: MonthOption = {
  label: "ทุกเดือน",
  range: "",
  value: ALL_MONTH,
  keywords: "ทุกเดือน ทั้งหมด all"
};

/** 12 เดือนของปีงบ fy (ต.ค. → ก.ย.) · ไม่แสดงเดือนที่ยังมาไม่ถึง */
function monthsOfFy(fy: number): MonthOption[] {
  const today = partsOf(todayYmd())!;
  const nowKey = today.y * 100 + today.m;
  return FISCAL_MONTH_ORDER.flatMap(m => {
    const y = yearOfMonth(fy, m);
    if (y * 100 + m > nowKey) return [];
    const be = toBuddhistYear(y);
    const short = TH_MONTHS[m - 1]!;
    return [
      {
        // แสดงแค่ชื่อเดือน (ปีดูจากปีงบที่เลือก / หัวกลุ่ม)
        label: TH_MONTHS_FULL[m - 1]!,
        range: "",
        value: monthKey(fy, m),
        keywords: [
          TH_MONTHS_FULL[m - 1],
          short,
          EN_MONTHS[m - 1],
          be,
          toBuddhistYear(fy)
        ].join(" "),
        fy
      }
    ];
  });
}

/**
 * ตัวเลือกเดือน
 *   เลือกปีงบแล้ว → เดือนของปีงบนั้น
 *   ทุกปีงบ      → ทุกปีงบ (ใหม่ → เก่า) มีหัวกลุ่ม "ปีงบ 2569" คั่น
 */
const allMonthOptions = computed<MonthOption[]>(() => {
  const fy = financialYear.value;
  if (fy !== ALL_FY) return [ALL_MONTH_OPTION, ...monthsOfFy(fy)];
  const groups = FY_OPTIONS.filter(o => o.value !== ALL_FY).flatMap(o => {
    const months = monthsOfFy(o.value);
    if (!months.length) return [];
    const header: MonthOption = {
      label: o.label,
      range: o.range,
      value: -o.value, // ค่าไม่ซ้ำ (เลือกไม่ได้อยู่แล้ว)
      keywords: "",
      header: true,
      disable: true,
      fy: o.value
    };
    return [header, ...months];
  });
  return [ALL_MONTH_OPTION, ...groups];
});

const monthSearch = ref("");
/** ตัด "." และช่องว่าง → "ม.ค." กับ "มค" ค้นเจอเหมือนกัน · แปลงเลขไทยเป็นอารบิก */
const normalizeMonthQuery = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 0x0e50))
    .replace(/ปีงบประมาณ|ปีงบ|พ\.ศ\./g, "")
    .replace(/[.\s]/g, "");

/**
 * พิมพ์ค้นหา: "ม.ค.", "มกรา", "มค", "jan", "1" (เลขเดือน), "2569" (ปี พ.ศ. / ปีงบ)
 * ตอนทุกปีงบ → คงหัวกลุ่มของปีงบที่ยังมีเดือนตรงคำค้น
 */
const monthOptions = computed<MonthOption[]>(() => {
  const q = normalizeMonthQuery(monthSearch.value);
  if (!q) return allMonthOptions.value;
  const match = (o: MonthOption): boolean =>
    /^\d{1,2}$/.test(q)
      ? o.value !== ALL_MONTH && monthOfKey(o.value) === Number(q)
      : o.keywords.split(" ").some(k => normalizeMonthQuery(k).includes(q));
  const hit = allMonthOptions.value.filter(o => !o.header && match(o));
  const fys = new Set(hit.map(o => o.fy));
  return allMonthOptions.value.filter(o =>
    o.header ? fys.has(o.fy) : hit.includes(o)
  );
});

function filterMonth(
  text: string,
  update: (fn: () => void, after?: (ref: QSelect) => void) => void
): void {
  update(
    () => {
      monthSearch.value = text ?? "";
    },
    // พิมพ์แล้วไฮไลต์เดือนแรกที่ตรง (ข้ามหัวกลุ่มที่เลือกไม่ได้) — กด Enter เลือกได้เลย
    ref => {
      if (text && ref.options && ref.options.length > 0) {
        ref.setOptionIndex(-1);
        ref.moveOptionSelection(1, true);
      }
    }
  );
}

/**
 * ปีงบ ↔ เดือน ให้ตรงกันเสมอ (sync = เปลี่ยนพร้อมกันแล้วโหลดครั้งเดียว)
 *   เลือกเดือนตอนทุกปีงบ / ต่างปีงบ → ตั้งปีงบตามเดือน
 *   เปลี่ยนปีงบ (รวมทุกปีงบ) → ล้างเดือนที่ไม่อยู่ในปีงบใหม่
 */
watch(
  selectedMonth,
  key => {
    if (key !== ALL_MONTH && fyOfKey(key) !== financialYear.value) {
      financialYear.value = fyOfKey(key);
    }
  },
  { flush: "sync" }
);
watch(
  financialYear,
  fy => {
    if (
      selectedMonth.value !== ALL_MONTH &&
      fyOfKey(selectedMonth.value) !== fy
    ) {
      selectedMonth.value = ALL_MONTH;
    }
  },
  { flush: "sync" }
);

/** ผลตรวจที่แสดงช่อง HCV Viral Load / ALT / AST / PLT */
const LAB_SELECT_RESULTS = new Set(["Positive", "Other"]);

/**
 * ตัวกรอง HCV Viral Load / ALT / AST / PLT ใช้ได้ตอนเลือกผล Positive หรือ อื่นๆ
 * "ไม่แสดงผล" (hide) → backend ตัดรายการนั้นออก · เลือกทั้ง 2 ช่อง = แสดงเฉพาะ HBs-Ag / Anti-HCV
 */
const isPositiveFilter = computed(() =>
  LAB_SELECT_RESULTS.has(resultFilter.value)
);

/**
 * เปลี่ยนเป็นผลที่ไม่มีช่องนี้ (ทุกผล / Negative) → ล้างตัวกรอง HCV VL / ALT / AST / PLT
 * (ช่องถูกซ่อน จะได้ไม่กรองค้าง) · flush: "sync" = ล้างทันทีก่อน watcher โหลดรายการทำงาน → โหลดครั้งเดียว
 */
watch(
  resultFilter,
  v => {
    if (LAB_SELECT_RESULTS.has(v)) return;
    vlFilter.value = "";
    extraFilter.value = "";
  },
  { flush: "sync" }
);

const fyLabel = computed(() => {
  if (financialYear.value === ALL_FY) return "ทุกปีงบประมาณ";
  const fy = `ปีงบประมาณ ${toBuddhistYear(financialYear.value)}`;
  return selectedMonth.value === ALL_MONTH
    ? fy
    : `${monthText(selectedMonth.value)} (${fy})`;
});
/** ตัวเลือกผลตรวจ / HCV viral load ที่เลือกอยู่ (ใช้แสดงในช่องตัวกรอง — แบบเดียวกับหน้ารายชื่อผู้ป่วย) */
const currentResult = computed(
  () =>
    RESULT_FILTERS.find(o => o.value === (resultFilter.value ?? "")) ??
    RESULT_FILTERS[0]!
);
const currentVl = computed(
  () =>
    VL_FILTERS.find(o => o.value === (vlFilter.value ?? "")) ?? VL_FILTERS[0]!
);
const currentExtra = computed(
  () =>
    EXTRA_FILTERS.find(o => o.value === (extraFilter.value ?? "")) ??
    EXTRA_FILTERS[0]!
);
/* ----- กดการ์ดสรุป → ตารางแสดงเฉพาะกลุ่มนั้น (?card= ของ backend) ----- */

/** extra = การ์ด ALT / AST / PLT · only_hbsag / only_anti_hcv / both = การ์ดแยกตามรายการที่ตรวจ */
type CardKey = "extra" | "only_hbsag" | "only_anti_hcv" | "both";

/** ชื่อสำรอง (ก่อนการ์ดโหลดเสร็จ) */
const CARD_LABELS: Record<CardKey, string> = {
  extra: "ตรวจ ALT / AST / PLT ครบ",
  only_hbsag: "ตรวจ HBs-Ag อย่างเดียว",
  only_anti_hcv: "ตรวจ Anti-HCV อย่างเดียว",
  both: "ตรวจทั้ง HBs-Ag และ Anti-HCV"
};

/** "" = ไม่ได้กดการ์ด (แสดงทั้งหมด) */
const cardFilter = ref<CardKey | "">("");

const hasFilters = computed(
  () =>
    !!cardFilter.value ||
    !!searchQuery.value?.trim() ||
    !!resultFilter.value ||
    !!vlFilter.value ||
    !!extraFilter.value ||
    hepFilter.value !== ALL_HEP
);
const emptyText = computed(() => {
  if (cardFilter.value)
    return `ไม่พบรายการกลุ่ม "${CARD_LABELS[cardFilter.value]}" ใน${fyLabel.value}`;
  if (hasFilters.value) return "ไม่พบรายการที่ตรงกับเงื่อนไข";
  return financialYear.value === ALL_FY
    ? "ยังไม่มีข้อมูลผลตรวจ"
    : `ยังไม่มีผลตรวจใน${fyLabel.value}`;
});

/** แถวในหน้าปัจจุบัน */
const rows = ref<LabVisitRow[]>([]);
/** โหลดรายการเสร็จแล้วอย่างน้อย 1 ครั้ง (ก่อนหน้านั้นการ์ดเป็น skeleton) */
const listLoadedOnce = ref(false);

/** view-model ของทุกแถวในหน้า — คำนวณใหม่เมื่อ rows เปลี่ยน */
const rowViews = computed(
  () => new Map(rows.value.map(r => [r.visit_key, buildView(r)]))
);

/** แถวในหน้าใช้ค่าที่คำนวณไว้ / แถวนอกหน้า (เช่น dialog ที่เปิดค้างตอนเปลี่ยนหน้า) คำนวณสด */
const view = (row: LabVisitRow): RowView =>
  rowViews.value.get(row.visit_key) ?? buildView(row);
const total = ref(0);
const loading = ref(false);
/** ข้อความเมื่อโหลดรายการไม่สำเร็จ (null = ปกติ) — ตารางแสดงกล่อง error แทน "ยังไม่มีข้อมูล" */
const listError = ref<string | null>(null);
/** หมดเวลารอ backend — ไม่ให้การ์ด / ตารางค้าง "กำลังโหลด…" ตลอดไป */
const REQUEST_TIMEOUT_MS = 30_000;

/** ข้อความ error ที่อ่านเข้าใจ (หมดเวลา / ต่อเซิร์ฟเวอร์ไม่ได้ / ข้อความจาก backend) */
function requestErrorText(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    if (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT")
      return `เซิร์ฟเวอร์ไม่ตอบกลับภายใน ${REQUEST_TIMEOUT_MS / 1000} วินาที`;
    if (!err.response)
      return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ตรวจการเชื่อมต่อหรือที่อยู่ API";
  }
  return errorMessage(err, fallback);
}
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

/** ยกเลิกคำขอเก่าเมื่อมีคำขอใหม่ (กันผลเก่าทับผลใหม่) */
let listController: AbortController | null = null;

/** พารามิเตอร์ตัวกรอง (ใช้ทั้งรายการและยอดรวม) */
const filterParams = () => ({
  search: searchQuery.value?.trim() || undefined,
  lab_order_result: resultFilter.value || undefined,
  // ส่งเฉพาะตอนกรอง Positive (ช่องอื่นถูกซ่อน)
  viral_load: (isPositiveFilter.value && vlFilter.value) || undefined,
  extra_labs: (isPositiveFilter.value && extraFilter.value) || undefined,
  // เฉพาะคนที่ตรวจ HBs-Ag / Anti-HCV (ไม่เลือก = ทุกรายการ)
  hepatitis_code: hepFilter.value === ALL_HEP ? undefined : hepFilter.value,
  // ทุกปีงบ = ไม่ส่ง ให้ backend ใช้ช่วงเริ่มต้น (1 ต.ค. 2566 – วันนี้)
  financialYear:
    financialYear.value === ALL_FY ? undefined : financialYear.value,
  // เดือนในปีงบ (1–12) — backend แปลงเป็นช่วงวันที่เอง · ส่งเฉพาะตอนเลือกปีงบแล้ว
  month:
    selectedMonth.value === ALL_MONTH
      ? undefined
      : monthOfKey(selectedMonth.value),
  // กดการ์ดสรุป (ใช้กับรายการเท่านั้น — ยอดรวมไม่ส่ง ตัวเลขบนการ์ดจึงคงเดิม)
  card: cardFilter.value || undefined
});

async function reload(): Promise<void> {
  listController?.abort();
  const current = new AbortController();
  listController = current;
  loading.value = true;
  listError.value = null;

  try {
    const { data } = await api.get<LabOrderResponse>("/lab-order", {
      signal: current.signal,
      timeout: REQUEST_TIMEOUT_MS,
      params: {
        page: pagination.value.page,
        limit: pagination.value.rowsPerPage,
        ...filterParams()
      }
    });
    if (current.signal.aborted) return;

    const result = data?.labOrder;
    if (!result || !Array.isArray(result.data))
      throw new Error("API /lab-order ตอบกลับข้อมูลไม่ถูกต้อง");

    rows.value = result.data.map(normalizeRow);
    total.value = Number(result.total) || 0;
    pagination.value = {
      page: Number(result.page) || pagination.value.page,
      rowsPerPage: Number(result.limit) || pagination.value.rowsPerPage,
      rowsNumber: total.value
    };
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    console.error("โหลดข้อมูลแล็บไม่สำเร็จ", err);
    const msg = requestErrorText(err, "โหลดข้อมูลแล็บไม่สำเร็จ");
    listError.value = msg;
    notify("negative", msg);
    rows.value = [];
    total.value = 0;
    pagination.value.rowsNumber = 0;
  } finally {
    if (listController === current) {
      loading.value = false;
      listLoadedOnce.value = true;
      listController = null;
    }
  }
}

const listRef = ref<HTMLElement | null>(null);

function onRequest(props: {
  pagination: { page: number; rowsPerPage: number };
}): void {
  const pageChanged = props.pagination.page !== pagination.value.page;
  pagination.value.page = props.pagination.page;
  pagination.value.rowsPerPage = props.pagination.rowsPerPage;
  void reload();
  // การ์ดเรียงยาว: ปุ่มเปลี่ยนหน้าอยู่ท้ายรายการ → พากลับไปต้นรายการ
  if (pageChanged && isCardView.value)
    listRef.value?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** ลำดับต่อเนื่องข้ามหน้า (หน้า 2 เริ่มที่ 11) */
function rowNumber(pageIndex: number): number {
  return (
    (pagination.value.page - 1) * pagination.value.rowsPerPage + pageIndex + 1
  );
}

/* ----- ยอดรวมทั้งชุด (การ์ดสรุป / KPI) — แบบเดียวกับ /patient/total -----
 * โหลดเมื่อตัวกรองเปลี่ยน (ไม่ต้องโหลดตอนเปลี่ยนหน้า)
 * backend ยังไม่มี GET /lab-order/total (404) → ใช้ตัวเลขจากรายการในหน้านี้แทน */

interface LabOrderTotals {
  /** จำนวนใบสั่ง (= total ของตาราง) */
  orders?: number;
  /** จำนวน VN ทั้งหมดตามตัวกรอง */
  visits: number;
  /** ผู้ป่วยไม่ซ้ำ HN */
  patients: number;
  /** VN ที่มีผล Positive / Reactive */
  positive: number;
  /** VN ที่บันทึก FIB-A / APRI แล้ว */
  with_score: number;
  /** VN ที่ตรวจ ALT / AST / PLT (มีใบสั่งอย่างน้อย 1 รายการ) — backend รุ่นก่อนไม่มี = undefined */
  extra_visits?: number;
  /** VN ที่มีผล ALT / AST / PLT ครบ 3 รายการ */
  extra_complete?: number;
  /** HN ไม่ซ้ำของ extra_visits — backend รุ่นก่อนไม่มี = undefined */
  extra_patients?: number;
  /** กรอง Positive: VN ผลบวก / ผู้ป่วย นับแบบเดียวกับ Dashboard (รอบคัดกรองผลบวก) */
  positive_visits?: number;
  positive_patients?: number;
  /** กรอง Positive: รอบผลบวกที่ตรวจ ALT / AST / PLT ครบ 3 อย่างแล้ว / ผู้ป่วย (= Dashboard) */
  positive_complete_visits?: number;
  positive_complete_patients?: number;
  /** แยกราย (HN) ตามรายการคัดกรอง — backend รุ่นก่อนไม่มี = undefined */
  screening_combo?: {
    tested: ScreeningSplit;
    positive: ScreeningSplit;
    negative: ScreeningSplit;
  };
}

/** จำนวนราย: HBs-Ag อย่างเดียว / Anti-HCV อย่างเดียว / ตรวจทั้ง 2 (ไม่ซ้อนกัน · total = ผลรวม) */
interface ScreeningSplit {
  only_hbsag: number;
  only_anti_hcv: number;
  both: number;
  total: number;
  /** % ของ total — backend คำนวณให้ (backend รุ่นก่อนไม่มี = undefined → คำนวณในหน้าแทน) */
  only_hbsag_pct?: number | null;
  only_anti_hcv_pct?: number | null;
  both_pct?: number | null;
}

type LabOrderTotalsResponse =
  | LabOrderTotals
  | { labOrder?: LabOrderTotals; data?: LabOrderTotals; message?: string };

function unwrapTotals(
  res: LabOrderTotalsResponse | null | undefined
): LabOrderTotals | null {
  if (!res) return null;
  if ("visits" in res && typeof res.visits === "number") return res;
  const inner =
    "labOrder" in res ? res.labOrder : "data" in res ? res.data : undefined;
  return inner && typeof inner.visits === "number" ? inner : null;
}

const totals = shallowRef<LabOrderTotals | null>(null);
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
    const { data } = await api.get<LabOrderTotalsResponse>("/lab-order/total", {
      signal: current.signal,
      timeout: REQUEST_TIMEOUT_MS,
      // ไม่ส่ง card → การ์ดนับทั้งชุดตามตัวกรอง (กดการ์ดแล้วตัวเลขไม่เปลี่ยน)
      params: { ...filterParams(), card: undefined }
    });
    if (current.signal.aborted) return;
    totals.value = unwrapTotals(data);
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    // 404 = ยังไม่มี endpoint → ใช้ตัวเลขในหน้านี้ตลอด (ไม่แจ้งเตือน)
    if (isAxiosError(err) && err.response?.status === 404)
      totalsSupported = false;
    else console.error("โหลดยอดรวมผลตรวจไม่สำเร็จ", err);
    totals.value = null;
  } finally {
    if (totalsController === current) {
      totalsLoading.value = false;
      totalsController = null;
    }
  }
}

function reloadAll(): void {
  void reload();
  void loadTotals();
}

watch(
  [
    searchQuery,
    resultFilter,
    vlFilter,
    extraFilter,
    financialYear,
    selectedMonth,
    hepFilter
  ],
  () => {
    pagination.value.page = 1;
    reloadAll();
  }
);

// กดการ์ด → โหลดเฉพาะรายการ (ยอดรวมไม่ขึ้นกับการ์ด)
watch(cardFilter, () => {
  pagination.value.page = 1;
  void reload();
});

/** กดการ์ด: การ์ดเดิมซ้ำ / การ์ดผู้ป่วยทั้งหมด / null = ดูทั้งหมด */
function selectCard(key: SummaryKey | null): void {
  cardFilter.value =
    key && key !== "patients" && cardFilter.value !== key ? key : "";
  // พาไปที่รายการ (มือถือการ์ดอยู่ไกล · เดสก์ท็อปเลื่อนแค่พอให้เห็น)
  requestAnimationFrame(() =>
    listRef.value?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: isCardView.value ? "start" : "nearest"
    })
  );
}

function cardCta(key: SummaryKey): string {
  if (key === "patients")
    return cardFilter.value ? "กดเพื่อดูทั้งหมด" : "กำลังแสดงทั้งหมด";
  if (cardFilter.value === key) return "แสดงอยู่ · กดซ้ำเพื่อดูทั้งหมด";
  return "กดเพื่อดูรายการ";
}

onMounted(reloadAll);
onBeforeUnmount(() => {
  listController?.abort();
  totalsController?.abort();
});

const WIDE_ONLY = new Set(["lab_count"]);

const columns: QTableColumn<LabVisitRow>[] = [
  { name: "no", label: "#", field: "hn", align: "left" },
  { name: "patient", label: "ผู้ป่วย", field: "hn", align: "left" },
  {
    name: "orders",
    label: "เลขใบสั่งตรวจ",
    field: r => orderRangeText(r),
    align: "left"
  },
  ...LAB_ITEMS.map((item): QTableColumn<LabVisitRow> => ({
    name: `lab${item.code}`,
    label: item.short,
    field: r => latestOf(r, item.code)?.lab_order_result ?? "",
    align: "left"
  })),
  { name: "lab_count", label: "จำนวนผล", field: "lab_count", align: "center" },
  { name: "actions", label: "", field: "hn", align: "center" }
];

const visibleColumns = computed(() =>
  columns.map(c => c.name).filter(name => isWide.value || !WIDE_ONLY.has(name))
);

/* ----- การ์ดสรุป + ตัวชี้วัดใน hero ----- */

/** % ทศนิยม 1 ตำแหน่ง — ไม่มีตัวหาร = null */
const pct = (part: number, whole: number): number | null =>
  whole ? Math.round((part / whole) * 1000) / 10 : null;
const clampPct = (v: number): number => Math.min(Math.max(v, 0), 100);

/** ตัวกรองที่เลือกอยู่ (แสดงในป้ายของ hero) */
const activeFilterText = computed(() =>
  [
    RESULT_FILTERS.find(o => o.value && o.value === resultFilter.value)?.label,
    hepFilter.value !== ALL_HEP ? `ตรวจ ${currentHep.value.label}` : undefined,
    cardFilter.value ? CARD_LABELS[cardFilter.value] : undefined,
    extraFilter.value
      ? `ALT/AST/PLT ${currentExtra.value?.label ?? ""}`
      : undefined
  ]
    .filter(Boolean)
    .join(" · ")
);

type StatTone = "teal" | "info" | "rose";

interface StatCard {
  key: string;
  label: string;
  value: number;
  unit: string;
  /** % ของรายการในหน้านี้ (null = ไม่แสดงแถบ) */
  share: number | null;
  hint: string;
  icon: string;
  tone: StatTone;
}

/**
 * ตัวเลขของการ์ด / KPI
 *   มียอดรวมจาก backend → นับทั้งชุดตามตัวกรอง
 *   ไม่มี → นับจากรายการในหน้านี้ (บอกไว้ในคำอธิบายใต้ตัวเลข)
 */
const summary = computed(() => {
  const t = totals.value;
  if (t) {
    // กรอง Positive → นับ VN / ผู้ป่วยแบบเดียวกับ Dashboard "VN ผลบวก"
    // (ไม่นับแถว ALT / AST / PLT ที่ตามผลบวกปีก่อน, แถว HCV VL, ตรวจซ้ำ + → −)
    // backend ส่งรอบผลบวกมาเฉพาะตอนกรอง Positive (ทุกผล → นับแบบเดิม เช่น 178 ครั้ง)
    const hasRounds =
      resultFilter.value === "Positive" &&
      t.positive_complete_patients !== undefined;
    const asDashboard =
      hasRounds &&
      resultFilter.value === "Positive" &&
      t.positive_visits !== undefined;
    return {
      scope: "ตามตัวกรอง",
      count: t.visits,
      patients: t.patients,
      // การ์ด "ครั้งที่ตรวจ (VN)" / "ผู้ป่วย" (KPI / % ยังคิดจากจำนวนแถวในตาราง)
      cardVisits: asDashboard ? t.positive_visits! : t.visits,
      cardPatients: asDashboard ? t.positive_patients! : t.patients,
      asDashboard,
      // การ์ด ALT / AST / PLT แบบ Dashboard: ตรวจครบ 3 อย่างแล้ว / ผลบวก
      hasRounds,
      cardExtraVisits: t.extra_visits ?? 0,
      // ตรวจครบ 3 อย่างแล้ว: ราย (รอบล่าสุดของแต่ละคน) / ผู้ป่วยผลบวก — เหมือน Dashboard
      cardExtraPatients: hasRounds
        ? (t.positive_complete_patients ?? 0)
        : (t.extra_patients ?? null),
      positivePatients: t.positive_patients ?? 0,
      positive: t.positive,
      withScore: t.with_score,
      extraVisits: t.extra_visits ?? 0,
      extraComplete: t.extra_complete ?? 0,
      extraPatients: t.extra_patients ?? null
    };
  }
  const list = rows.value;
  return {
    scope: "ในหน้านี้",
    count: list.length,
    patients: new Set(list.map(r => r.hn)).size,
    cardVisits: list.length,
    cardPatients: new Set(list.map(r => r.hn)).size,
    asDashboard: false,
    hasRounds: false,
    positivePatients: 0,
    cardExtraVisits: 0,
    cardExtraPatients: null as number | null,
    positive: list.filter(r => r.has_positive).length,
    withScore: list.filter(r => !!r.latest_lab_result).length,
    // ในหน้านี้: VN ไม่ซ้ำที่แถวมี ALT / AST / PLT
    extraVisits: new Set(
      list
        .filter(r => [ALT_CODE, AST_CODE, PLT_CODE].some(c => latestOf(r, c)))
        .map(r => r.vn ?? r.visit_key)
    ).size,
    extraComplete: 0,
    extraPatients: new Set(
      list
        .filter(r => [ALT_CODE, AST_CODE, PLT_CODE].some(c => latestOf(r, c)))
        .map(r => r.hn)
    ).size as number | null
  };
});

const stats = computed<StatCard[]>(() => {
  const p = summary.value;
  // การ์ด "ครั้งที่ตรวจ (VN)" เอาออกแล้ว — เหลือการ์ดผู้ป่วย + ALT / AST / PLT
  return [
    {
      key: "patients",
      label: "ผู้ตรวจทั้งหมด",
      value: p.cardPatients,
      unit: "ราย",
      share: null,
      hint: p.asDashboard ? "นับแบบ Dashboard" : p.scope,
      icon: "groups",
      tone: "info"
    },
    {
      key: "extra",
      label: p.hasRounds ? "ตรวจครบ 3 อย่างแล้ว" : "ตรวจ ALT / AST / PLT (VN)",
      value: p.hasRounds ? (p.cardExtraPatients ?? 0) : p.extraVisits,
      unit: p.hasRounds ? "ราย" : "ครั้ง",
      // แบบ Dashboard: % ของผู้ป่วยผลบวก (ราย) · ปกติ: % ของแถวในตาราง
      share: p.hasRounds
        ? pct(p.cardExtraPatients ?? 0, p.positivePatients)
        : pct(p.extraVisits, p.count),
      // ผู้ป่วยไม่ซ้ำ HN (คนเดียวตรวจหลายรอบ = นับ 1) · backend รุ่นก่อนไม่มี extra_patients → แสดงแบบเดิม
      hint: p.hasRounds
        ? `จากผู้ป่วยผลบวก ${formatCount(p.positivePatients)} ราย`
        : p.extraPatients !== null
          ? `${formatCount(p.extraPatients)} คน${totals.value ? "" : ` · ${p.scope}`}`
          : `ครบ 3 รายการ ${formatCount(p.extraComplete)} ครั้ง`,
      icon: "biotech",
      tone: "rose"
    }
  ];
});

const kpis = computed(() => {
  const p = summary.value;
  const of = (n: number) =>
    `${formatCount(n)} จาก ${formatCount(p.count)} ครั้ง${p.scope === "ในหน้านี้" ? "ในหน้านี้" : ""}`;
  return [
    {
      key: "positive",
      icon: "coronavirus",
      label: "พบผล Positive",
      rate: pct(p.positive, p.count),
      note: p.count ? of(p.positive) : "\u00a0"
    },
    {
      key: "score",
      icon: "monitor_heart",
      label: "บันทึก FIB-A / APRI แล้ว",
      rate: pct(p.withScore, p.count),
      note: p.count ? of(p.withScore) : "\u00a0"
    }
  ];
});

/* ----- ผู้ป่วยแยกตามรายการที่ตรวจ (screening_combo.tested ของ /lab-order/total) ----- */

/** ตรวจอะไรบ้าง (ตามตัวกรองปัจจุบัน) · backend ไม่ส่งมา = ไม่แสดงส่วนนี้ */
const screenSplit = computed<ScreeningSplit | null>(
  () => totals.value?.screening_combo?.tested ?? null
);

/** แสดง 3 การ์ดเสมอ (ระหว่างโหลดยังไม่มีตัวเลข = 0 · แสดง skeleton) */
const EMPTY_SPLIT: ScreeningSplit = {
  only_hbsag: 0,
  only_anti_hcv: 0,
  both: 0,
  total: 0
};

const splitCards = computed(() => {
  const t = screenSplit.value ?? EMPTY_SPLIT;
  return [
    {
      key: "split-hbsag",
      label: "ตรวจ HBs‑Ag อย่างเดียว",
      value: t.only_hbsag,
      pct:
        t.only_hbsag_pct !== undefined
          ? t.only_hbsag_pct
          : pct(t.only_hbsag, t.total),
      icon: "science",
      tone: "amber"
    },
    {
      key: "split-hcv",
      label: "ตรวจ Anti‑HCV อย่างเดียว",
      value: t.only_anti_hcv,
      pct:
        t.only_anti_hcv_pct !== undefined
          ? t.only_anti_hcv_pct
          : pct(t.only_anti_hcv, t.total),
      icon: "biotech",
      tone: "violet"
    },
    {
      key: "split-both",
      label: "ตรวจทั้ง HBs‑Ag และ Anti‑HCV",
      value: t.both,
      pct: t.both_pct !== undefined ? t.both_pct : pct(t.both, t.total),
      icon: "join_inner",
      tone: "teal"
    }
  ];
});

/* ----- การ์ดสรุปที่แสดง (กดได้): ALT / AST / PLT + แยกตามรายการที่ตรวจ ----- */

/** การ์ดที่แสดง: patients = ผู้ป่วยทั้งหมด (กด = ดูทั้งหมด) + การ์ดที่กรองได้ */
type SummaryKey = CardKey | "patients";

interface SummaryCard {
  key: SummaryKey;
  /** ตัวเลขจริง (นับขึ้นไปหาค่านี้) */
  value: number;
  /** key ของตัวเลขนับขึ้น (shown) */
  countKey: string;
  label: string;
  unit: string;
  share: number | null;
  hint: string;
  icon: string;
  tone: string;
  /** โหลดครั้งแรก (ยังไม่มีตัวเลข) → skeleton */
  loading: boolean;
  /** โหลดใหม่ (มีตัวเลขเก่า) → จางลง */
  refreshing: boolean;
}

const SPLIT_CARD_KEY: Record<string, CardKey> = {
  "split-hbsag": "only_hbsag",
  "split-hcv": "only_anti_hcv",
  "split-both": "both"
};

/**
 * การ์ดทั้ง 5 ใบแสดงพร้อมกัน
 *   มี /lab-order/total → ตัวเลขทุกใบมาจากยอดรวม → รอยอดรวมเสร็จ
 *   ไม่มี (backend รุ่นเก่า) → นับจากรายการในหน้า → รอรายการเสร็จ
 * ระหว่างรอ: ครั้งแรก = skeleton ทุกใบ · ครั้งถัดไป = ตัวเลขเดิมจางลงทุกใบ แล้วนับขึ้นพร้อมกัน
 */
const cardsBusy = computed(
  () =>
    !listLoadedOnce.value ||
    totalsLoading.value ||
    (!totals.value && loading.value)
);
/** เคยแสดงตัวเลขแล้ว (หลังจากนี้โหลดใหม่ = จางลง ไม่กลับไปเป็น skeleton) */
const cardsShown = ref(false);

const summaryCards = computed<SummaryCard[]>(() => {
  const first = !cardsShown.value;
  const refreshing = cardsShown.value && cardsBusy.value;
  const patients = stats.value.find(s => s.key === "patients");
  const extra = stats.value.find(s => s.key === "extra");
  const cards: SummaryCard[] = patients
    ? [
        {
          key: "patients",
          countKey: patients.key,
          label: patients.label,
          unit: patients.unit,
          share: patients.share,
          hint: patients.hint,
          icon: patients.icon,
          tone: patients.tone,
          value: patients.value,
          loading: first,
          refreshing
        }
      ]
    : [];
  if (extra) {
    cards.push({
      key: "extra",
      countKey: extra.key,
      label: extra.label,
      unit: extra.unit,
      share: extra.share,
      hint: extra.hint,
      icon: extra.icon,
      tone: extra.tone,
      value: extra.value,
      loading: first,
      refreshing
    });
  }
  // backend รุ่นเก่าไม่ส่ง screening_combo → ไม่แสดงการ์ดแยกตามรายการที่ตรวจ
  if (screenSplit.value || totalsLoading.value) {
    const t = screenSplit.value;
    for (const c of splitCards.value) {
      cards.push({
        key: SPLIT_CARD_KEY[c.key]!,
        countKey: c.key,
        label: c.label,
        unit: "ราย",
        share: c.pct,
        hint: t ? `จาก ${formatCount(t.total)} ราย (ไม่นับ HN ซ้ำ)` : "",
        icon: c.icon,
        tone: c.tone,
        value: c.value,
        loading: first,
        refreshing
      });
    }
  }
  return cards;
});

const currentCard = computed(
  () => summaryCards.value.find(c => c.key === cardFilter.value) ?? null
);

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

// การ์ดทั้งชุดนับขึ้นพร้อมกัน: รอจนข้อมูลครบ (cardsBusy = false) แล้วเริ่มทุกใบในจังหวะเดียว
watch(
  () =>
    cardsBusy.value
      ? null
      : summaryCards.value.map(c => [c.countKey, c.value] as const),
  pairs => {
    if (!pairs) return;
    cardsShown.value = true;
    for (const [k, v] of pairs) countUp(k, v);
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  rafIds.forEach(id => cancelAnimationFrame(id));
  rafIds.clear();
});

/* =====================================================================
 * Export Excel — รายการตรวจทั้งหมดตามตัวกรอง + การ์ดที่กด (ทุกหน้า ไม่ใช่แค่หน้าที่เห็น)
 * ===================================================================== */

const EXPORT_PAGE_SIZE = 100;
/** กันวนไม่จบถ้า backend ตอบ total ผิด */
const EXPORT_MAX_PAGES = 500;

const exporting = ref(false);
const exportProgress = ref({ loaded: 0, total: 0 });
let exportController: AbortController | null = null;

const exportLabel = computed(() => {
  if (!exporting.value) return isMobile.value ? "Excel" : "Export Excel";
  const { loaded, total: all } = exportProgress.value;
  return all
    ? `กำลังเตรียม ${formatCount(loaded)} / ${formatCount(all)}`
    : "กำลังเตรียมไฟล์…";
});

/** ไม่มีค่า = ช่องว่าง (Excel ไม่ต้องมี —) */
const xDate = (v: string | null | undefined): string =>
  partsOf(v) ? formatDate(v) : "";
const xScore = (v: number | null | undefined): string | number =>
  v === null || v === undefined || Number.isNaN(Number(v))
    ? ""
    : Math.round(Number(v) * 100) / 100;

/** โหลดทุกหน้าตามตัวกรองเดียวกับตาราง (รวมการ์ดที่กด) */
async function fetchAllRows(
  signal: AbortSignal
): Promise<LabVisitRow[] | null> {
  exportProgress.value = { loaded: 0, total: total.value };
  const collected: LabVisitRow[] = [];
  let expected = Infinity;
  for (
    let page = 1;
    page <= EXPORT_MAX_PAGES && collected.length < expected;
    page++
  ) {
    const { data } = await api.get<LabOrderResponse>("/lab-order", {
      signal,
      params: { page, limit: EXPORT_PAGE_SIZE, ...filterParams() }
    });
    if (signal.aborted) return null;
    const result = data?.labOrder;
    if (!result || !Array.isArray(result.data))
      throw new Error("API /lab-order ตอบกลับข้อมูลไม่ถูกต้อง");
    expected = Number(result.total) || 0;
    if (!result.data.length) break;
    collected.push(...result.data.map(normalizeRow));
    exportProgress.value = { loaded: collected.length, total: expected };
  }
  return collected;
}

async function exportExcel(): Promise<void> {
  if (exporting.value) return;
  exportController?.abort();
  const current = new AbortController();
  exportController = current;
  exporting.value = true;

  try {
    const list = await fetchAllRows(current.signal);
    if (!list || current.signal.aborted) return;

    const filters = [
      fyLabel.value,
      `ผลตรวจ: ${currentResult.value.label}`,
      `รายการตรวจ: ${currentHep.value.label}`,
      isPositiveFilter.value ? `HCV Viral Load: ${currentVl.value.label}` : "",
      isPositiveFilter.value
        ? `ALT / AST / PLT: ${currentExtra.value.label}`
        : "",
      cardFilter.value ? `การ์ด: ${CARD_LABELS[cardFilter.value]}` : "",
      searchQuery.value?.trim() ? `ค้นหา: "${searchQuery.value.trim()}"` : ""
    ]
      .filter(Boolean)
      .join(" · ");

    const header: (string | number)[][] = [
      ["ผลตรวจแล็บไวรัสตับอักเสบ (1 แถว = 1 ใบสั่ง)"],
      ["ตัวกรอง", filters],
      [
        "จำนวน",
        `${formatCount(list.length)} ใบสั่ง · ${formatCount(new Set(list.map(r => r.hn)).size)} ราย (HN ไม่ซ้ำ)`
      ],
      [
        "วันที่ออกรายงาน",
        new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })
      ],
      []
    ];

    // เลือก "ไม่แสดงผล" → ไม่ใส่คอลัมน์นั้น (เหมือนบนหน้าจอ)
    const hideVl = isPositiveFilter.value && vlFilter.value === "hide";
    const hideExtra = isPositiveFilter.value && extraFilter.value === "hide";
    const labItems = LAB_ITEMS.filter(
      i =>
        !(hideVl && i.code === 897) &&
        !(hideExtra && [ALT_CODE, AST_CODE, PLT_CODE].includes(i.code))
    );

    type Col = {
      head: string;
      width: number;
      get: (r: LabVisitRow, i: number) => string | number;
    };
    const cols: Col[] = [
      { head: "ลำดับ", width: 7, get: (_r, i) => i + 1 },
      { head: "HN", width: 11, get: r => r.hn },
      { head: "ชื่อ-นามสกุล", width: 28, get: r => fullName(r) },
      {
        head: "เลขบัตรประชาชน",
        width: 20,
        get: r => (r.cid ? maskCid(r.cid) : "")
      },
      { head: "เพศ", width: 7, get: r => sexText(r.sex) },
      { head: "อายุ (ปี)", width: 9, get: r => ageAt(r.birthday) ?? "" },
      { head: "VN", width: 14, get: r => r.vn ?? "" },
      {
        head: "เลขใบสั่งตรวจ",
        width: 22,
        get: r => orderRanges(r).join(", ") || ""
      },
      { head: "วันที่สั่งตรวจ", width: 14, get: r => xDate(r.order_date) },
      ...labItems.map((item): Col => ({
        head: item.short,
        width: item.code === 897 ? 18 : 12,
        get: r => {
          const lab = latestOf(r, item.code);
          return lab ? resultText(lab) : "";
        }
      })),
      { head: "จำนวนผล", width: 9, get: r => r.lab_count },
      {
        head: "มีผล Positive",
        width: 12,
        get: r => (r.has_positive ? "ใช่" : "")
      },
      {
        head: "FIB-A",
        width: 8,
        get: r => xScore(r.latest_lab_result?.fib_a)
      },
      { head: "APRI", width: 8, get: r => xScore(r.latest_lab_result?.apri) },
      ...(hideVl
        ? []
        : [
            {
              head: "HCV VL (หลักฐาน)",
              width: 20,
              get: (r: LabVisitRow) =>
                r.viral_load
                  ? `${r.viral_load.has_result ? "ตรวจแล้ว" : "สั่งแล้ว รอผล"} · ใบสั่ง ${r.viral_load.lab_order_number}`
                  : ""
            } as Col
          ]),
      {
        head: "สถานะการตรวจ",
        width: 22,
        get: r =>
          workupComplete(r)
            ? "ตรวจครบแล้ว"
            : r.refer_ready && !hideExtra
              ? "ตรวจ ALT AST PLT ครบแล้ว"
              : ""
      },
      {
        head: "Anti-HCV รักษาหาย",
        width: 30,
        get: r => (r.anti_hcv_cured ? curedText(r) : "")
      },
      {
        head: "ตามผลคัดกรอง",
        width: 36,
        get: r => {
          const sc = roundScreeningOf(r);
          return sc ? `${xDate(sc.date)} · ${roundScreeningText(r)}` : "";
        }
      }
    ];

    const wb = XLSX.utils.book_new();
    const listSheet = XLSX.utils.aoa_to_sheet([
      ...header,
      cols.map(c => c.head),
      ...list.map((r, i) => cols.map(c => c.get(r, i)))
    ]);
    listSheet["!cols"] = cols.map(c => ({ wch: c.width }));
    // ปุ่มกรองบนแถวหัวคอลัมน์ (เปิดใน Excel แล้วกรอง / เรียงได้ทันที)
    listSheet["!autofilter"] = {
      ref: XLSX.utils.encode_range({
        s: { r: header.length, c: 0 },
        e: { r: header.length + list.length, c: cols.length - 1 }
      })
    };
    XLSX.utils.book_append_sheet(wb, listSheet, "รายการตรวจ");

    // ชีต 2: สรุป (ตัวเลขเดียวกับการ์ด / KPI บนหน้า)
    const sumRows: (string | number)[][] = [
      ["รายการ", "จำนวน", "หน่วย", "%"],
      ...summaryCards.value.map(c => [c.label, c.value, c.unit, c.share ?? ""]),
      ...kpis.value.map(k => [k.label, k.note.trim(), "", k.rate ?? ""])
    ];
    const summarySheet = XLSX.utils.aoa_to_sheet([...header, ...sumRows]);
    summarySheet["!cols"] = [{ wch: 34 }, { wch: 40 }, { wch: 10 }, { wch: 8 }];
    XLSX.utils.book_append_sheet(wb, summarySheet, "สรุป");

    const fy =
      financialYear.value === ALL_FY
        ? "ทุกปีงบ"
        : `ปีงบ${toBuddhistYear(financialYear.value)}` +
          (selectedMonth.value === ALL_MONTH
            ? ""
            : `_${TH_MONTHS[monthOfKey(selectedMonth.value) - 1]!.replace(/\./g, "")}`);
    const res = resultFilter.value ? `_${currentResult.value.label}` : "";
    XLSX.writeFile(
      wb,
      `ผลตรวจแล็บ_${fy}${res}_${todayYmd()}.xlsx`.replace(/[\\/:*?"<>|]/g, "-")
    );
    notify("positive", `Export ${formatCount(list.length)} ใบสั่ง เรียบร้อย`);
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    console.error("Export Excel ไม่สำเร็จ", err);
    notify("negative", errorMessage(err, "Export Excel ไม่สำเร็จ"));
  } finally {
    if (exportController === current) {
      exporting.value = false;
      exportController = null;
    }
  }
}

onBeforeUnmount(() => exportController?.abort());

/* =====================================================================
 * Dialog หลักฐานการตรวจ HCV viral load (เปิดจากลิงก์ในแถว / การ์ด / dialog ผลแล็บ)
 * ===================================================================== */

const vlOpen = ref(false);
const vlViewing = ref<LabVisitRow | null>(null);

function openViralLoad(row: LabVisitRow): void {
  if (!row.viral_load) return;
  vlViewing.value = row;
  vlOpen.value = true;
}

/* =====================================================================
 * Dialog ผลแล็บใน VN
 * ===================================================================== */

const viewOpen = ref(false);
const viewing = ref<LabVisitRow | null>(null);

function openView(row: LabVisitRow): void {
  viewing.value = row;
  viewOpen.value = true;
}

/** ผลล่าสุดทุกรายการใน VN ที่เปิดดู */
const viewingLabs = computed(() =>
  viewing.value ? labsOf(viewing.value) : []
);

/** ผลใน VN จัดกลุ่มตามใบสั่ง (เรียงเลขใบสั่งน้อย → มาก) */
const viewingOrders = computed(() => {
  const groups = new Map<
    number,
    {
      number: number;
      orderDate: string | null;
      orderTime: string | null;
      reportDate: string | null;
      reportTime: string | null;
      labs: LabResultItem[];
    }
  >();
  for (const lab of viewingLabs.value) {
    let g = groups.get(lab.lab_order_number);
    if (!g) {
      g = {
        number: lab.lab_order_number,
        orderDate: lab.order_date,
        orderTime: lab.order_time,
        reportDate: lab.report_date,
        reportTime: lab.report_time,
        labs: []
      };
      groups.set(lab.lab_order_number, g);
    }
    g.labs.push(lab);
  }
  return Array.from(groups.values()).sort((a, b) => a.number - b.number);
});

const viewBoxes = computed(() => {
  const row = viewing.value;
  if (!row) return [];
  return LAB_ITEMS.map(item => {
    const lab = latestOf(row, item.code);
    if (lab) {
      return {
        code: item.code,
        label: item.label,
        value: resultText(lab),
        note: `ใบสั่ง ${lab.lab_order_number} · ${formatDate(lab.order_date)}`,
        tone: labTone(lab)
      };
    }
    // ไม่มีในใบสั่งนี้ → แสดง "—" เสมอ (ไม่ขึ้น "ตรวจแล้ว" แทนผล)
    // บรรทัดล่างบอกสถานะของผู้ป่วยในรอบนี้ (workup):
    //   ไม่ต้องตรวจ (เช่น ผลคัดกรองลบ → ALT / AST / PLT ไม่ต้องตรวจ) — ถึงมีผลจากใบสั่งอื่นก็ไม่นับ
    //   ต้องตรวจ + ตรวจแล้วในรอบนี้ → บอกว่าตรวจในใบสั่งอื่นวันไหน
    const w = row.workup?.items.find(i => WORKUP_CODE[i.key] === item.code);
    const note = !w
      ? "ไม่ได้ตรวจ"
      : !w.required
        ? "ไม่ต้องตรวจ"
        : doneInRound(row, w)
          ? `ตรวจในใบสั่งอื่น · ${formatDate(w.last_date)}`
          : "ยังไม่ได้ตรวจ";
    return {
      code: item.code,
      label: item.label,
      value: "—",
      note,
      tone: "outline" as Tone
    };
  });
});
</script>

<!-- ฟอนต์: Anuphan (หัวข้อ/ตัวเลข) + IBM Plex Sans Thai Looped (เนื้อหา) — ชุดเดียวกับ Dashboard
     ถ้าเครื่องใช้งานออกอินเทอร์เน็ตไม่ได้ ใช้ @fontsource/anuphan + @fontsource/ibm-plex-sans-thai-looped แทน -->
<style>
@import url("https://fonts.googleapis.com/css2?family=Anuphan:wght@500;600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600;700&display=swap");
</style>

<!--
  สไตล์ไม่ใช้ scoped เพราะ q-dialog ถูก teleport ไปที่ body และต้องแต่ง element ภายในของ q-table
  ทุกคลาสขึ้นต้นด้วย lo- จึงไม่ชนกับหน้าอื่น · โทนสีเดียวกับ MainLayout / Dashboard (teal)
-->
<style>
.lo-page,
.lo-dialog,
.lo-tooltip {
  --lo-bg: #edf2f0;
  --lo-surface: #fff;
  --lo-surface-alt: #f5f8f7;
  --lo-border: #d8e2de;
  --lo-divider: #e6edea;
  --lo-text: #14261f;
  --lo-text-body: #2f443b;
  --lo-text-strong: #3b4f46;
  --lo-text-subtle: #4f6158;
  --lo-text-muted: #5f7168;
  --lo-text-faint: #8a9a92;
  --lo-danger: #c62828;
  --lo-danger-bg: #fdecec;
  --lo-danger-border: #f6c4c4;
  --lo-success: #15803d;
  --lo-success-bg: #e8f7ee;
  --lo-success-border: #b9e4c9;
  --lo-warning: #b45309;
  --lo-warning-bg: #fff6e5;
  --lo-warning-border: #fcdca4;
  --lo-info: #0369a1;
  --lo-info-bg: #e0f2fe;
  --lo-score: #1e3a8a;
  --lo-score-bg: #eef4ff;
  --lo-score-border: #d6e2fb;
  --lo-neutral: #64748b;
  --lo-neutral-bg: #f1f5f9;
  --lo-accent: #0e7c6b;
  --lo-accent-strong: #0b3b34;
  --lo-accent-soft: #dcefe9;
  --lo-accent-faint: #f0f7f4;
  --lo-accent-border: #a9d6cb;
  --lo-radius: 16px;
  --lo-radius-sm: 10px;
  --lo-shadow-sm:
    0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.05);
  --lo-shadow-md: 0 10px 24px rgba(15, 23, 42, 0.08);
  --lo-font:
    "IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai",
    "Sarabun", system-ui, sans-serif;
  --lo-display:
    "Anuphan", "IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif;
  --lo-lobule: #0b3b34;
  --lo-lobule-2: #0f4b42;
  --lo-jade-light: #5fd3bd;
  --lo-ochre-glow: #f2c14e;
  --lo-mono: var(--lo-font);

  font-family: var(--lo-font);
  color: var(--lo-text-body);
}

/* ปุ่ม / สปินเนอร์ color="primary" ใช้สีหลักของหน้า */
.lo-page .text-primary,
.lo-dialog .text-primary {
  color: var(--lo-accent) !important;
}

.lo-btn-primary {
  border-radius: 10px;
  background: var(--lo-accent, #0f766e) !important;
  color: #fff !important;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(15, 118, 110, 0.3);
}

.lo-tooltip {
  font-size: 0.76rem;
  line-height: 1.5;
  color: #fff;
}

/* ===================== Layout ===================== */
/* หน้าเป็น container — เนื้อหาปรับตามพื้นที่จริงที่หน้าได้ (หลังหักเมนูข้าง) */
.lo-page {
  min-height: 100%;
  background: var(--lo-bg);
  container: lo-page / inline-size;
}

.lo-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px 24px 48px;
}

/* ----- Hero (แบบเดียวกับ Dashboard / รายชื่อผู้ป่วย) ----- */
.lo-hero {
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

.lo-hero::before,
.lo-hero::after {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  content: "";
  pointer-events: none;
}

.lo-hero::before {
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

.lo-hero::after {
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

.lo-hero__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.lo-hero__text {
  min-width: 0;
}

.lo-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #99f6e4;
}

.lo-hero__eyebrow .q-icon {
  color: #fda4af;
}

.lo-hero__title {
  margin: 0;
  font-size: clamp(1.2rem, 1rem + 1vw, 1.65rem);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: normal;
}

.lo-hero__sub {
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

.lo-hero__range {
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

.lo-hero__kpis {
  display: grid;
  flex: none;
  grid-template-columns: repeat(2, 200px);
  gap: 10px;
}

.lo-kpi {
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

.lo-kpi__label {
  overflow: hidden;
  font-size: 0.74rem;
  font-weight: 600;
  color: #ccfbf1;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.lo-kpi__value {
  font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2rem);
  font-weight: 800;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.lo-kpi__value small {
  margin-left: 2px;
  font-size: 0.55em;
  font-weight: 700;
  opacity: 0.85;
}

.lo-kpi__note {
  overflow: hidden;
  font-size: 0.7rem;
  color: #a7f3d0;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ตัวกรองในแผงขาวโปร่งของ hero: [ปีงบ][ผลตรวจ][HCV Viral Load][↻] */
.lo-hero-filter {
  display: grid;
  grid-template-areas: "fy month result hep vl extra refresh";
  grid-template-columns:
    minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)
    minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.12);
}

/* ไม่ได้เลือกผล Positive → ซ่อน HCV VL / ALT / AST / PLT: [ปีงบ][ผลตรวจ][รายการตรวจ][↻] */
.lo-hero-filter.lo-hero-filter--compact {
  grid-template-areas: "fy month result hep refresh";
  grid-template-columns:
    minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)
    auto;
}

.lo-hero-filter__month {
  grid-area: month;
  min-width: 0;
}

/* หัวกลุ่มปีงบในรายการเดือน (popup อยู่นอก q-page แต่ style นี้ไม่ scoped จึงใช้ได้) */
.lo-month-group {
  padding: 8px 16px 4px;
  font-weight: 700;
  font-size: 0.78rem;
  color: var(--lo-accent, #0d9488);
  background: rgba(13, 148, 136, 0.06);
}

.lo-month-group__range {
  margin-left: 6px;
  font-weight: 500;
  color: #6b7a99;
}

.lo-hero-filter__hep {
  grid-area: hep;
  min-width: 0;
}

.lo-text-accent {
  color: var(--lo-accent);
}

.lo-hero-filter__fy {
  grid-area: fy;
  min-width: 0;
}

.lo-hero-filter__result {
  grid-area: result;
  min-width: 0;
}

.lo-hero-filter__vl {
  grid-area: vl;
  min-width: 0;
}

.lo-hero-filter__extra {
  grid-area: extra;
  min-width: 0;
}

.lo-hero-filter .q-field--outlined .q-field__control {
  border-radius: 10px;
}

.lo-hero-filter .q-field--outlined .q-field__control::before {
  border-color: transparent;
}

.lo-hero-filter__fy .q-field__native,
.lo-hero-filter__fy .q-field__input {
  min-width: 0;
  font-weight: 600;
  text-overflow: ellipsis;
}

/* ปุ่มวงกลมพื้นโปร่ง ให้เห็นชัดบนพื้น hero */
.lo-hero-filter__refresh {
  grid-area: refresh;
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

.lo-hero-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.26);
}

/* ระหว่างโหลดใหม่ (มีข้อมูลเก่าอยู่แล้ว): จางลงแทนการแสดง skeleton ซ้ำ */
.is-refreshing {
  opacity: 0.55;
  transition: opacity 0.2s ease;
}

/* ----- การ์ดสรุป 5 ใบ (กดได้): ผู้ป่วย · ALT / AST / PLT · HBs-Ag อย่างเดียว · Anti-HCV อย่างเดียว · ทั้ง 2 ----- */
.lo-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  grid-auto-flow: column;
  gap: 12px;
}

.lo-stat {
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
  background: var(--lo-surface);
  border: 1px solid var(--lo-border);
  border-radius: var(--lo-radius);
  box-shadow: var(--lo-shadow-sm);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

/* เส้นสีด้านซ้าย + แสงจาง ๆ มุมขวาบน */
.lo-stat::before {
  position: absolute;
  inset: 14px auto 14px 0;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--tone);
  content: "";
}

.lo-stat::after {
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
  .lo-stat:hover {
    transform: translateY(-2px);
    box-shadow: var(--lo-shadow-md);
  }
}

.lo-stat--info {
  --tone: #0284c7;
  --tone-bg: #e0f2fe;
  --tone-strong: #075985;
}

.lo-stat--rose {
  --tone: #e11d48;
  --tone-bg: #ffe4e9;
  --tone-strong: #9f1239;
}

.lo-stat__head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  min-height: 2.6em;
}

.lo-stat__label {
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--lo-text-strong);
  overflow-wrap: anywhere;
}

.lo-stat__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--tone-bg);
  color: var(--tone);
}

.lo-stat__value {
  position: relative;
  z-index: 1;
  font-size: clamp(1.6rem, 1.2rem + 1.6vw, 2.25rem);
  font-weight: 800;
  line-height: 1.1;
  color: var(--tone-strong);
  font-variant-numeric: tabular-nums;
}

.lo-stat__unit {
  position: relative;
  z-index: 1;
  overflow: hidden;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--lo-text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.lo-stat__unit b {
  color: var(--tone);
}

.lo-stat__meter {
  height: 5px;
  margin-top: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--lo-divider);
}

.lo-stat__meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--tone);
  transition: width 0.8s ease;
}

/* ----- ผู้ป่วยแยกตามรายการที่ตรวจ (ใช้การ์ด lo-stat) ----- */
.lo-stat--amber {
  --tone: #d97706;
  --tone-bg: #fff4e0;
  --tone-strong: #92400e;
}

.lo-stat--violet {
  --tone: #7c3aed;
  --tone-bg: #f1eafe;
  --tone-strong: #5b21b6;
}

/* ----- Card รายการ ----- */
.lo-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 18px 20px;
  background: var(--lo-surface);
  border: 1px solid var(--lo-border);
  border-radius: var(--lo-radius);
  box-shadow: var(--lo-shadow-sm);
}

.lo-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.lo-card__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: #0b3d3a;
}

.lo-card__title-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--lo-accent-faint);
  color: var(--lo-accent);
}

.lo-card__count {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--lo-accent-faint);
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--lo-accent);
}

/* ค้นหาอยู่ขวาของหัวการ์ด (หน้าแคบขึ้นบรรทัดใหม่เต็มแถว) */
.lo-card__search {
  flex: 0 1 440px;
  min-width: 0;
  margin-left: auto;
}

/* ปุ่ม Export ข้างช่องค้นหา */
.lo-card__export {
  flex: none;
  min-height: 40px;
}

.lo-card__search.q-field--outlined.lo-card__search.q-field--outlined
  .q-field__control {
  border-radius: 10px;
}

.lo-fy__value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  white-space: nowrap;
}

.lo-fy__badge {
  padding: 1px 7px;
  border-radius: 999px;
  background: #effaf8;
  color: #0f766e;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.5;
}

/* ปีงบ (พิมพ์ค้นหาได้): ข้อความในช่องหนาเท่าค่าที่เลือกของตัวกรองอื่น */
.lo-dot-avatar {
  min-width: 24px !important;
}

.lo-dot {
  display: inline-block;
  flex: 0 0 auto;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #cbd5e1;
}

.lo-dot--all {
  background: var(--lo-accent);
}

.lo-dot--positive {
  background: #c62828;
}

.lo-dot--negative {
  background: #15803d;
}

.lo-dot--other {
  background: #d97706;
}

.lo-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-top: -4px;
  font-size: 0.72rem;
  color: var(--lo-text-muted);
}

.lo-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.lo-legend .lo-dot {
  width: 8px;
  height: 8px;
}

/* ----- Table ----- */
.lo-table.q-table__card {
  border: 1px solid var(--lo-divider);
  border-radius: 12px;
  overflow: hidden;
}

.lo-table thead tr {
  background: var(--lo-surface-alt);
}

.lo-table thead th {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--lo-text-subtle);
  white-space: nowrap;
  border-bottom: 1px solid var(--lo-border);
}

.lo-table tbody td {
  height: 64px;
  font-size: 0.84rem;
  color: var(--lo-text-body);
  border-color: var(--lo-divider);
  vertical-align: middle;
}

.lo-table tbody tr:nth-child(even) {
  background: #fcfdfd;
}

.lo-table .q-table__bottom {
  border-top: 1px solid var(--lo-divider);
  font-size: 0.78rem;
  color: var(--lo-text-subtle);
}

.lo-table.q-table--grid {
  border: 0;
}

/* การ์ด: กริดปรับจำนวนคอลัมน์ตามความกว้าง (มือถือ 1 / แท็บเล็ต 2) */
.lo-table.q-table--grid .q-table__grid-content {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: 12px;
}

.lo-mcard-cell {
  min-width: 0;
}

.lo-table.q-table--grid .q-table__bottom {
  border-top: 0;
  padding: 8px 0 0;
}

.lo-row {
  cursor: pointer;
  transition: background 0.12s;
}

.lo-row td:first-child {
  box-shadow: inset 3px 0 0 transparent;
  transition: box-shadow 0.12s;
}

.lo-row:hover,
.lo-table tbody tr.lo-row:nth-child(even):hover {
  background: var(--lo-accent-faint);
}

.lo-row:hover td:first-child {
  box-shadow: inset 3px 0 0 var(--lo-accent);
}

.lo-row--alert td:first-child,
.lo-row--alert:hover td:first-child {
  box-shadow: inset 3px 0 0 var(--lo-danger);
}

.lo-row:focus-visible {
  outline: 2px solid var(--lo-accent);
  outline-offset: -2px;
}

.lo-row__chevron {
  color: #cbd5e1;
  transition:
    color 0.12s,
    transform 0.12s;
}

.lo-row:hover .lo-row__chevron {
  color: var(--lo-accent);
  transform: translateX(2px);
}

.lo-td-no {
  width: 44px;
  color: var(--lo-text-faint);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.lo-td-actions {
  width: 40px;
  white-space: nowrap;
}

/* ผู้ป่วย + อวาตาร์ */
.lo-patient {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.lo-avatar {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--lo-neutral-bg);
  color: var(--lo-text-subtle);
  font-size: 0.95rem;
  font-weight: 700;
}

.lo-avatar--1 {
  background: #e0f2fe;
  color: #0369a1;
}

.lo-avatar--2 {
  background: #fce7f3;
  color: #be185d;
}

.lo-avatar--lg {
  width: 44px;
  height: 44px;
  font-size: 1.1rem;
}

/* เลขใบสั่งตรวจ */
.lo-order {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border: 1px solid var(--lo-accent-border);
  border-radius: 8px;
  background: var(--lo-accent-faint);
  color: var(--lo-accent-strong);
  font-family: var(--lo-mono);
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.lo-order .q-icon {
  color: var(--lo-accent);
}

/* หลายช่วงในช่องเดียว: ตัดบรรทัดได้ */
.lo-orders-inline {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.lo-order--sm {
  padding: 2px 7px;
  font-size: 0.72rem;
}

.lo-count {
  display: inline-block;
  min-width: 28px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--lo-accent-faint);
  color: var(--lo-accent);
  font-size: 0.74rem;
  font-weight: 700;
  text-align: center;
}

/* FIB-A / APRI */
.lo-scores {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}

.lo-score-chip {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--lo-score-bg);
  color: #3b5b9a;
  font-size: 0.72rem;
  font-weight: 600;
  white-space: nowrap;
}

.lo-score-chip b {
  color: var(--lo-score);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}

/* ----- Empty ----- */
.lo-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 48px 16px;
  text-align: center;
}

.lo-empty__icon {
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--lo-accent-faint);
  color: var(--lo-accent);
}

.lo-empty__title {
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--lo-text-strong);
}

.lo-empty__hint {
  font-size: 0.78rem;
  color: var(--lo-text-muted);
}

/* ----- Mobile card ----- */
.lo-mcard {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  padding: 14px;
  background: var(--lo-surface);
  border: 1px solid var(--lo-border);
  border-radius: var(--lo-radius);
  box-shadow: var(--lo-shadow-sm);
  cursor: pointer;
  transition:
    transform 0.15s,
    box-shadow 0.15s;
}

.lo-mcard::before {
  content: "";
  position: absolute;
  inset: 14px auto 14px 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--lo-accent);
}

.lo-mcard--alert::before {
  background: var(--lo-danger);
}

.lo-mcard:active {
  transform: scale(0.995);
  box-shadow: var(--lo-shadow-md);
}

@media (hover: hover) {
  .lo-mcard:hover {
    border-color: var(--lo-accent-border);
    box-shadow: var(--lo-shadow-md);
  }
}

.lo-mcard:focus-visible {
  outline: 2px solid var(--lo-accent);
  outline-offset: 2px;
}

.lo-mcard__no {
  position: absolute;
  top: 12px;
  right: 14px;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--lo-text-faint);
}

.lo-mcard__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-right: 36px;
}

.lo-mcard__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--lo-divider);
  font-size: 0.74rem;
  color: var(--lo-text-subtle);
}

.lo-mcard__meta > span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.lo-mcard__meta .q-icon {
  color: var(--lo-text-faint);
}

.lo-mcard__labs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  margin-top: 10px;
  overflow: hidden;
  background: var(--lo-divider);
  border: 1px solid var(--lo-divider);
  border-radius: var(--lo-radius-sm);
}

.lo-mcard__lab {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  min-width: 0;
  padding: 8px;
  background: var(--lo-surface-alt);
  font-size: 0.7rem;
}

.lo-mcard__lab .lo-chip,
.lo-mcard__lab .lo-muted {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.7rem;
}

.lo-mcard__lab-name {
  font-size: 0.66rem;
  font-weight: 700;
  color: var(--lo-text-subtle);
}

/* ===================== Primitives/* ===================== Primitives ===================== */
.lo-mono {
  font-family: var(--lo-mono);
  font-size: 0.8rem;
}

.lo-muted {
  color: var(--lo-text-faint);
}

.lo-num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.lo-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

/* ลิงก์หลักฐาน HCV viral load (กดแล้วเปิด dialog) */
.lo-vl-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  margin-top: 3px;
  padding: 1px 8px;
  border: 1px solid;
  border-radius: 999px;
  font: inherit;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
  cursor: pointer;
}

/* ป้ายตรวจ ALT / AST / PLT ครบแล้ว */
.lo-refer {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  width: fit-content;
  margin-top: 3px;
  padding: 1px 8px;
  border: 1px solid #c7d2fe;
  border-radius: 999px;
  background: #eef2ff;
  color: #4338ca;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
}

/* ผลคัดกรองของรอบที่ตรวจตาม (แถว ALT / AST / PLT) */
.lo-round {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 100%;
  font-size: 0.7rem;
  color: var(--lo-text-muted);
  white-space: normal;
}

/* รายการที่ตรวจแล้ว (ใต้ป้าย "ตรวจครบแล้ว") */
.lo-workup {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 3px;
}

.lo-workup__item {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--lo-success-bg);
  color: var(--lo-success);
  font-size: 0.66rem;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
}

.lo-vl-link--done {
  border-color: #b9e4c9;
  background: #e8f7ee;
  color: #15803d;
}

.lo-vl-link--wait {
  border-color: #fcdca4;
  background: #fff6e5;
  color: #b45309;
}

.lo-vl-link:hover {
  text-decoration: underline;
}

.lo-vl-link:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}

.lo-vl-link__ext {
  opacity: 0.7;
}

.q-dialog__inner--minimized > .lo-vle {
  max-width: 520px;
}

.lo-vle__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: #ccfbf1;
  color: #0f766e;
}

.lo-vle__result {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px;
  border: 1px solid;
  border-radius: 14px;
}

.lo-vle__result--done {
  border-color: #b9e4c9;
  background: #f5fbf7;
  color: #15803d;
}

.lo-vle__result--wait {
  border-color: #fcdca4;
  background: #fffaf0;
  color: #b45309;
}

.lo-vle__value {
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
  word-break: break-word;
}

.lo-vle__status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.76rem;
  font-weight: 600;
}

.lo-name {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 700;
  color: var(--lo-text);
}

.lo-sub {
  font-size: 0.74rem;
  color: var(--lo-text-muted);
}

.lo-label {
  font-size: 0.72rem;
  color: var(--lo-text-muted);
}

.lo-value {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--lo-text);
  word-break: break-word;
}

.lo-text-danger {
  color: var(--lo-danger);
}

.lo-text-ok {
  color: var(--lo-success);
}

.lo-text-wait {
  color: var(--lo-text-subtle);
}

.lo-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 7px;
  background: var(--lo-neutral-bg);
  color: var(--lo-neutral);
  font-size: 0.76rem;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
}

.lo-chip--success {
  background: var(--lo-success-bg);
  color: var(--lo-success);
}

.lo-chip--warning {
  background: var(--lo-warning-bg);
  color: var(--lo-warning);
}

.lo-chip--danger {
  background: var(--lo-danger-bg);
  color: var(--lo-danger);
}

.lo-chip--neutral {
  color: var(--lo-text-body);
}

.lo-chip--outline {
  background: transparent;
  color: var(--lo-text-faint);
  border: 1px dashed #d3d9e1;
  font-weight: 500;
}

.lo-sex {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.6;
}

.lo-sex--1 {
  background: var(--lo-info-bg);
  color: var(--lo-info);
}

.lo-sex--2 {
  background: #fce7f3;
  color: #be185d;
}

/* ===================== Dialog ===================== */
.q-dialog__inner--minimized > .lo-dialog {
  max-width: 780px;
}

.lo-dialog {
  display: flex;
  flex-direction: column;
  width: 100%;
  border-radius: 18px !important;
}

.lo-dialog__header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--lo-divider);
  background: linear-gradient(
    120deg,
    var(--lo-accent-faint),
    var(--lo-surface) 70%
  );
}

.lo-dialog__heading {
  flex: 1 1 auto;
  min-width: 0;
}

.lo-dialog__title {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--lo-text);
}

.lo-dialog__sub {
  margin-top: 2px;
  font-size: 0.78rem;
  color: var(--lo-text-muted);
}

.lo-dialog__orders {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 8px;
}

.lo-dialog__body {
  display: grid;
  flex: 1 1 auto;
  grid-auto-rows: max-content;
  gap: 14px;
  max-height: 72vh;
  padding: 18px 20px;
  overflow-y: auto;
}

.lo-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 12px 16px;
  border-top: 1px solid var(--lo-divider);
  background: var(--lo-surface-alt);
}

.lo-section {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0 0;
  font-size: 0.84rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--lo-text);
}

.lo-section > .q-icon:first-child {
  color: var(--lo-accent);
}

.lo-section::after {
  content: "";
  flex: 1 1 auto;
  height: 1px;
  background: var(--lo-divider);
}

.lo-section:first-child {
  margin-top: 0;
}

.lo-section__note {
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--lo-text-muted);
}

.lo-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 20px;
}

.lo-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 4px 0;
}

.lo-field--full {
  grid-column: 1 / -1;
}

/* กล่องผล */
.lo-boxes {
  display: grid;
  gap: 10px;
}

.lo-boxes--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.lo-box {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--lo-border);
  border-radius: 12px;
  background: var(--lo-surface-alt);
}

.lo-box__value {
  font-size: 1.08rem;
  font-weight: 800;
  color: var(--lo-text);
  font-variant-numeric: tabular-nums;
  word-break: break-word;
}

.lo-box--success {
  background: var(--lo-success-bg);
  border-color: var(--lo-success-border);
}

.lo-box--success .lo-box__value {
  color: var(--lo-success);
}

.lo-box--warning {
  background: var(--lo-warning-bg);
  border-color: var(--lo-warning-border);
}

.lo-box--warning .lo-box__value {
  color: var(--lo-warning);
}

.lo-box--danger {
  background: var(--lo-danger-bg);
  border-color: var(--lo-danger-border);
}

.lo-box--danger .lo-box__value {
  color: var(--lo-danger);
}

.lo-box--outline {
  border-style: dashed;
}

.lo-box--outline .lo-box__value {
  color: var(--lo-text-faint);
}

.lo-box--score {
  background: #f5f8ff;
  border-color: var(--lo-score-border);
}

.lo-box--score .lo-box__value {
  color: var(--lo-score);
}

.lo-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px dashed #cbd5e1;
  border-radius: var(--lo-radius-sm);
  background: var(--lo-surface-alt);
  font-size: 0.78rem;
  color: var(--lo-text-subtle);
}

.lo-notice--refer {
  flex-wrap: wrap;
  border-style: solid;
  border-color: #c7d2fe;
  background: #eef2ff;
  color: #3730a3;
}

.lo-notice--vl {
  flex-wrap: wrap;
  border-style: solid;
  border-color: #b9e4c9;
  background: #f5fbf7;
  color: #166534;
}

.lo-notice--cured {
  border-style: solid;
  border-color: #99f6e4;
  background: #f0fdfa;
  color: #0f766e;
}

/* ป้าย Anti-HCV รักษาหายแล้ว */
.lo-cured {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  width: fit-content;
  margin-top: 3px;
  padding: 1px 8px;
  border: 1px solid #99f6e4;
  border-radius: 999px;
  background: #f0fdfa;
  color: #0f766e;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
}

/* ผลตรวจใน VN แยกตามใบสั่ง */
.lo-orders {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lo-order-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--lo-border);
  border-radius: 14px;
  background: var(--lo-surface);
}

.lo-order-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}

.lo-history {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.lo-history__item {
  padding: 10px 12px;
  border: 1px solid var(--lo-divider);
  border-left: 3px solid #cbd5e1;
  border-radius: var(--lo-radius-sm);
  background: var(--lo-surface-alt);
}

.lo-history__item--danger {
  border-left-color: var(--lo-danger);
}

.lo-history__item--success {
  border-left-color: var(--lo-success);
}

.lo-history__item--warning {
  border-left-color: #d97706;
}

.lo-history__main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.lo-history__right {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 2px;
}

.lo-history__remark {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 6px;
  font-size: 0.76rem;
  color: var(--lo-text-strong);
}

/* ===================== การ์ดสรุปกดได้ → กรองรายการ ===================== */
.lo-stats .lo-stat {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

.lo-stats .lo-stat:focus-visible {
  outline: 2px solid var(--tone);
  outline-offset: 2px;
}

.lo-stats .lo-stat:active {
  transform: scale(0.98);
}

/* การ์ดสรุป: ข้อความใต้ตัวเลขแสดงเต็ม (ขึ้นบรรทัดใหม่ได้ ไม่ตัดเป็น …) */
.lo-stats .lo-stat__unit {
  overflow: visible;
  line-height: 1.45;
  white-space: normal;
  text-overflow: clip;
}

/* แถบ % + "กดเพื่อดูรายการ" ชิดล่าง — การ์ดในแถวเดียวกันตรงกัน */
.lo-stats .lo-stat__meter {
  margin-top: auto;
}

.lo-stats .lo-stat__unit + .lo-stat__cta {
  margin-top: auto;
}

.lo-stat__cta {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--lo-text-faint);
  transition: color 0.15s ease;
}

@media (hover: hover) {
  .lo-stats .lo-stat:hover {
    border-color: color-mix(in srgb, var(--tone) 35%, var(--lo-border));
  }

  .lo-stats .lo-stat:hover .lo-stat__cta {
    color: var(--tone);
  }
}

/* การ์ดที่เลือก */
.lo-stat--active {
  border-color: var(--tone);
  background: linear-gradient(
    160deg,
    var(--lo-surface) 45%,
    color-mix(in srgb, var(--tone-bg) 70%, #fff)
  );
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--tone) 18%, transparent),
    var(--lo-shadow-md);
}

.lo-stat--active::before {
  inset: 0 auto 0 0;
  width: 5px;
  border-radius: 0;
}

.lo-stat--active .lo-stat__cta {
  color: var(--tone);
}

.lo-stat--active .lo-stat__icon {
  background: var(--tone);
  color: #fff;
}

/* ระหว่างกรอง: การ์ดอื่นจางลงเล็กน้อย */
.lo-stats--filtering .lo-stat:not(.lo-stat--active) {
  opacity: 0.72;
}

.lo-stats--filtering .lo-stat:not(.lo-stat--active):hover,
.lo-stats--filtering .lo-stat:not(.lo-stat--active):focus-visible {
  opacity: 1;
}

/* แถบบอกกลุ่มที่กำลังแสดง (เหนือตาราง) */
.lo-filterbar {
  --tone: var(--lo-accent);
  --tone-bg: var(--lo-accent-faint);

  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 10px 10px 10px 12px;
  border: 1px solid color-mix(in srgb, var(--tone) 30%, #fff);
  border-left: 4px solid var(--tone);
  border-radius: 12px;
  background: var(--tone-bg);
  animation: lo-filterbar-in 0.2s ease;
}

@keyframes lo-filterbar-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}

.lo-filterbar--rose {
  --tone: #e11d48;
  --tone-bg: #fff1f3;
}

.lo-filterbar--amber {
  --tone: #d97706;
  --tone-bg: #fff8e8;
}

.lo-filterbar--violet {
  --tone: #7c3aed;
  --tone-bg: #f6f1ff;
}

.lo-filterbar__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--tone);
  color: #fff;
}

.lo-filterbar__text {
  display: flex;
  flex: 1 1 220px;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-width: 0;
  font-size: 0.84rem;
  color: var(--lo-text);
}

.lo-filterbar__label {
  font-size: 0.74rem;
  color: var(--lo-text-muted);
}

.lo-filterbar__text b {
  color: var(--tone);
}

.lo-filterbar__count {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--lo-text-strong);
  font-variant-numeric: tabular-nums;
}

.lo-filterbar__clear {
  margin-left: auto;
  border-radius: 8px;
  color: var(--tone);
  font-weight: 700;
}

.lo-empty__btn {
  margin-top: 6px;
  color: var(--lo-accent);
}

@container lo-page (max-width: 599px) {
  .lo-filterbar__clear {
    width: 100%;
    border: 1px solid color-mix(in srgb, var(--tone) 30%, #fff);
    background: #fff;
  }
}

/* ===================== Responsive =====================
   หน้าเพจ: @container lo-page (ความกว้างของหน้าเอง) — ตรงกับ BREAKPOINTS ใน <script>
   dialog : @media (ความกว้างจอ)
   ====================================================== */

/* < 1024: hero ซ้อนกัน · ค้นหาเต็มแถว · การ์ดสรุปยังเป็น 3 ใบในแถวเดียว */
@container lo-page (max-width: 1023px) {
  .lo-container {
    gap: 14px;
    padding: 18px 16px 40px;
  }

  .lo-hero__top {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .lo-hero__kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* ตัวกรอง 2 แถว: [ปีงบ][ผลตรวจ][รายการตรวจ][↻]
                    [HCV VL.....][ALT/AST/PLT.......] */
  .lo-hero-filter {
    grid-template-areas:
      "fy month result hep   refresh"
      "vl vl    extra  extra extra";
    grid-template-columns:
      minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)
      auto;
  }

  /* ไม่ได้เลือก Positive → แถวเดียว [ปีงบ][ผลตรวจ][รายการตรวจ][↻] */
  .lo-hero-filter.lo-hero-filter--compact {
    grid-template-areas: "fy month result hep refresh";
    grid-template-columns:
      minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)
      auto;
  }

  .lo-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* การ์ดสรุป: [ผู้ป่วย (เต็มแถว)] แล้ว 2×2 · คำอธิบายใต้ตัวเลขขึ้นบรรทัดใหม่ได้ */
  .lo-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-flow: row;
  }

  .lo-stat--k-patients {
    grid-column: 1 / -1;
  }

  .lo-stat__unit {
    white-space: normal;
  }

  /* ค้นหาเต็มแถว ใต้หัวการ์ด */
  .lo-card__search {
    flex: 1 1 200px;
    margin-left: 0;
  }

  .lo-legend {
    margin-top: -6px;
  }
}

/* < 600: แบบมือถือ */
@container lo-page (max-width: 599px) {
  .lo-container {
    gap: 12px;
    padding: 12px 12px 32px;
  }

  .lo-hero {
    gap: 16px;
    padding: 18px 16px 16px;
    border-radius: 18px;
  }

  .lo-hero__eyebrow {
    font-size: 0.66rem;
  }

  .lo-hero__sub {
    font-size: 0.8rem;
  }

  /* ตัวกรอง: [ปีงบ..........][↻]
              [ผลตรวจ...........] */
  .lo-hero-filter {
    grid-template-areas:
      "fy     refresh"
      "month  month"
      "result result"
      "hep    hep"
      "vl     vl"
      "extra  extra";
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px;
  }

  /* ไม่ได้เลือก Positive → [ปีงบ][↻] / [ผลตรวจ] */
  .lo-hero-filter.lo-hero-filter--compact {
    grid-template-areas:
      "fy     refresh"
      "month  month"
      "result result"
      "hep    hep";
    grid-template-columns: minmax(0, 1fr) auto;
  }

  /* การ์ดสรุป 2×2 */
  .lo-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .lo-stat {
    padding: 14px;
  }

  .lo-stat__label {
    font-size: 0.8rem;
  }

  .lo-card {
    padding: 14px;
    border-radius: 14px;
  }

  /* คำอธิบายสีย่อเป็น 2 คอลัมน์ (สีมีความหมาย ไม่ซ่อน) */
  .lo-legend {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px 10px;
    font-size: 0.68rem;
  }

  .lo-table .q-table__bottom {
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 12px;
    min-height: 0;
  }

  /* กัน iOS zoom ตอนโฟกัสช่องกรอก */
  .lo-card__search input,
  .lo-hero-filter input {
    font-size: 16px;
  }
}

/* หน้าแคบมาก (มือถือจอเล็ก หรือเมนูข้างเปิดค้าง) */
@container lo-page (max-width: 380px) {
  /* การ์ดสรุปเรียงลงมาทีละใบ */
  .lo-stats {
    grid-template-columns: minmax(0, 1fr);
  }

  .lo-mcard__labs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .lo-hero-filter__refresh {
    min-width: 44px;
    min-height: 44px;
  }
}

/* dialog บนจอโทรศัพท์ (เต็มจอ) */
@media (max-width: 767px) {
  .lo-grid {
    grid-template-columns: 1fr;
  }

  .lo-boxes--3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .lo-dialog {
    max-width: none;
  }

  .q-dialog__inner--maximized > .lo-dialog {
    border-radius: 0 !important;
  }

  .lo-dialog__body {
    max-height: none;
    padding: 16px;
  }

  .lo-dialog__actions {
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  }
}

@media (prefers-reduced-motion: reduce) {
  .lo-row,
  .lo-row td:first-child,
  .lo-row__chevron,
  .lo-stat,
  .lo-stat__meter span,
  .is-refreshing,
  .lo-mcard {
    transition: none;
  }

  .lo-mcard:active,
  .lo-stats .lo-stat:active {
    transform: none;
  }

  .lo-stat__cta,
  .lo-filterbar {
    transition: none;
    animation: none;
  }
}

/* โหลดไม่สำเร็จ */
.lo-empty__icon--error {
  background: var(--lo-danger-bg);
  color: var(--lo-danger);
}

/* มือถือ: ช่องค้นหาเต็มแถว (เห็นข้อความครบ) · ปุ่ม Excel อยู่บรรทัดล่าง เต็มความกว้าง */
@container lo-page (max-width: 599px) {
  .lo-card__search {
    flex: 1 1 100%;
    margin-left: 0;
  }

  .lo-card__export {
    flex: 1 1 100%;
  }

  /* ข้อความตัวอย่างเล็กลงให้เห็นครบ (ตัวที่พิมพ์ยังเป็น 16px กัน iOS zoom) */
  .lo-card__search input::placeholder {
    font-size: 13px;
  }
}

/* แท็บเล็ต: ช่องค้นหากว้างอย่างน้อย 320px (ไม่ถูกบีบข้างชื่อหัวข้อ) · ปุ่ม Excel อยู่ข้าง ๆ */
@container lo-page (min-width: 600px) and (max-width: 1023px) {
  .lo-card__search {
    flex: 1 1 320px;
  }
}

/* มือถือจอเล็กมาก (≤ 340px) */
@container lo-page (max-width: 340px) {
  .lo-card__search input::placeholder {
    font-size: 11px;
  }
}
/* =====================================================================
   ภาษาออกแบบเดียวกับ Dashboard / หน้าผู้ป่วย — ทับสไตล์ด้านบน ไม่เปลี่ยน layout
   hero เขียวหยกเข้ม + ลาย lobule · หัวข้อ/ตัวเลข Anuphan · การ์ดสงบ
   สีแดงคงไว้เฉพาะสิ่งที่มีความหมายทางคลินิก (แถว / การ์ดที่มีผล Positive)
   ===================================================================== */
.lo-page {
  background: var(--lo-bg);
  -webkit-font-smoothing: antialiased;
}

/* =====================================================================
   ภาษาออกแบบเดียวกับ Dashboard: hero เขียวหยกเข้ม + ลาย lobule,
   หัวข้อ/ตัวเลข Anuphan, การ์ดสงบ (ไม่มีแสงเรือง / แถบสี / ยกตัวตอน hover)
   ===================================================================== */
.lo-hero {
  border-radius: 24px;
  background: linear-gradient(
    180deg,
    var(--lo-lobule) 0%,
    var(--lo-lobule-2) 100%
  );
  box-shadow: none;
}

.lo-hero::before {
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

.lo-hero::after {
  display: none;
}

.lo-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
  margin: 0 0 6px;
}

.lo-brand__mark {
  font-family: var(--lo-display);
  font-size: 1.0625rem;
  font-weight: 700;
  color: #fff;
}

.lo-brand__mark span {
  color: var(--lo-ochre-glow);
}

.lo-brand__tag {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.66);
}

.lo-kpi {
  border-color: rgba(255, 255, 255, 0.12);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.05);
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}

.lo-kpi__label {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.82);
}

.lo-kpi__value {
  font-family: var(--lo-display);
  font-weight: 700;
}

.lo-kpi__value small {
  font-family: var(--lo-font);
  font-weight: 600;
}

.lo-kpi__note {
  overflow: visible;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.66);
  white-space: normal;
}

.lo-kpi__note.is-gap {
  font-weight: 600;
  color: var(--lo-ochre-glow);
}

/* ----- การ์ดตัวเลข: สงบลง สีของกลุ่มอยู่ที่ไอคอนและตัวเลข ----- */
.lo-stat {
  border-radius: 14px;
  box-shadow: none;
  transition:
    border-color 0.2s,
    background 0.2s,
    opacity 0.2s;
}

.lo-stat::before,
.lo-stat::after {
  display: none;
}

@media (hover: hover) {
  .lo-stat:hover {
    transform: none;
    box-shadow: none;
  }
}

.lo-stat__value {
  font-family: var(--lo-display);
  font-weight: 700;
}

.lo-stat__icon {
  border-radius: 10px;
}

/* ----- Hero ----- */
.lo-hero__title {
  font-family: var(--lo-display);
  font-size: clamp(1.4rem, 1.05rem + 1.4vw, 2.1rem);
  font-weight: 700;
  line-height: 1.35;
  color: #fff;
}

/* ตัดบรรทัดเป็นวลี ไม่ให้ตัดกลางคำ */
.lo-hero__title span {
  display: inline-block;
}

.lo-hero__sub {
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.76);
}

.lo-hero__range {
  padding: 0;
  border-radius: 0;
  background: none;
  color: #d3efe8;
  font-size: 0.875rem;
}

/* KPI: ไอคอนมุมขวา + แถบ (ชมพู = ผล Positive · เขียว = บันทึก FIB-A / APRI) */
.lo-kpi {
  --k: var(--lo-jade-light);

  position: relative;
  gap: 3px;
  overflow: hidden;
}

.lo-kpi--positive {
  --k: #fda4af;
}

.lo-kpi__icon {
  position: absolute;
  top: 10px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  color: var(--k);
}

.lo-kpi__label {
  overflow: visible;
  padding-right: 34px;
  white-space: normal;
}

.lo-kpi__bar {
  height: 5px;
  margin: 4px 0 2px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
}

.lo-kpi__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--k);
  transition: width 1s cubic-bezier(0.22, 1, 0.36, 1);
}

.lo-hero-filter {
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 14px;
  background: rgba(0, 20, 17, 0.28);
}

.lo-hero-filter__refresh {
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: transparent;
}

.lo-hero-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.12);
}

.lo-month-group {
  font-size: 0.8125rem;
  color: var(--lo-accent);
  background: var(--lo-accent-faint);
}

/* ----- การ์ดสรุป ----- */
.lo-stat__label {
  font-size: 0.875rem;
}

.lo-stat__unit {
  font-size: 0.8125rem;
  font-weight: 500;
}

.lo-stat__unit b {
  color: var(--tone-strong);
}

.lo-stat__cta {
  font-size: 0.8125rem;
  color: var(--lo-text-muted);
}

/* การ์ดที่เลือก: ขอบสี + พื้นอ่อน */
.lo-stat--active {
  border-color: var(--tone);
  background: color-mix(in srgb, var(--tone-bg) 55%, var(--lo-surface));
  box-shadow: inset 0 0 0 1px var(--tone);
}

.lo-stat--active .lo-stat__icon {
  background: var(--tone);
  color: #fff;
}

.lo-stat--amber {
  --tone: #c8870a;
  --tone-bg: #fbf0d8;
  --tone-strong: #7a5000;
}

.lo-filterbar {
  border-left-width: 1px;
  border-radius: 14px;
}

.lo-filterbar__label,
.lo-filterbar__count {
  font-size: 0.8125rem;
}

/* ----- การ์ดรายการ ----- */
.lo-card {
  border-radius: 18px;
  box-shadow: none;
}

.lo-card__title {
  font-family: var(--lo-display);
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--lo-text);
}

.lo-card__title-icon {
  border-radius: 50%;
  background: var(--lo-accent-soft);
}

.lo-card__count {
  background: var(--lo-accent-soft);
  font-family: var(--lo-font);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--lo-accent-strong);
}

.lo-btn-primary {
  background: var(--lo-lobule) !important;
  box-shadow: none;
}

.lo-fy__badge {
  background: var(--lo-accent-faint);
  color: var(--lo-accent);
  font-size: 0.75rem;
}

.lo-legend {
  font-size: 0.8125rem;
}

/* ----- ตาราง ----- */
.lo-table.q-table__card {
  border-color: var(--lo-border);
  border-radius: 14px;
}

.lo-table thead th {
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: normal;
  color: var(--lo-text-muted);
}

.lo-table tbody td {
  font-size: 0.875rem;
}

.lo-table tbody tr:nth-child(even) {
  background: transparent;
}

.lo-row:hover,
.lo-table tbody tr.lo-row:nth-child(even):hover {
  background: var(--lo-accent-faint);
}

/* แถวที่มีผล Positive: แถบแดงซ้าย (คงไว้) + พื้นแดงจางมาก */
.lo-row--alert,
.lo-table tbody tr.lo-row--alert:nth-child(even) {
  background: #fff8f8;
}

.lo-row__chevron {
  color: var(--lo-text-faint);
}

.lo-td-no {
  color: var(--lo-text-muted);
}

.lo-name {
  font-size: 0.9375rem;
  font-weight: 600;
}

.lo-sub,
.lo-label {
  font-size: 0.8125rem;
}

.lo-mono {
  font-size: inherit;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

.lo-avatar {
  font-family: var(--lo-display);
  font-weight: 600;
}

.lo-avatar--1 {
  background: #e3effa;
  color: #0b5f93;
}

.lo-avatar--2,
.lo-sex--2 {
  background: #f9e6ee;
  color: #a3245a;
}

.lo-sex {
  font-size: 0.75rem;
}

/* เลขใบสั่ง */
.lo-order {
  font-family: var(--lo-display);
  font-size: 0.8125rem;
  font-weight: 600;
}

.lo-order--sm {
  font-size: 0.75rem;
}

.lo-count {
  background: var(--lo-accent-soft);
  font-size: 0.8125rem;
  color: var(--lo-accent-strong);
}

/* ชิปผลตรวจ: สีเดิม (มีความหมาย) ขอบบางเพื่อแยกจากพื้น */
.lo-chip {
  border: 1px solid transparent;
  font-size: 0.8125rem;
}

.lo-chip--success {
  border-color: var(--lo-success-border);
}

.lo-chip--danger {
  border-color: var(--lo-danger-border);
}

.lo-chip--warning {
  border-color: var(--lo-warning-border);
}

.lo-chip--neutral {
  border-color: var(--lo-border);
  background: var(--lo-surface);
  font-family: var(--lo-display);
}

.lo-refer,
.lo-cured,
.lo-vl-link {
  font-size: 0.75rem;
}

.lo-round {
  font-size: 0.75rem;
}

.lo-workup__item {
  font-size: 0.75rem;
}

.lo-empty__icon {
  background: var(--lo-surface-alt);
  box-shadow: inset 0 0 0 1px var(--lo-border);
  color: var(--lo-text-faint);
}

.lo-empty__title {
  font-family: var(--lo-display);
  font-size: 1.0625rem;
  font-weight: 600;
}

.lo-empty__hint {
  font-size: 0.875rem;
}

/* ----- การ์ดราย VN (หน้าแคบ) ----- */
.lo-mcard {
  border-radius: 16px;
  box-shadow: none;
}

/* แถบสีซ้ายเหลือเฉพาะการ์ดที่มีผล Positive */
.lo-mcard::before {
  display: none;
}

.lo-mcard--alert {
  border-color: var(--lo-danger-border);
  background: #fffafa;
}

.lo-mcard--alert::before {
  display: block;
}

@media (hover: hover) {
  .lo-mcard:hover {
    border-color: var(--lo-accent-border);
    background: var(--lo-accent-faint);
    box-shadow: none;
  }
}

.lo-mcard__no {
  font-size: 0.75rem;
  color: var(--lo-text-muted);
}

.lo-mcard__meta {
  font-size: 0.8125rem;
}

.lo-mcard__labs {
  border-color: var(--lo-border);
  background: var(--lo-border);
}

.lo-mcard__lab {
  background: var(--lo-surface);
}

.lo-mcard__lab-name {
  font-size: 0.75rem;
  color: var(--lo-text-muted);
}

.lo-mcard__lab .lo-chip,
.lo-mcard__lab .lo-muted {
  font-size: 0.8125rem;
}

/* ผลตรวจต้องอ่านได้ครบ (เช่น viral load ยาว) → ขึ้นบรรทัดใหม่แทนการตัดเป็น … */
.lo-mcard__lab .lo-chip {
  overflow: visible;
  white-space: normal;
  overflow-wrap: anywhere;
}

/* ----- Dialog: หัวเป็นแถบเขียวหยกแบบเดียวกับ hero ----- */
.lo-dialog {
  overflow: hidden;
}

.lo-dialog__header {
  position: relative;
  isolation: isolate;
  border-bottom: 0;
  background: var(--lo-lobule);
  color: #fff;
}

.lo-dialog__header::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='59' viewBox='0 0 24.25 42'%3E%3Cpath d='M12.12 0 24.25 7v14l-12.13 7L0 21V7zM12.12 28v14' fill='none' stroke='%23ffffff' stroke-opacity='.08' stroke-width='.8'/%3E%3C/svg%3E")
    0 0 / 34px 59px;
  -webkit-mask-image: linear-gradient(105deg, transparent 40%, #000 100%);
  mask-image: linear-gradient(105deg, transparent 40%, #000 100%);
  content: "";
}

.lo-dialog__title {
  font-family: var(--lo-display);
  font-size: 1.25rem;
  font-weight: 700;
  color: #fff;
}

.lo-dialog__sub {
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.72);
}

.lo-vle__icon {
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  color: var(--lo-jade-light);
}

.lo-section {
  font-family: var(--lo-display);
  font-size: 0.9375rem;
  font-weight: 600;
}

.lo-section__note {
  font-family: var(--lo-font);
  font-size: 0.8125rem;
}

.lo-value {
  font-size: 0.9375rem;
}

.lo-box {
  border-radius: 12px;
}

.lo-box__value {
  font-family: var(--lo-display);
  font-weight: 700;
}

.lo-vle__value {
  font-family: var(--lo-display);
  font-weight: 700;
  color: var(--lo-text);
}

.lo-notice {
  border-color: var(--lo-border);
  font-size: 0.875rem;
}

.lo-history__remark {
  font-size: 0.8125rem;
}

/* มือถือ (หน้า < 600) */
@container lo-page (max-width: 599px) {
  .lo-hero__title {
    font-size: 1.45rem;
  }

  .lo-stat__label {
    font-size: 0.875rem;
  }

  .lo-legend {
    font-size: 0.8125rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .lo-kpi__bar span {
    transition: none;
  }
}
</style>

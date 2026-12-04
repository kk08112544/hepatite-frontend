<template>
  <q-page class="db-page">
    <div class="db-container" :aria-busy="busy">
      <!-- ===================== Hero + ตัวกรอง ===================== -->
      <header class="db-hero">
        <div class="db-hero__top">
          <div class="db-hero__text">
            <p class="db-hero__eyebrow">
              <q-icon name="favorite" size="14px" /> HepCare+ · Better Liver
              Better Life
            </p>
            <h1 class="db-hero__title">ภาพรวมการคัดกรองไวรัสตับอักเสบ</h1>
            <p class="db-hero__sub">
              สรุปผลคัดกรอง (นับผู้ป่วยไม่ซ้ำ HN) และการมาตามนัด
              <span class="db-hero__range">
                <q-icon name="event" size="14px" />
                {{ chipText
                }}<template v-if="rangeText"> · {{ rangeText }}</template>
              </span>
            </p>
          </div>

          <!-- ตัวชี้วัดหลัก -->
          <div class="db-hero__kpis">
            <div class="db-kpi">
              <span class="db-kpi__label">อัตราพบเชื้อ</span>
              <span class="db-kpi__value">
                <q-skeleton
                  v-if="loading && !loaded"
                  type="text"
                  width="56px"
                  dark
                />
                <template v-else>{{ positiveRate }}<small>%</small></template>
              </span>
              <span class="db-kpi__note">
                <template v-if="loaded">
                  {{ formatNum(totals.total_all_positive) }} จาก
                  {{ formatNum(totals.total_all_patients_hepatite) }} ราย
                </template>
                <template v-else>&nbsp;</template>
              </span>
            </div>
            <div class="db-kpi">
              <span class="db-kpi__label">มาตามนัด</span>
              <span class="db-kpi__value">
                <q-skeleton
                  v-if="apptLoading && !apptLoaded"
                  type="text"
                  width="56px"
                  dark
                />
                <template v-else
                  >{{ appt.attended_rate }}<small>%</small></template
                >
              </span>
              <span class="db-kpi__note">ของนัดที่ถึงกำหนดแล้ว</span>
            </div>
          </div>
        </div>

        <div class="db-filter">
          <q-select
            v-model="financialYear"
            :options="filteredYearOptions"
            emit-value
            map-options
            use-input
            fill-input
            hide-selected
            input-debounce="0"
            outlined
            dense
            clearable
            bg-color="white"
            label="ปีงบประมาณ"
            placeholder="ค้นหา เช่น 2568"
            class="db-filter__year"
            @filter="filterYear"
          >
            <template #prepend>
              <q-icon name="event" size="18px" class="db-muted" />
            </template>
            <!-- ในช่องแสดงแค่ "พ.ศ. 2569" ส่วนช่วงเดือนแสดงในรายการ -->
            <template #option="{ opt, itemProps }">
              <q-item v-bind="itemProps">
                <q-item-section>
                  <q-item-label class="text-weight-bold">{{
                    opt.label
                  }}</q-item-label>
                  <q-item-label caption>{{ opt.caption }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
            <template #no-option>
              <q-item>
                <q-item-section class="text-grey"
                  >ไม่พบปีงบที่ค้นหา</q-item-section
                >
              </q-item>
            </template>
          </q-select>
          <q-select
            v-model="quarter"
            :options="QUARTER_OPTIONS"
            emit-value
            map-options
            outlined
            dense
            bg-color="white"
            label="ไตรมาส"
            :disable="!financialYear"
            class="db-filter__quarter"
          >
            <template #prepend>
              <q-icon name="date_range" size="18px" class="db-muted" />
            </template>
          </q-select>
          <q-btn
            unelevated
            no-caps
            icon="download"
            label="Export Excel"
            class="db-btn-light db-filter__export"
            :loading="exporting"
            :disable="busy || !loaded"
            @click="exportExcel"
          />
          <q-btn
            flat
            round
            icon="refresh"
            aria-label="โหลดใหม่"
            class="db-filter__refresh"
            :loading="busy"
            @click="fetchDashboard"
          >
            <q-tooltip>โหลดใหม่</q-tooltip>
          </q-btn>
        </div>
      </header>

      <q-banner v-if="errorMessage" dense rounded class="db-error" role="alert">
        <template #avatar><q-icon name="error_outline" /></template>
        {{ errorMessage }}
        <template #action>
          <q-btn
            flat
            dense
            no-caps
            label="ลองใหม่"
            :loading="busy"
            @click="fetchDashboard"
          />
        </template>
      </q-banner>

      <q-banner v-if="exportError" dense rounded class="db-error" role="alert">
        <template #avatar><q-icon name="file_download_off" /></template>
        {{ exportError }}
        <template #action>
          <q-btn flat dense no-caps label="ปิด" @click="exportError = ''" />
        </template>
      </q-banner>

      <!-- ===================== การ์ดผลคัดกรอง ===================== -->
      <div class="db-stats" :class="{ 'is-refreshing': loading && loaded }">
        <div
          v-for="s in statCards"
          :key="s.key"
          class="db-stat"
          :class="[`db-stat--${s.tone}`, `db-stat--k-${s.key}`]"
        >
          <div class="db-stat__head">
            <span class="db-stat__label">{{ s.label }}</span>
            <span class="db-stat__icon" aria-hidden="true"
              ><q-icon :name="s.icon" size="20px"
            /></span>
          </div>
          <q-skeleton
            v-if="loading && !loaded"
            type="text"
            width="72px"
            height="40px"
          />
          <span v-else class="db-stat__value">{{
            shownValue(`s-${s.key}`)
          }}</span>
          <span class="db-stat__unit">
            ราย
            <template v-if="s.share !== undefined && loaded">
              · <b>{{ s.share }}%</b> ของผู้คัดกรอง
            </template>
          </span>
          <span
            v-if="s.share !== undefined"
            class="db-stat__meter"
            aria-hidden="true"
          >
            <span :style="{ width: `${shareMeter(s.share)}%` }" />
          </span>
        </div>
      </div>

      <!-- ===================== กราฟผลคัดกรอง ===================== -->
      <div class="db-charts">
        <section class="db-card" aria-labelledby="db-h-share">
          <h2 id="db-h-share" class="db-card__title">
            <span class="db-card__icon"
              ><q-icon name="donut_large" size="18px"
            /></span>
            สัดส่วนผลคัดกรอง
          </h2>
          <div v-if="totals.total_all_patients_hepatite" class="db-donut">
            <div class="db-donut__chart">
              <apexchart
                type="donut"
                :height="240"
                :options="donutOptions"
                :series="donutSeries"
              />
            </div>
            <ul class="db-legend">
              <li v-for="item in donutLegend" :key="item.label">
                <span class="db-dot" :style="{ background: item.color }" />
                <span class="db-legend__label">{{ item.label }}</span>
                <span class="db-legend__value">
                  {{ item.percent }}%
                  <span class="db-legend__count"
                    >({{ formatNum(item.value) }})</span
                  >
                </span>
                <span class="db-legend__bar" aria-hidden="true">
                  <span
                    :style="{
                      width: `${item.percent}%`,
                      background: item.color
                    }"
                  />
                </span>
              </li>
            </ul>
          </div>
          <div v-else class="db-empty">
            <q-icon
              :name="loading ? 'hourglass_top' : 'inventory_2'"
              size="28px"
            />
            {{ loading ? "กำลังโหลด..." : "ยังไม่มีข้อมูลการคัดกรอง" }}
          </div>
        </section>

        <section class="db-card" aria-labelledby="db-h-pos">
          <h2 id="db-h-pos" class="db-card__title">
            <span class="db-card__icon"
              ><q-icon name="bar_chart" size="18px"
            /></span>
            ผู้ป่วยที่พบเชื้อ แยกตามการตรวจ
          </h2>
          <apexchart
            v-if="totals.total_all_positive"
            :class="{ 'is-refreshing': loading }"
            type="bar"
            :height="isMobile ? 230 : 260"
            :options="barOptions"
            :series="barSeries"
          />
          <div v-else class="db-empty">
            <q-icon
              :name="loading ? 'hourglass_top' : 'verified'"
              size="28px"
            />
            {{
              loading ? "กำลังโหลด..." : "ไม่พบผู้ป่วยที่มีผลบวกในช่วงที่เลือก"
            }}
          </div>
        </section>
      </div>

      <!-- ===================== ผู้ป่วยรายเดือน ===================== -->
      <section class="db-card" aria-labelledby="db-h-monthly">
        <div class="db-card__head">
          <div class="db-card__head-text">
            <h2 id="db-h-monthly" class="db-card__title">
              <span class="db-card__icon"
                ><q-icon name="calendar_month" size="18px"
              /></span>
              ผู้ป่วยรายเดือน
              <template v-if="monthlyFy"> · ปีงบ {{ monthlyFy }}</template>
            </h2>
            <p class="db-card__note">{{ monthlyNote }}</p>
          </div>
          <q-btn-toggle
            v-model="monthlyChartType"
            no-caps
            unelevated
            dense
            toggle-color="teal-8"
            color="white"
            text-color="grey-8"
            class="db-seg"
            :options="[
              {
                value: 'bar',
                icon: 'stacked_bar_chart',
                label: 'แท่ง',
                attrs: { 'aria-label': 'กราฟแท่ง' }
              },
              {
                value: 'line',
                icon: 'show_chart',
                label: 'เส้น',
                attrs: { 'aria-label': 'กราฟเส้น' }
              }
            ]"
          />
        </div>

        <div v-if="hasMonthly" class="db-split">
          <div class="db-split__main">
            <apexchart
              :key="`monthly-${monthlyChartType}-${isMobile}`"
              :type="monthlyChartType"
              :height="monthlyHeight"
              :options="monthlyOptions"
              :series="monthlySeries"
            />
          </div>

          <aside class="db-split__side">
            <div class="db-pie__head">
              <span class="db-pie__title">สัดส่วน</span>
              <q-select
                v-model="monthPick"
                :options="monthPickOptions"
                emit-value
                map-options
                outlined
                dense
                options-dense
                bg-color="white"
                aria-label="เลือกเดือนที่จะดูสัดส่วน"
                class="db-pie__select"
              />
            </div>
            <apexchart
              v-if="pieTotal > 0"
              type="pie"
              :height="isMobile ? 300 : 320"
              :options="pieOptions"
              :series="pieSeries"
            />
            <div v-else class="db-empty db-empty--sm">
              ไม่มีข้อมูลในเดือนนี้
            </div>
            <p class="db-pie__hint">
              <q-icon name="touch_app" size="14px" />
              {{ tapVerb
              }}{{ monthlyChartType === "bar" ? "แท่ง" : "จุด" }}ในกราฟ
              หรือเลือกเดือนด้านบน
            </p>
          </aside>
        </div>
        <div v-else class="db-empty">
          <q-icon
            :name="monthlyLoading ? 'hourglass_top' : 'inventory_2'"
            size="28px"
          />
          {{
            monthlyLoading ? "กำลังโหลด..." : "ยังไม่มีข้อมูลการคัดกรองรายเดือน"
          }}
        </div>
      </section>

      <!-- ===================== ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ ===================== -->
      <div class="db-section">
        <h2 class="db-section__title">
          <span class="db-section__icon db-section__icon--warn"
            ><q-icon name="science" size="20px"
          /></span>
          ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ
        </h2>
        <span class="db-section__note">
          นับเป็น VN ที่ Anti-HCV / HBsAg บวก · ตรวจครบ = มีผลทั้ง 3 รายการใน VN
          เดียวกัน
        </span>
      </div>

      <div
        class="db-appt-stats"
        :class="{ 'is-refreshing': incLoading && incLoaded }"
      >
        <div
          v-for="c in incCards"
          :key="c.key"
          class="db-stat"
          :class="`db-stat--${c.tone}`"
        >
          <div class="db-stat__head">
            <span class="db-stat__label">{{ c.label }}</span>
            <span class="db-stat__icon" aria-hidden="true"
              ><q-icon :name="c.icon" size="20px"
            /></span>
          </div>
          <q-skeleton
            v-if="incLoading && !incLoaded"
            type="text"
            width="72px"
            height="40px"
          />
          <span v-else class="db-stat__value">{{
            shownValue(`i-${c.key}`)
          }}</span>
          <span class="db-stat__unit">
            VN<template v-if="c.patients !== undefined && incLoaded">
              · {{ formatNum(c.patients) }} คน</template
            >
            <template v-if="c.rate !== undefined && incLoaded">
              · <b>{{ c.rate }}%</b></template
            >
          </span>
          <span
            v-if="c.rate !== undefined"
            class="db-stat__meter"
            aria-hidden="true"
          >
            <span :style="{ width: `${clampPct(c.rate)}%` }" />
          </span>
        </div>
      </div>

      <section class="db-card" aria-labelledby="db-h-inc">
        <div class="db-card__head">
          <div class="db-card__head-text">
            <h2 id="db-h-inc" class="db-card__title">
              <span class="db-card__icon db-card__icon--warn"
                ><q-icon name="assignment_late" size="18px"
              /></span>
              รายการที่ต้องติดตามตรวจเพิ่ม
              <span v-if="incLoaded" class="db-count"
                >{{ formatNum(incomplete.visits.length) }} VN</span
              >
            </h2>
            <p class="db-card__note">
              สั่งตรวจแล้วแต่ยังไม่ลงผล ถือว่ายังไม่ได้ตรวจ · {{ tapVerb }} HN
              เพื่อเปิดข้อมูลผู้ป่วย
            </p>
          </div>
          <div
            v-if="incLoaded && incomplete.total_incomplete_vns"
            class="db-missing"
          >
            <span
              v-for="m in missingChips"
              :key="m.key"
              class="db-missing__chip"
              :class="`db-missing__chip--${m.key}`"
            >
              ขาด {{ m.label }} <b>{{ formatNum(m.value) }}</b>
            </span>
          </div>
        </div>

        <div v-if="incomplete.visits.length" class="db-inc">
          <ul class="db-inc__list">
            <li v-for="v in shownIncVisits" :key="v.vn" class="db-inc__item">
              <div class="db-inc__who">
                <router-link
                  v-if="v.hn"
                  :to="`/patient/${encodeURIComponent(v.hn)}`"
                  class="db-inc__hn"
                  :aria-label="`เปิดข้อมูลผู้ป่วย HN ${v.hn}`"
                >
                  HN {{ v.hn }}
                </router-link>
                <span v-else class="db-inc__hn db-inc__hn--none">ไม่มี HN</span>
                <span class="db-inc__meta"
                  >VN {{ v.vn }} · {{ v.monthLabel }}</span
                >
              </div>
              <div
                class="db-inc__labs"
                :aria-label="`ผลแล็บประกอบ: ${v.labText}`"
              >
                <span
                  v-for="l in v.labs"
                  :key="l.key"
                  class="db-inc__lab"
                  :class="l.done ? 'db-inc__lab--done' : 'db-inc__lab--miss'"
                >
                  <q-icon :name="l.done ? 'check' : 'close'" size="13px" />
                  {{ l.label }}
                </span>
              </div>
            </li>
          </ul>
          <q-btn
            v-if="incomplete.visits.length > INC_PREVIEW"
            flat
            no-caps
            dense
            class="db-inc__more"
            :icon="incExpanded ? 'expand_less' : 'expand_more'"
            :label="
              incExpanded
                ? 'แสดงน้อยลง'
                : `แสดงทั้งหมด ${formatNum(incomplete.visits.length)} VN`
            "
            @click="incExpanded = !incExpanded"
          />
        </div>
        <div v-else class="db-empty db-empty--sm">
          <q-icon
            :name="incLoading ? 'hourglass_top' : 'task_alt'"
            size="28px"
          />
          {{
            incLoading
              ? "กำลังโหลด..."
              : incomplete.total_positive_vns
                ? "ผู้ป่วยผลบวกตรวจ AST / ALT / PLT ครบทุกราย"
                : "ไม่พบผู้ป่วยผลบวกในช่วงที่เลือก"
          }}
        </div>
      </section>

      <!-- ===================== Anti-HCV บวก แต่ยังไม่ตรวจ HCV viral load ===================== -->
      <div class="db-section">
        <h2 class="db-section__title">
          <span class="db-section__icon db-section__icon--hcv"
            ><q-icon name="biotech" size="20px"
          /></span>
          Anti-HCV บวก แต่ยังไม่ตรวจ HCV viral load
        </h2>
        <span class="db-section__note">
          Anti-HCV ผล Positive / Reactive / Detected · นับเป็นคน (HN ไม่ซ้ำ) ·
          viral load ดูทุกครั้งที่เคยสั่งตรวจ
        </span>
      </div>

      <div
        class="db-appt-stats"
        :class="{ 'is-refreshing': vlLoading && vlLoaded }"
      >
        <div
          v-for="c in vlCards"
          :key="c.key"
          class="db-stat"
          :class="`db-stat--${c.tone}`"
        >
          <div class="db-stat__head">
            <span class="db-stat__label">{{ c.label }}</span>
            <span class="db-stat__icon" aria-hidden="true"
              ><q-icon :name="c.icon" size="20px"
            /></span>
          </div>
          <q-skeleton
            v-if="vlLoading && !vlLoaded"
            type="text"
            width="72px"
            height="40px"
          />
          <span v-else class="db-stat__value">{{
            shownValue(`v-${c.key}`)
          }}</span>
          <span class="db-stat__unit">
            ราย<template v-if="c.rate !== undefined && vlLoaded">
              · <b>{{ c.rate }}%</b></template
            >
          </span>
          <span
            v-if="c.rate !== undefined"
            class="db-stat__meter"
            aria-hidden="true"
          >
            <span :style="{ width: `${clampPct(c.rate)}%` }" />
          </span>
        </div>
      </div>

      <!-- กราฟ HCV viral load: รายเดือนในปีงบ / รายปีงบ -->
      <section class="db-card" aria-labelledby="db-h-vl-chart">
        <div class="db-card__head">
          <div class="db-card__head-text">
            <h2 id="db-h-vl-chart" class="db-card__title">
              <span class="db-card__icon db-card__icon--hcv"
                ><q-icon name="stacked_bar_chart" size="18px"
              /></span>
              HCV viral load
              {{ vlScale === "year" ? "รายปีงบประมาณ" : "รายเดือน" }}
              <template v-if="vlScale === 'month' && monthlyFy">
                · ปีงบ {{ monthlyFy }}</template
              >
            </h2>
            <p class="db-card__note">{{ vlChartNote }}</p>
          </div>
          <q-btn-toggle
            v-model="vlScale"
            no-caps
            unelevated
            dense
            toggle-color="teal-8"
            color="white"
            text-color="grey-8"
            class="db-seg"
            :options="[
              {
                value: 'month',
                icon: 'calendar_month',
                label: 'รายเดือน',
                attrs: { 'aria-label': 'ดูรายเดือน' }
              },
              {
                value: 'year',
                icon: 'date_range',
                label: 'รายปีงบ',
                attrs: { 'aria-label': 'ดูรายปีงบประมาณ' }
              }
            ]"
          />
        </div>

        <apexchart
          v-if="hasVlChart"
          :key="`vl-${vlScale}-${isMobile}`"
          :class="{ 'is-refreshing': vlLoading }"
          type="bar"
          :height="vlChartHeight"
          :options="vlChartOptions"
          :series="vlChartSeries"
        />
        <div v-else class="db-empty">
          <q-icon
            :name="vlLoading ? 'hourglass_top' : 'inventory_2'"
            size="28px"
          />
          {{
            vlLoading
              ? "กำลังโหลด..."
              : vlScale === "year" && !viralLoad.by_year.length
                ? "backend ยังไม่ส่งข้อมูลรายปีงบ (by_year)"
                : "ไม่พบผู้ป่วย Anti-HCV บวกในช่วงที่เลือก"
          }}
        </div>
      </section>

      <section class="db-card" aria-labelledby="db-h-vl">
        <div class="db-card__head">
          <div class="db-card__head-text">
            <h2 id="db-h-vl" class="db-card__title">
              <span class="db-card__icon db-card__icon--hcv"
                ><q-icon name="person_search" size="18px"
              /></span>
              รายชื่อที่ต้องส่งตรวจ HCV viral load
              <span v-if="vlLoaded" class="db-count db-count--hcv"
                >{{ formatNum(vlPatients.length) }} ราย</span
              >
            </h2>
            <p class="db-card__note">
              เรียงตามวันที่ Anti-HCV บวกครั้งแรก (รอนานสุดก่อน) ·
              {{ tapVerb }} HN เพื่อเปิดข้อมูลผู้ป่วย
            </p>
          </div>
          <q-chip
            v-if="vlMonthFilter"
            removable
            dense
            color="deep-purple-1"
            text-color="deep-purple-9"
            icon="filter_alt"
            :label="`ผลบวกเดือน ${vlMonthFilter.label}`"
            @remove="vlMonthIdx = null"
          />
        </div>

        <div v-if="vlPatients.length" class="db-inc">
          <ul class="db-inc__list">
            <li
              v-for="p in shownVlPatients"
              :key="p.hn"
              class="db-inc__item db-inc__item--hcv"
            >
              <div class="db-inc__who">
                <router-link
                  :to="`/patient/${encodeURIComponent(p.hn)}`"
                  class="db-inc__hn"
                  :aria-label="`เปิดข้อมูลผู้ป่วย HN ${p.hn}`"
                >
                  HN {{ p.hn }}
                </router-link>
                <span v-if="p.name" class="db-inc__name">{{ p.name }}</span>
                <span class="db-inc__tests">
                  <span class="db-test db-test--hcv"
                    >Anti-HCV: {{ p.positiveResult ?? "บวก" }}</span
                  >
                </span>
                <span class="db-inc__meta">
                  ผลบวก {{ thaiDate(p.firstPositiveDate ?? undefined) }}
                  <template v-if="p.daysSincePositive !== null">
                    · {{ formatNum(p.daysSincePositive) }} วันแล้ว</template
                  >
                </span>
              </div>
              <span class="db-vl" :class="`db-vl--${p.status}`">
                <q-icon :name="VL_STATUS[p.status].icon" size="13px" />
                {{ VL_STATUS[p.status].label }}
                <template v-if="p.status === 'waiting_result' && p.lastVlDate">
                  · สั่ง {{ thaiDate(p.lastVlDate) }}
                </template>
              </span>
            </li>
          </ul>
          <q-btn
            v-if="vlPatients.length > INC_PREVIEW"
            flat
            no-caps
            dense
            class="db-inc__more"
            :icon="vlExpanded ? 'expand_less' : 'expand_more'"
            :label="
              vlExpanded
                ? 'แสดงน้อยลง'
                : `แสดงทั้งหมด ${formatNum(vlPatients.length)} ราย`
            "
            @click="vlExpanded = !vlExpanded"
          />
        </div>
        <div v-else class="db-empty db-empty--sm">
          <q-icon
            :name="vlLoading ? 'hourglass_top' : 'task_alt'"
            size="28px"
          />
          {{
            vlLoading
              ? "กำลังโหลด..."
              : vlMonthFilter
                ? `ผู้ป่วยที่ผลบวกเดือน ${vlMonthFilter.label} ตรวจ HCV viral load แล้วทุกราย`
                : viralLoad.total_positive
                  ? "ผู้ป่วย Anti-HCV บวกตรวจ HCV viral load แล้วทุกราย"
                  : "ไม่พบผู้ป่วย Anti-HCV บวกในช่วงที่เลือก"
          }}
        </div>
      </section>

      <!-- ===================== การมาตามนัด ===================== -->
      <div class="db-section">
        <h2 class="db-section__title">
          <span class="db-section__icon"
            ><q-icon name="event_available" size="20px"
          /></span>
          การมาตามนัด
        </h2>
        <span class="db-section__note">
          นับเป็นครั้งของนัด · ปีงบดูจากวันนัด ·
          {{
            appt.attend_window_days
              ? `มาก่อน/หลังนัดได้ ±${appt.attend_window_days} วัน`
              : "มาตรงวันนัด"
          }}
        </span>
      </div>

      <div
        class="db-appt-stats"
        :class="{ 'is-refreshing': apptLoading && apptLoaded }"
      >
        <div
          v-for="c in apptCards"
          :key="c.key"
          class="db-stat"
          :class="`db-stat--${c.tone}`"
        >
          <div class="db-stat__head">
            <span class="db-stat__label">{{ c.label }}</span>
            <span class="db-stat__icon" aria-hidden="true"
              ><q-icon :name="c.icon" size="20px"
            /></span>
          </div>
          <q-skeleton
            v-if="apptLoading && !apptLoaded"
            type="text"
            width="72px"
            height="40px"
          />
          <span v-else class="db-stat__value">{{
            shownValue(`a-${c.key}`)
          }}</span>
          <span class="db-stat__unit"
            >ครั้ง<template v-if="c.rate !== undefined">
              · <b>{{ c.rate }}%</b></template
            ></span
          >
          <span
            v-if="c.rate !== undefined"
            class="db-stat__meter"
            aria-hidden="true"
          >
            <span :style="{ width: `${clampPct(c.rate)}%` }" />
          </span>
        </div>
      </div>

      <section class="db-card" aria-labelledby="db-h-appt">
        <div class="db-card__head">
          <div class="db-card__head-text">
            <h2 id="db-h-appt" class="db-card__title">
              <span class="db-card__icon"
                ><q-icon name="timeline" size="18px"
              /></span>
              การมาตามนัด รายเดือน
              <template v-if="monthlyFy"> · ปีงบ {{ monthlyFy }}</template>
            </h2>
            <p class="db-card__note">
              นับเป็นครั้งของนัด · เดือนดูจากวันนัด ·
              {{ tapVerb }}จุดเพื่อดูสัดส่วนเดือนนั้น
            </p>
          </div>
        </div>

        <div v-if="hasApptByMonth" class="db-split">
          <div class="db-split__main">
            <apexchart
              :key="`appt-month-${isMobile}`"
              type="line"
              :height="isMobile ? 300 : 340"
              :options="apptMonthOptions"
              :series="apptMonthSeries"
            />
          </div>

          <aside class="db-split__side">
            <div class="db-pie__head">
              <span class="db-pie__title">สัดส่วน</span>
              <q-select
                v-model="apptMonthPick"
                :options="apptMonthPickOptions"
                emit-value
                map-options
                outlined
                dense
                options-dense
                bg-color="white"
                aria-label="เลือกเดือนที่จะดูสัดส่วนการมาตามนัด"
                class="db-pie__select"
              />
            </div>
            <apexchart
              v-if="apptPieTotal > 0"
              type="pie"
              :height="isMobile ? 300 : 320"
              :options="apptPieOptions"
              :series="apptPieSeries"
            />
            <div v-else class="db-empty db-empty--sm">ไม่มีนัดในเดือนนี้</div>
            <p class="db-pie__hint">
              <q-icon name="touch_app" size="14px" />
              {{ tapVerb }}จุดในกราฟ หรือเลือกเดือนด้านบน
            </p>
          </aside>
        </div>
        <div v-else class="db-empty">
          <q-icon
            :name="apptLoading ? 'hourglass_top' : 'event_busy'"
            size="28px"
          />
          {{
            apptLoading ? "กำลังโหลด..." : "ยังไม่มีข้อมูลนัดหมายในช่วงที่เลือก"
          }}
        </div>
      </section>

      <!-- ===================== เมนูด่วน ===================== -->
      <section class="db-card" aria-labelledby="db-h-menu">
        <h2 id="db-h-menu" class="db-card__title">
          <span class="db-card__icon"><q-icon name="apps" size="18px" /></span>
          เมนูด่วน
        </h2>
        <nav class="db-menu" aria-label="เมนูด่วน">
          <router-link
            v-for="m in QUICK_MENU"
            :key="m.label"
            :to="m.to"
            class="db-menu__item"
          >
            <span
              class="db-menu__icon"
              :style="{ '--c': m.color }"
              aria-hidden="true"
              ><q-icon :name="m.icon" size="22px"
            /></span>
            <span class="db-menu__text">
              <span class="db-menu__label">{{ m.label }}</span>
              <span class="db-menu__caption">{{ m.caption }}</span>
            </span>
            <q-icon
              name="chevron_right"
              size="18px"
              class="db-menu__arrow"
              aria-hidden="true"
            />
          </router-link>
        </nav>
      </section>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch
} from "vue";
import { useQuasar } from "quasar";
import type { ApexOptions } from "apexcharts";
import { isAxiosError, isCancel } from "axios";
import VueApexCharts from "vue3-apexcharts";
import { api } from "../boot/axios";
import * as XLSX from "xlsx";
// ถ้าลงทะเบียน VueApexCharts ใน boot file แล้ว ลบบรรทัดนี้ (และ import ด้านบน) ได้
const apexchart = VueApexCharts;

const $q = useQuasar();

/**
 * จุดเปลี่ยน layout ของหน้านี้ — ต้องตรงกับ @media ใน <style>
 *  < tablet  : มือถือ (กราฟแท่งรายเดือนแนวนอน, ซ่อนตัวเลขบนเส้น, ตัวกรองซ้อนกัน)
 *  < desktop : แท็บเล็ต (กราฟซ้อนกัน)
 *  ≥ desktop : เดสก์ท็อป (กราฟคู่กัน)
 */
const BREAKPOINTS = { tablet: 768, desktop: 1024 } as const;

const isMobile = computed(() => $q.screen.width < BREAKPOINTS.tablet);

/** จอสัมผัสพูดว่า "แตะ" เมาส์พูดว่า "คลิก" */
const tapVerb = computed(() => ($q.platform.has.touch ? "แตะ" : "คลิก"));

/* =====================================================================
 * ค่าคงที่
 * ===================================================================== */

const COLORS = {
  hbv: "#ef4444", // HBsAg บวก
  hcv: "#8b5cf6", // Anti-HCV บวก
  both: "#f59e0b", // บวกทั้งคู่
  negative: "#14b8a6", // ไม่พบเชื้อ
  pending: "#cbd5e1", // ยังไม่มีผล / ผลอื่น
  total: "#0f766e", // บวกรวม (สีหลักของระบบ)
  attended: "#16a34a", // มาตามนัด
  missed: "#ef4444", // ไม่มาตามนัด
  apptPending: "#f59e0b", // อยู่ระหว่างนัด
  axis: "#6b7280",
  grid: "#eef1f5",
  text: "#111827"
} as const;

type Quarter = "1" | "2" | "3" | "4" | "all";

const QUARTER_OPTIONS: { label: string; value: Quarter }[] = [
  { label: "ทั้งปี", value: "all" },
  { label: "ไตรมาส 1 (ต.ค.–ธ.ค.)", value: "1" },
  { label: "ไตรมาส 2 (ม.ค.–มี.ค.)", value: "2" },
  { label: "ไตรมาส 3 (เม.ย.–มิ.ย.)", value: "3" },
  { label: "ไตรมาส 4 (ก.ค.–ก.ย.)", value: "4" }
];

/** เมนูด่วน — path ตรงกับเมนูใน MainLayout (แก้ให้ตรงกับ routes ของโปรเจกต์) */
const QUICK_MENU = [
  {
    label: "ผลตรวจแล็บ",
    caption: "HBsAg / Anti-HCV / HCV",
    icon: "biotech",
    to: "/lab-order",
    color: "#7c3aed"
  },
  {
    label: "ทะเบียนการนัด",
    caption: "นัด / Refer ผู้ป่วยผลบวก",
    icon: "event_available",
    to: "/appointment",
    color: "#0f766e"
  },
  {
    label: "รายชื่อผู้ป่วย",
    caption: "ข้อมูลผู้ป่วย",
    icon: "badge",
    to: "/patient",
    color: "#1d4ed8"
  },
  {
    label: "ติดตามกลุ่มเสี่ยง",
    caption: "นัดตรวจซ้ำ / ผลบวก",
    icon: "groups",
    to: "/follow-up",
    color: "#c2410c"
  },
  {
    label: "รายงาน",
    caption: "สรุปรายงานการคัดกรอง",
    icon: "summarize",
    to: "/reports",
    color: "#b45309"
  }
];

/* =====================================================================
 * วันที่ / ปีงบ (ปีงบเป็น พ.ศ. ตามที่ backend รับ)
 * ===================================================================== */

const BE_OFFSET = 543;
/** ปีงบแรกที่มีข้อมูล (พ.ศ.) */
const FIRST_FISCAL_YEAR = 2567;

/** วันนี้ตามเวลาไทย 'YYYY-MM-DD' */
const todayYmd = (): string =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

/** ปีงบ พ.ศ. ปัจจุบัน (ต.ค. ขึ้นปีงบใหม่) ตามเวลาไทย — ตรงกับ backend */
function currentFinancialYear(): number {
  const [y, m] = todayYmd().split("-").map(Number) as [number, number];
  return (m >= 10 ? y + 1 : y) + BE_OFFSET;
}

const latestYear = currentFinancialYear();

/** "2025-10-01" → "1 ต.ค. 2568" (ตัดสตริงตรง ๆ ไม่ผ่าน timezone) */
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
function thaiDate(iso?: string): string {
  const m = iso?.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m
    ? `${Number(m[3])} ${TH_MONTHS[Number(m[2]) - 1]} ${Number(m[1]) + BE_OFFSET}`
    : (iso ?? "");
}

interface YearOption {
  /** ข้อความในช่อง (สั้น ให้พอดีจอมือถือ) */
  label: string;
  /** ช่วงเดือนของปีงบ แสดงใต้ชื่อในรายการตัวเลือก */
  caption: string;
  value: number;
  /** คำที่ใช้ค้นหา */
  search: string;
}

const yearOptions: YearOption[] = Array.from(
  { length: Math.max(latestYear - FIRST_FISCAL_YEAR + 1, 1) },
  (_, i) => {
    const y = latestYear - i; // ปีงบ พ.ศ.
    const ce = y - BE_OFFSET; // ค.ศ. ที่ปีงบสิ้นสุด
    return {
      label: `พ.ศ. ${y}`,
      caption: `ต.ค. ${y - 1} – ก.ย. ${y}`,
      value: y,
      // พิมพ์ได้ทั้ง 2568, 68, 2025, 2024, "ต.ค. 2567"
      search: [y, String(y).slice(-2), ce, ce - 1, `ต.ค. ${y - 1}`, `ก.ย. ${y}`]
        .join(" ")
        .toLowerCase()
    };
  }
);

const filteredYearOptions = ref<YearOption[]>(yearOptions);

/** กรองตัวเลือกปีงบตามที่พิมพ์ (q-select @filter) */
function filterYear(val: string, update: (fn: () => void) => void): void {
  update(() => {
    const q = val.trim().toLowerCase();
    filteredYearOptions.value = q
      ? yearOptions.filter(
          o =>
            o.search.includes(q) || o.label.includes(q) || o.caption.includes(q)
        )
      : yearOptions;
  });
}

/** null = กดล้าง (x) → ดูทุกปีงบ */
const financialYear = ref<number | null>(latestYear);
const quarter = ref<Quarter>("all");

const chipText = computed(() => {
  const q = quarter.value === "all" ? "" : ` · ไตรมาส ${quarter.value}`;
  return financialYear.value
    ? `ปีงบประมาณ ${financialYear.value}${q}`
    : `ทุกปีงบประมาณ${q}`;
});

/** query ที่ส่งไป backend — ไม่ส่ง financialYear เมื่อล้างค่า ("quater" สะกดตาม API) */
const queryParams = computed(() => ({
  financialYear: financialYear.value ?? undefined,
  quater: quarter.value
}));

/* =====================================================================
 * Types + แปลงข้อมูลจาก API (ค่าตัวเลขอาจมาเป็น string / undefined)
 * ===================================================================== */

interface TotalHepatite {
  /** คัดกรองทั้งหมด */
  total_all_patients_hepatite: number;
  /** บวกรวม (ไม่ซ้ำ HN) */
  total_all_positive: number;
  /** Anti-HCV บวกอย่างเดียว */
  total_positive_anti_hcv: number;
  /** HBsAg บวกอย่างเดียว */
  total_positive_hbsag: number;
  /** บวกทั้ง Anti-HCV และ HBsAg */
  total_positive_both: number;
  /** ไม่พบเชื้อ */
  total_all_negative: number;
}

/** ช่วงวันที่ที่ backend ใช้จริง */
interface FilterRange {
  from?: string | undefined;
  to?: string | undefined;
}

interface TotalHepatiteResponse {
  filter?: FilterRange | null;
  TotalHepatite?:
    | (Partial<TotalHepatite> & { date_from?: string; date_to?: string })
    | null;
}

/** 1 เดือนจาก /dashboard/totalHepatiteMonthly */
interface MonthlyItem extends TotalHepatite {
  month: string; // '2025-10'
  label: string; // 'ต.ค. 68'
}

interface MonthlyPayload {
  financial_year?: number;
  months?: (Partial<TotalHepatite> & { month?: string; label?: string })[];
}

/** รองรับทั้งแบบห่อ { MonthlyHepatite: ... } และแบบส่ง payload ตรง ๆ */
type MonthlyHepatiteResponse = MonthlyPayload & {
  MonthlyHepatite?: MonthlyPayload | null;
};

interface AppointmentCount {
  total_appointments: number;
  total_attended: number;
  total_missed: number;
  total_pending: number;
  /** % จากนัดที่ถึงกำหนดแล้ว */
  attended_rate: number;
  missed_rate: number;
}

interface AppointmentMonth extends AppointmentCount {
  month: string;
  label: string;
}

interface AppointmentStatus extends AppointmentCount {
  attend_window_days: number;
  by_month: AppointmentMonth[];
  by_year: (AppointmentCount & { financial_year: number })[];
}

type RawApptCount = Partial<Record<keyof AppointmentCount, number | string>>;

interface AppointmentStatusResponse {
  AppointmentStatus?:
    | (RawApptCount & {
        attend_window_days?: number | string;
        by_month?: (RawApptCount & { month?: string; label?: string })[];
        by_year?: (RawApptCount & { financial_year?: number | string })[];
      })
    | null;
}

/** VN ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ (GET /dashboard/positiveIncompleteLabs) */
interface IncompleteCount {
  total_positive_vns: number;
  total_positive_patients: number;
  total_incomplete_vns: number;
  total_incomplete_patients: number;
  total_no_extra_labs: number;
  total_partial_extra_labs: number;
  missing_ast: number;
  missing_alt: number;
  missing_plt: number;
  incomplete_rate: number;
}

type ExtraLabKey = "ast" | "alt" | "plt";

interface IncompleteVisit {
  vn: string;
  hn: string | null;
  monthLabel: string;
  labs: { key: ExtraLabKey; label: string; done: boolean }[];
  /** "AST ✓ · ALT ✗ · PLT ✗" (สำหรับ screen reader) */
  labText: string;
}

interface IncompleteLabs extends IncompleteCount {
  visits: IncompleteVisit[];
}

type RawIncompleteVisit = {
  vn?: string;
  hn?: string | null;
  month?: string;
  has_ast?: boolean | number;
  has_alt?: boolean | number;
  has_plt?: boolean | number;
};

type RawIncomplete = Partial<Record<keyof IncompleteCount, number | string>> & {
  visits?: RawIncompleteVisit[];
};

/** รองรับทั้งแบบห่อ { positiveIncompleteLabs: ... } และแบบส่ง payload ตรง ๆ */
type IncompleteResponse = RawIncomplete & {
  positiveIncompleteLabs?: RawIncomplete | null;
};

/** สถานะ HCV viral load ของผู้ป่วยผลบวก */
type ViralLoadStatus = "done" | "waiting_result" | "not_ordered";

/** ผู้ป่วย Anti-HCV บวก + สถานะ viral load (GET /dashboard/antiHcvPendingViralLoad) */
interface ViralLoadCount {
  total_positive: number;
  total_vl_done: number;
  total_vl_waiting_result: number;
  total_vl_not_ordered: number;
  total_vl_pending: number;
  pending_rate: number;
}

interface ViralLoadPatient {
  hn: string;
  name: string | null;
  /** ผล Anti-HCV ที่เป็นบวก เช่น 'Reactive' */
  positiveResult: string | null;
  firstPositiveDate: string | null;
  lastVlDate: string | null;
  daysSincePositive: number | null;
  status: Exclude<ViralLoadStatus, "done">;
}

/** 1 แท่งของกราฟ viral load (1 เดือน หรือ 1 ปีงบ) */
interface ViralLoadPeriod extends ViralLoadCount {
  /** 'YYYY-MM' (รายเดือน) หรือปีงบ พ.ศ. (รายปีงบ) */
  key: string;
  label: string;
  /** รายปีงบ: ปีงบปัจจุบัน (ยังไม่ครบปี) */
  isCurrent: boolean;
}

interface ViralLoadSummary extends ViralLoadCount {
  patients: ViralLoadPatient[];
  /** เดือนแรกที่ผลบวก ในช่วงที่เลือก */
  by_month: ViralLoadPeriod[];
  /** ทุกปีงบ (backend รุ่นเก่าไม่มี = []) */
  by_year: ViralLoadPeriod[];
}

type RawViralLoadCount = Partial<Record<keyof ViralLoadCount, number | string>>;

type RawViralLoad = RawViralLoadCount & {
  by_month?: (RawViralLoadCount & { month?: string; label?: string })[];
  by_year?: (RawViralLoadCount & {
    financial_year?: number | string;
    label?: string;
    is_current?: boolean;
  })[];
  patients?: {
    hn?: string;
    name?: string | null;
    positive_result?: string | null;
    first_positive_date?: string | null;
    last_vl_date?: string | null;
    days_since_positive?: number | string | null;
    status?: string;
  }[];
};

/** รองรับทั้งแบบห่อ { antiHcvPendingViralLoad: ... } และแบบส่ง payload ตรง ๆ */
type ViralLoadResponse = RawViralLoad & {
  antiHcvPendingViralLoad?: RawViralLoad | null;
};

const num = (v: unknown): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

function toTotals(
  t?: Partial<Record<keyof TotalHepatite, unknown>> | null
): TotalHepatite {
  return {
    total_all_patients_hepatite: num(t?.total_all_patients_hepatite),
    total_all_positive: num(t?.total_all_positive),
    total_positive_anti_hcv: num(t?.total_positive_anti_hcv),
    total_positive_hbsag: num(t?.total_positive_hbsag),
    total_positive_both: num(t?.total_positive_both),
    total_all_negative: num(t?.total_all_negative)
  };
}

function toApptCount(a?: RawApptCount | null): AppointmentCount {
  return {
    total_appointments: num(a?.total_appointments),
    total_attended: num(a?.total_attended),
    total_missed: num(a?.total_missed),
    total_pending: num(a?.total_pending),
    attended_rate: num(a?.attended_rate),
    missed_rate: num(a?.missed_rate)
  };
}

const EXTRA_LABS: { key: ExtraLabKey; label: string }[] = [
  { key: "ast", label: "AST" },
  { key: "alt", label: "ALT" },
  { key: "plt", label: "PLT" }
];

/** '2025-10' → 'ต.ค. 68' */
function monthLabel(ym?: string): string {
  const m = ym?.match(/^(\d{4})-(\d{2})/);
  return m
    ? `${TH_MONTHS[Number(m[2]) - 1]} ${String(Number(m[1]) + BE_OFFSET).slice(-2)}`
    : (ym ?? "");
}

function toIncomplete(r?: RawIncomplete | null): IncompleteLabs {
  return {
    total_positive_vns: num(r?.total_positive_vns),
    total_positive_patients: num(r?.total_positive_patients),
    total_incomplete_vns: num(r?.total_incomplete_vns),
    total_incomplete_patients: num(r?.total_incomplete_patients),
    total_no_extra_labs: num(r?.total_no_extra_labs),
    total_partial_extra_labs: num(r?.total_partial_extra_labs),
    missing_ast: num(r?.missing_ast),
    missing_alt: num(r?.missing_alt),
    missing_plt: num(r?.missing_plt),
    incomplete_rate: num(r?.incomplete_rate),
    visits: (r?.visits ?? []).map(v => {
      const done: Record<ExtraLabKey, boolean> = {
        ast: Boolean(Number(v.has_ast ?? 0)),
        alt: Boolean(Number(v.has_alt ?? 0)),
        plt: Boolean(Number(v.has_plt ?? 0))
      };
      const labs = EXTRA_LABS.map(l => ({ ...l, done: done[l.key] }));
      return {
        vn: String(v.vn ?? ""),
        hn: v.hn ?? null,
        monthLabel: monthLabel(v.month),
        labs,
        labText: labs
          .map(l => `${l.label} ${l.done ? "มีผลแล้ว" : "ยังไม่มีผล"}`)
          .join(" · ")
      };
    })
  };
}

const VL_STATUS: Record<
  Exclude<ViralLoadStatus, "done">,
  { label: string; icon: string }
> = {
  not_ordered: { label: "ยังไม่ได้สั่งตรวจ", icon: "block" },
  waiting_result: { label: "สั่งแล้ว รอผล", icon: "schedule" }
};

function toViralLoadCount(r?: RawViralLoadCount | null): ViralLoadCount {
  return {
    // backend รุ่นก่อน (Anti-HCV อย่างเดียว) ส่ง total_anti_hcv_positive
    total_positive: num(
      r?.total_positive ??
        (r as Record<string, unknown> | null | undefined)
          ?.total_anti_hcv_positive
    ),
    total_vl_done: num(r?.total_vl_done),
    total_vl_waiting_result: num(r?.total_vl_waiting_result),
    total_vl_not_ordered: num(r?.total_vl_not_ordered),
    total_vl_pending: num(r?.total_vl_pending),
    pending_rate: num(r?.pending_rate)
  };
}

function toViralLoad(r?: RawViralLoad | null): ViralLoadSummary {
  return {
    ...toViralLoadCount(r),
    by_month: (r?.by_month ?? []).map(m => ({
      key: String(m.month ?? ""),
      label: String(m.label ?? monthLabel(m.month)),
      isCurrent: false,
      ...toViralLoadCount(m)
    })),
    by_year: (r?.by_year ?? []).map(y => ({
      key: String(num(y.financial_year)),
      label: `ปีงบ ${num(y.financial_year)}`,
      isCurrent: y.is_current === true,
      ...toViralLoadCount(y)
    })),
    patients: (r?.patients ?? [])
      .filter(p => !!p.hn && p.status !== "done")
      .map(p => ({
        hn: String(p.hn),
        name: p.name ?? null,
        positiveResult: p.positive_result?.trim() || null,
        firstPositiveDate: p.first_positive_date ?? null,
        lastVlDate: p.last_vl_date ?? null,
        daysSincePositive:
          p.days_since_positive === null || p.days_since_positive === undefined
            ? null
            : num(p.days_since_positive),
        status: p.status === "waiting_result" ? "waiting_result" : "not_ordered"
      }))
  };
}

function emptyAppt(): AppointmentStatus {
  return {
    ...toApptCount(null),
    attend_window_days: 0,
    by_month: [],
    by_year: []
  };
}

/** ข้อความ error จาก API */
function toErrorMessage(err: unknown): string {
  if (isAxiosError<{ message?: string | string[] }>(err)) {
    if (err.response?.status === 401)
      return "เซสชันหมดอายุหรือยังไม่ได้เข้าสู่ระบบ";
    const msg = err.response?.data?.message;
    if (Array.isArray(msg) && msg.length) return msg.join(", ");
    if (typeof msg === "string" && msg) return msg;
  }
  return "โหลดข้อมูลไม่สำเร็จ";
}

/* =====================================================================
 * โหลดข้อมูล (3 endpoint พร้อมกัน, ยกเลิกชุดเก่าเมื่อเปลี่ยนตัวกรอง)
 * ===================================================================== */

const totals = ref<TotalHepatite>(toTotals(null));
const filterRange = ref<FilterRange>({});
const loading = ref(false);
const loaded = ref(false);

const monthly = ref<MonthlyItem[]>([]);
/** ปีงบที่ backend ใช้จริง */
const monthlyFy = ref<number | null>(null);
const monthlyLoading = ref(false);

const appt = ref<AppointmentStatus>(emptyAppt());
const apptLoading = ref(false);
const apptLoaded = ref(false);

const incomplete = ref<IncompleteLabs>(toIncomplete(null));
const incLoading = ref(false);
const incLoaded = ref(false);

const viralLoad = ref<ViralLoadSummary>(toViralLoad(null));
const vlLoading = ref(false);
const vlLoaded = ref(false);

const errorMessage = ref("");
const busy = computed(
  () =>
    loading.value ||
    monthlyLoading.value ||
    apptLoading.value ||
    incLoading.value ||
    vlLoading.value
);

let controller: AbortController | null = null;

/** เรียก API 1 ตัว: จัดการ loading / ยกเลิก / error ให้เหมือนกันทุกตัว */
async function load<T>(
  url: string,
  flag: { value: boolean },
  signal: AbortSignal,
  apply: (data: T) => void
): Promise<void> {
  flag.value = true;
  try {
    const { data } = await api.get<T>(url, {
      params: queryParams.value,
      signal
    });
    if (!signal.aborted) apply(data);
  } catch (err) {
    if (isCancel(err) || signal.aborted) return;
    console.error(`โหลด ${url} ไม่สำเร็จ`, err);
    errorMessage.value ||= toErrorMessage(err);
  } finally {
    if (!signal.aborted) flag.value = false;
  }
}

async function fetchDashboard(): Promise<void> {
  controller?.abort();
  const current = new AbortController();
  controller = current;
  errorMessage.value = "";

  await Promise.all([
    load<TotalHepatiteResponse>(
      "/dashboard/totalAllHepatite",
      loading,
      current.signal,
      data => {
        const t = data?.TotalHepatite ?? {};
        filterRange.value = data?.filter ?? {
          from: t.date_from,
          to: t.date_to
        };
        totals.value = toTotals(t);
        loaded.value = true;
      }
    ),

    load<MonthlyHepatiteResponse>(
      "/dashboard/totalHepatiteMonthly",
      monthlyLoading,
      current.signal,
      data => {
        const m: MonthlyPayload =
          data?.MonthlyHepatite ?? (Array.isArray(data?.months) ? data : {});
        // ได้ 200 แต่ไม่มี months = backend ตอบผิด endpoint (เช่นถูก @Get(':id') จับไป)
        if (!Array.isArray(m.months))
          console.warn("[monthlyHepatite] response ไม่มี months:", data);
        monthlyFy.value = m.financial_year ? Number(m.financial_year) : null;
        monthly.value = (m.months ?? []).map(row => ({
          month: String(row.month ?? ""),
          label: String(row.label ?? row.month ?? ""),
          ...toTotals(row)
        }));
      }
    ),

    load<AppointmentStatusResponse>(
      "/dashboard/appointmentStatus",
      apptLoading,
      current.signal,
      data => {
        const a = data?.AppointmentStatus ?? {};
        appt.value = {
          ...toApptCount(a),
          attend_window_days: num(a.attend_window_days),
          by_month: (a.by_month ?? []).map(m => ({
            month: String(m.month ?? ""),
            label: String(m.label ?? m.month ?? ""),
            ...toApptCount(m)
          })),
          by_year: (a.by_year ?? []).map(y => ({
            financial_year: num(y.financial_year),
            ...toApptCount(y)
          }))
        };
        apptLoaded.value = true;
      }
    ),

    load<IncompleteResponse>(
      "/dashboard/positiveIncompleteLabs",
      incLoading,
      current.signal,
      data => {
        incomplete.value = toIncomplete(data?.positiveIncompleteLabs ?? data);
        incLoaded.value = true;
      }
    ),

    load<ViralLoadResponse>(
      "/dashboard/antiHcvPendingViralLoad",
      vlLoading,
      current.signal,
      data => {
        const payload = data?.antiHcvPendingViralLoad ?? data;
        // ได้ 200 แต่ไม่มีตัวเลข = backend ตอบผิดรูปแบบ (เช่น ไฟล์ยังเป็นรุ่นเก่า / ถูก route อื่นจับไป)
        if (
          !payload ||
          typeof payload !== "object" ||
          !("total_positive" in payload)
        ) {
          console.warn(
            "[antiHcvPendingViralLoad] response ไม่มี total_positive:",
            data
          );
        }
        viralLoad.value = toViralLoad(payload);
        vlLoaded.value = true;
      }
    )
  ]);
}

onMounted(fetchDashboard);

// ล้างปีงบ (ดูทุกปี) → ไตรมาสไม่มีผล จึงรีเซ็ตเป็น "ทั้งปี" (watch ด้านล่างจะโหลดใหม่ให้ครั้งเดียว)
watch(financialYear, fy => {
  if (!fy && quarter.value !== "all") quarter.value = "all";
});
watch([financialYear, quarter], () => void fetchDashboard());

/* =====================================================================
 * ตัวช่วยฟอร์แมต / กราฟ
 * ===================================================================== */

// สร้าง formatter ครั้งเดียว (toLocaleString สร้าง Intl ใหม่ทุกครั้งที่เรียก)
const numberFmt = new Intl.NumberFormat("th-TH", { maximumFractionDigits: 0 });
const formatNum = (v: number): string => numberFmt.format(Math.round(v));
const pct = (part: number, whole: number): number =>
  whole ? Math.round((part / whole) * 1000) / 10 : 0;
const clampPct = (v: number): number => Math.min(Math.max(v, 0), 100);

/**
 * แถบสัดส่วนบนการ์ดผลบวก: สัดส่วนจริงมักไม่เกิน 25% ถ้าวาดตรง ๆ แถบจะสั้นจนมองไม่เห็น
 * จึงขยาย 4 เท่า (25% = เต็มแถบ) — ตัวเลข % ที่แสดงยังเป็นค่าจริง
 */
const SHARE_METER_SCALE = 4;
const shareMeter = (share: number): number =>
  clampPct(share * SHARE_METER_SCALE);

/** อัตราพบเชื้อใน hero */
const positiveRate = computed(() =>
  pct(totals.value.total_all_positive, totals.value.total_all_patients_hepatite)
);

/** ช่วงวันที่จริงที่ backend ใช้ (แสดงใน hero) */
const rangeText = computed(() => {
  const { from, to } = filterRange.value;
  return from && to ? `${thaiDate(from)} – ${thaiDate(to)}` : "";
});

/** ค่าเริ่มต้นร่วมของทุกกราฟ */
const baseChart = {
  fontFamily: "inherit",
  toolbar: { show: false },
  zoom: { enabled: false }
};

/** legend ด้านบนของกราฟ */
const topLegend = computed<NonNullable<ApexOptions["legend"]>>(() => ({
  show: true,
  position: "top",
  horizontalAlign: isMobile.value ? "center" : "right",
  fontSize: "12px",
  markers: { size: 6 }
}));

/** แกน x ของกราฟรายเดือน (มือถือเอียง 45°) */
const monthAxis = (
  categories: string[]
): NonNullable<ApexOptions["xaxis"]> => ({
  categories,
  axisBorder: { show: false },
  axisTicks: { show: false },
  labels: {
    style: { colors: COLORS.axis, fontSize: isMobile.value ? "10px" : "12px" },
    hideOverlappingLabels: false,
    rotate: isMobile.value ? -45 : 0,
    rotateAlways: isMobile.value
  }
});

/** กราฟวงกลม: legend ด้านล่างพร้อมจำนวน, ซ่อน % ของชิ้นที่เล็กกว่า 3% */
function pieChartOptions(
  items: { label: string; color: string }[],
  values: () => number[],
  unit: string
): ApexOptions {
  const total = () => values().reduce((a, b) => a + b, 0);
  return {
    chart: { fontFamily: "inherit" },
    labels: items.map(i => i.label),
    colors: items.map(i => i.color),
    stroke: { width: 2, colors: ["#fff"] },
    legend: {
      show: true,
      position: "bottom",
      fontSize: "12px",
      markers: { size: 6 },
      formatter: (name: string, opts?: { seriesIndex: number }) =>
        `${name}: ${formatNum(values()[opts?.seriesIndex ?? 0] ?? 0)}`
    },
    dataLabels: {
      enabled: true,
      style: { fontSize: "11px", fontWeight: 700 },
      dropShadow: { enabled: false },
      formatter: (p: number) => (p >= 3 ? `${p.toFixed(1)}%` : "")
    },
    tooltip: {
      y: {
        formatter: (v: number) =>
          `${formatNum(v)} ${unit} (${pct(v, total())}%)`
      }
    }
  };
}

/* =====================================================================
 * การ์ดผลคัดกรอง
 * ===================================================================== */

/** คัดกรองแล้วแต่ยังไม่มีผล หรือผลอ่านไม่ได้ว่าบวก/ลบ */
const pendingCount = computed(() => {
  const t = totals.value;
  return Math.max(
    t.total_all_patients_hepatite - t.total_all_positive - t.total_all_negative,
    0
  );
});

const statCards = computed(() => {
  const t = totals.value;
  const all = t.total_all_patients_hepatite;
  return [
    {
      key: "screened",
      label: "ทะเบียนผู้คัดกรองทั้งหมด",
      value: all,
      tone: "teal",
      icon: "groups",
      share: undefined
    },
    {
      key: "positive",
      label: "ผลคัดกรองเป็นบวก",
      value: t.total_all_positive,
      tone: "rose",
      icon: "coronavirus",
      share: pct(t.total_all_positive, all)
    },
    {
      key: "anti_hcv",
      label: "Anti-HCV บวก",
      value: t.total_positive_anti_hcv,
      tone: "purple",
      icon: "biotech",
      share: pct(t.total_positive_anti_hcv, all)
    },
    {
      key: "hbsag",
      label: "HBsAg บวก",
      value: t.total_positive_hbsag,
      tone: "red",
      icon: "biotech",
      share: pct(t.total_positive_hbsag, all)
    },
    {
      key: "both",
      label: "บวกทั้ง HBsAg และ Anti-HCV",
      value: t.total_positive_both,
      tone: "orange",
      icon: "warning",
      share: pct(t.total_positive_both, all)
    }
  ] as const;
});

/* ----- Donut: แต่ละชิ้นไม่ซ้อนกัน รวมกันเท่ากับคัดกรองทั้งหมด ----- */

const donutItems = computed(() => {
  const t = totals.value;
  const items = [
    {
      label: "HBsAg บวก",
      value: t.total_positive_hbsag,
      color: COLORS.hbv as string
    },
    {
      label: "Anti-HCV บวก",
      value: t.total_positive_anti_hcv,
      color: COLORS.hcv
    },
    { label: "บวกทั้งคู่", value: t.total_positive_both, color: COLORS.both },
    {
      label: "ไม่พบเชื้อ",
      value: t.total_all_negative,
      color: COLORS.negative
    }
  ];
  if (pendingCount.value > 0)
    items.push({
      label: "ยังไม่มีผล",
      value: pendingCount.value,
      color: COLORS.pending
    });
  return items;
});

const donutSeries = computed(() => donutItems.value.map(i => i.value));

const donutLegend = computed(() =>
  donutItems.value.map(i => ({
    ...i,
    percent: pct(i.value, totals.value.total_all_patients_hepatite).toFixed(1)
  }))
);

const donutOptions = computed<ApexOptions>(() => ({
  chart: { fontFamily: "inherit" },
  labels: donutItems.value.map(i => i.label),
  colors: donutItems.value.map(i => i.color),
  legend: { show: false },
  dataLabels: { enabled: false },
  stroke: { width: 2, colors: ["#fff"] },
  tooltip: { y: { formatter: (v: number) => `${formatNum(v)} ราย` } },
  plotOptions: {
    pie: {
      donut: {
        size: "72%",
        labels: {
          show: true,
          name: {
            show: true,
            offsetY: -4,
            fontSize: "13px",
            color: COLORS.axis
          },
          value: {
            show: true,
            offsetY: 4,
            fontSize: isMobile.value ? "16px" : "20px",
            fontWeight: 800,
            color: COLORS.text,
            formatter: (v: string) => `${formatNum(Number(v))} ราย`
          },
          total: {
            show: true,
            showAlways: true,
            label: "คัดกรองทั้งหมด",
            fontSize: "12px",
            color: COLORS.axis,
            formatter: () =>
              `${formatNum(totals.value.total_all_patients_hepatite)} ราย`
          }
        }
      }
    }
  }
}));

/* ----- Bar: ผู้ป่วยที่พบเชื้อ ----- */

const barItems = computed(() => {
  const t = totals.value;
  return [
    {
      label: "HBsAg",
      value: t.total_positive_hbsag,
      color: COLORS.hbv as string
    },
    { label: "Anti-HCV", value: t.total_positive_anti_hcv, color: COLORS.hcv },
    { label: "บวกทั้งคู่", value: t.total_positive_both, color: COLORS.both },
    { label: "บวกรวม", value: t.total_all_positive, color: COLORS.total }
  ];
});

const barSeries = computed(() => [
  { name: "ผู้ป่วยที่พบเชื้อ", data: barItems.value.map(b => b.value) }
]);

const barOptions = computed<ApexOptions>(() => ({
  chart: baseChart,
  colors: barItems.value.map(b => b.color),
  plotOptions: {
    bar: {
      columnWidth: isMobile.value ? "60%" : "45%",
      borderRadius: 8,
      borderRadiusApplication: "end",
      distributed: true,
      dataLabels: { position: "top" }
    }
  },
  legend: { show: false },
  dataLabels: {
    enabled: true,
    offsetY: -20,
    style: { fontSize: "12px", colors: [COLORS.text] },
    formatter: (v: number) => formatNum(v)
  },
  grid: { borderColor: COLORS.grid, strokeDashArray: 3 },
  xaxis: {
    categories: barItems.value.map(b => b.label),
    axisBorder: { show: false },
    axisTicks: { show: false },
    labels: {
      style: {
        colors: COLORS.axis,
        fontSize: isMobile.value ? "11px" : "12px"
      },
      trim: false
    }
  },
  yaxis: {
    min: 0,
    forceNiceScale: true,
    labels: {
      style: { colors: COLORS.axis, fontSize: "12px" },
      formatter: (v: number) => formatNum(v)
    }
  },
  tooltip: { y: { formatter: (v: number) => `${formatNum(v)} ราย` } }
}));

/* =====================================================================
 * ผู้ป่วยรายเดือน (แท่งซ้อน / เส้น) + วงกลมของเดือนที่เลือก
 * ===================================================================== */

type MonthlyChartType = "bar" | "line";
const monthlyChartType = ref<MonthlyChartType>("bar");

const hasMonthly = computed(() =>
  monthly.value.some(m => m.total_all_patients_hepatite > 0)
);

const monthlyNote = computed(() =>
  monthlyChartType.value === "bar"
    ? "ตัวเลขบนแท่ง = ยอดรวมของเดือน · 1 คนนับครั้งเดียว ณ เดือนแรกที่มาคัดกรอง"
    : "ผลบวก = แกนซ้าย · ผลเป็นลบ = แกนขวา · 1 คนนับครั้งเดียว ณ เดือนแรกที่มาคัดกรอง"
);

/** เดือนที่ยังมาไม่ถึง (กราฟเส้นไม่ลากลงไปที่ 0) */
const nowYm = todayYmd().slice(0, 7);

/** 4 ชุดที่ไม่ทับซ้อนกัน: Anti-HCV / HBsAg / ทั้งคู่ / ผลเป็นลบ */
const MONTHLY_SERIES = [
  { name: "Anti-HCV", key: "total_positive_anti_hcv", color: COLORS.hcv },
  { name: "HBsAg", key: "total_positive_hbsag", color: COLORS.hbv },
  {
    name: "ทั้ง HBsAg และ Anti-HCV",
    key: "total_positive_both",
    color: COLORS.both
  },
  { name: "ผลเป็นลบ", key: "total_all_negative", color: COLORS.negative }
] as const;

const monthlySeries = computed(() => {
  const line = monthlyChartType.value === "line";
  return MONTHLY_SERIES.map(s => ({
    name: s.name,
    data: monthly.value.map(m => (line && m.month > nowYm ? null : m[s.key]))
  }));
});

/** ผลรวมทั้งช่วง (= ยอดทั้งปี เพราะ 1 คนนับครั้งเดียว) */
const monthlySum = computed(() =>
  MONTHLY_SERIES.map(s => monthly.value.reduce((acc, m) => acc + m[s.key], 0))
);

// มือถือ (แท่ง) ใช้แท่งแนวนอน → สูงตามจำนวนเดือน
const monthlyHeight = computed(() =>
  isMobile.value && monthlyChartType.value === "bar"
    ? Math.max(240, monthly.value.length * 34 + 100)
    : isMobile.value
      ? 300
      : 340
);

/**
 * ตัวเลือกใน dropdown ของวงกลม: ทั้งปี + ทุกเดือน
 * q-select ถือว่า value = null คือ "ยังไม่เลือก" (แสดงช่องว่าง) จึงใช้ -1 แทน "ทั้งปี"
 */
const ALL_MONTHS = -1;

function monthPicker(months: { label: string }[], allLabel: string) {
  return [
    { label: allLabel, value: ALL_MONTHS },
    ...months.map((m, i) => ({ label: m.label, value: i }))
  ];
}

/** แปลง index เดือน (null = ทั้งปี) ↔ ค่าใน dropdown */
function monthModel(idx: { value: number | null }) {
  return computed<number>({
    get: () => idx.value ?? ALL_MONTHS,
    set: v => (idx.value = v === ALL_MONTHS ? null : v)
  });
}

/** null = ทั้งปีงบ, ตัวเลข = index ของเดือนใน monthly */
const selectedMonthIdx = ref<number | null>(null);
const monthPick = monthModel(selectedMonthIdx);
watch(monthly, () => (selectedMonthIdx.value = null));

/** คลิกแท่ง/จุด → วงกลมแสดงเดือนนั้น (คลิกซ้ำ = กลับไปทั้งปี) */
function selectMonth(i?: number): void {
  if (i === undefined || i < 0) return;
  selectedMonthIdx.value = selectedMonthIdx.value === i ? null : i;
}

const pickIndex = (
  _e: unknown,
  _c: unknown,
  cfg?: { dataPointIndex?: number }
) => cfg?.dataPointIndex;

const monthlyBarOptions = computed<ApexOptions>(() => ({
  chart: {
    ...baseChart,
    stacked: true,
    events: {
      dataPointSelection: (e, c, cfg) => selectMonth(pickIndex(e, c, cfg))
    }
  },
  states: { active: { filter: { type: "none" } } },
  colors: MONTHLY_SERIES.map(s => s.color),
  plotOptions: {
    bar: {
      horizontal: isMobile.value,
      columnWidth: monthly.value.length > 6 ? "55%" : "35%",
      barHeight: "65%",
      borderRadius: 4,
      borderRadiusApplication: "end",
      borderRadiusWhenStacked: "last",
      dataLabels: {
        total: {
          enabled: true,
          offsetY: isMobile.value ? 0 : -2,
          offsetX: isMobile.value ? 4 : 0,
          style: { fontSize: "12px", fontWeight: 700, color: COLORS.text },
          formatter: (v?: string) => (Number(v) > 0 ? formatNum(Number(v)) : "")
        }
      }
    }
  },
  dataLabels: { enabled: false },
  legend: topLegend.value,
  grid: { borderColor: COLORS.grid, strokeDashArray: 3 },
  xaxis: {
    categories: monthly.value.map(m => m.label),
    axisBorder: { show: false },
    axisTicks: { show: false },
    labels: {
      style: { colors: COLORS.axis, fontSize: "12px" },
      hideOverlappingLabels: false,
      rotate: 0,
      // แท่งแนวนอน: แกน x เป็นตัวเลข
      ...(isMobile.value
        ? { formatter: (v: string) => formatNum(Number(v)) }
        : {})
    }
  },
  yaxis: {
    min: 0,
    forceNiceScale: true,
    labels: {
      style: { colors: COLORS.axis, fontSize: "12px" },
      ...(isMobile.value ? {} : { formatter: (v: number) => formatNum(v) })
    }
  },
  tooltip: {
    shared: true,
    intersect: false,
    y: { formatter: (v: number) => `${formatNum(v)} ราย` }
  }
}));

const monthlyLineOptions = computed<ApexOptions>(() => ({
  chart: {
    ...baseChart,
    events: { markerClick: (e, c, cfg) => selectMonth(pickIndex(e, c, cfg)) }
  },
  colors: MONTHLY_SERIES.map(s => s.color),
  stroke: { width: [2.5, 2.5, 2.5, 3], curve: "smooth" },
  markers: { size: 4, strokeWidth: 0, hover: { size: 6 } },
  dataLabels: {
    // ตัวเลขบนเส้นผลลบ (จอใหญ่) — ผลบวกดูจาก tooltip
    enabled: !isMobile.value,
    enabledOnSeries: [3],
    offsetY: -6,
    style: { fontSize: "10px", colors: [COLORS.negative] },
    background: { enabled: false },
    formatter: (v: number) => (v > 0 ? formatNum(v) : "")
  },
  // 2 แกน y: ปิดการจัดกลุ่ม legend ตามแกน ให้เรียงแถวเดียว
  legend: { ...topLegend.value, clusterGroupedSeries: false },
  grid: { borderColor: COLORS.grid, strokeDashArray: 3 },
  xaxis: monthAxis(monthly.value.map(m => m.label)),
  // 3 เส้นผลบวกใช้แกนซ้ายร่วมกัน, ผลลบใช้แกนขวา (ตัวเลขต่างกันหลายเท่า)
  yaxis: [
    {
      seriesName: "Anti-HCV",
      min: 0,
      forceNiceScale: true,
      title: {
        ...(isMobile.value ? {} : { text: "ผลบวก (ราย)" }),
        style: { color: COLORS.axis, fontSize: "11px", fontWeight: 600 }
      },
      labels: {
        style: { colors: COLORS.axis, fontSize: "11px" },
        formatter: formatNum
      }
    },
    { seriesName: "Anti-HCV", show: false },
    { seriesName: "Anti-HCV", show: false },
    {
      seriesName: "ผลเป็นลบ",
      opposite: true,
      min: 0,
      forceNiceScale: true,
      title: {
        ...(isMobile.value ? {} : { text: "ผลเป็นลบ (ราย)" }),
        style: { color: COLORS.negative, fontSize: "11px", fontWeight: 600 }
      },
      labels: {
        style: { colors: COLORS.negative, fontSize: "11px" },
        formatter: formatNum
      }
    }
  ],
  tooltip: {
    shared: true,
    intersect: false,
    y: {
      formatter: (v: number) =>
        v === null || v === undefined ? "-" : `${formatNum(v)} ราย`
    }
  }
}));

const monthlyOptions = computed(() =>
  monthlyChartType.value === "bar"
    ? monthlyBarOptions.value
    : monthlyLineOptions.value
);

const monthPickOptions = computed(() =>
  monthPicker(
    monthly.value,
    monthlyFy.value ? `ทั้งปีงบ ${monthlyFy.value}` : "ทั้งปีงบ"
  )
);

const selectedMonth = computed(() =>
  selectedMonthIdx.value === null
    ? null
    : (monthly.value[selectedMonthIdx.value] ?? null)
);

const pieSeries = computed(() => {
  const m = selectedMonth.value;
  return m ? MONTHLY_SERIES.map(s => m[s.key]) : monthlySum.value;
});
const pieTotal = computed(() => pieSeries.value.reduce((a, b) => a + b, 0));

const pieOptions = computed<ApexOptions>(() =>
  pieChartOptions(
    MONTHLY_SERIES.map(s => ({ label: s.name, color: s.color })),
    () => pieSeries.value,
    "ราย"
  )
);

/* =====================================================================
 * การมาตามนัด
 * ===================================================================== */

const apptCards = computed(() => {
  const a = appt.value;
  return [
    {
      key: "total",
      label: "นัดทั้งหมด",
      value: a.total_appointments,
      tone: "teal",
      icon: "event_note",
      rate: undefined
    },
    {
      key: "attended",
      label: "มาตามนัด",
      value: a.total_attended,
      tone: "green",
      icon: "how_to_reg",
      rate: a.attended_rate
    },
    {
      key: "missed",
      label: "ไม่มาตามนัด",
      value: a.total_missed,
      tone: "red",
      icon: "person_off",
      rate: a.missed_rate
    },
    {
      key: "pending",
      label: "อยู่ระหว่างนัด",
      value: a.total_pending,
      tone: "orange",
      icon: "schedule",
      rate: undefined
    }
  ] as const;
});

const hasApptByMonth = computed(() =>
  appt.value.by_month.some(m => m.total_appointments > 0)
);

const APPT_STATUS = [
  { key: "total_attended", name: "มาตามนัด", color: COLORS.attended },
  { key: "total_missed", name: "ไม่มาตามนัด", color: COLORS.missed },
  { key: "total_pending", name: "อยู่ระหว่างนัด", color: COLORS.apptPending }
] as const;

const apptMonthSeries = computed(() =>
  APPT_STATUS.map(st => ({
    name: st.name,
    data: appt.value.by_month.map(m => m[st.key])
  }))
);

/** null = ทั้งช่วงที่เลือก, ตัวเลข = index เดือนใน by_month */
const apptMonthIdx = ref<number | null>(null);
const apptMonthPick = monthModel(apptMonthIdx);
watch(
  () => appt.value.by_month,
  () => (apptMonthIdx.value = null)
);

function selectApptMonth(i?: number): void {
  if (i === undefined || i < 0) return;
  apptMonthIdx.value = apptMonthIdx.value === i ? null : i;
}

const apptMonthOptions = computed<ApexOptions>(() => ({
  chart: {
    ...baseChart,
    events: {
      markerClick: (e, c, cfg) => selectApptMonth(pickIndex(e, c, cfg))
    }
  },
  colors: APPT_STATUS.map(st => st.color),
  stroke: { width: 3, curve: "smooth" },
  markers: { size: 4, strokeWidth: 0, hover: { size: 6 } },
  dataLabels: {
    enabled: !isMobile.value,
    offsetY: -6,
    style: { fontSize: "10px" },
    background: { enabled: false },
    formatter: (v: number) => (v > 0 ? formatNum(v) : "")
  },
  legend: topLegend.value,
  grid: { borderColor: COLORS.grid, strokeDashArray: 3 },
  xaxis: monthAxis(appt.value.by_month.map(m => m.label)),
  yaxis: {
    min: 0,
    forceNiceScale: true,
    labels: {
      style: { colors: COLORS.axis, fontSize: "11px" },
      formatter: formatNum
    }
  },
  tooltip: {
    shared: true,
    intersect: false,
    y: { formatter: (v: number) => `${formatNum(v)} ครั้ง` }
  }
}));

const apptSelectedMonth = computed(() =>
  apptMonthIdx.value === null
    ? null
    : (appt.value.by_month[apptMonthIdx.value] ?? null)
);

const apptMonthPickOptions = computed(() =>
  monthPicker(
    appt.value.by_month,
    monthlyFy.value ? `ทั้งปีงบ ${monthlyFy.value}` : "ทั้งช่วงที่เลือก"
  )
);

/** เดือนที่เลือก หรือทั้งช่วง (= ตัวเลขบนการ์ดนัด) */
const apptPieSeries = computed(() => {
  const src: AppointmentCount = apptSelectedMonth.value ?? appt.value;
  return APPT_STATUS.map(st => src[st.key]);
});
const apptPieTotal = computed(() =>
  apptPieSeries.value.reduce((a, b) => a + b, 0)
);

const apptPieOptions = computed<ApexOptions>(() =>
  pieChartOptions(
    APPT_STATUS.map(st => ({ label: st.name, color: st.color })),
    () => apptPieSeries.value,
    "ครั้ง"
  )
);

/* =====================================================================
 * ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ
 * ===================================================================== */

const incCards = computed(() => {
  const i = incomplete.value;
  return [
    {
      key: "positive",
      label: "VN ผลบวก",
      value: i.total_positive_vns,
      patients: i.total_positive_patients,
      tone: "teal",
      icon: "coronavirus",
      rate: undefined
    },
    {
      key: "incomplete",
      label: "ตรวจยังไม่ครบ 3 อย่าง",
      value: i.total_incomplete_vns,
      patients: i.total_incomplete_patients,
      tone: "red",
      icon: "assignment_late",
      rate: i.incomplete_rate
    },
    {
      key: "none",
      label: "ยังไม่ได้ตรวจเลย",
      value: i.total_no_extra_labs,
      patients: undefined,
      tone: "orange",
      icon: "block",
      rate: pct(i.total_no_extra_labs, i.total_positive_vns)
    },
    {
      key: "partial",
      label: "ตรวจแล้วบางรายการ",
      value: i.total_partial_extra_labs,
      patients: undefined,
      tone: "purple",
      icon: "rule",
      rate: pct(i.total_partial_extra_labs, i.total_positive_vns)
    }
  ] as const;
});

/** จำนวน VN ที่ขาดแต่ละรายการ (VN เดียวขาดได้หลายรายการ) */
const missingChips = computed(() => {
  const i = incomplete.value;
  return [
    { key: "ast", label: "AST", value: i.missing_ast },
    { key: "alt", label: "ALT", value: i.missing_alt },
    { key: "plt", label: "PLT", value: i.missing_plt }
  ].filter(m => m.value > 0);
});

/** แสดงก่อน N รายการ ที่เหลือกด "แสดงทั้งหมด" */
const INC_PREVIEW = 8;
const incExpanded = ref(false);
watch(incomplete, () => (incExpanded.value = false));

const shownIncVisits = computed(() =>
  incExpanded.value
    ? incomplete.value.visits
    : incomplete.value.visits.slice(0, INC_PREVIEW)
);

/* =====================================================================
 * Anti-HCV บวก แต่ยังไม่ตรวจ HCV viral load
 * ===================================================================== */

const vlCards = computed(() => {
  const v = viralLoad.value;
  const all = v.total_positive;
  return [
    {
      key: "positive",
      label: "Anti-HCV บวก",
      value: all,
      tone: "purple",
      icon: "coronavirus",
      rate: undefined
    },
    {
      key: "done",
      label: "ตรวจ viral load แล้ว",
      value: v.total_vl_done,
      tone: "green",
      icon: "task_alt",
      rate: pct(v.total_vl_done, all)
    },
    {
      key: "waiting",
      label: "สั่งตรวจแล้ว รอผล",
      value: v.total_vl_waiting_result,
      tone: "orange",
      icon: "schedule",
      rate: pct(v.total_vl_waiting_result, all)
    },
    {
      key: "not_ordered",
      label: "ยังไม่ได้ตรวจ",
      value: v.total_vl_not_ordered,
      tone: "red",
      icon: "block",
      rate: pct(v.total_vl_not_ordered, all)
    }
  ] as const;
});

/* ----- กราฟ HCV viral load: รายเดือนในปีงบ / รายปีงบ (แท่งซ้อน 3 สถานะ) ----- */

type VlScale = "month" | "year";
const vlScale = ref<VlScale>("month");

/** ลำดับจากล่างขึ้นบน (ตรวจแล้วเป็นฐาน) — สีเดียวกับการ์ดสรุปด้านบน */
const VL_SERIES = [
  {
    key: "total_vl_done",
    name: "ตรวจ viral load แล้ว",
    color: COLORS.attended
  },
  {
    key: "total_vl_waiting_result",
    name: "สั่งตรวจแล้ว รอผล",
    color: COLORS.apptPending
  },
  {
    key: "total_vl_not_ordered",
    name: "ยังไม่ได้สั่งตรวจ",
    color: COLORS.missed
  }
] as const;

const vlPeriods = computed(() =>
  vlScale.value === "year" ? viralLoad.value.by_year : viralLoad.value.by_month
);

const hasVlChart = computed(() =>
  vlPeriods.value.some(p => p.total_positive > 0)
);

const vlChartNote = computed(() =>
  vlScale.value === "year"
    ? `ผู้ป่วย Anti-HCV บวกในแต่ละปีงบ (คนที่บวกหลายปีงบนับในทุกปีงบนั้น) · ${tapVerb.value}แท่งเพื่อเปลี่ยนไปดูปีงบนั้น`
    : `นับตามเดือนแรกที่ Anti-HCV บวก · ตัวเลขบนแท่ง = ผลบวกทั้งหมดของเดือน · ${tapVerb.value}แท่งเพื่อกรองรายชื่อด้านล่าง`
);

const vlChartSeries = computed(() =>
  VL_SERIES.map(s => ({
    name: s.name,
    data: vlPeriods.value.map(p =>
      vlScale.value === "month" && p.key > nowYm ? null : p[s.key]
    )
  }))
);

/** มือถือรายเดือน: แท่งแนวนอน → สูงตามจำนวนเดือน */
const vlChartHeight = computed(() =>
  isMobile.value && vlScale.value === "month"
    ? Math.max(240, vlPeriods.value.length * 34 + 100)
    : isMobile.value
      ? 280
      : 320
);

/** เดือนที่กดในกราฟ (null = ทุกเดือน) — กรองรายชื่อตามเดือนแรกที่ผลบวก */
const vlMonthIdx = ref<number | null>(null);
const vlMonthFilter = computed(() =>
  vlMonthIdx.value === null
    ? null
    : (viralLoad.value.by_month[vlMonthIdx.value] ?? null)
);

/** คลิกแท่ง: รายเดือน = กรองรายชื่อ (คลิกซ้ำ = ยกเลิก) · รายปีงบ = เปลี่ยนตัวกรองปีงบของหน้า */
function selectVlPeriod(i?: number): void {
  if (i === undefined || i < 0) return;
  if (vlScale.value === "month") {
    vlMonthIdx.value = vlMonthIdx.value === i ? null : i;
    return;
  }
  const fy = Number(viralLoad.value.by_year[i]?.key);
  if (!fy) return;
  quarter.value = "all";
  financialYear.value = fy; // watch → โหลดใหม่ทั้งหน้า
  vlScale.value = "month";
}

const vlChartOptions = computed<ApexOptions>(() => {
  const periods = vlPeriods.value;
  const horizontal = isMobile.value && vlScale.value === "month";
  const activeFy =
    vlScale.value === "year" ? String(financialYear.value ?? "") : "";
  return {
    chart: {
      ...baseChart,
      stacked: true,
      events: {
        dataPointSelection: (e, c, cfg) => selectVlPeriod(pickIndex(e, c, cfg))
      }
    },
    states: { active: { filter: { type: "none" } } },
    colors: VL_SERIES.map(s => s.color),
    plotOptions: {
      bar: {
        horizontal,
        columnWidth: periods.length > 6 ? "55%" : "35%",
        barHeight: "65%",
        borderRadius: 4,
        borderRadiusApplication: "end",
        borderRadiusWhenStacked: "last",
        dataLabels: {
          total: {
            enabled: true,
            offsetY: horizontal ? 0 : -2,
            offsetX: horizontal ? 4 : 0,
            style: { fontSize: "12px", fontWeight: 700, color: COLORS.text },
            formatter: (v?: string) =>
              Number(v) > 0 ? formatNum(Number(v)) : ""
          }
        }
      }
    },
    dataLabels: { enabled: false },
    legend: topLegend.value,
    grid: { borderColor: COLORS.grid, strokeDashArray: 3 },
    xaxis: {
      categories: periods.map(p =>
        vlScale.value === "year" && p.isCurrent
          ? `${p.label} (ปัจจุบัน)`
          : p.label
      ),
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        // รายปีงบ: ป้ายของปีงบที่หน้ากำลังแสดงเป็นสีหลัก
        style: {
          colors: activeFy
            ? periods.map(p =>
                p.key === activeFy ? COLORS.total : COLORS.axis
              )
            : COLORS.axis,
          fontSize: "12px"
        },
        hideOverlappingLabels: false,
        rotate: 0,
        ...(horizontal
          ? { formatter: (v: string) => formatNum(Number(v)) }
          : {})
      }
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: {
        style: { colors: COLORS.axis, fontSize: "12px" },
        ...(horizontal ? {} : { formatter: (v: number) => formatNum(v) })
      }
    },
    tooltip: {
      shared: true,
      intersect: false,
      y: {
        formatter: (v: number) =>
          v === null || v === undefined ? "-" : `${formatNum(v)} ราย`
      }
    }
  };
});

const vlExpanded = ref(false);
watch(viralLoad, () => {
  vlExpanded.value = false;
  vlMonthIdx.value = null;
});

/** รายชื่อที่ยังไม่มีผล viral load — กรองตามเดือนที่กดในกราฟ */
const vlPatients = computed(() => {
  const m = vlMonthFilter.value;
  return m
    ? viralLoad.value.patients.filter(p =>
        p.firstPositiveDate?.startsWith(m.key)
      )
    : viralLoad.value.patients;
});

const shownVlPatients = computed(() =>
  vlExpanded.value ? vlPatients.value : vlPatients.value.slice(0, INC_PREVIEW)
);

/* =====================================================================
 * Export Excel (ต้องติดตั้งก่อน: npm i xlsx)
 * ===================================================================== */

const exporting = ref(false);
const exportError = ref("");

async function exportExcel(): Promise<void> {
  if (exporting.value) return;
  exporting.value = true;
  exportError.value = "";
  try {
    const wb = XLSX.utils.book_new();

    const { from, to } = filterRange.value;
    const header = [
      ["สรุปผลคัดกรองไวรัสตับอักเสบ (นับผู้ป่วยไม่ซ้ำ HN)"],
      ["ตัวกรอง", chipText.value],
      [
        "ช่วงวันที่",
        from && to ? `${thaiDate(from)} – ${thaiDate(to)}` : "ทั้งหมด"
      ],
      [
        "วันที่ออกรายงาน",
        new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })
      ],
      []
    ];

    /** เพิ่มชีต: header + ตาราง + ความกว้างคอลัมน์ */
    const addSheet = (
      name: string,
      rows: (string | number)[][],
      widths: number[]
    ) => {
      const sheet = XLSX.utils.aoa_to_sheet([...header, ...rows]);
      sheet["!cols"] = widths.map(wch => ({ wch }));
      XLSX.utils.book_append_sheet(wb, sheet, name);
    };

    // ชีต 1: ผลคัดกรอง
    const t = totals.value;
    addSheet(
      "ผลคัดกรอง",
      [
        ["รายการ", "จำนวน (ราย)"],
        ["ทะเบียนผู้คัดกรองทั้งหมด", t.total_all_patients_hepatite],
        ["ผลเป็นบวก (รวม)", t.total_all_positive],
        ["  - Anti-HCV บวกอย่างเดียว", t.total_positive_anti_hcv],
        ["  - HBsAg บวกอย่างเดียว", t.total_positive_hbsag],
        ["  - บวกทั้ง HBsAg และ Anti-HCV", t.total_positive_both],
        ["ไม่พบเชื้อ", t.total_all_negative],
        ["ยังไม่มีผล", pendingCount.value]
      ],
      [36, 40]
    );

    // ชีต 2: รายเดือน (1 HN นับครั้งเดียว ณ เดือนแรกที่มาคัดกรอง → รวมแล้วเท่ากับชีต 1)
    addSheet(
      "รายเดือน",
      [
        ["เดือน", ...MONTHLY_SERIES.map(s => s.name)],
        ...monthly.value.map(m => [
          m.label,
          ...MONTHLY_SERIES.map(s => m[s.key])
        ]),
        ["รวม", ...monthlySum.value]
      ],
      [16, 12, 12, 24, 12]
    );

    // ชีต 3–4: การมาตามนัด รายปีงบ / รายเดือน
    const a = appt.value;
    const apptHead = [
      "นัดทั้งหมด",
      "มาตามนัด",
      "ไม่มาตามนัด",
      "อยู่ระหว่างนัด",
      "% มาตามนัด"
    ];
    const apptRow = (c: AppointmentCount) => [
      c.total_appointments,
      c.total_attended,
      c.total_missed,
      c.total_pending,
      c.attended_rate
    ];
    addSheet(
      "การมาตามนัด",
      [
        ["ปีงบ", ...apptHead],
        ...[...a.by_year]
          .sort((x, y) => y.financial_year - x.financial_year)
          .map(y => [y.financial_year, ...apptRow(y)]),
        ["รวม", ...apptRow(a)]
      ],
      [16, 14, 14, 14, 14, 14]
    );
    addSheet(
      "นัดรายเดือน",
      [
        ["เดือน", ...apptHead],
        ...a.by_month.map(m => [m.label, ...apptRow(m)]),
        ["รวม", ...apptRow(a)]
      ],
      [16, 14, 14, 14, 14, 14]
    );

    // ชีต 5: ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ
    const inc = incomplete.value;
    const mark = (v: IncompleteVisit, k: ExtraLabKey) =>
      v.labs.find(l => l.key === k)?.done ? "มีผล" : "ยังไม่มีผล";
    addSheet(
      "ตรวจแล็บประกอบไม่ครบ",
      [
        ["รายการ", "จำนวน (VN)"],
        ["VN ผลบวก (Anti-HCV / HBsAg)", inc.total_positive_vns],
        ["ตรวจ AST / ALT / PLT ยังไม่ครบ", inc.total_incomplete_vns],
        ["  - ยังไม่ได้ตรวจเลย", inc.total_no_extra_labs],
        ["  - ตรวจแล้วบางรายการ", inc.total_partial_extra_labs],
        ["ขาด AST", inc.missing_ast],
        ["ขาด ALT", inc.missing_alt],
        ["ขาด PLT", inc.missing_plt],
        [],
        ["HN", "VN", "เดือน", "AST", "ALT", "PLT"],
        ...inc.visits.map(v => [
          v.hn ?? "",
          v.vn,
          v.monthLabel,
          mark(v, "ast"),
          mark(v, "alt"),
          mark(v, "plt")
        ])
      ],
      [34, 16, 12, 12, 12, 12]
    );

    // ชีต 6: Anti-HCV บวก แต่ยังไม่ตรวจ HCV viral load
    const vl = viralLoad.value;
    addSheet(
      "ยังไม่ตรวจ HCV VL",
      [
        ["รายการ", "จำนวน (ราย)"],
        ["Anti-HCV บวก (Positive / Reactive / Detected)", vl.total_positive],
        ["ตรวจ HCV viral load แล้ว", vl.total_vl_done],
        ["สั่งตรวจแล้ว รอผล", vl.total_vl_waiting_result],
        ["ยังไม่ได้ตรวจ", vl.total_vl_not_ordered],
        [],
        [
          "HN",
          "ชื่อ-สกุล",
          "ผล Anti-HCV",
          "ผลบวกครั้งแรก",
          "ผ่านมา (วัน)",
          "สถานะ",
          "สั่ง viral load ล่าสุด"
        ],
        ...vl.patients.map(p => [
          p.hn,
          p.name ?? "",
          p.positiveResult ?? "",
          p.firstPositiveDate ? thaiDate(p.firstPositiveDate) : "",
          p.daysSincePositive ?? "",
          VL_STATUS[p.status].label,
          p.lastVlDate ? thaiDate(p.lastVlDate) : ""
        ])
      ],
      [34, 28, 18, 20, 12, 18, 20]
    );

    const fy = financialYear.value ?? "ทุกปี";
    const q = quarter.value === "all" ? "ทั้งปี" : `Q${quarter.value}`;
    XLSX.writeFile(
      wb,
      `สรุปคัดกรองไวรัสตับอักเสบ_${fy}_${q}.xlsx`.replace(/[\\/:*?"<>|]/g, "-")
    );
  } catch (err) {
    console.error("Export Excel ไม่สำเร็จ", err);
    exportError.value = "Export Excel ไม่สำเร็จ กรุณาลองใหม่";
  } finally {
    exporting.value = false;
  }
}

/* =====================================================================
 * ตัวเลขนับขึ้น (0 → ค่าจริง)
 * ===================================================================== */

const COUNT_UP_MS = 1000;

/** ค่าที่แสดงบนการ์ดระหว่าง animation (key: 's-xxx' การ์ดคัดกรอง, 'a-xxx' การ์ดนัด) */
const shown = reactive<Record<string, number>>({});
const rafIds = new Map<string, number>();

const prefersReducedMotion = (): boolean =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** นับจากค่าที่แสดงอยู่ไปจนถึง target แบบช้าลงตอนท้าย (ease-out) */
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
    shown[key] = Math.round(from + (target - from) * (1 - Math.pow(1 - t, 3)));
    if (t < 1) rafIds.set(key, requestAnimationFrame(step));
    else rafIds.delete(key);
  };
  rafIds.set(key, requestAnimationFrame(step));
}

const shownValue = (key: string): string => formatNum(shown[key] ?? 0);

// โหลดข้อมูลใหม่ (เปลี่ยนปีงบ/ไตรมาส) → นับจากค่าเดิมไปค่าใหม่
watch(
  () => statCards.value.map(s => [s.key, s.value] as const),
  pairs => pairs.forEach(([k, v]) => countUp(`s-${k}`, v))
);
watch(
  () => apptCards.value.map(c => [c.key, c.value] as const),
  pairs => pairs.forEach(([k, v]) => countUp(`a-${k}`, v))
);

watch(
  () => incCards.value.map(c => [c.key, c.value] as const),
  pairs => pairs.forEach(([k, v]) => countUp(`i-${k}`, v))
);
watch(
  () => vlCards.value.map(c => [c.key, c.value] as const),
  pairs => pairs.forEach(([k, v]) => countUp(`v-${k}`, v))
);

onBeforeUnmount(() => {
  controller?.abort();
  rafIds.forEach(id => cancelAnimationFrame(id));
  rafIds.clear();
});
</script>

<style scoped>
/* =====================================================================
   โทนเดียวกับ MainLayout (teal) · mobile-first
   - < 768px   : มือถือ (การ์ดตัวเลข 2 คอลัมน์, กราฟซ้อนกัน)
   - 768–1023  : แท็บเล็ต (การ์ดตัวเลข 2+3, กราฟซ้อนกัน)
   - ≥ 1024    : เดสก์ท็อป (การ์ดตัวเลข 5 คอลัมน์, กราฟคู่กัน)
   ===================================================================== */

.db-page {
  --db-bg: #f4f6f9;
  --db-surface: #fff;
  --db-surface-alt: #f7fafa;
  --db-border: #e6ecef;
  --db-divider: #eef2f4;
  --db-text: #0f172a;
  --db-heading: #0b3d3a;
  --db-text-subtle: #5b6b7a;
  --db-text-muted: #7c8798;
  --db-text-faint: #9aa4b2;
  --db-accent: #0f766e;
  --db-accent-strong: #115e59;
  --db-accent-soft: #ccfbf1;
  --db-accent-faint: #effaf8;
  --db-radius: 16px;
  --db-shadow-sm:
    0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.05);
  --db-shadow-md: 0 10px 24px rgba(15, 23, 42, 0.08);

  min-height: 100%;
  padding: 12px 12px 28px;
  background: var(--db-bg);
  font-family:
    "IBM Plex Sans Thai", "Sarabun", "Noto Sans Thai", system-ui, sans-serif;
  color: #334155;
}

.db-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 1360px;
  margin: 0 auto;
}

.db-muted {
  color: var(--db-text-faint);
}

/* ----- Hero ----- */
.db-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 18px 16px 16px;
  overflow: hidden;
  border-radius: 20px;
  background: linear-gradient(125deg, #0b3d3a 0%, #0f766e 55%, #14a196 100%);
  color: #fff;
  box-shadow: 0 12px 28px rgba(15, 118, 110, 0.22);
  isolation: isolate;
}

/* วงกลมตกแต่ง */
.db-hero::before,
.db-hero::after {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  content: "";
  pointer-events: none;
}

.db-hero::before {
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

.db-hero::after {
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

.db-hero__top {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.db-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #99f6e4;
}

.db-hero__eyebrow .q-icon {
  color: #fda4af;
}

.db-hero__title {
  margin: 0;
  font-size: clamp(1.2rem, 1rem + 1vw, 1.65rem);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: normal;
}

.db-hero__sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin: 6px 0 0;
  font-size: 0.84rem;
  line-height: 1.5;
  color: #ccfbf1;
}

.db-hero__range {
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

.db-hero__kpis {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.db-kpi {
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

.db-kpi__label {
  font-size: 0.74rem;
  font-weight: 600;
  color: #ccfbf1;
}

.db-kpi__value {
  font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2rem);
  font-weight: 800;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.db-kpi__value small {
  margin-left: 2px;
  font-size: 0.55em;
  font-weight: 700;
  opacity: 0.85;
}

.db-kpi__note {
  overflow: hidden;
  font-size: 0.7rem;
  color: #a7f3d0;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ตัวกรอง: แผงขาวโปร่งในการ์ด hero
   มือถือ:  [ปีงบ..............][↻]
            [ไตรมาส..............]
            [     Export Excel    ]   */
.db-filter {
  display: grid;
  grid-template-areas:
    "year    refresh"
    "quarter quarter"
    "export  export";
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.12);
}

.db-filter__year {
  grid-area: year;
  min-width: 0;
}

.db-filter__quarter {
  grid-area: quarter;
  min-width: 0;
}

.db-filter__export {
  grid-area: export;
}

.db-filter :deep(.q-field--outlined .q-field__control) {
  border-radius: 10px;
}

.db-filter :deep(.q-field--outlined .q-field__control::before) {
  border-color: transparent;
}

.db-btn-light {
  min-height: 40px;
  border-radius: 10px;
  background: #fff !important;
  color: var(--db-accent-strong) !important;
  font-weight: 700;
}

/* ปุ่มวงกลมพื้นโปร่ง ให้เห็นชัดบนพื้น hero (เดิมเป็นไอคอนลอย ๆ แทบมองไม่เห็น) */
.db-filter__refresh {
  grid-area: refresh;
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

.db-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.26);
}

/* ระหว่างโหลดใหม่ (มีข้อมูลเก่าอยู่แล้ว): จางลงแทนการแสดง skeleton ซ้ำ */
.is-refreshing {
  opacity: 0.55;
  transition: opacity 0.2s ease;
  pointer-events: none;
}

.db-error {
  background: #fdecec;
  color: #b42318;
}

/* ----- Stat cards ----- */
.db-stats,
.db-appt-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

/* มือถือ: "ทะเบียนทั้งหมด" เต็มแถว แล้วอีก 4 ใบเป็น 2×2 */
.db-stat--k-screened {
  grid-column: 1 / -1;
}

.db-stat {
  --tone: #0f766e;
  --tone-bg: #effaf8;
  --tone-strong: #0b3d3a;

  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 14px;
  overflow: hidden;
  background: var(--db-surface);
  border: 1px solid var(--db-border);
  border-radius: var(--db-radius);
  box-shadow: var(--db-shadow-sm);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

/* เส้นสีด้านซ้าย + แสงจาง ๆ มุมขวาบน */
.db-stat::before {
  position: absolute;
  inset: 14px auto 14px 0;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--tone);
  content: "";
}

.db-stat::after {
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
  .db-stat:hover {
    transform: translateY(-2px);
    box-shadow: var(--db-shadow-md);
  }
}

.db-stat--teal {
  --tone: #0d9488;
  --tone-bg: #ccfbf1;
  --tone-strong: #0b3d3a;
}

.db-stat--rose {
  --tone: #e11d48;
  --tone-bg: #ffe4e9;
  --tone-strong: #9f1239;
}

.db-stat--red {
  --tone: #dc2626;
  --tone-bg: #fee2e2;
  --tone-strong: #b42318;
}

.db-stat--purple {
  --tone: #7c3aed;
  --tone-bg: #ede9fe;
  --tone-strong: #5b21b6;
}

.db-stat--green {
  --tone: #16a34a;
  --tone-bg: #dcfce7;
  --tone-strong: #137a4b;
}

.db-stat--orange {
  --tone: #ea580c;
  --tone-bg: #ffedd5;
  --tone-strong: #b45309;
}

.db-stat__head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  min-height: 2.6em;
}

.db-stat__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--tone-bg);
  color: var(--tone);
}

.db-stat__label {
  font-size: 0.8rem;
  font-weight: 600;
  line-height: 1.35;
  color: #475569;
  overflow-wrap: anywhere;
}

.db-stat__value {
  position: relative;
  z-index: 1;
  font-size: clamp(1.6rem, 1.2rem + 1.6vw, 2.25rem);
  font-weight: 800;
  line-height: 1.1;
  color: var(--tone-strong);
  font-variant-numeric: tabular-nums;
}

.db-stat__unit {
  position: relative;
  z-index: 1;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--db-text-muted);
}

.db-stat__unit b {
  color: var(--tone);
}

.db-stat__meter {
  height: 5px;
  margin-top: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--db-divider);
}

.db-stat__meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--tone);
  transition: width 0.8s ease;
}

/* ----- Section การมาตามนัด ----- */
.db-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
}

.db-section__title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 1.12rem;
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: normal;
  color: var(--db-heading);
}

.db-section__icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: linear-gradient(135deg, #22c55e, #15803d);
  color: #fff;
  box-shadow: 0 4px 10px rgba(22, 163, 74, 0.25);
}

.db-section__note {
  font-size: 0.8rem;
  color: var(--db-text-subtle);
}

/* section แล็บประกอบไม่ครบ: ไอคอนโทนส้ม */
.db-section__icon--warn {
  background: linear-gradient(135deg, #f97316, #c2410c);
  box-shadow: 0 4px 10px rgba(234, 88, 12, 0.25);
}

/* section HCV viral load: ไอคอนโทนม่วง (สีเดียวกับ Anti-HCV) */
.db-section__icon--hcv {
  background: linear-gradient(135deg, #8b5cf6, #6d28d9);
  box-shadow: 0 4px 10px rgba(124, 58, 237, 0.25);
}

/* ----- Cards ----- */
.db-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 14px;
  background: var(--db-surface);
  border: 1px solid var(--db-border);
  border-radius: var(--db-radius);
  box-shadow: var(--db-shadow-sm);
}

.db-card__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--db-heading);
}

.db-card__icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--db-accent-faint);
  color: var(--db-accent);
}

.db-card__head {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.db-card__head-text {
  min-width: 0;
}

.db-card__note {
  margin: 4px 0 0;
  font-size: 0.78rem;
  line-height: 1.45;
  color: var(--db-text-muted);
}

.db-seg {
  align-self: stretch;
  overflow: hidden;
  border: 1px solid var(--db-border);
  border-radius: 10px;
}

.db-seg :deep(.q-btn) {
  flex: 1 1 0;
  min-height: 36px;
  padding: 4px 12px;
  font-size: 0.8rem;
  font-weight: 600;
}

.db-charts {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

.db-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 200px;
  text-align: center;
  font-size: 0.88rem;
  color: var(--db-text-faint);
}

.db-empty--sm {
  min-height: 220px;
}

/* ----- ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ ----- */
.db-card__icon--warn {
  background: #fff1e6;
  color: #c2410c;
}

.db-count {
  padding: 2px 10px;
  border-radius: 999px;
  background: #fff1e6;
  font-size: 0.72rem;
  font-weight: 700;
  color: #c2410c;
}

.db-missing {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.db-missing__chip {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 4px 10px;
  border: 1px solid #fecaca;
  border-radius: 999px;
  background: #fef2f2;
  font-size: 0.76rem;
  font-weight: 600;
  color: #b42318;
  white-space: nowrap;
}

.db-missing__chip b {
  font-variant-numeric: tabular-nums;
}

.db-inc {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.db-inc__list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.db-inc__item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--db-divider);
  border-left: 3px solid #f97316;
  border-radius: 10px;
  background: var(--db-surface-alt);
}

.db-inc__who {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.db-inc__hn {
  align-self: flex-start;
  font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--db-accent);
  text-decoration: none;
}

.db-inc__hn:hover {
  text-decoration: underline;
}

.db-inc__hn:focus-visible {
  outline: 2px solid var(--db-accent);
  outline-offset: 2px;
  border-radius: 4px;
}

.db-inc__hn--none {
  color: var(--db-text-faint);
}

.db-inc__meta {
  overflow: hidden;
  font-size: 0.74rem;
  color: var(--db-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.db-inc__labs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.db-inc__lab {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.6;
}

.db-inc__lab--done {
  background: #dcfce7;
  color: #137a4b;
}

.db-inc__lab--miss {
  background: #fee2e2;
  color: #b42318;
}

.db-inc__more {
  align-self: center;
  color: var(--db-accent);
  font-weight: 600;
}

/* ----- Anti-HCV บวก แต่ยังไม่ตรวจ HCV viral load ----- */
.db-card__icon--hcv {
  background: #ede9fe;
  color: #6d28d9;
}

.db-count--hcv {
  background: #ede9fe;
  color: #6d28d9;
}

.db-inc__item--hcv {
  border-left-color: #8b5cf6;
}

.db-inc__name {
  overflow: hidden;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--db-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.db-inc__tests {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.db-test {
  padding: 0 7px;
  border-radius: 6px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.7;
}

.db-test--hbv {
  background: #fee2e2;
  color: #b42318;
}

.db-test--hcv {
  background: #ede9fe;
  color: #6d28d9;
}

.db-vl {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 3px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
}

.db-vl--not_ordered {
  background: #fee2e2;
  color: #b42318;
}

.db-vl--waiting_result {
  background: #ffedd5;
  color: #b45309;
}

/* ----- Donut + legend ----- */
.db-donut {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  gap: 8px;
}

.db-donut__chart {
  min-width: 0;
}

.db-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.db-legend li {
  display: grid;
  grid-template-columns: 12px minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--db-surface-alt);
  font-size: 0.86rem;
}

.db-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.db-legend__label {
  font-weight: 600;
  color: var(--db-text);
}

.db-legend__value {
  font-weight: 700;
  color: #334155;
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}

.db-legend__count {
  font-weight: 500;
  color: var(--db-text-muted);
}

.db-legend__bar {
  grid-column: 2 / -1;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--db-divider);
}

.db-legend__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
}

/* ----- รายเดือน: กราฟหลัก + วงกลม ----- */
.db-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.db-split__main,
.db-split__side {
  min-width: 0;
}

.db-split__main :deep(.apexcharts-bar-area),
.db-split__main :deep(.apexcharts-marker) {
  cursor: pointer;
}

.db-split__side {
  display: flex;
  flex-direction: column;
  padding: 12px;
  border: 1px solid var(--db-divider);
  border-radius: 14px;
  background: var(--db-surface-alt);
}

.db-pie__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 40px;
}

.db-pie__select {
  flex: 0 1 190px;
  min-width: 0;
}

.db-pie__select :deep(.q-field__control) {
  border-radius: 10px;
}

.db-pie__title {
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--db-heading);
}

.db-pie__hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  text-align: center;
  margin: auto 0 0;
  font-size: 0.74rem;
  color: var(--db-text-faint);
}

/* ----- Quick menu ----- */
.db-menu {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

.db-menu__item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--db-border);
  border-radius: 14px;
  color: var(--db-text);
  text-decoration: none;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}

@media (hover: hover) {
  .db-menu__item:hover {
    border-color: color-mix(in srgb, var(--db-accent) 40%, #fff);
    box-shadow: var(--db-shadow-md);
    transform: translateY(-2px);
  }

  .db-menu__item:hover .db-menu__arrow {
    color: var(--db-accent);
    transform: translateX(2px);
  }
}

.db-menu__item:active {
  background: var(--db-accent-faint);
}

.db-menu__item:focus-visible {
  outline: 2px solid var(--db-accent);
  outline-offset: 2px;
}

.db-menu__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--c) 12%, #fff);
  color: var(--c);
}

.db-menu__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}

.db-menu__label {
  font-size: 0.86rem;
  font-weight: 700;
}

.db-menu__caption {
  overflow: hidden;
  font-size: 0.72rem;
  color: var(--db-text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.db-menu__arrow {
  flex: none;
  color: #cbd5e1;
  transition:
    color 0.15s,
    transform 0.15s;
}

/* ===================== แท็บเล็ต ≥ 768px ===================== */
@media (min-width: 768px) {
  .db-page {
    padding: 20px 18px 36px;
  }

  .db-container {
    gap: 16px;
  }

  .db-hero {
    gap: 18px;
    padding: 24px 24px 18px;
  }

  .db-hero__top {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }

  .db-hero__kpis {
    flex: none;
    grid-template-columns: repeat(2, 170px);
  }

  /* ปีงบ | ไตรมาส | Export | โหลดใหม่ ในแถวเดียว */
  .db-filter {
    grid-template-areas: "year quarter export refresh";
    grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) auto auto;
    gap: 12px;
  }

  /* 6 คอลัมน์: แถวแรก 2 ใบ (ใบละ 3), แถวสอง 3 ใบ (ใบละ 2) */
  .db-stats {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 12px;
  }

  .db-stats .db-stat {
    grid-column: span 2;
  }

  .db-stats .db-stat--k-screened,
  .db-stats .db-stat--k-positive {
    grid-column: span 3;
  }

  .db-stat {
    padding: 16px 18px;
  }

  .db-stat__label {
    font-size: 0.84rem;
  }

  .db-appt-stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }

  .db-inc__list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .db-missing {
    flex-shrink: 0;
    justify-content: flex-end;
  }

  .db-section {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .db-card {
    padding: 18px 20px;
  }

  .db-card__head {
    flex-direction: row;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }

  .db-card__note {
    margin-left: 38px;
  }

  .db-seg {
    flex-shrink: 0;
    align-self: flex-start;
  }

  .db-donut {
    grid-template-columns: minmax(220px, 1fr) minmax(0, 1fr);
    gap: 16px;
  }

  .db-menu {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
}

/* ===================== เดสก์ท็อป ≥ 1024px ===================== */
@media (min-width: 1024px) {
  .db-page {
    padding: 24px 24px 40px;
  }

  .db-hero__kpis {
    grid-template-columns: repeat(2, 190px);
  }

  .db-stats {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  .db-stats .db-stat,
  .db-stats .db-stat--k-screened,
  .db-stats .db-stat--k-positive {
    grid-column: auto;
  }

  .db-charts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  /* กราฟหลัก 2 ส่วน : วงกลม 1 ส่วน */
  .db-split {
    grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
    gap: 16px;
  }

  .db-menu {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  /* เมนูด่วน 5 ช่อง: ไอคอนบน ข้อความล่าง */
  .db-menu__item {
    flex-direction: column;
    align-items: center;
    padding: 18px 10px;
    text-align: center;
  }

  .db-menu__text {
    align-items: center;
  }

  .db-menu__caption {
    white-space: normal;
  }

  .db-menu__arrow {
    display: none;
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .db-filter__refresh,
  .db-btn-light {
    min-width: 44px;
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .db-stat,
  .db-menu__item,
  .db-menu__arrow,
  .db-stat__meter span,
  .is-refreshing {
    transition: none;
  }
}
</style>

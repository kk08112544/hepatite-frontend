<template>
  <q-page class="db-page">
    <div class="db-container" :aria-busy="busy">
      <!-- ===================== Hero + ตัวกรอง ===================== -->
      <header class="db-hero">
        <div class="db-hero__intro">
          <p class="db-brand">
            <span class="db-brand__mark"
              >HepCare<span aria-hidden="true">+</span></span
            >
            <span class="db-brand__tag">Better Liver Better Life</span>
          </p>
          <h1 class="db-hero__title">
            <span>ภาพรวมการคัดกรอง</span><span>ไวรัสตับอักเสบ</span>
          </h1>
          <p class="db-hero__sub">
            ติดตามผู้ป่วยตั้งแต่คัดกรอง ตรวจประเมินตับ ยืนยันผล HCV
            จนถึงการมาตามนัด นับเป็นราย (HN ไม่ซ้ำ)
          </p>
          <p class="db-hero__range">
            <q-icon name="event" size="16px" aria-hidden="true" />
            {{ chipText
            }}<template v-if="rangeText"> ({{ rangeText }})</template>
          </p>
        </div>

        <!-- เส้นทางการดูแลผู้ป่วย: แต่ละขั้นเหลือกี่ราย · สีเหลืองอมส้ม = ผู้ป่วยที่ยังหลุดจากขั้นนั้น -->
        <ol class="db-cascade" aria-label="เส้นทางการดูแลผู้ป่วย">
          <li v-for="c in cascade" :key="c.key" class="db-cascade__step">
            <button
              type="button"
              class="db-cascade__btn"
              :aria-label="c.aria"
              @click="goPage(c.page)"
            >
              <span class="db-cascade__label">{{ c.label }}</span>
              <span class="db-cascade__value">
                <q-skeleton v-if="!c.ready" type="text" width="72px" dark />
                <template v-else
                  >{{ c.display }}<small>{{ c.unit }}</small></template
                >
              </span>
              <span
                v-if="c.done !== undefined"
                class="db-cascade__bar"
                aria-hidden="true"
              >
                <span
                  :style="{ width: `${c.ready ? clampPct(c.done) : 0}%` }"
                />
              </span>
              <span
                class="db-cascade__note"
                :class="{ 'is-gap': c.ready && c.gap }"
              >
                {{ c.ready ? c.note : "\u00a0" }}
              </span>
            </button>
          </li>
        </ol>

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

      <!-- ===================== ทางลัด: ขั้นตอน 1–4 ตามเส้นทางการดูแล (มือถือเลื่อนแนวนอนได้) ===================== -->
      <nav class="db-stages" aria-label="ไปยังหัวข้อ">
        <div v-for="g in STAGES" :key="g.id" class="db-stages__group">
          <a
            :href="`#${g.id}`"
            class="db-stages__item"
            @click.prevent="scrollToSection(g.id)"
          >
            <span class="db-stages__num" aria-hidden="true">{{ g.n }}</span>
            {{ g.label }}
          </a>
          <a
            v-for="sub in g.subs"
            :key="sub.id"
            :href="`#${sub.id}`"
            class="db-stages__sub"
            @click.prevent="scrollToSection(sub.id)"
          >
            {{ sub.label }}
          </a>
        </div>
      </nav>

      <!-- ===================== การ์ดผลคัดกรอง ===================== -->
      <div id="sec-screening" class="db-section">
        <h2 class="db-section__title">
          <span class="db-section__num" aria-hidden="true">1</span>
          ผลการคัดกรองไวรัสตับอักเสบ
        </h2>
        <span class="db-section__note">
          นับเป็นราย (HN ไม่ซ้ำ · ผลล่าสุดในช่วงที่เลือก) · "อย่างเดียว" =
          ตรวจรายการเดียว · "ทั้ง 2" = ตรวจทั้ง HBsAg และ Anti-HCV
        </span>
      </div>

      <div class="db-stats" :class="{ 'is-refreshing': loading && loaded }">
        <div
          v-for="s in statCards"
          :key="s.key"
          class="db-stat db-stat--link"
          :class="[`db-stat--${s.tone}`, `db-stat--k-${s.key}`]"
          role="link"
          tabindex="0"
          :aria-label="`${s.label} ${s.value} ราย — ${PAGES.lab.cta}`"
          @click="goPage('lab')"
          @keydown.enter.prevent="goPage('lab')"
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
          <!-- แยกย่อย (ผู้ตรวจคัดกรอง แยกตามผล) -->
          <ul v-if="s.items?.length && loaded" class="db-stat__items">
            <li v-for="i in s.items" :key="i.label">
              <span>{{ i.label }}</span>
              <b>{{ formatNum(i.value) }}</b>
            </li>
          </ul>
          <span class="db-stat__go" aria-hidden="true">
            {{ PAGES.lab.cta }} <q-icon name="arrow_forward" size="14px" />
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

      <!-- ===================== ผู้ตรวจคัดกรอง แยกตามผล ===================== -->
      <section id="sec-detail" class="db-card" aria-labelledby="db-h-detail">
        <div class="db-card__head">
          <div class="db-card__head-text">
            <h2 id="db-h-detail" class="db-card__title">
              <span class="db-card__icon"
                ><q-icon name="fact_check" size="18px"
              /></span>
              ผู้ตรวจคัดกรอง แยกตามผล — เปรียบเทียบรายปีงบประมาณ
            </h2>
            <p class="db-card__note">
              ราย = HN ไม่ซ้ำ · ผลล่าสุดในปีงบ (ทั้งปี ไม่สนไตรมาส) ·
              "อย่างเดียว" = ตรวจรายการเดียว แล้วผลเป็น + / − · "ทั้ง 2" =
              ตรวจทั้ง Anti-HCV และ HBsAg แยกตามผล · ทุกช่องไม่ซ้อนกัน
              (ยังไม่มีผล = ไม่นับ)
            </p>
          </div>
        </div>

        <!-- รายปีงบประมาณ (ทั้งปีงบ ไม่สนไตรมาส) — กราฟแท่งซ้อน 3 กราฟ -->
        <div
          v-if="detailYears.length"
          class="db-yearcharts"
          :class="{ 'is-refreshing': loading }"
        >
          <div v-for="c in yearCharts" :key="c.key" class="db-yearchart">
            <h3 class="db-yearchart__title">
              <span class="db-dot" :style="{ background: c.color }" />
              {{ c.title }}
            </h3>
            <p class="db-card__note">{{ c.note }}</p>
            <apexchart
              type="bar"
              :height="isMobile ? 280 : 320"
              :options="c.options"
              :series="c.series"
            />
          </div>
        </div>
        <div v-else class="db-empty db-empty--xs">
          <q-icon
            :name="loading ? 'hourglass_top' : 'inventory_2'"
            size="28px"
          />
          {{ loading ? "กำลังโหลด..." : "ยังไม่มีข้อมูลรายปีงบ" }}
        </div>
      </section>

      <!-- ===================== ผู้ป่วยรายเดือน ===================== -->
      <section id="sec-monthly" class="db-card" aria-labelledby="db-h-monthly">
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
              <q-chip
                v-if="selectedMonth"
                dense
                removable
                class="db-pie__month"
                @remove="selectedMonthIdx = null"
              >
                {{ selectedMonth.label }}
              </q-chip>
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
              }}{{
                monthlyChartType === "bar" ? "แท่ง" : "จุด"
              }}ในกราฟเพื่อดูรายเดือน (ซ้ำ = กลับไปทั้งช่วง)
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
      <div id="sec-labs" class="db-section">
        <h2 class="db-section__title">
          <span class="db-section__num" aria-hidden="true">2</span>
          ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ
        </h2>
        <span class="db-section__note">
          นับเป็นราย (1 คน = 1 ราย · ใช้รอบคัดกรองล่าสุด) · ตรวจครบ = มีผลทั้ง 3
          รายการใน VN เดียวกัน
        </span>
      </div>

      <div
        class="db-appt-stats db-appt-stats--3"
        :class="{ 'is-refreshing': incLoading && incLoaded }"
      >
        <div
          v-for="c in incCards"
          :key="c.key"
          class="db-stat db-stat--link"
          :class="`db-stat--${c.tone}`"
          role="link"
          tabindex="0"
          :aria-label="`${c.label} ${c.value} ${c.unit} — ${PAGES.fib.cta}`"
          @click="goPage('fib')"
          @keydown.enter.prevent="goPage('fib')"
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
            {{ c.unit
            }}<template v-if="c.patients !== undefined && incLoaded">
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
          <span class="db-stat__go" aria-hidden="true">
            {{ PAGES.fib.cta }} <q-icon name="arrow_forward" size="14px" />
          </span>
        </div>
      </div>

      <!-- กราฟ ALT / AST / PLT รายเดือน + วงกลมสัดส่วน (แบบเดียวกับ HCV viral load) -->
      <section class="db-card" aria-labelledby="db-h-extra">
        <div class="db-card__head">
          <div class="db-card__head-text">
            <h2 id="db-h-extra" class="db-card__title">
              <span class="db-card__icon db-card__icon--warn"
                ><q-icon name="show_chart" size="18px"
              /></span>
              ALT / AST / PLT รายเดือน
              <template v-if="monthlyFy"> · ปีงบ {{ monthlyFy }}</template>
            </h2>
            <p class="db-card__note">
              นับเป็นราย ตามเดือนของผลบวกล่าสุด · เส้นประ =
              ผู้ป่วยผลบวกทั้งหมดของเดือน ·
              {{ tapVerb }}จุดเพื่อดูสัดส่วนเดือนนั้น
            </p>
          </div>
        </div>

        <div
          v-if="hasIncChart"
          class="db-split"
          :class="{ 'is-refreshing': incLoading }"
        >
          <div class="db-split__main">
            <apexchart
              :key="`inc-month-${isMobile}`"
              type="line"
              :height="isMobile ? 300 : 340"
              :options="incChartOptions"
              :series="incChartSeries"
            />
          </div>

          <aside class="db-split__side">
            <div class="db-pie__head">
              <span class="db-pie__title">สัดส่วน</span>
              <q-chip
                v-if="incSelectedMonth"
                dense
                removable
                class="db-pie__month"
                @remove="incMonthIdx = null"
              >
                {{ incSelectedMonth.label }}
              </q-chip>
            </div>
            <apexchart
              v-if="incPieTotal > 0"
              type="pie"
              :height="isMobile ? 300 : 320"
              :options="incPieOptions"
              :series="incPieSeries"
            />
            <div v-else class="db-empty db-empty--sm">
              ไม่มีผู้ป่วยผลบวกในเดือนนี้
            </div>
            <p class="db-pie__hint">
              <q-icon name="touch_app" size="14px" />
              {{ tapVerb }}จุดในกราฟเพื่อดูรายเดือน (ซ้ำ = กลับไปทั้งช่วง)
            </p>
          </aside>
        </div>
        <div v-else class="db-empty">
          <q-icon
            :name="incLoading ? 'hourglass_top' : 'inventory_2'"
            size="28px"
          />
          {{ incLoading ? "กำลังโหลด..." : "ไม่พบผู้ป่วยผลบวกในช่วงที่เลือก" }}
        </div>
      </section>

      <!-- ===================== Anti-HCV บวก แต่ยังไม่ตรวจ HCV viral load ===================== -->
      <div id="sec-vl" class="db-section">
        <h2 class="db-section__title">
          <span class="db-section__num" aria-hidden="true">3</span>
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
          class="db-stat db-stat--link"
          :class="`db-stat--${c.tone}`"
          role="link"
          tabindex="0"
          :aria-label="`${c.label} ${c.value} ราย — ${PAGES.lab.cta}`"
          @click="goPage('lab')"
          @keydown.enter.prevent="goPage('lab')"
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
          <span class="db-stat__go" aria-hidden="true">
            {{ PAGES.lab.cta }} <q-icon name="arrow_forward" size="14px" />
          </span>
        </div>
      </div>

      <section class="db-card" aria-labelledby="db-h-vl">
        <div class="db-card__head">
          <div class="db-card__head-text">
            <h2 id="db-h-vl" class="db-card__title">
              <span class="db-card__icon db-card__icon--hcv"
                ><q-icon name="show_chart" size="18px"
              /></span>
              HCV viral load รายเดือน
              <template v-if="monthlyFy"> · ปีงบ {{ monthlyFy }}</template>
            </h2>
            <p class="db-card__note">{{ vlChartNote }}</p>
          </div>
        </div>

        <!-- กราฟเส้นแต่ละเดือนในปีงบ + วงกลมสัดส่วนของเดือนที่เลือก (แบบเดียวกับการมาตามนัด) -->
        <div
          v-if="hasVlChart"
          class="db-split"
          :class="{ 'is-refreshing': vlLoading }"
        >
          <div class="db-split__main">
            <apexchart
              :key="`vl-month-${isMobile}`"
              type="line"
              :height="isMobile ? 300 : 340"
              :options="vlChartOptions"
              :series="vlChartSeries"
            />
          </div>

          <aside class="db-split__side">
            <div class="db-pie__head">
              <span class="db-pie__title">สัดส่วน</span>
              <q-chip
                v-if="vlSelectedMonth"
                dense
                removable
                class="db-pie__month"
                @remove="vlMonthIdx = null"
              >
                {{ vlSelectedMonth.label }}
              </q-chip>
            </div>
            <apexchart
              v-if="vlPieTotal > 0"
              type="pie"
              :height="isMobile ? 300 : 320"
              :options="vlPieOptions"
              :series="vlPieSeries"
            />
            <div v-else class="db-empty db-empty--sm">
              ไม่มีผู้ป่วย Anti-HCV บวกในเดือนนี้
            </div>
            <p class="db-pie__hint">
              <q-icon name="touch_app" size="14px" />
              {{ tapVerb }}จุดในกราฟเพื่อดูรายเดือน (ซ้ำ = กลับไปทั้งช่วง)
            </p>
          </aside>
        </div>
        <div v-else class="db-empty">
          <q-icon
            :name="vlLoading ? 'hourglass_top' : 'inventory_2'"
            size="28px"
          />
          {{
            vlLoading
              ? "กำลังโหลด..."
              : "ไม่พบผู้ป่วย Anti-HCV บวกในช่วงที่เลือก"
          }}
        </div>
      </section>

      <!-- ===================== การมาตามนัด ===================== -->
      <div id="sec-appt" class="db-section">
        <h2 class="db-section__title">
          <span class="db-section__num" aria-hidden="true">4</span>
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

      <!-- สถานะนัดที่บันทึก (db2) — ตัวเลขเดียวกับการ์ดหน้าทะเบียนการนัด -->
      <div class="db-subsection">
        <h3 class="db-subsection__title">
          <q-icon name="fact_check" size="18px" /> สถานะนัดที่บันทึก
        </h3>
        <span class="db-section__note"
          >นัดที่ออกจากระบบนี้ · ปีงบดูจากวันนัด · ตรงกับหน้าทะเบียนการนัด</span
        >
      </div>
      <div
        class="db-status-stats"
        :class="{ 'is-refreshing': apptLoading && apptLoaded }"
      >
        <div
          v-for="c in apptStatusCards"
          :key="c.key"
          class="db-stat db-stat--link"
          :class="`db-stat--${c.tone}`"
          role="link"
          tabindex="0"
          :aria-label="`${c.label} ${c.value} นัด — ${PAGES.appt.cta}`"
          @click="goAppointments(c.status)"
          @keydown.enter.prevent="goAppointments(c.status)"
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
            shownValue(`st-${c.key}`)
          }}</span>
          <span class="db-stat__unit"
            >นัด<template v-if="c.rate !== undefined">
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
          <span class="db-stat__go" aria-hidden="true">
            {{ PAGES.appt.cta }} <q-icon name="arrow_forward" size="14px" />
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
              สถานะนัด รายเดือน
              <template v-if="monthlyFy"> · ปีงบ {{ monthlyFy }}</template>
            </h2>
            <p class="db-card__note">
              สถานะที่บันทึกในทะเบียนการนัด · เดือนดูจากวันนัด ·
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
              <q-chip
                v-if="apptSelectedMonth"
                dense
                removable
                class="db-pie__month"
                @remove="apptMonthIdx = null"
              >
                {{ apptSelectedMonth.label }}
              </q-chip>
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
              {{ tapVerb }}จุดในกราฟเพื่อดูรายเดือน (ซ้ำ = กลับไปทั้งช่วง)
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
    </div>

    <!-- ปุ่มกลับขึ้นด้านบน (แสดงเมื่อเลื่อนลงมา) -->
    <q-page-scroller
      position="bottom-right"
      :scroll-offset="480"
      :offset="[16, 16]"
    >
      <q-btn
        fab-mini
        unelevated
        icon="keyboard_arrow_up"
        class="db-totop"
        aria-label="กลับขึ้นด้านบน"
      />
    </q-page-scroller>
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
import { useRouter } from "vue-router";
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
  negHbv: "#5eead4", // ลบ HBsAg
  negHcv: "#2dd4bf", // ลบ Anti-HCV
  negBoth: "#0f766e", // ลบทั้งคู่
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

/**
 * ทางลัดไปยังหัวข้อ (id ตรงกับ section ใน template)
 * เลข 1–4 = ลำดับในเส้นทางการดูแล: คัดกรอง → ตรวจประเมินตับ → ยืนยัน HCV → ติดตามนัด
 */
const STAGES = [
  {
    n: 1,
    id: "sec-screening",
    label: "ผลคัดกรอง",
    subs: [
      { id: "sec-detail", label: "รายปีงบ" },
      { id: "sec-monthly", label: "รายเดือน" }
    ]
  },
  { n: 2, id: "sec-labs", label: "AST / ALT / PLT", subs: [] },
  { n: 3, id: "sec-vl", label: "HCV viral load", subs: [] },
  { n: 4, id: "sec-appt", label: "การมาตามนัด", subs: [] }
] as const;

/** เลื่อนไปยังหัวข้อ (ไม่ใส่ #hash ใน URL เพื่อไม่ให้ชนกับ hash router) */
function scrollToSection(id: string): void {
  const reduce =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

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
  /** ไม่พบเชื้อ (มีผลลบอย่างน้อย 1 ครั้ง — ซ้อนกับผลบวกได้ เหมือนหน้าผลแล็บ) */
  total_all_negative: number;
  /** ผลลบ HBsAg อย่างเดียว */
  total_negative_hbsag: number;
  /** ผลลบ Anti-HCV อย่างเดียว (รวม HCV viral load Not Detected) */
  total_negative_anti_hcv: number;
  /** ผลลบทั้ง HBsAg และ Anti-HCV */
  total_negative_both: number;
}

/** ช่วงวันที่ที่ backend ใช้จริง */
interface FilterRange {
  from?: string | undefined;
  to?: string | undefined;
}

/** ผู้ตรวจคัดกรองแยกตามผล (backend: screening_detail) — ราย = HN ไม่ซ้ำ */
interface ScreeningDetail {
  tested_hbsag: number;
  tested_anti_hcv: number;
  tested_both: number;
  tested_hbsag_only: number;
  tested_anti_hcv_only: number;
  tested_total: number;
  anti_hcv_pos: number;
  hbsag_pos: number;
  both_pos: number;
  anti_hcv_neg: number;
  hbsag_neg: number;
  both_neg: number;
  hbsag_pos_anti_hcv_neg: number;
  hbsag_neg_anti_hcv_pos: number;
}

interface TotalHepatiteResponse {
  filter?: FilterRange | null;
  TotalHepatite?:
    | (Partial<TotalHepatite> & {
        date_from?: string;
        date_to?: string;
        screening_detail?: Partial<
          Record<keyof ScreeningDetail, unknown>
        > | null;
        by_year?: Array<{
          financial_year?: number | string;
          screening_detail?: Partial<
            Record<keyof ScreeningDetail, unknown>
          > | null;
        }>;
      })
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
  by_status: Record<ApptStatusCode, number>;
  /** ทุกสถานะ + ยังไม่มีสถานะ */
  by_status_total: number;
  /** นัดที่ยังไม่มีสถานะ (ไม่มีใน db2) */
  no_status: number;
  month: string;
  label: string;
}

/** สถานะนัดที่บันทึก (db2.appointment · enum AppointmentStatus) */
const APPT_STATUS_CODES = [
  "SCHEDULED",
  "IN_TREATMENT",
  "WAITING_DRUG",
  "ATTENDED",
  "MISSED",
  "CURED",
  "OTHER"
] as const;
type ApptStatusCode = (typeof APPT_STATUS_CODES)[number];
/** ตัวกรองพิเศษของหน้าทะเบียนการนัด: นัดที่ยังไม่มีสถานะ */
const NO_STATUS = "NONE" as const;
type ApptCardStatus = ApptStatusCode | typeof NO_STATUS;

interface AppointmentStatus extends AppointmentCount {
  attend_window_days: number;
  by_month: AppointmentMonth[];
  by_year: (AppointmentCount & { financial_year: number })[];
  /** จำนวนนัดแต่ละสถานะที่บันทึก */
  by_status: Record<ApptStatusCode, number>;
  /** นัดทุกสถานะ + ยังไม่มีสถานะ (= การ์ดนัดทั้งหมดของหน้าทะเบียนการนัด) */
  by_status_total: number;
  /** นัดที่ยังไม่มีสถานะ (ไม่มีใน db2) */
  no_status: number;
}

type RawApptCount = Partial<Record<keyof AppointmentCount, number | string>>;

interface AppointmentStatusResponse {
  AppointmentStatus?:
    | (RawApptCount & {
        attend_window_days?: number | string;
        by_month?: (RawApptCount & {
          month?: string;
          label?: string;
          by_status?: Partial<Record<ApptStatusCode, number | string>> | null;
          by_status_total?: number | string;
          no_status?: number | string;
        })[];
        by_year?: (RawApptCount & { financial_year?: number | string })[];
        by_status?: Partial<Record<ApptStatusCode, number | string>> | null;
        by_status_total?: number | string;
        no_status?: number | string;
      })
    | null;
}

/** VN ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ (GET /dashboard/positiveIncompleteLabs) */
interface IncompleteCount {
  total_positive_vns: number;
  total_positive_patients: number;
  total_complete_vns: number;
  total_complete_patients: number;
  total_incomplete_vns: number;
  total_incomplete_patients: number;
  total_no_extra_labs: number;
  total_no_extra_labs_patients: number;
  total_partial_extra_labs: number;
  total_partial_extra_labs_patients: number;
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

/** 1 เดือนของกราฟ ALT / AST / PLT (by_month จาก backend) */
interface IncompleteMonth extends IncompleteCount {
  key: string; // 'YYYY-MM'
  label: string; // 'ต.ค. 69'
}

interface IncompleteLabs extends IncompleteCount {
  visits: IncompleteVisit[];
  by_month: IncompleteMonth[];
}

type RawIncompleteVisit = {
  vn?: string;
  hn?: string | null;
  month?: string;
  has_ast?: boolean | number;
  has_alt?: boolean | number;
  has_plt?: boolean | number;
};

type RawIncompleteCount = Partial<
  Record<keyof IncompleteCount, number | string>
>;

type RawIncomplete = RawIncompleteCount & {
  visits?: RawIncompleteVisit[];
  by_month?: (RawIncompleteCount & { month?: string; label?: string })[];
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
    total_all_negative: num(t?.total_all_negative),
    total_negative_hbsag: num(t?.total_negative_hbsag),
    total_negative_anti_hcv: num(t?.total_negative_anti_hcv),
    total_negative_both: num(t?.total_negative_both)
  };
}

function toDetail(
  d?: Partial<Record<keyof ScreeningDetail, unknown>> | null
): ScreeningDetail {
  return {
    tested_hbsag: num(d?.tested_hbsag),
    tested_anti_hcv: num(d?.tested_anti_hcv),
    tested_both: num(d?.tested_both),
    tested_hbsag_only: num(d?.tested_hbsag_only),
    tested_anti_hcv_only: num(d?.tested_anti_hcv_only),
    tested_total: num(d?.tested_total),
    anti_hcv_pos: num(d?.anti_hcv_pos),
    hbsag_pos: num(d?.hbsag_pos),
    both_pos: num(d?.both_pos),
    anti_hcv_neg: num(d?.anti_hcv_neg),
    hbsag_neg: num(d?.hbsag_neg),
    both_neg: num(d?.both_neg),
    hbsag_pos_anti_hcv_neg: num(d?.hbsag_pos_anti_hcv_neg),
    hbsag_neg_anti_hcv_pos: num(d?.hbsag_neg_anti_hcv_pos)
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

function toIncompleteCount(r?: RawIncompleteCount | null): IncompleteCount {
  return {
    total_positive_vns: num(r?.total_positive_vns),
    total_positive_patients: num(r?.total_positive_patients),
    // backend รุ่นก่อนไม่มี → คำนวณจาก ผลบวก − ไม่ครบ
    total_complete_vns:
      r?.total_complete_vns !== undefined
        ? num(r.total_complete_vns)
        : Math.max(
            num(r?.total_positive_vns) - num(r?.total_incomplete_vns),
            0
          ),
    total_complete_patients: num(r?.total_complete_patients),
    total_incomplete_vns: num(r?.total_incomplete_vns),
    total_incomplete_patients: num(r?.total_incomplete_patients),
    total_no_extra_labs: num(r?.total_no_extra_labs),
    total_no_extra_labs_patients: num(r?.total_no_extra_labs_patients),
    total_partial_extra_labs: num(r?.total_partial_extra_labs),
    total_partial_extra_labs_patients: num(
      r?.total_partial_extra_labs_patients
    ),
    missing_ast: num(r?.missing_ast),
    missing_alt: num(r?.missing_alt),
    missing_plt: num(r?.missing_plt),
    incomplete_rate: num(r?.incomplete_rate)
  };
}

function toIncomplete(r?: RawIncomplete | null): IncompleteLabs {
  return {
    ...toIncompleteCount(r),
    by_month: (r?.by_month ?? []).map(m => ({
      ...toIncompleteCount(m),
      key: String(m.month ?? ""),
      label: m.label ?? monthLabel(m.month)
    })),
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

function toByStatus(
  raw?: Partial<Record<ApptStatusCode, number | string>> | null
): Record<ApptStatusCode, number> {
  return Object.fromEntries(
    APPT_STATUS_CODES.map(c => [c, num(raw?.[c])])
  ) as Record<ApptStatusCode, number>;
}

function emptyAppt(): AppointmentStatus {
  return {
    ...toApptCount(null),
    attend_window_days: 0,
    by_month: [],
    by_year: [],
    by_status: toByStatus(null),
    by_status_total: 0,
    no_status: 0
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
/** ผู้ตรวจคัดกรองแยกตามผล */
const detail = ref<ScreeningDetail>(toDetail(null));
/** backend ส่ง screening_detail มาแล้ว (รุ่นเก่าไม่มี → ซ่อนการ์ด) */
const detailLoaded = ref(false);
/** ผู้ตรวจคัดกรองแยกตามผล รายปีงบ (ใหม่ → เก่า) */
const detailYears = ref<(ScreeningDetail & { financial_year: number })[]>([]);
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
        detail.value = toDetail(t.screening_detail);
        detailLoaded.value = !!t.screening_detail;
        detailYears.value = (t.by_year ?? [])
          .filter(y => !!y.screening_detail)
          .map(y => ({
            financial_year: num(y.financial_year),
            ...toDetail(y.screening_detail)
          }))
          .sort((a, b) => b.financial_year - a.financial_year);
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
            ...toApptCount(m),
            by_status: toByStatus(m.by_status),
            by_status_total: num(m.by_status_total),
            no_status: num(m.no_status)
          })),
          by_year: (a.by_year ?? []).map(y => ({
            financial_year: num(y.financial_year),
            ...toApptCount(y)
          })),
          by_status: toByStatus(a.by_status),
          by_status_total: num(a.by_status_total),
          no_status: num(a.no_status)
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
/** การ์ด "ผู้ตรวจคัดกรอง แยกตามผล" — 4 กลุ่ม */
const detailGroups = computed(() => {
  const d = detail.value;
  return [
    {
      title: "ผู้ตรวจ",
      tone: "tested",
      // อย่างเดียว / ทั้ง 2 ไม่ซ้อนกัน — เหมือนการ์ดหน้าผลตรวจ
      items: [
        { label: "HBsAg อย่างเดียว", value: d.tested_hbsag_only },
        { label: "Anti-HCV อย่างเดียว", value: d.tested_anti_hcv_only },
        { label: "ตรวจทั้ง 2", value: d.tested_both },
        { label: "รวมผู้ตรวจ", value: d.tested_total }
      ]
    },
    {
      title: "ผลบวก (+)",
      tone: "pos",
      items: [
        { label: "HBsAg อย่างเดียว +", value: d.hbsag_pos },
        { label: "Anti-HCV อย่างเดียว +", value: d.anti_hcv_pos },
        { label: "ตรวจทั้ง 2: + ทั้ง 2", value: d.both_pos }
      ]
    },
    {
      title: "ผลลบ (−)",
      tone: "neg",
      items: [
        { label: "HBsAg อย่างเดียว −", value: d.hbsag_neg },
        { label: "Anti-HCV อย่างเดียว −", value: d.anti_hcv_neg },
        { label: "ตรวจทั้ง 2: − ทั้ง 2", value: d.both_neg }
      ]
    },
    {
      title: "ตรวจทั้ง 2: ผลต่างกัน",
      tone: "mixed",
      items: [
        { label: "HBsAg + / Anti-HCV −", value: d.hbsag_pos_anti_hcv_neg },
        { label: "HBsAg − / Anti-HCV +", value: d.hbsag_neg_anti_hcv_pos }
      ]
    }
  ];
});

/* ----- กราฟรายปีงบ (ผู้ตรวจคัดกรอง แยกตามผล) ----- */

/** สีของกลุ่มที่ไม่มีใน COLORS */

const YEAR_COLORS = {
  hbsagOnly: "#f97316", // ผู้ตรวจ HBsAg อย่างเดียว

  hcvOnly: "#8b5cf6", // ผู้ตรวจ Anti-HCV อย่างเดียว

  tested2: "#14b8a6", // ผู้ตรวจทั้ง 2

  hbsagPosMixed: "#fb923c", // ทั้ง 2: HBsAg + / Anti-HCV −

  hcvPosMixed: "#c084fc" // ทั้ง 2: HBsAg − / Anti-HCV +
} as const;

/** ปีงบเก่า → ใหม่ */

const yearsAsc = computed(() => detailYears.value.slice().reverse());

/** แท่งซ้อน + ยอดรวมบนแท่ง · แกน x = ปีงบ */

function yearStackOptions(colors: string[]): ApexOptions {
  return {
    chart: { ...baseChart, stacked: true },

    colors,

    plotOptions: {
      bar: {
        columnWidth: isMobile.value ? "60%" : "50%",

        borderRadius: 6,

        borderRadiusApplication: "end",

        borderRadiusWhenStacked: "last",

        dataLabels: {
          total: {
            enabled: true,

            offsetY: -4,

            style: { fontSize: FS.total, fontWeight: 700, color: COLORS.text },

            formatter: (v?: string) => formatNum(Number(v ?? 0))
          }
        }
      }
    },

    dataLabels: { enabled: false },

    legend: { ...topLegend.value, horizontalAlign: "left" },

    grid: { borderColor: COLORS.grid, strokeDashArray: 3 },

    xaxis: {
      categories: yearsAsc.value.map(y => `ปีงบ ${y.financial_year}`),

      axisBorder: { show: false },

      axisTicks: { show: false },

      labels: { style: { colors: COLORS.axis, fontSize: FS.axis } }
    },

    yaxis: {
      min: 0,

      forceNiceScale: true,

      labels: {
        style: { colors: COLORS.axis, fontSize: FS.axis },
        formatter: (v: number) => formatNum(v)
      }
    },

    tooltip: {
      shared: true,
      intersect: false,
      y: { formatter: (v: number) => `${formatNum(v)} ราย` }
    }
  };
}

/** 3 กราฟ: ผู้ตรวจ / ผลบวก (รวมผลต่างกัน) / ผลลบ */

const yearCharts = computed(() => {
  const ys = yearsAsc.value;

  const series = (
    items: { name: string; pick: (y: ScreeningDetail) => number }[]
  ) => items.map(i => ({ name: i.name, data: ys.map(i.pick) }));

  return [
    {
      key: "tested",

      title: "ผู้ตรวจคัดกรอง",

      note: "ตัวเลขบนแท่ง = รวมผู้ตรวจของปีงบ",

      color: YEAR_COLORS.tested2,

      series: series([
        { name: "HBsAg อย่างเดียว", pick: y => y.tested_hbsag_only },

        { name: "Anti-HCV อย่างเดียว", pick: y => y.tested_anti_hcv_only },

        { name: "ตรวจทั้ง 2", pick: y => y.tested_both }
      ]),

      options: yearStackOptions([
        YEAR_COLORS.hbsagOnly,
        YEAR_COLORS.hcvOnly,
        YEAR_COLORS.tested2
      ])
    },

    {
      key: "positive",

      title: "ผลบวก (+)",

      note: "ตัวเลขบนแท่ง = รวมผู้ที่ผลบวก (ตรวจอย่างเดียว + ตรวจทั้ง 2 รวมผลต่างกัน)",

      color: COLORS.hbv,

      series: series([
        { name: "HBsAg อย่างเดียว +", pick: y => y.hbsag_pos },

        { name: "Anti-HCV อย่างเดียว +", pick: y => y.anti_hcv_pos },

        { name: "ทั้ง 2: + / +", pick: y => y.both_pos },

        {
          name: "ทั้ง 2: HBsAg + / Anti-HCV −",
          pick: y => y.hbsag_pos_anti_hcv_neg
        },

        {
          name: "ทั้ง 2: HBsAg − / Anti-HCV +",
          pick: y => y.hbsag_neg_anti_hcv_pos
        }
      ]),

      options: yearStackOptions([
        COLORS.hbv,

        COLORS.hcv,

        COLORS.both,

        YEAR_COLORS.hbsagPosMixed,

        YEAR_COLORS.hcvPosMixed
      ])
    },

    {
      key: "negative",

      title: "ผลลบ (−)",

      note: "ตัวเลขบนแท่ง = รวมผู้ที่ผลลบ",

      color: COLORS.negBoth,

      series: series([
        { name: "HBsAg อย่างเดียว −", pick: y => y.hbsag_neg },

        { name: "Anti-HCV อย่างเดียว −", pick: y => y.anti_hcv_neg },

        { name: "ทั้ง 2: − / −", pick: y => y.both_neg }
      ]),

      options: yearStackOptions([COLORS.negHbv, COLORS.negHcv, COLORS.negBoth])
    }
  ];
});

const positiveRate = computed(() =>
  pct(totals.value.total_all_positive, totals.value.total_all_patients_hepatite)
);

/** ช่วงวันที่จริงที่ backend ใช้ (แสดงใน hero) */
const rangeText = computed(() => {
  const { from, to } = filterRange.value;
  return from && to ? `${thaiDate(from)} – ${thaiDate(to)}` : "";
});

/** ค่าเริ่มต้นร่วมของทุกกราฟ */
/** ฟอนต์ของกราฟ (ต้องตรงกับ --db-font ใน <style>) */
const CHART_FONT =
  '"IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai", "Sarabun", system-ui, sans-serif';

/** ขนาดตัวอักษรในกราฟ — มือถือเล็กลงเล็กน้อยแต่ไม่ต่ำกว่า 11px */
const FS = {
  get axis() {
    return isMobile.value ? "11px" : "12px";
  },
  get label() {
    return isMobile.value ? "11px" : "12px";
  },
  legend: "13px",
  total: "13px"
} as const;

const baseChart = {
  fontFamily: CHART_FONT,
  toolbar: { show: false },
  zoom: { enabled: false }
};

/** legend ด้านบนของกราฟ */
const topLegend = computed<NonNullable<ApexOptions["legend"]>>(() => ({
  show: true,
  position: "top",
  horizontalAlign: isMobile.value ? "center" : "right",
  fontSize: FS.legend,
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
    style: { colors: COLORS.axis, fontSize: FS.axis },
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
    chart: { fontFamily: CHART_FONT },
    labels: items.map(i => i.label),
    colors: items.map(i => i.color),
    stroke: { width: 2, colors: ["#fff"] },
    legend: {
      show: true,
      position: "bottom",
      fontSize: FS.legend,
      markers: { size: 6 },
      formatter: (name: string, opts?: { seriesIndex: number }) =>
        `${name}: ${formatNum(values()[opts?.seriesIndex ?? 0] ?? 0)}`
    },
    dataLabels: {
      enabled: true,
      style: { fontSize: FS.axis, fontWeight: 700 },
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

/* ----- ผู้ตรวจคัดกรอง แยกตามผล (screening_detail) → การ์ด / วงกลม / แท่ง ----- */

/** ยอดรวมของแต่ละกลุ่ม (ไม่ซ้อนกัน · รวม 5 กลุ่ม = ผู้ตรวจทั้งหมด) */
const detailSums = computed(() => {
  const d = detail.value;
  const positive = d.hbsag_pos + d.anti_hcv_pos + d.both_pos;
  const negative = d.hbsag_neg + d.anti_hcv_neg + d.both_neg;
  const mixed = d.hbsag_pos_anti_hcv_neg + d.hbsag_neg_anti_hcv_pos;
  const tested = d.tested_total;
  return {
    tested,
    positive,
    negative,
    mixed,
    pending: Math.max(tested - positive - negative - mixed, 0)
  };
});

type StatItem = { label: string; value: number };
type StatCard = {
  key: string;
  label: string;
  value: number;
  tone: string;
  icon: string;
  share: number | undefined;
  items?: StatItem[];
};

const statCards = computed<StatCard[]>(() => {
  const t = totals.value;

  // backend รุ่นเก่า (ไม่มี screening_detail) → การ์ดแบบเดิม
  if (!detailLoaded.value) {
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
    ];
  }

  const d = detail.value;
  const sum = detailSums.value;
  const all = sum.tested;
  return [
    {
      key: "screened",
      label: "ผู้ตรวจคัดกรองทั้งหมด",
      value: all,
      tone: "teal",
      icon: "groups",
      share: undefined,
      items: [
        { label: "HBsAg อย่างเดียว", value: d.tested_hbsag_only },
        { label: "Anti-HCV อย่างเดียว", value: d.tested_anti_hcv_only },
        { label: "ตรวจทั้ง 2", value: d.tested_both }
      ]
    },
    {
      key: "positive",
      label: "ผลบวก (+)",
      value: sum.positive,
      tone: "rose",
      icon: "coronavirus",
      share: pct(sum.positive, all),
      items: [
        { label: "HBsAg อย่างเดียว +", value: d.hbsag_pos },
        { label: "Anti-HCV อย่างเดียว +", value: d.anti_hcv_pos },
        { label: "ตรวจทั้ง 2: + ทั้ง 2", value: d.both_pos }
      ]
    },
    {
      key: "negative",
      label: "ผลลบ (−)",
      value: sum.negative,
      tone: "teal",
      icon: "verified",
      share: pct(sum.negative, all),
      items: [
        { label: "HBsAg อย่างเดียว −", value: d.hbsag_neg },
        { label: "Anti-HCV อย่างเดียว −", value: d.anti_hcv_neg },
        { label: "ตรวจทั้ง 2: − ทั้ง 2", value: d.both_neg }
      ]
    },
    {
      key: "mixed",
      label: "ตรวจทั้ง 2: ผลต่างกัน",
      value: sum.mixed,
      tone: "orange",
      icon: "compare_arrows",
      share: pct(sum.mixed, all),
      items: [
        { label: "HBsAg + / Anti-HCV −", value: d.hbsag_pos_anti_hcv_neg },
        { label: "HBsAg − / Anti-HCV +", value: d.hbsag_neg_anti_hcv_pos }
      ]
    },
    {
      key: "pending",
      label: "ยังไม่มีผล",
      value: sum.pending,
      tone: "info",
      icon: "hourglass_top",
      share: pct(sum.pending, all),
      // ผู้ตรวจแต่ละกลุ่ม − คนที่จัดเข้า + / − / ผลต่างกันแล้ว (รวม 3 แถว = ยังไม่มีผล)
      items: [
        {
          label: "HBsAg อย่างเดียว",
          value: Math.max(d.tested_hbsag_only - d.hbsag_pos - d.hbsag_neg, 0)
        },
        {
          label: "Anti-HCV อย่างเดียว",
          value: Math.max(
            d.tested_anti_hcv_only - d.anti_hcv_pos - d.anti_hcv_neg,
            0
          )
        },
        {
          label: "ตรวจทั้ง 2",
          value: Math.max(
            d.tested_both -
              d.both_pos -
              d.both_neg -
              d.hbsag_pos_anti_hcv_neg -
              d.hbsag_neg_anti_hcv_pos,
            0
          )
        }
      ]
    }
  ];
});

/* ----- Donut: แต่ละชิ้นไม่ซ้อนกัน รวมกันเท่ากับคัดกรองทั้งหมด ----- */

const donutItems = computed(() => {
  const t = totals.value;
  // ผู้ตรวจคัดกรอง แยกตามผล — 9 ชิ้นไม่ซ้อนกัน รวม = ผู้ตรวจทั้งหมด
  if (detailLoaded.value) {
    const d = detail.value;
    const list = [
      {
        label: "HBsAg อย่างเดียว +",
        value: d.hbsag_pos,
        color: COLORS.hbv as string
      },
      {
        label: "Anti-HCV อย่างเดียว +",
        value: d.anti_hcv_pos,
        color: COLORS.hcv
      },
      { label: "ทั้ง 2: + / +", value: d.both_pos, color: COLORS.both },
      {
        label: "ทั้ง 2: HBsAg + / Anti-HCV −",
        value: d.hbsag_pos_anti_hcv_neg,
        color: "#fb923c"
      },
      {
        label: "ทั้ง 2: HBsAg − / Anti-HCV +",
        value: d.hbsag_neg_anti_hcv_pos,
        color: "#c084fc"
      },
      { label: "HBsAg อย่างเดียว −", value: d.hbsag_neg, color: COLORS.negHbv },
      {
        label: "Anti-HCV อย่างเดียว −",
        value: d.anti_hcv_neg,
        color: COLORS.negHcv
      },
      { label: "ทั้ง 2: − / −", value: d.both_neg, color: COLORS.negBoth }
    ];
    if (detailSums.value.pending > 0) {
      list.push({
        label: "ยังไม่มีผล",
        value: detailSums.value.pending,
        color: COLORS.pending
      });
    }
    return list;
  }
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
    // ผลลบแยกชนิด (backend รุ่นเก่าไม่ส่ง → แสดงรวมเป็น "ไม่พบเชื้อ")
    ...(t.total_negative_hbsag +
      t.total_negative_anti_hcv +
      t.total_negative_both >
    0
      ? [
          {
            label: "HBsAg ลบ",
            value: t.total_negative_hbsag,
            color: COLORS.negHbv
          },
          {
            label: "Anti-HCV ลบ",
            value: t.total_negative_anti_hcv,
            color: COLORS.negHcv
          },
          {
            label: "ลบทั้งคู่",
            value: t.total_negative_both,
            color: COLORS.negBoth
          }
        ]
      : [
          {
            label: "ไม่พบเชื้อ",
            value: t.total_all_negative,
            color: COLORS.negative
          }
        ])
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

/** ตัวหารของวงกลม: ผู้ตรวจทั้งหมด (แยกตามผล) / ทะเบียนผู้คัดกรอง (แบบเดิม) */
const donutTotal = computed(() =>
  detailLoaded.value
    ? detailSums.value.tested
    : totals.value.total_all_patients_hepatite
);

const donutLegend = computed(() =>
  donutItems.value.map(i => ({
    ...i,
    percent: pct(i.value, donutTotal.value).toFixed(1)
  }))
);

const donutOptions = computed<ApexOptions>(() => ({
  chart: { fontFamily: CHART_FONT },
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
            fontFamily: CHART_FONT,
            color: COLORS.axis
          },
          value: {
            show: true,
            offsetY: 4,
            fontSize: isMobile.value ? "18px" : "22px",
            fontWeight: 800,
            color: COLORS.text,
            formatter: (v: string) => `${formatNum(Number(v))} ราย`
          },
          total: {
            show: true,
            showAlways: true,
            label: "ผู้ตรวจทั้งหมด",
            fontSize: "13px",
            color: COLORS.axis,
            formatter: () => `${formatNum(donutTotal.value)} ราย`
          }
        }
      }
    }
  }
}));

/* ----- Bar: ผู้ป่วยที่พบเชื้อ ----- */

const barItems = computed(() => {
  const t = totals.value;
  // ผู้ตรวจคัดกรอง แยกตามผล: ผลบวกทุกกลุ่ม (ไม่ซ้อนกัน) + บวกรวม
  if (detailLoaded.value) {
    const d = detail.value;
    return [
      {
        label: ["HBsAg", "อย่างเดียว"],
        value: d.hbsag_pos,
        color: COLORS.hbv as string
      },
      {
        label: ["Anti-HCV", "อย่างเดียว"],
        value: d.anti_hcv_pos,
        color: COLORS.hcv
      },
      { label: ["ทั้ง 2", "+ / +"], value: d.both_pos, color: COLORS.both },
      {
        label: ["HBsAg +", "Anti-HCV −"],
        value: d.hbsag_pos_anti_hcv_neg,
        color: "#fb923c"
      },
      {
        label: ["HBsAg −", "Anti-HCV +"],
        value: d.hbsag_neg_anti_hcv_pos,
        color: "#c084fc"
      },
      {
        label: "บวกรวม",
        value: detailSums.value.positive + detailSums.value.mixed,
        color: COLORS.total
      }
    ];
  }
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
    style: { fontSize: FS.label, colors: [COLORS.text] },
    formatter: (v: number) => formatNum(v)
  },
  grid: { borderColor: COLORS.grid, strokeDashArray: 3 },
  xaxis: {
    categories: barItems.value.map(b => b.label),
    axisBorder: { show: false },
    axisTicks: { show: false },
    labels: { style: { colors: COLORS.axis, fontSize: FS.axis }, trim: false }
  },
  yaxis: {
    min: 0,
    forceNiceScale: true,
    labels: {
      style: { colors: COLORS.axis, fontSize: FS.axis },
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

/** null = ทั้งปีงบ, ตัวเลข = index ของเดือนใน monthly */
const selectedMonthIdx = ref<number | null>(null);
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
          style: { fontSize: FS.total, fontWeight: 700, color: COLORS.text },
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
      style: { colors: COLORS.axis, fontSize: FS.axis },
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
      style: { colors: COLORS.axis, fontSize: FS.axis },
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
    style: { fontSize: FS.label, colors: [COLORS.negative] },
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
        style: { color: COLORS.axis, fontSize: FS.axis, fontWeight: 600 }
      },
      labels: {
        style: { colors: COLORS.axis, fontSize: FS.axis },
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
        style: { color: COLORS.negative, fontSize: FS.axis, fontWeight: 600 }
      },
      labels: {
        style: { colors: COLORS.negative, fontSize: FS.axis },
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

/** สถานะนัด → ข้อความ / ไอคอน / สี (ตรงกับหน้าทะเบียนการนัด) */
const APPT_STATUS_META: Record<
  ApptStatusCode,
  { label: string; icon: string; tone: string }
> = {
  SCHEDULED: { label: "อยู่ระหว่างการนัด", icon: "event_note", tone: "info" },
  IN_TREATMENT: {
    label: "อยู่ระหว่างการรักษา",
    icon: "healing",
    tone: "indigo"
  },
  WAITING_DRUG: { label: "รอรับยา", icon: "hourglass_top", tone: "amber" },
  ATTENDED: { label: "มาตามนัด", icon: "how_to_reg", tone: "green" },
  MISSED: { label: "ขาดนัด", icon: "person_off", tone: "rose" },
  CURED: { label: "รักษาหาย", icon: "verified", tone: "teal" },
  OTHER: { label: "อื่นๆ", icon: "more_horiz", tone: "slate" }
};

/** 9 การ์ด: นัดทั้งหมด + 1 ใบต่อ 1 สถานะ + ยังไม่มีสถานะ (เหมือนหน้าทะเบียนการนัด) */
const apptStatusCards = computed(() => {
  const a = appt.value;
  const all = a.by_status_total;
  return [
    {
      key: "total",
      label: "นัดทั้งหมด",
      value: all,
      tone: "teal",
      icon: "event_note",
      rate: undefined,
      status: null
    },
    ...APPT_STATUS_CODES.map(code => ({
      key: code,
      ...APPT_STATUS_META[code],
      value: a.by_status[code],
      rate: pct(a.by_status[code], all),
      status: code as ApptCardStatus | null
    })),
    {
      key: "no_status",
      label: "ยังไม่มีสถานะ",
      value: a.no_status,
      tone: "orange",
      icon: "help_outline",
      rate: pct(a.no_status, all),
      status: NO_STATUS as ApptCardStatus | null
    }
  ];
});

const router = useRouter();

/**
 * หน้าปลายทางของการ์ดแต่ละกลุ่ม (path ตรงกับเมนูใน MainLayout)
 *   ผลคัดกรอง / HCV viral load → ผลตรวจ · AST / ALT / PLT → FIB-4 / APRI · นัด → ทะเบียนการนัด
 */
const PAGES = {
  lab: { path: "/lab-order", cta: "ดูหน้าผลตรวจ" },
  fib: { path: "/fifo-apri", cta: "ดูหน้า FIB-4 / APRI" },
  appt: { path: "/appointment", cta: "ดูรายการนัด" }
} as const;
type PageKey = keyof typeof PAGES;

/**
 * กดการ์ด → ไปหน้านั้น พร้อมปีงบเดียวกัน (?financialYear= เป็น ค.ศ. เหมือนหน้าทะเบียนการนัด · ไม่มีไตรมาส)
 * ทุกปีงบ = ไม่ส่ง
 */
function goPage(page: PageKey, extra: Record<string, string> = {}): void {
  const query: Record<string, string> = { ...extra };
  if (financialYear.value)
    query.financialYear = String(financialYear.value - BE_OFFSET);
  void router.push({ path: PAGES[page].path, query });
}

/** การ์ดสถานะนัด → หน้าทะเบียนการนัด กรองสถานะ (การ์ดนัดทั้งหมด = ไม่กรอง) */
function goAppointments(status: ApptCardStatus | null): void {
  goPage("appt", status ? { status } : {});
}

const hasApptByMonth = computed(() =>
  appt.value.by_month.some(m => m.by_status_total > 0)
);

/** สีเส้น / ชิ้น pie ของแต่ละสถานะ (ชุดเดียวกับการ์ดสถานะ) */
const APPT_STATUS_COLOR: Record<ApptStatusCode, string> = {
  SCHEDULED: "#0284c7",
  IN_TREATMENT: "#4f46e5",
  WAITING_DRUG: "#d97706",
  ATTENDED: "#16a34a",
  MISSED: "#e11d48",
  CURED: "#0d9488",
  OTHER: "#64748b"
};

/** เส้น / ชิ้น pie: 7 สถานะ + ยังไม่มีสถานะ */
const APPT_STATUS: { key: ApptCardStatus; name: string; color: string }[] = [
  ...APPT_STATUS_CODES.map(code => ({
    key: code as ApptCardStatus,
    name: APPT_STATUS_META[code].label,
    color: APPT_STATUS_COLOR[code]
  })),
  { key: NO_STATUS, name: "ยังไม่มีสถานะ", color: "#ea580c" }
];

/** จำนวนของสถานะ (รวม "ยังไม่มีสถานะ") จากเดือน / ทั้งช่วง */
const statusValue = (
  src: { by_status: Record<ApptStatusCode, number>; no_status: number },
  key: ApptCardStatus
): number => (key === NO_STATUS ? src.no_status : src.by_status[key]);

const apptMonthSeries = computed(() =>
  APPT_STATUS.map(st => ({
    name: st.name,
    data: appt.value.by_month.map(m => statusValue(m, st.key))
  }))
);

/** null = ทั้งช่วงที่เลือก, ตัวเลข = index เดือนใน by_month */
const apptMonthIdx = ref<number | null>(null);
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
    style: { fontSize: FS.label },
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
      style: { colors: COLORS.axis, fontSize: FS.axis },
      formatter: formatNum
    }
  },
  tooltip: {
    shared: true,
    intersect: false,
    y: { formatter: (v: number) => `${formatNum(v)} นัด` }
  }
}));

const apptSelectedMonth = computed(() =>
  apptMonthIdx.value === null
    ? null
    : (appt.value.by_month[apptMonthIdx.value] ?? null)
);

/** เดือนที่เลือก หรือทั้งช่วง (= ตัวเลขบนการ์ดนัด) */
const apptPieSeries = computed(() => {
  const src = apptSelectedMonth.value ?? appt.value;
  return APPT_STATUS.map(st => statusValue(src, st.key));
});
const apptPieTotal = computed(() =>
  apptPieSeries.value.reduce((a, b) => a + b, 0)
);

const apptPieOptions = computed<ApexOptions>(() =>
  pieChartOptions(
    APPT_STATUS.map(st => ({ label: st.name, color: st.color })),
    () => apptPieSeries.value,
    "นัด"
  )
);

/* =====================================================================
 * ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ
 * ===================================================================== */

const incCards = computed(() => {
  const i = incomplete.value;
  // นับเป็นราย (1 HN = 1 ราย · ใช้สถานะรอบล่าสุด) → ครบ + ไม่ครบ = ผู้ป่วยผลบวก
  return [
    {
      key: "positive",
      label: "ผู้ป่วยผลบวก",
      value: i.total_positive_patients,
      unit: "ราย",
      patients: undefined,
      tone: "teal",
      icon: "coronavirus",
      rate: undefined
    },
    {
      key: "complete",
      label: "ตรวจครบ 3 อย่างแล้ว",
      value: i.total_complete_patients,
      unit: "ราย",
      patients: undefined,
      tone: "green",
      icon: "fact_check",
      rate: pct(i.total_complete_patients, i.total_positive_patients)
    },
    {
      key: "incomplete",
      label: "ตรวจยังไม่ครบ 3 อย่าง",
      value: i.total_incomplete_patients,
      unit: "ราย",
      patients: undefined,
      tone: "red",
      icon: "assignment_late",
      rate: pct(i.total_incomplete_patients, i.total_positive_patients)
    }
  ] as const;
});

/** จำนวน HN ไม่ซ้ำของรายการ VN */
const hnCountOf = (visits: IncompleteVisit[]) =>
  new Set(visits.map(v => v.hn).filter(Boolean)).size;

/** จำนวน VN / HN ที่ขาดแต่ละรายการ (VN เดียวขาดได้หลายรายการ) */
const missingChips = computed(() => {
  const i = incomplete.value;
  const missingHns = (k: ExtraLabKey) =>
    hnCountOf(i.visits.filter(v => !v.labs.find(l => l.key === k)?.done));
  return [
    { key: "ast" as const, label: "AST", value: i.missing_ast },
    { key: "alt" as const, label: "ALT", value: i.missing_alt },
    { key: "plt" as const, label: "PLT", value: i.missing_plt }
  ]
    .filter(m => m.value > 0)
    .map(m => ({ ...m, patients: missingHns(m.key) }));
});

/* ----- กราฟ ALT / AST / PLT: เส้นรายเดือนในปีงบ + วงกลมสัดส่วน (แบบเดียวกับ HCV viral load) ----- */

/**
 * 2 สถานะ (นับเป็นราย) — ตรวจครบ + ยังไม่ครบ = ผู้ป่วยผลบวก
 * ยังไม่ครบ = ตรวจบางรายการ + ยังไม่ได้ตรวจเลย (total_incomplete_patients ของ backend)
 */
const INC_SERIES = [
  {
    key: "total_complete_patients",
    name: "ตรวจครบ 3 อย่าง",
    color: COLORS.attended
  },
  { key: "total_incomplete_patients", name: "ยังไม่ครบ", color: COLORS.missed }
] as const;

/** เส้นผู้ป่วยผลบวกทั้งหมด (เส้นประ) + 2 เส้นสถานะ */
const INC_LINES = [
  {
    key: "total_positive_patients",
    name: "ผู้ป่วยผลบวกทั้งหมด",
    color: COLORS.total
  },
  ...INC_SERIES
] as const;

const incByMonth = computed<IncompleteMonth[]>(() => incomplete.value.by_month);
const hasIncChart = computed(() =>
  incByMonth.value.some(m => m.total_positive_patients > 0)
);

const incChartSeries = computed(() =>
  INC_LINES.map(s => ({
    name: s.name,
    // เดือนที่ยังมาไม่ถึง = ไม่ลากเส้นลง 0
    data: incByMonth.value.map(m => (m.key > nowYm ? null : m[s.key]))
  }))
);

/** null = ทั้งปีงบ, ตัวเลข = index เดือนใน incByMonth */
const incMonthIdx = ref<number | null>(null);
watch(incomplete, () => (incMonthIdx.value = null));

/** คลิกจุด → วงกลมแสดงเดือนนั้น (คลิกซ้ำ = กลับไปทั้งปีงบ) */
function selectIncMonth(i?: number): void {
  if (i === undefined || i < 0) return;
  incMonthIdx.value = incMonthIdx.value === i ? null : i;
}

const incChartOptions = computed<ApexOptions>(() => ({
  chart: {
    ...baseChart,
    events: {
      markerClick: (e, c, cfg) => selectIncMonth(pickIndex(e, c, cfg))
    }
  },
  colors: INC_LINES.map(s => s.color),
  stroke: { width: [3, 2.5, 2.5], curve: "smooth", dashArray: [5, 0, 0] },
  markers: { size: 4, strokeWidth: 0, hover: { size: 6 } },
  dataLabels: {
    enabled: !isMobile.value,
    enabledOnSeries: [0],
    offsetY: -6,
    style: { fontSize: FS.label, colors: [COLORS.total] },
    background: { enabled: false },
    formatter: (v: number) => (v > 0 ? formatNum(v) : "")
  },
  legend: topLegend.value,
  grid: { borderColor: COLORS.grid, strokeDashArray: 3 },
  xaxis: monthAxis(incByMonth.value.map(m => m.label)),
  yaxis: {
    min: 0,
    forceNiceScale: true,
    labels: {
      style: { colors: COLORS.axis, fontSize: FS.axis },
      formatter: formatNum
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
}));

const incSelectedMonth = computed(() =>
  incMonthIdx.value === null
    ? null
    : (incByMonth.value[incMonthIdx.value] ?? null)
);

/** เดือนที่เลือก หรือทั้งปีงบ (= ตัวเลขบนการ์ดด้านบน) */
const incPieSeries = computed(() => {
  const src: IncompleteCount = incSelectedMonth.value ?? incomplete.value;
  return INC_SERIES.map(s => src[s.key]);
});
const incPieTotal = computed(() =>
  incPieSeries.value.reduce((a, b) => a + b, 0)
);

const incPieOptions = computed<ApexOptions>(() =>
  pieChartOptions(
    INC_SERIES.map(s => ({ label: s.name, color: s.color })),
    () => incPieSeries.value,
    "ราย"
  )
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

/* ----- กราฟ HCV viral load: เส้นรายเดือนในปีงบ + วงกลมสัดส่วนสถานะ ----- */

/** 3 สถานะ — สีเดียวกับการ์ดสรุปด้านบน */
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

/**
 * รายเดือนจาก backend (by_month) — ถ้า backend ไม่ส่งมา นับเองจากรายชื่อ
 * ตามเดือนของปีงบ (โครงเดือนจาก /dashboard/totalHepatiteMonthly)
 * กรณีสำรองไม่มีจำนวน "ตรวจแล้ว" เพราะ patients มีเฉพาะคนที่ยังไม่มีผล
 */
const vlByMonth = computed<ViralLoadPeriod[]>(() => {
  const v = viralLoad.value;
  if (v.by_month.length) return v.by_month;
  return monthly.value.map(m => {
    const list = v.patients.filter(p =>
      p.firstPositiveDate?.startsWith(m.month)
    );
    const waiting = list.filter(p => p.status === "waiting_result").length;
    const notOrdered = list.length - waiting;
    return {
      key: m.month,
      label: m.label,
      isCurrent: false,
      total_positive: list.length,
      total_vl_done: 0,
      total_vl_waiting_result: waiting,
      total_vl_not_ordered: notOrdered,
      total_vl_pending: list.length,
      pending_rate: list.length ? 100 : 0
    };
  });
});

const hasVlChart = computed(() =>
  vlByMonth.value.some(p => p.total_positive > 0)
);

const vlChartNote = computed(() =>
  viralLoad.value.by_month.length
    ? `แต่ละเดือนในปีงบ นับตามเดือนแรกที่ Anti-HCV บวก · เส้นประ = ผลบวกทั้งหมดของเดือน · ${tapVerb.value}จุดเพื่อดูสัดส่วนเดือนนั้น`
    : `แต่ละเดือนในปีงบ เฉพาะคนที่ยังไม่มีผล viral load · ${tapVerb.value}จุดเพื่อดูสัดส่วนเดือนนั้น`
);

/** เส้นผลบวกทั้งหมด + 3 เส้นสถานะ (เดือนที่ยังมาไม่ถึง = ไม่ลากเส้นลง 0) */
const VL_LINES = [
  { key: "total_positive", name: "Anti-HCV บวกทั้งหมด", color: COLORS.hcv },
  ...VL_SERIES
] as const;

const vlChartSeries = computed(() =>
  VL_LINES.map(s => ({
    name: s.name,
    data: vlByMonth.value.map(p => (p.key > nowYm ? null : p[s.key]))
  }))
);

/** null = ทั้งปีงบ, ตัวเลข = index เดือนใน vlByMonth */
const vlMonthIdx = ref<number | null>(null);
watch(viralLoad, () => (vlMonthIdx.value = null));

/** คลิกจุด → วงกลมแสดงเดือนนั้น (คลิกซ้ำ = กลับไปทั้งปีงบ) */
function selectVlMonth(i?: number): void {
  if (i === undefined || i < 0) return;
  vlMonthIdx.value = vlMonthIdx.value === i ? null : i;
}

const vlChartOptions = computed<ApexOptions>(() => ({
  chart: {
    ...baseChart,
    events: { markerClick: (e, c, cfg) => selectVlMonth(pickIndex(e, c, cfg)) }
  },
  colors: VL_LINES.map(s => s.color),
  // เส้นผลบวกทั้งหมดหนาและเป็นเส้นประ แยกจากเส้นสถานะ
  stroke: {
    width: [3, 2.5, 2.5, 2.5],
    curve: "smooth",
    dashArray: [5, 0, 0, 0]
  },
  markers: { size: 4, strokeWidth: 0, hover: { size: 6 } },
  dataLabels: {
    // ตัวเลขเฉพาะเส้นผลบวกทั้งหมด (จอใหญ่) — สถานะดูจาก tooltip / วงกลม
    enabled: !isMobile.value,
    enabledOnSeries: [0],
    offsetY: -6,
    style: { fontSize: FS.label, colors: [COLORS.hcv] },
    background: { enabled: false },
    formatter: (v: number) => (v > 0 ? formatNum(v) : "")
  },
  legend: topLegend.value,
  grid: { borderColor: COLORS.grid, strokeDashArray: 3 },
  xaxis: monthAxis(vlByMonth.value.map(p => p.label)),
  yaxis: {
    min: 0,
    forceNiceScale: true,
    labels: {
      style: { colors: COLORS.axis, fontSize: FS.axis },
      formatter: formatNum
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
}));

const vlSelectedMonth = computed(() =>
  vlMonthIdx.value === null ? null : (vlByMonth.value[vlMonthIdx.value] ?? null)
);

/** เดือนที่เลือก หรือทั้งปีงบ (= ตัวเลขบนการ์ดสรุปด้านบน) */
const vlPieSeries = computed(() => {
  const src: ViralLoadCount =
    (vlMonthIdx.value === null ? null : vlByMonth.value[vlMonthIdx.value]) ??
    viralLoad.value;
  return VL_SERIES.map(s => src[s.key]);
});
const vlPieTotal = computed(() => vlPieSeries.value.reduce((a, b) => a + b, 0));

const vlPieOptions = computed<ApexOptions>(() =>
  pieChartOptions(
    VL_SERIES.map(s => ({ label: s.name, color: s.color })),
    () => vlPieSeries.value,
    "ราย"
  )
);

/* =====================================================================
 * เส้นทางการดูแล (hero): แต่ละขั้นเหลือกี่ราย และหลุดไปกี่ราย
 * ===================================================================== */

interface CascadeStep {
  key: string;
  label: string;
  /** ตัวเลขที่แสดง (ฟอร์แมตแล้ว) */
  display: string;
  unit: string;
  /** % ที่ผ่านขั้นนี้ (มีเฉพาะขั้นที่วัดความครบของการดูแล) */
  done?: number;
  note: string;
  /** มีผู้ป่วยหลุดจากขั้นนี้ → เน้นสี */
  gap: boolean;
  ready: boolean;
  page: PageKey;
  aria: string;
}

const cascade = computed<CascadeStep[]>(() => {
  const screened = detailLoaded.value
    ? detailSums.value.tested
    : totals.value.total_all_patients_hepatite;
  const positive = totals.value.total_all_positive;
  const inc = incomplete.value;
  const vl = viralLoad.value;
  const a = appt.value;
  const labGap = Math.max(
    inc.total_positive_patients - inc.total_complete_patients,
    0
  );
  const vlGap = Math.max(vl.total_positive - vl.total_vl_done, 0);
  const labDone = pct(inc.total_complete_patients, inc.total_positive_patients);
  const vlDone = pct(vl.total_vl_done, vl.total_positive);

  return [
    {
      key: "screened",
      label: "คัดกรองแล้ว",
      display: formatNum(screened),
      unit: "ราย",
      note: "ผู้ตรวจในช่วงที่เลือก",
      gap: false,
      ready: loaded.value,
      page: "lab",
      aria: `คัดกรองแล้ว ${formatNum(screened)} ราย — ${PAGES.lab.cta}`
    },
    {
      key: "positive",
      label: "พบเชื้อ",
      display: formatNum(positive),
      unit: "ราย",
      note: `${positiveRate.value}% ของผู้คัดกรอง`,
      gap: false,
      ready: loaded.value,
      page: "lab",
      aria: `พบเชื้อ ${formatNum(positive)} ราย ${positiveRate.value}% — ${PAGES.lab.cta}`
    },
    {
      key: "labs",
      label: "ตรวจ AST / ALT / PLT ครบ",
      display: formatNum(inc.total_complete_patients),
      unit: "ราย",
      done: labDone,
      note: labGap ? `ยังไม่ครบ ${formatNum(labGap)} ราย` : "ครบทุกราย",
      gap: labGap > 0,
      ready: incLoaded.value,
      page: "fib",
      aria: `ตรวจ AST ALT PLT ครบ ${formatNum(inc.total_complete_patients)} จาก ${formatNum(inc.total_positive_patients)} ราย — ${PAGES.fib.cta}`
    },
    {
      key: "vl",
      label: "ตรวจ HCV viral load แล้ว",
      display: formatNum(vl.total_vl_done),
      unit: "ราย",
      done: vlDone,
      note: vlGap ? `ยังไม่ได้ผล ${formatNum(vlGap)} ราย` : "ครบทุกราย",
      gap: vlGap > 0,
      ready: vlLoaded.value,
      page: "lab",
      aria: `ตรวจ HCV viral load แล้ว ${formatNum(vl.total_vl_done)} จาก Anti-HCV บวก ${formatNum(vl.total_positive)} ราย — ${PAGES.lab.cta}`
    },
    {
      key: "appt",
      label: "มาตามนัด",
      display: String(a.attended_rate),
      unit: "%",
      done: a.attended_rate,
      note: a.total_missed
        ? `ขาดนัด ${formatNum(a.total_missed)} นัด`
        : "ของนัดที่ถึงกำหนดแล้ว",
      gap: a.total_missed > 0,
      ready: apptLoaded.value,
      page: "appt",
      aria: `มาตามนัด ${a.attended_rate}% ของนัดที่ถึงกำหนดแล้ว — ${PAGES.appt.cta}`
    }
  ];
});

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
        ["ไม่พบเชื้อ (รวม)", t.total_all_negative],
        ["  - HBsAg ลบอย่างเดียว", t.total_negative_hbsag],
        ["  - Anti-HCV ลบอย่างเดียว", t.total_negative_anti_hcv],
        ["  - ลบทั้ง HBsAg และ Anti-HCV", t.total_negative_both],
        ["ยังไม่มีผล", pendingCount.value],
        ...(detailLoaded.value
          ? detailGroups.value.flatMap(g => [
              [`ผู้ตรวจคัดกรอง แยกตามผล: ${g.title}`, ""] as (
                | string
                | number
              )[],
              ...g.items.map(
                i => [`  - ${i.label}`, i.value] as (string | number)[]
              )
            ])
          : [])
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

    // ชีต: ผู้ตรวจคัดกรอง แยกตามผล รายปีงบ (ทั้งปีงบ ไม่สนไตรมาส — เหมือนกราฟรายปีงบ)
    if (detailYears.value.length) {
      const yearCols: { name: string; pick: (y: ScreeningDetail) => number }[] =
        [
          {
            name: "ผู้ตรวจ: HBsAg อย่างเดียว",
            pick: y => y.tested_hbsag_only
          },
          {
            name: "ผู้ตรวจ: Anti-HCV อย่างเดียว",
            pick: y => y.tested_anti_hcv_only
          },
          { name: "ผู้ตรวจ: ทั้ง 2", pick: y => y.tested_both },
          { name: "รวมผู้ตรวจ", pick: y => y.tested_total },
          { name: "HBsAg อย่างเดียว +", pick: y => y.hbsag_pos },
          { name: "Anti-HCV อย่างเดียว +", pick: y => y.anti_hcv_pos },
          { name: "ทั้ง 2: + / +", pick: y => y.both_pos },
          {
            name: "ทั้ง 2: HBsAg + / Anti-HCV −",
            pick: y => y.hbsag_pos_anti_hcv_neg
          },
          {
            name: "ทั้ง 2: HBsAg − / Anti-HCV +",
            pick: y => y.hbsag_neg_anti_hcv_pos
          },
          { name: "HBsAg อย่างเดียว −", pick: y => y.hbsag_neg },
          { name: "Anti-HCV อย่างเดียว −", pick: y => y.anti_hcv_neg },
          { name: "ทั้ง 2: − / −", pick: y => y.both_neg }
        ];
      addSheet(
        "รายปีงบ แยกตามผล",
        [
          ["ปีงบ", ...yearCols.map(c => c.name)],
          ...yearsAsc.value.map(y => [
            y.financial_year,
            ...yearCols.map(c => c.pick(y))
          ])
        ],
        [10, ...yearCols.map(c => Math.max(c.name.length + 2, 12))]
      );
    }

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
    const stHead = ["นัดทั้งหมด", ...APPT_STATUS.map(st => st.name)];
    const stRow = (c: {
      by_status: Record<ApptStatusCode, number>;
      by_status_total: number;
      no_status: number;
    }) => [c.by_status_total, ...APPT_STATUS.map(st => statusValue(c, st.key))];
    addSheet(
      "สถานะนัดรายเดือน",
      [
        ["เดือน", ...stHead],
        ...a.by_month.map(m => [m.label, ...stRow(m)]),
        ["รวม", ...stRow(a)]
      ],
      [16, 14, 18, 20, 14, 14, 14, 14, 14, 16]
    );

    // ชีต 5: ผลบวกที่ยังตรวจ AST / ALT / PLT ไม่ครบ
    const inc = incomplete.value;
    const mark = (v: IncompleteVisit, k: ExtraLabKey) =>
      v.labs.find(l => l.key === k)?.done ? "มีผล" : "ยังไม่มีผล";
    addSheet(
      "ตรวจแล็บประกอบไม่ครบ",
      [
        ["รายการ", "จำนวน (รอบ / VN)", "จำนวน (ราย)"],
        [
          "VN ผลบวก (Anti-HCV / HBsAg)",
          inc.total_positive_vns,
          inc.total_positive_patients
        ],
        [
          "ตรวจ AST / ALT / PLT ครบ 3 อย่างแล้ว",
          inc.total_complete_vns,
          inc.total_complete_patients
        ],
        [
          "ตรวจ AST / ALT / PLT ยังไม่ครบ",
          inc.total_incomplete_vns,
          inc.total_incomplete_patients
        ],
        [
          "  - ยังไม่ได้ตรวจเลย",
          inc.total_no_extra_labs,
          inc.total_no_extra_labs_patients
        ],
        [
          "  - ตรวจแล้วบางรายการ",
          inc.total_partial_extra_labs,
          inc.total_partial_extra_labs_patients
        ],
        ...missingChips.value.map(m => [`ขาด ${m.label}`, m.value, m.patients]),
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

    // ชีต: ALT / AST / PLT รายเดือน (ตรงกับกราฟ · นับเป็นราย)
    if (incByMonth.value.length) {
      addSheet(
        "AST-ALT-PLT รายเดือน",
        [
          ["เดือน", ...INC_LINES.map(l => l.name), "% ยังไม่ครบ"],
          ...incByMonth.value.map(m => [
            m.label,
            ...INC_LINES.map(l => m[l.key]),
            pct(m.total_incomplete_patients, m.total_positive_patients)
          ]),
          [
            "รวม",
            ...INC_LINES.map(l => inc[l.key]),
            pct(inc.total_incomplete_patients, inc.total_positive_patients)
          ]
        ],
        [16, 22, 18, 14, 14]
      );
    }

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

    // ชีต: HCV viral load รายเดือน (ตรงกับกราฟ)
    if (vlByMonth.value.length) {
      addSheet(
        "HCV VL รายเดือน",
        [
          ["เดือน", ...VL_LINES.map(l => l.name), "% ยังไม่มีผล"],
          ...vlByMonth.value.map(m => [
            m.label,
            ...VL_LINES.map(l => m[l.key]),
            pct(
              m.total_vl_waiting_result + m.total_vl_not_ordered,
              m.total_positive
            )
          ]),
          [
            "รวม",
            ...VL_LINES.map(l => vl[l.key]),
            pct(
              vl.total_vl_waiting_result + vl.total_vl_not_ordered,
              vl.total_positive
            )
          ]
        ],
        [16, 22, 20, 18, 18, 14]
      );
    }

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
  () => apptStatusCards.value.map(c => [c.key, c.value] as const),
  pairs => pairs.forEach(([k, v]) => countUp(`st-${k}`, v))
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

<!-- ฟอนต์: Anuphan (หัวข้อ/ตัวเลข) + IBM Plex Sans Thai Looped (เนื้อหา)
     ถ้าเครื่องใช้งานออกอินเทอร์เน็ตไม่ได้ ใช้ @fontsource/anuphan + @fontsource/ibm-plex-sans-thai-looped แทน -->
<style>
@import url("https://fonts.googleapis.com/css2?family=Anuphan:wght@500;600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600;700&display=swap");
</style>

<style scoped>
/* =====================================================================
   HepCare+ Dashboard
   แนวคิด: "เส้นทางการดูแล" — คัดกรอง → พบเชื้อ → ประเมินตับ → ยืนยัน HCV → มาตามนัด
   - พื้นเขียวหยกเข้ม + ลายหกเหลี่ยม (โครงสร้าง lobule ของตับ) เฉพาะ hero
   - เหลืองอมส้ม (สีของภาวะดีซ่าน) ใช้เน้น "ผู้ป่วยที่หลุดจากการดูแล" เท่านั้น
   - หัวข้อ/ตัวเลข: Anuphan · เนื้อหา: IBM Plex Sans Thai Looped
   จุดเปลี่ยน layout (ตรงกับ BREAKPOINTS ใน script):
   < 480 มือถือเล็ก · < 768 มือถือ · 768–1023 แท็บเล็ต · ≥ 1024 เดสก์ท็อป · ≥ 1280 จอกว้าง
   ===================================================================== */

.db-page {
  /* สี */
  --ink: #14261f;
  --ink-2: #3b4f46;
  --ink-3: #5f7168;
  --ink-4: #8a9a92;
  --mist: #edf2f0;
  --paper: #ffffff;
  --paper-2: #f5f8f7;
  --line: #d8e2de;
  --line-2: #e6edea;
  --lobule: #0b3b34;
  --lobule-2: #0f4b42;
  --jade: #0e7c6b;
  --jade-light: #5fd3bd;
  --jade-soft: #dcefe9;
  --ochre: #c8870a;
  --ochre-ink: #8a5a00;
  --ochre-soft: #fbf0d8;
  --ochre-glow: #f2c14e;

  /* ตัวอักษร (ภาษาไทยมีสระบน/ล่าง → ไม่ต่ำกว่า 12.5px และ line-height กว้าง) */
  --f-display:
    "Anuphan", "IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif;
  --f-body:
    "IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai",
    "Sarabun", system-ui, sans-serif;
  --fs-xs: 0.8125rem; /* 13px */
  --fs-sm: 0.875rem; /* 14px */
  --fs-base: 0.9375rem; /* 15px */
  --fs-md: 1.0625rem; /* 17px */
  --lh-tight: 1.4;
  --lh-body: 1.65;

  /* มุมโค้งตามลำดับชั้น: hero > การ์ด > การ์ดตัวเลข > ภายใน */
  --r-xl: 24px;
  --r-lg: 18px;
  --r-md: 14px;
  --r-sm: 10px;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);

  min-height: 100%;
  padding: 12px 12px 36px;
  background: var(--mist);
  font-family: var(--f-body);
  font-size: var(--fs-base);
  line-height: var(--lh-body);
  color: var(--ink-2);
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
}

.db-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 1360px;
  margin: 0 auto;
}

/* ทุกหัวข้อที่ทางลัดชี้มา: เว้นที่ให้ header ด้านบน */
.db-container > [id] {
  scroll-margin-top: 76px;
}

.db-muted {
  color: var(--ink-4);
}

/* =====================================================================
   Hero
   ===================================================================== */
.db-hero {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-areas:
    "intro"
    "cascade"
    "filter";
  gap: 18px;
  padding: 22px 14px 14px;
  overflow: hidden;
  border-radius: var(--r-xl);
  background: linear-gradient(180deg, var(--lobule) 0%, var(--lobule-2) 100%);
  color: #fff;
}

/* ลายหกเหลี่ยม (lobule ของตับ) จางไปทางซ้าย */
.db-hero::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='59' viewBox='0 0 24.25 42'%3E%3Cpath d='M12.12 0 24.25 7v14l-12.13 7L0 21V7zM12.12 28v14' fill='none' stroke='%23ffffff' stroke-opacity='.08' stroke-width='.8'/%3E%3C/svg%3E");
  background-size: 34px 59px;
  -webkit-mask-image: linear-gradient(105deg, transparent 30%, #000 95%);
  mask-image: linear-gradient(105deg, transparent 30%, #000 95%);
  content: "";
  pointer-events: none;
}

.db-hero__intro {
  grid-area: intro;
  min-width: 0;
}

.db-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
  margin: 0 0 6px;
}

.db-brand__mark {
  font-family: var(--f-display);
  font-size: 1.0625rem;
  font-weight: 700;
  color: #fff;
}

.db-brand__mark span {
  color: var(--ochre-glow);
}

.db-brand__tag {
  font-size: var(--fs-xs);
  color: rgba(255, 255, 255, 0.66);
}

.db-hero__title {
  margin: 0;
  padding-block: 0.05em;
  font-family: var(--f-display);
  font-size: clamp(1.4rem, 1.05rem + 1.6vw, 2.3rem);
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: normal;
  color: #fff;
  text-wrap: balance;
}

/* ตัดบรรทัดเป็นวลี ไม่ให้ตัดกลางคำ เช่น "คัด|กรอง" */
.db-hero__title span {
  display: inline-block;
}

.db-hero__sub {
  max-width: 62ch;
  margin: 6px 0 0;
  font-size: var(--fs-sm);
  line-height: var(--lh-body);
  color: rgba(255, 255, 255, 0.76);
}

.db-hero__range {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 10px 0 0;
  font-size: var(--fs-sm);
  font-weight: 600;
  color: #d3efe8;
}

/* ----- เส้นทางการดูแล (care cascade) ----- */
.db-cascade {
  grid-area: cascade;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: var(--r-lg);
  background: rgba(255, 255, 255, 0.05);
}

.db-cascade__step {
  position: relative;
  min-width: 0;
}

/* มือถือ: เรียงลงล่าง คั่นด้วยเส้น + ลูกศรชี้ลง */
.db-cascade__step + .db-cascade__step {
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.db-cascade__step + .db-cascade__step::before {
  position: absolute;
  top: -6px;
  left: 22px;
  z-index: 1;
  width: 10px;
  height: 10px;
  border-right: 1.5px solid rgba(255, 255, 255, 0.4);
  border-bottom: 1.5px solid rgba(255, 255, 255, 0.4);
  background: var(--lobule-2);
  transform: rotate(45deg);
  content: "";
}

.db-cascade__btn {
  display: grid;
  grid-template-areas:
    "label value"
    "bar   bar"
    "note  note";
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px 12px;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 12px 14px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.2s;
}

.db-cascade__step:first-child .db-cascade__btn {
  border-radius: var(--r-lg) var(--r-lg) 0 0;
}

.db-cascade__step:last-child .db-cascade__btn {
  border-radius: 0 0 var(--r-lg) var(--r-lg);
}

@media (hover: hover) {
  .db-cascade__btn:hover {
    background: rgba(255, 255, 255, 0.06);
  }
}

.db-cascade__btn:focus-visible {
  outline: 2px solid #fff;
  outline-offset: -3px;
}

.db-cascade__label {
  grid-area: label;
  font-size: var(--fs-sm);
  font-weight: 600;
  line-height: var(--lh-tight);
  color: rgba(255, 255, 255, 0.86);
}

.db-cascade__value {
  grid-area: value;
  font-family: var(--f-display);
  font-size: clamp(1.45rem, 1.2rem + 1vw, 2.05rem);
  font-weight: 700;
  line-height: 1.2;
  color: #fff;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.db-cascade__value small {
  margin-left: 4px;
  font-family: var(--f-body);
  font-size: 0.5em;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.7);
}

/* แท่ง: เขียว = ผ่านขั้นนี้แล้ว · ราง = ยังหลุดอยู่ (เหลืองอมส้ม) */
.db-cascade__bar {
  grid-area: bar;
  height: 6px;
  margin: 6px 0 2px;
  overflow: hidden;
  border-radius: 999px;
  background: #c9973a;
}

.db-cascade__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--jade-light);
  transition: width 1.1s var(--ease);
}

.db-cascade__note {
  grid-area: note;
  font-size: var(--fs-xs);
  line-height: var(--lh-tight);
  color: rgba(255, 255, 255, 0.66);
}

.db-cascade__note.is-gap {
  font-weight: 600;
  color: var(--ochre-glow);
}

/* ----- ตัวกรอง
   มือถือ:  [ปีงบ..............][↻]
            [ไตรมาส..............]
            [     Export Excel    ]   */
.db-filter {
  grid-area: filter;
  display: grid;
  grid-template-areas:
    "year    refresh"
    "quarter quarter"
    "export  export";
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--r-md);
  background: rgba(0, 20, 17, 0.28);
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

.db-filter :deep(.q-field__native),
.db-filter :deep(.q-field__input),
.db-filter :deep(.q-field__label) {
  font-family: var(--f-body);
  font-size: var(--fs-sm);
}

.db-filter :deep(.q-field--outlined .q-field__control) {
  border-radius: var(--r-sm);
}

.db-filter :deep(.q-field--outlined .q-field__control::before) {
  border-color: transparent;
}

.db-btn-light {
  min-height: 40px;
  padding: 0 16px;
  border-radius: var(--r-sm);
  background: #fff !important;
  color: var(--lobule) !important;
  font-family: var(--f-body);
  font-weight: 700;
  transition: background 0.15s;
}

@media (hover: hover) {
  .db-btn-light:hover {
    background: var(--jade-soft) !important;
  }
}

.db-filter__refresh {
  grid-area: refresh;
  width: 40px;
  height: 40px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #fff;
}

.db-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.12);
}

/* =====================================================================
   แถบขั้นตอน 1–4 (ทางลัด)
   ===================================================================== */
.db-stages {
  display: flex;
  align-items: center;
  margin: 0 -12px;
  padding: 2px 12px 4px;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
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

.db-stages::-webkit-scrollbar {
  display: none;
}

.db-stages__group {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--paper);
  scroll-snap-align: start;
}

/* เส้นเชื่อมระหว่างขั้น */
.db-stages__group + .db-stages__group {
  margin-left: 20px;
}

.db-stages__group + .db-stages__group::before {
  position: absolute;
  top: 50%;
  left: -19px;
  width: 18px;
  height: 2px;
  background: var(--line);
  content: "";
}

.db-stages__item,
.db-stages__sub {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  border-radius: 999px;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background 0.15s,
    color 0.15s;
}

.db-stages__item {
  padding: 4px 14px 4px 4px;
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--ink);
}

.db-stages__num {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--jade);
  font-family: var(--f-display);
  font-size: var(--fs-xs);
  font-weight: 700;
  color: #fff;
}

.db-stages__sub {
  padding: 4px 12px;
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--ink-3);
}

@media (hover: hover) {
  .db-stages__item:hover,
  .db-stages__sub:hover {
    background: var(--jade-soft);
    color: var(--jade);
  }
}

.db-stages__item:focus-visible,
.db-stages__sub:focus-visible {
  outline: 2px solid var(--jade);
  outline-offset: 2px;
}

/* =====================================================================
   หัวข้อใหญ่ (ขั้นตอน 1–4)
   ===================================================================== */
.db-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 18px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.db-section__title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
  font-family: var(--f-display);
  font-size: clamp(1.15rem, 1rem + 0.5vw, 1.4rem);
  font-weight: 700;
  line-height: var(--lh-tight);
  letter-spacing: normal;
  color: var(--ink);
}

.db-section__num {
  display: grid;
  flex: none;
  place-items: center;
  width: 38px;
  height: 38px;
  border: 2px solid var(--jade);
  border-radius: 50%;
  background: var(--paper);
  font-family: var(--f-display);
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--jade);
}

.db-section__note {
  max-width: 90ch;
  font-size: var(--fs-sm);
  line-height: var(--lh-body);
  color: var(--ink-3);
}

.db-subsection {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 12px;
  margin-top: 4px;
}

.db-subsection__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-family: var(--f-display);
  font-size: var(--fs-md);
  font-weight: 600;
  line-height: var(--lh-tight);
  color: var(--ink);
}

.db-subsection__title .q-icon {
  color: var(--jade);
}

/* =====================================================================
   การ์ดตัวเลข
   ===================================================================== */
.db-stats,
.db-appt-stats,
.db-status-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

/* มือถือ: "ผู้ตรวจทั้งหมด" เต็มแถว แล้วอีก 4 ใบเป็น 2×2 */
.db-stat--k-screened {
  grid-column: 1 / -1;
}

/* มือถือ: จำนวนใบเป็นเลขคี่ → ใบสุดท้ายเต็มแถว */
.db-status-stats .db-stat:last-child:nth-child(odd),
.db-appt-stats--3 .db-stat:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}

.db-stat {
  --tone: #0d9488;
  --tone-bg: #dcf3ef;
  --tone-strong: #0b4a42;

  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 14px 14px 12px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  transition:
    border-color 0.2s,
    background 0.2s;
}

.db-stat--teal {
  --tone: #0d9488;
  --tone-bg: #dcf3ef;
  --tone-strong: #0b4a42;
}
.db-stat--rose {
  --tone: #e11d48;
  --tone-bg: #fde5ea;
  --tone-strong: #9f1239;
}
.db-stat--red {
  --tone: #dc2626;
  --tone-bg: #fde4e2;
  --tone-strong: #a61e1e;
}
.db-stat--purple {
  --tone: #7c3aed;
  --tone-bg: #eee8fd;
  --tone-strong: #5b21b6;
}
.db-stat--green {
  --tone: #16a34a;
  --tone-bg: #dff4e6;
  --tone-strong: #14683a;
}
.db-stat--orange {
  --tone: #ea580c;
  --tone-bg: #fdeadb;
  --tone-strong: #a2410c;
}
.db-stat--info {
  --tone: #0284c7;
  --tone-bg: #e0f0fb;
  --tone-strong: #075985;
}
.db-stat--indigo {
  --tone: #4f46e5;
  --tone-bg: #e8e8fc;
  --tone-strong: #3730a3;
}
.db-stat--amber {
  --tone: #c8870a;
  --tone-bg: #fbf0d8;
  --tone-strong: #7a5000;
}
.db-stat--slate {
  --tone: #64748b;
  --tone-bg: #edf0f4;
  --tone-strong: #334155;
}

.db-stat__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  min-height: 2.5em;
}

.db-stat__label {
  font-size: var(--fs-sm);
  font-weight: 600;
  line-height: var(--lh-tight);
  color: var(--ink-2);
  overflow-wrap: anywhere;
}

.db-stat__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: var(--r-sm);
  background: var(--tone-bg);
  color: var(--tone);
}

.db-stat__value {
  font-family: var(--f-display);
  font-size: clamp(1.7rem, 1.3rem + 1.4vw, 2.35rem);
  font-weight: 700;
  line-height: 1.15;
  color: var(--tone-strong);
  font-variant-numeric: tabular-nums;
}

.db-stat__unit {
  font-size: var(--fs-xs);
  font-weight: 500;
  color: var(--ink-3);
}

.db-stat__unit b {
  font-weight: 700;
  color: var(--tone-strong);
}

.db-stat__meter {
  height: 5px;
  margin-top: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--line-2);
}

.db-stat__meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--tone);
  transition: width 0.9s var(--ease);
}

/* แยกย่อยใต้ตัวเลขการ์ด */
.db-stat__items {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 6px 0 0;
  padding: 8px 0 0;
  border-top: 1px solid var(--line-2);
  list-style: none;
}

.db-stat__items li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: var(--fs-xs);
  color: var(--ink-3);
}

.db-stat__items b {
  font-family: var(--f-display);
  font-size: var(--fs-sm);
  font-weight: 700;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

/* การ์ดที่กดแล้วไปหน้าอื่น */
.db-stat--link {
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.db-stat--link:active {
  background: color-mix(in srgb, var(--tone) 5%, var(--paper));
}

.db-stat--link:focus-visible {
  outline: 2px solid var(--tone);
  outline-offset: 2px;
}

.db-stat__go {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: auto;
  padding-top: 8px;
  font-size: var(--fs-xs);
  font-weight: 600;
  color: var(--tone-strong);
}

.db-stat__go .q-icon {
  transition: transform 0.2s var(--ease);
}

@media (hover: hover) {
  .db-stat--link:hover {
    border-color: color-mix(in srgb, var(--tone) 50%, var(--line));
    background: color-mix(in srgb, var(--tone) 3%, var(--paper));
  }

  .db-stat--link:hover .db-stat__go .q-icon {
    transform: translateX(3px);
  }
}

/* ระหว่างโหลดใหม่ (มีข้อมูลเก่าอยู่แล้ว): จางลงแทนการแสดง skeleton ซ้ำ */
.is-refreshing {
  opacity: 0.55;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.db-error {
  border: 1px solid #f1c6c1;
  background: #fdeeec;
  color: #9b2c22;
}

/* =====================================================================
   การ์ดกราฟ
   ===================================================================== */
.db-charts {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

.db-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 16px 14px;
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--paper);
}

.db-card__head {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.db-card__head-text {
  min-width: 0;
}

.db-card__title {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-family: var(--f-display);
  font-size: var(--fs-md);
  font-weight: 600;
  line-height: var(--lh-tight);
  letter-spacing: normal;
  color: var(--ink);
}

.db-card__icon {
  display: grid;
  flex: none;
  align-self: flex-start;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--jade-soft);
  color: var(--jade);
}

.db-card__icon--warn {
  background: var(--ochre-soft);
  color: var(--ochre-ink);
}

.db-card__icon--hcv {
  background: #eee8fd;
  color: #6d28d9;
}

.db-card__note {
  max-width: 100ch;
  margin: 6px 0 0;
  font-size: var(--fs-xs);
  line-height: var(--lh-body);
  color: var(--ink-3);
}

/* ปุ่มสลับ แท่ง / เส้น */
.db-seg {
  align-self: stretch;
  overflow: hidden;
  padding: 3px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--paper-2) !important;
}

.db-seg :deep(.q-btn) {
  flex: 1 1 0;
  min-height: 34px;
  padding: 4px 14px;
  border-radius: 8px !important;
  font-family: var(--f-body);
  font-size: var(--fs-sm);
  font-weight: 600;
}

.db-seg :deep(.q-btn[aria-pressed="true"]) {
  background: var(--lobule) !important;
  color: #fff !important;
}

.db-seg :deep(.q-btn[aria-pressed="false"]) {
  background: transparent !important;
  color: var(--ink-3) !important;
}

/* ----- ApexCharts: ฟอนต์ / tooltip ให้เข้ากับหน้า ----- */
.db-page :deep(.apexcharts-canvas),
.db-page :deep(.apexcharts-canvas text),
.db-page :deep(.apexcharts-tooltip),
.db-page :deep(.apexcharts-legend-text) {
  font-family: var(--f-body) !important;
}

.db-card :deep(.apexcharts-tooltip) {
  overflow: hidden;
  border: 1px solid var(--line) !important;
  border-radius: var(--r-sm);
  box-shadow: 0 10px 24px -10px rgba(11, 59, 52, 0.3) !important;
  font-size: var(--fs-xs);
}

.db-card :deep(.apexcharts-tooltip-title) {
  border-bottom-color: var(--line-2) !important;
  background: var(--paper-2) !important;
  font-weight: 700;
}

.db-card :deep(.apexcharts-legend-text) {
  color: var(--ink-2) !important;
}

/* ----- ไม่มีข้อมูล ----- */
.db-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 200px;
  padding: 16px;
  border: 1px dashed var(--line);
  border-radius: var(--r-md);
  background: var(--paper-2);
  font-size: var(--fs-sm);
  text-align: center;
  color: var(--ink-3);
}

.db-empty .q-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--paper);
  box-shadow: inset 0 0 0 1px var(--line);
  color: var(--ink-4);
}

.db-empty--sm {
  min-height: 220px;
}

.db-empty--xs {
  min-height: 130px;
}

/* ----- กราฟรายปีงบ ----- */
.db-yearcharts {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.db-yearchart {
  min-width: 0;
  padding: 12px 12px 4px;
  border: 1px solid var(--line-2);
  border-radius: var(--r-md);
  background: var(--paper-2);
}

.db-yearchart__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-family: var(--f-display);
  font-size: var(--fs-base);
  font-weight: 600;
  color: var(--ink);
}

.db-yearchart .db-card__note {
  margin-top: 2px;
}

/* ----- Donut + legend ----- */
.db-donut {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  gap: 10px;
}

.db-donut__chart {
  min-width: 0;
}

.db-legend {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.db-legend li {
  display: grid;
  grid-template-columns: 12px minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 10px;
  padding: 7px 10px;
  border-radius: var(--r-sm);
  font-size: var(--fs-sm);
}

.db-legend li:nth-child(odd) {
  background: var(--paper-2);
}

.db-dot {
  flex: none;
  width: 12px;
  height: 12px;
  border-radius: 4px;
}

.db-legend__label {
  font-weight: 600;
  color: var(--ink);
}

.db-legend__value {
  font-family: var(--f-display);
  font-weight: 700;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}

.db-legend__count {
  font-family: var(--f-body);
  font-weight: 500;
  color: var(--ink-3);
}

.db-legend__bar {
  grid-column: 2 / -1;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--line-2);
}

.db-legend__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  transition: width 0.9s var(--ease);
}

/* ----- กราฟหลัก + วงกลมสัดส่วน ----- */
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
  border: 1px solid var(--line-2);
  border-radius: var(--r-md);
  background: var(--paper-2);
}

.db-pie__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 40px;
}

.db-pie__title {
  font-family: var(--f-display);
  font-size: var(--fs-base);
  font-weight: 600;
  color: var(--ink);
}

.db-pie__month {
  margin: 0;
  border: 1px solid color-mix(in srgb, var(--jade) 35%, #fff);
  background: var(--jade-soft);
  font-size: var(--fs-xs);
  font-weight: 700;
  color: var(--lobule);
}

.db-pie__hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: auto 0 0;
  padding-top: 6px;
  font-size: var(--fs-xs);
  text-align: center;
  color: var(--ink-3);
}

/* ปุ่มกลับขึ้นด้านบน */
.db-totop {
  background: var(--lobule) !important;
  color: #fff !important;
}

/* =====================================================================
   มือถือเล็ก < 480px
   ===================================================================== */
@media (max-width: 479.98px) {
  .db-page {
    padding: 10px 10px 28px;
  }

  .db-stages {
    margin: 0 -10px;
    padding-inline: 10px;
  }

  .db-hero {
    padding: 20px 12px 12px;
    border-radius: 20px;
  }

  .db-stat {
    padding: 12px 12px 10px;
  }

  .db-card {
    padding: 14px 12px;
  }
}

/* =====================================================================
   แท็บเล็ต ≥ 768px
   ===================================================================== */
@media (min-width: 768px) {
  .db-page {
    padding: 20px 18px 40px;
  }

  .db-container {
    gap: 16px;
  }

  .db-hero {
    grid-template-areas:
      "intro"
      "filter"
      "cascade";
    gap: 20px;
    padding: 28px 24px 24px;
  }

  /* ปีงบ | ไตรมาส | Export | โหลดใหม่ ในแถวเดียว */
  .db-filter {
    grid-template-areas: "year quarter export refresh";
    grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) auto auto;
    gap: 12px;
  }

  /* เส้นทางการดูแล: 5 ขั้นในแถวเดียว คั่นด้วยลูกศรชี้ขวา */
  .db-cascade {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  .db-cascade__step + .db-cascade__step {
    border-top: 0;
    border-left: 1px solid rgba(255, 255, 255, 0.1);
  }

  .db-cascade__step + .db-cascade__step::before {
    top: 50%;
    left: -6px;
    border-right: 1.5px solid rgba(255, 255, 255, 0.4);
    border-bottom: 0;
    border-top: 1.5px solid rgba(255, 255, 255, 0.4);
  }

  .db-cascade__btn {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
    padding: 16px 16px 14px 18px;
  }

  .db-cascade__step:first-child .db-cascade__btn {
    border-radius: var(--r-lg) 0 0 var(--r-lg);
  }

  .db-cascade__step:last-child .db-cascade__btn {
    border-radius: 0 var(--r-lg) var(--r-lg) 0;
  }

  .db-cascade__label {
    min-height: 2.8em;
    font-size: var(--fs-xs);
  }

  .db-cascade__note {
    margin-top: auto;
    padding-top: 2px;
  }

  /* ทางลัด: แสดงครบ ไม่ต้องเลื่อน */
  .db-stages {
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 8px;
    margin: 0;
    padding: 0;
    overflow: visible;
    -webkit-mask-image: none;
    mask-image: none;
  }

  /* แท็บเล็ต: อาจตัดขึ้นบรรทัดใหม่ → ซ่อนเส้นเชื่อม (เดสก์ท็อปแสดงอีกครั้ง) */
  .db-stages__group + .db-stages__group {
    margin-left: 8px;
  }

  .db-stages__group + .db-stages__group::before {
    display: none;
  }

  .db-section {
    margin-top: 22px;
  }

  .db-section__note {
    padding-left: 50px;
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
    padding: 16px 16px 14px;
  }

  .db-appt-stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }

  .db-appt-stats--3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .db-appt-stats--3 .db-stat:last-child:nth-child(odd) {
    grid-column: auto;
  }

  .db-card {
    padding: 20px 22px;
  }

  .db-card__head {
    flex-direction: row;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }

  .db-card__head-text > .db-card__note {
    margin-left: 42px;
  }

  .db-seg {
    flex-shrink: 0;
    align-self: flex-start;
  }

  .db-donut {
    grid-template-columns: minmax(220px, 1fr) minmax(0, 1fr);
    gap: 18px;
  }
}

@media (min-width: 700px) {
  .db-status-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }

  .db-status-stats .db-stat:last-child:nth-child(odd) {
    grid-column: auto;
  }
}

/* =====================================================================
   เดสก์ท็อป ≥ 1024px
   ===================================================================== */
@media (min-width: 1024px) {
  .db-page {
    padding: 24px 28px 48px;
  }

  .db-container {
    gap: 18px;
  }

  .db-stats {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 14px;
  }

  .db-stats .db-stat,
  .db-stats .db-stat--k-screened,
  .db-stats .db-stat--k-positive {
    grid-column: auto;
  }

  .db-appt-stats,
  .db-status-stats {
    gap: 14px;
  }

  .db-charts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
  }

  .db-stages__group + .db-stages__group {
    margin-left: 20px;
  }

  .db-stages__group + .db-stages__group::before {
    display: block;
  }

  .db-yearcharts {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  /* กราฟหลัก 2 ส่วน : วงกลม 1 ส่วน */
  .db-split {
    grid-template-columns: minmax(0, 2fr) minmax(290px, 1fr);
    gap: 18px;
  }
}

/* =====================================================================
   จอกว้าง ≥ 1280px: ตัวกรองขึ้นไปอยู่ขวาของหัวเรื่อง
   ===================================================================== */
@media (min-width: 1280px) {
  .db-page {
    padding: 28px 36px 56px;
  }

  .db-hero {
    grid-template-areas:
      "intro   filter"
      "cascade cascade";
    grid-template-columns: minmax(0, 1fr) minmax(0, 600px);
    align-items: end;
    column-gap: 32px;
    padding: 34px 32px 28px;
  }

  .db-cascade__value {
    font-size: 2.15rem;
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .db-filter__refresh,
  .db-btn-light {
    min-width: 44px;
    min-height: 44px;
  }

  .db-stages__item,
  .db-stages__sub {
    min-height: 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .db-stat,
  .db-stat__go .q-icon,
  .db-cascade__btn,
  .db-cascade__bar span,
  .db-stat__meter span,
  .db-legend__bar span,
  .db-stages__item,
  .db-stages__sub,
  .db-btn-light,
  .is-refreshing {
    transition: none;
  }
}

/* พิมพ์: เอาส่วนตกแต่ง / ปุ่มออก */
@media print {
  .db-page {
    padding: 0;
    background: #fff;
  }

  .db-stages,
  .db-filter,
  .db-totop,
  .db-stat__go,
  .db-pie__hint {
    display: none !important;
  }

  .db-hero {
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .db-stat,
  .db-card {
    break-inside: avoid;
  }
}
</style>

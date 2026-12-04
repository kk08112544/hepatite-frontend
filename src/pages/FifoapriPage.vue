<template>
  <q-page class="fa-page">
    <!-- วัดความกว้างจริงของหน้า (เมนูข้างอาจกินพื้นที่ไปแล้ว) -->
    <q-resize-observer :debounce="50" @resize="onPageResize" />

    <div class="fa-container" :aria-busy="loading">
      <!-- ===================== Hero + ตัวกรอง (แบบเดียวกับ Dashboard / รายชื่อผู้ป่วย) ===================== -->
      <header class="fa-hero">
        <div class="fa-hero__top">
          <div class="fa-hero__text">
            <p class="fa-brand">
              <span class="fa-brand__mark"
                >HepCare<span aria-hidden="true">+</span></span
              >
              <span class="fa-brand__tag">ประเมินพังผืดในตับ</span>
            </p>
            <h1 class="fa-hero__title">
              <span>คะแนนพังผืดตับ</span> <span>FIB-4 / APRI</span>
            </h1>
            <p class="fa-hero__sub">
              ค่าที่บันทึกต่อ 1 ครั้งที่มารับบริการ (VN) — คำนวณจาก AST, ALT,
              เกล็ดเลือด และอายุผู้ป่วย
              <span class="fa-hero__range">
                <q-icon name="event" size="14px" />
                {{ fyLabel
                }}<template v-if="hasFilters"> · ตามคำค้นหา</template>
              </span>
            </p>
          </div>

          <!-- ตัวชี้วัด (ทั้งชุดตามตัวกรอง — ไม่มี /total ใช้รายการในหน้านี้) -->
          <div class="fa-hero__kpis">
            <div
              v-for="k in kpis"
              :key="k.key"
              class="fa-kpi"
              :class="{ 'fa-kpi--active': riskFilter === k.key }"
              role="button"
              tabindex="0"
              :aria-pressed="riskFilter === k.key"
              :aria-label="`${k.label} — ${riskFilter === k.key ? 'แสดงอยู่ กดอีกครั้งเพื่อดูทั้งหมด' : 'ดูรายการ'}`"
              @click="selectRisk(k.key)"
              @keydown.enter.prevent="selectRisk(k.key)"
              @keydown.space.prevent="selectRisk(k.key)"
            >
              <span class="fa-kpi__label">
                {{ k.label }}
                <q-icon
                  :name="riskFilter === k.key ? 'filter_alt' : 'chevron_right'"
                  size="14px"
                  class="fa-kpi__go"
                />
              </span>
              <span class="fa-kpi__value">
                <q-skeleton
                  v-if="loading && !rows.length"
                  type="text"
                  width="56px"
                  dark
                />
                <template v-else-if="k.rate === null">—</template>
                <template v-else>{{ k.rate }}<small>%</small></template>
              </span>
              <span
                class="fa-kpi__note"
                :class="{ 'is-gap': k.key === 'mid' && !!k.rate }"
                >{{ k.note }}</span
              >
            </div>
          </div>
        </div>

        <div class="fa-hero-filter">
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
            class="fa-hero-filter__fy"
            @filter="filterFy"
          >
            <template #prepend>
              <q-icon name="event" size="18px" class="fa-muted" />
            </template>
            <template v-if="financialYear === CURRENT_FY" #append>
              <span class="fa-fy__badge">ปัจจุบัน</span>
            </template>
            <template #no-option>
              <q-item dense>
                <q-item-section class="fa-muted"
                  >ไม่พบปีงบประมาณที่ค้นหา</q-item-section
                >
              </q-item>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section>
                  <q-item-label class="fa-fy__value">
                    {{ opt.label }}
                    <span v-if="opt.value === CURRENT_FY" class="fa-fy__badge"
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
            class="fa-hero-filter__refresh"
            :loading="loading || totalsLoading"
            @click="reloadAll"
          >
            <q-tooltip>โหลดใหม่</q-tooltip>
          </q-btn>
        </div>
      </header>

      <!-- ===================== การ์ดสรุป (แบบเดียวกับ Dashboard) ===================== -->
      <!-- กดการ์ด → รายการด้านล่างแสดงเฉพาะกลุ่มนั้น (กดซ้ำ / การ์ดรายการทั้งหมด = ดูทั้งหมด) -->
      <div
        class="fa-stats"
        :class="{
          'is-refreshing': loading && rows.length,
          'fa-stats--filtering': !!riskFilter
        }"
        aria-live="polite"
      >
        <div
          v-for="s in stats"
          :key="s.key"
          class="fa-stat"
          :class="[
            `fa-stat--${s.tone}`,
            `fa-stat--k-${s.key}`,
            { 'fa-stat--active': isActiveCard(s.key) }
          ]"
          role="button"
          tabindex="0"
          :aria-pressed="isActiveCard(s.key)"
          :aria-label="`${s.label} ${shownValue(s.key)} ${s.unit} — ${cardCta(s.key)}`"
          @click="selectRisk(s.key)"
          @keydown.enter.prevent="selectRisk(s.key)"
          @keydown.space.prevent="selectRisk(s.key)"
        >
          <div class="fa-stat__head">
            <span class="fa-stat__label">{{ s.label }}</span>
            <span class="fa-stat__icon" aria-hidden="true"
              ><q-icon :name="s.icon" size="20px"
            /></span>
          </div>
          <q-skeleton
            v-if="loading && !rows.length"
            type="text"
            width="72px"
            height="40px"
          />
          <span v-else class="fa-stat__value">{{ shownValue(s.key) }}</span>
          <span class="fa-stat__unit">
            {{ s.unit }} ·
            <template v-if="s.share !== null"
              ><b>{{ s.share }}%</b>&nbsp;</template
            >{{ s.hint }}
          </span>
          <span
            v-if="s.share !== null"
            class="fa-stat__meter"
            aria-hidden="true"
          >
            <span :style="{ width: `${clampPct(s.share)}%` }" />
          </span>
          <span class="fa-stat__cta" aria-hidden="true">
            <q-icon
              :name="isActiveCard(s.key) ? 'filter_alt' : 'touch_app'"
              size="14px"
            />
            {{ cardCta(s.key) }}
          </span>
        </div>
      </div>

      <!-- ===================== รายการ ===================== -->
      <section ref="listRef" class="fa-card" aria-labelledby="fa-list-title">
        <div class="fa-card__header">
          <h2 id="fa-list-title" class="fa-card__title">
            <span class="fa-card__title-icon"
              ><q-icon name="list_alt" size="18px"
            /></span>
            รายการ FIB-4 / APRI
            <span class="fa-card__count"
              >{{ formatCount(tableTotal) }} รายการ</span
            >
          </h2>
          <q-input
            v-model="searchQuery"
            dense
            outlined
            clearable
            debounce="400"
            placeholder="ค้นหา HN, VN, ชื่อ-สกุล, เลขบัตร หรือค่าแล็บ"
            aria-label="ค้นหา HN, VN, ชื่อ-สกุล, เลขบัตรประชาชน หรือค่า AST / ALT / PLT / FIB-4 / APRI"
            class="fa-search fa-card__search"
          >
            <template #prepend>
              <q-icon name="search" size="18px" class="fa-muted" />
            </template>
            <!-- ค่าแล็บที่ค้นได้ อยู่ใน tooltip (placeholder สั้น ไม่โดนตัด) -->
            <template #append>
              <q-icon
                name="help_outline"
                size="18px"
                class="fa-muted fa-search__help"
              >
                <q-tooltip class="fa-tooltip" max-width="260px">
                  พิมพ์ตัวเลขเพื่อค้นค่า AST / ALT / PLT / FIB-4 / APRI
                  ที่ตรงกัน เช่น 1.45
                </q-tooltip>
              </q-icon>
            </template>
          </q-input>
        </div>

        <div class="fa-legend" aria-label="คำอธิบายสี">
          <span><i class="fa-dot fa-dot--low" /> ความเสี่ยงต่ำ</span>
          <span><i class="fa-dot fa-dot--mid" /> ค่ากลาง · ควรตรวจเพิ่ม</span>
          <span><i class="fa-dot fa-dot--high" /> ความเสี่ยงสูง</span>
          <span
            ><i class="fa-dot fa-dot--none" /> คำนวณไม่ได้ / ข้อมูลไม่ครบ</span
          >
        </div>

        <!-- กลุ่มที่เลือกจากการ์ด -->
        <div
          v-if="riskFilter"
          class="fa-filterbar"
          :class="`fa-filterbar--${RISK_META[riskFilter].tone}`"
          role="status"
        >
          <span class="fa-filterbar__icon" aria-hidden="true">
            <q-icon :name="RISK_META[riskFilter].icon" size="18px" />
          </span>
          <span class="fa-filterbar__text">
            <span class="fa-filterbar__label">แสดงเฉพาะ</span>
            <b>{{ RISK_META[riskFilter].label }}</b>
            <span class="fa-filterbar__count">
              <template v-if="allLoading">
                กำลังโหลด {{ formatCount(allProgress.loaded) }}
                <template v-if="allProgress.total">
                  / {{ formatCount(allProgress.total) }}</template
                >
                รายการ…
              </template>
              <template v-else
                >{{ formatCount(tableTotal) }} รายการ · {{ fyLabel }}</template
              >
            </span>
          </span>
          <q-btn
            flat
            dense
            no-caps
            icon="close"
            label="ดูทั้งหมด"
            class="fa-filterbar__clear"
            aria-label="ล้างตัวกรอง แสดงรายการทั้งหมด"
            @click="selectRisk(null)"
          />
        </div>
        <q-linear-progress
          v-if="riskFilter && allLoading"
          :value="
            allProgress.total ? allProgress.loaded / allProgress.total : 0
          "
          :indeterminate="!allProgress.total"
          rounded
          size="4px"
          color="teal-7"
          track-color="grey-3"
        />

        <q-table
          :pagination="pagination"
          @update:pagination="onPaginationUpdate"
          flat
          :rows="tableRows"
          :columns="columns"
          row-key="id"
          :grid="isCardView"
          :visible-columns="visibleColumns"
          :rows-per-page-options="[10, 20, 50, 100]"
          :rows-per-page-label="pageWidth < 600 ? 'ต่อหน้า:' : 'แถวต่อหน้า:'"
          :loading="loading || allLoading"
          class="fa-table"
          @request="onRequest"
        >
          <template #loading>
            <q-inner-loading showing>
              <q-spinner-dots size="32px" color="primary" />
            </q-inner-loading>
          </template>

          <template #no-data>
            <div class="fa-empty" role="status">
              <span class="fa-empty__icon" aria-hidden="true">
                <q-icon
                  :name="
                    hasFilters || riskFilter ? 'search_off' : 'inventory_2'
                  "
                  size="28px"
                />
              </span>
              <div class="fa-empty__title">{{ emptyText }}</div>
              <div v-if="hasFilters || riskFilter" class="fa-empty__hint">
                ลองเปลี่ยนคำค้นหาหรือปีงบประมาณ
              </div>
              <q-btn
                v-if="riskFilter"
                flat
                no-caps
                icon="close"
                label="ดูรายการทั้งหมด"
                class="fa-empty__btn"
                @click="selectRisk(null)"
              />
              <!-- <q-btn
                  v-else
                  unelevated
                  no-caps
                  icon="add"
                  label="เพิ่มรายการแรก"
                  class="fa-btn-primary fa-empty__btn"
                  @click="openCreate"
                /> -->
            </div>
          </template>

          <!-- ---------- คอมพิวเตอร์ ---------- -->
          <template #body="props">
            <q-tr
              :props="props"
              class="fa-row"
              :class="{ 'fa-row--alert': view(props.row).isHigh }"
              tabindex="0"
              :aria-label="`ดูรายละเอียด ${view(props.row).name} VN ${props.row.vn}`"
              @click="openView(props.row)"
              @keydown.enter.self="openView(props.row)"
              @keydown.space.self.prevent="openView(props.row)"
            >
              <q-td key="no" :props="props" class="fa-td-no">
                {{ rowNumber(props.pageIndex) }}
              </q-td>

              <q-td key="patient" :props="props">
                <div class="fa-patient">
                  <span
                    class="fa-avatar"
                    :class="`fa-avatar--${view(props.row).sex ?? 'x'}`"
                    aria-hidden="true"
                  >
                    {{ view(props.row).initial }}
                  </span>
                  <div class="fa-stack">
                    <span class="fa-name">
                      {{ view(props.row).name }}
                      <q-icon
                        v-if="view(props.row).isHigh"
                        name="warning"
                        size="15px"
                        class="fa-text-danger"
                      >
                        <q-tooltip>คะแนนอยู่ในเกณฑ์ความเสี่ยงสูง</q-tooltip>
                      </q-icon>
                    </span>
                    <span class="fa-sub">
                      HN <span class="fa-mono">{{ props.row.hn || "—" }}</span>
                      <template v-if="view(props.row).sex">
                        ·
                        <span
                          class="fa-sex"
                          :class="`fa-sex--${view(props.row).sex}`"
                          >{{ sexText(view(props.row).sex) }}</span
                        >
                      </template>
                      <template v-if="view(props.row).age !== null">
                        · {{ view(props.row).age }} ปี</template
                      >
                    </span>
                    <span
                      v-if="view(props.row).regdate"
                      class="fa-sub fa-regdate"
                    >
                      <q-icon name="how_to_reg" size="13px" /> ลงทะเบียนคลินิก
                      {{ formatDate(view(props.row).regdate) }}
                    </span>
                  </div>
                </div>
              </q-td>

              <q-td key="visit" :props="props">
                <div class="fa-stack">
                  <span class="fa-mono fa-strong">{{ props.row.vn }}</span>
                  <span class="fa-sub">
                    <q-icon name="event" size="13px" />
                    {{ formatDate(view(props.row).orderDate) }}
                    <template v-if="props.row.lab_head.length">
                      · {{ props.row.lab_head.length }} ใบสั่ง</template
                    >
                  </span>
                </div>
              </q-td>

              <q-td key="ast" :props="props" class="fa-num">{{
                formatScore(props.row.ast)
              }}</q-td>
              <q-td key="alt" :props="props" class="fa-num">{{
                formatScore(props.row.alt)
              }}</q-td>
              <q-td key="plt" :props="props" class="fa-num">{{
                formatScore(view(props.row).pltG)
              }}</q-td>

              <q-td key="fib_a" :props="props">
                <span
                  class="fa-score"
                  :class="`fa-score--${view(props.row).fib4.tone}`"
                >
                  <b>{{ formatScore(props.row.fib_a) }}</b>
                  <span class="fa-score__level">{{
                    view(props.row).fib4.short
                  }}</span>
                </span>
                <q-tooltip class="fa-tooltip">{{
                  view(props.row).fib4.text
                }}</q-tooltip>
              </q-td>

              <q-td key="apri" :props="props">
                <span
                  class="fa-score"
                  :class="`fa-score--${view(props.row).apri.tone}`"
                >
                  <b>{{ formatScore(props.row.apri) }}</b>
                  <span class="fa-score__level">{{
                    view(props.row).apri.short
                  }}</span>
                </span>
                <q-tooltip class="fa-tooltip">{{
                  view(props.row).apri.text
                }}</q-tooltip>
              </q-td>

              <q-td key="actions" :props="props" class="fa-td-actions">
                <q-icon
                  name="chevron_right"
                  size="20px"
                  class="fa-row__chevron"
                  aria-hidden="true"
                />
              </q-td>
            </q-tr>
          </template>

          <!-- ---------- มือถือ / แท็บเล็ต: การ์ด ---------- -->
          <template #item="props">
            <div class="fa-mcard-cell">
              <article
                class="fa-mcard"
                :class="{ 'fa-mcard--alert': view(props.row).isHigh }"
                tabindex="0"
                :aria-label="`ดูรายละเอียด ${view(props.row).name} VN ${props.row.vn}`"
                @click="openView(props.row)"
                @keydown.enter.self="openView(props.row)"
                @keydown.space.self.prevent="openView(props.row)"
              >
                <span class="fa-mcard__no"
                  >#{{ rowNumber(props.pageIndex) }}</span
                >

                <div class="fa-mcard__head">
                  <span
                    class="fa-avatar"
                    :class="`fa-avatar--${view(props.row).sex ?? 'x'}`"
                    aria-hidden="true"
                  >
                    {{ view(props.row).initial }}
                  </span>
                  <div class="fa-stack">
                    <span class="fa-name">
                      {{ view(props.row).name }}
                      <q-icon
                        v-if="view(props.row).isHigh"
                        name="warning"
                        size="14px"
                        class="fa-text-danger"
                      />
                    </span>
                    <span class="fa-sub">
                      HN <span class="fa-mono">{{ props.row.hn || "—" }}</span>
                      <template v-if="view(props.row).sex">
                        ·
                        <span
                          class="fa-sex"
                          :class="`fa-sex--${view(props.row).sex}`"
                          >{{ sexText(view(props.row).sex) }}</span
                        >
                      </template>
                      <template v-if="view(props.row).age !== null">
                        · {{ view(props.row).age }} ปี</template
                      >
                    </span>
                  </div>
                </div>

                <div class="fa-mcard__meta">
                  <span
                    ><q-icon name="tag" size="14px" /> VN
                    <span class="fa-mono">{{ props.row.vn }}</span></span
                  >
                  <span
                    ><q-icon name="event" size="14px" />
                    {{ formatDate(view(props.row).orderDate) }}</span
                  >
                  <span v-if="view(props.row).regdate" class="fa-regdate">
                    <q-icon name="how_to_reg" size="14px" /> ลงทะเบียนคลินิก
                    {{ formatDate(view(props.row).regdate) }}
                  </span>
                </div>

                <div class="fa-mcard__scores">
                  <div
                    class="fa-mcard__score"
                    :class="`fa-mcard__score--${view(props.row).fib4.tone}`"
                  >
                    <span class="fa-label">FIB-4</span>
                    <span class="fa-mcard__score-value">{{
                      formatScore(props.row.fib_a)
                    }}</span>
                    <span class="fa-mcard__score-level">{{
                      view(props.row).fib4.short
                    }}</span>
                  </div>
                  <div
                    class="fa-mcard__score"
                    :class="`fa-mcard__score--${view(props.row).apri.tone}`"
                  >
                    <span class="fa-label">APRI</span>
                    <span class="fa-mcard__score-value">{{
                      formatScore(props.row.apri)
                    }}</span>
                    <span class="fa-mcard__score-level">{{
                      view(props.row).apri.short
                    }}</span>
                  </div>
                </div>

                <div class="fa-mcard__labs">
                  <span
                    ><span class="fa-label">AST</span>
                    {{ formatScore(props.row.ast) }}</span
                  >
                  <span
                    ><span class="fa-label">ALT</span>
                    {{ formatScore(props.row.alt) }}</span
                  >
                  <span
                    ><span class="fa-label">PLT</span>
                    {{ formatScore(view(props.row).pltG) }}</span
                  >
                </div>
              </article>
            </div>
          </template>
        </q-table>
      </section>
    </div>

    <!-- ===================== Dialog: รายละเอียด ===================== -->
    <q-dialog
      v-model="viewOpen"
      :maximized="isMobile"
      :transition-show="isMobile ? 'slide-up' : 'scale'"
      :transition-hide="isMobile ? 'slide-down' : 'scale'"
    >
      <q-card
        v-if="viewing"
        class="fa-dialog"
        role="dialog"
        aria-labelledby="fa-view-title"
      >
        <q-card-section class="fa-dialog__header">
          <span
            class="fa-avatar fa-avatar--lg"
            :class="`fa-avatar--${view(viewing).sex ?? 'x'}`"
            aria-hidden="true"
          >
            {{ view(viewing).initial }}
          </span>
          <div class="fa-dialog__heading">
            <h2 id="fa-view-title" class="fa-dialog__title">
              {{ view(viewing).name }}
            </h2>
            <div class="fa-dialog__sub">
              HN {{ viewing.hn || "—" }} · VN {{ viewing.vn }} ·
              {{ formatDate(view(viewing).orderDate) }}
            </div>
          </div>
          <q-btn v-close-popup flat round dense icon="close" aria-label="ปิด" />
        </q-card-section>

        <q-card-section class="fa-dialog__body">
          <!-- คะแนน -->
          <h3 class="fa-section">
            <q-icon name="monitor_heart" size="16px" /> ผลคะแนน
          </h3>
          <div class="fa-boxes fa-boxes--2">
            <div
              v-for="b in viewScores"
              :key="b.label"
              class="fa-box"
              :class="`fa-box--${b.level.tone}`"
            >
              <span class="fa-label">{{ b.label }}</span>
              <span class="fa-box__value">{{ formatScore(b.value) }}</span>
              <span class="fa-box__note">{{ b.level.text }}</span>
              <div
                v-if="b.value !== null && b.value !== undefined"
                class="fa-gauge"
                aria-hidden="true"
              >
                <div class="fa-gauge__track">
                  <span
                    class="fa-gauge__seg fa-gauge__seg--low"
                    :style="{
                      width: `${gaugePos(b.scale.cuts[0], b.scale.max)}%`
                    }"
                  />
                  <span
                    class="fa-gauge__seg fa-gauge__seg--mid"
                    :style="{
                      width: `${gaugePos(b.scale.cuts[1], b.scale.max) - gaugePos(b.scale.cuts[0], b.scale.max)}%`
                    }"
                  />
                  <span class="fa-gauge__seg fa-gauge__seg--high" />
                  <span
                    class="fa-gauge__marker"
                    :style="{ left: `${gaugeMarker(b.value, b.scale.max)}%` }"
                  />
                </div>
                <div class="fa-gauge__ticks">
                  <span
                    v-for="c in b.scale.cuts"
                    :key="c"
                    :style="{ left: `${gaugePos(c, b.scale.max)}%` }"
                    >{{ c.toFixed((c * 10) % 1 ? 2 : 1) }}</span
                  >
                </div>
              </div>
            </div>
          </div>

          <!-- ค่าที่ใช้คำนวณ -->
          <h3 class="fa-section">
            <q-icon name="science" size="16px" /> ค่าที่ใช้คำนวณ
          </h3>
          <div class="fa-boxes fa-boxes--4">
            <div class="fa-box fa-box--plain">
              <span class="fa-label">อายุ</span>
              <span class="fa-box__value">{{ view(viewing).age ?? "—" }}</span>
              <span class="fa-box__note">ปี ณ วันที่ตรวจ</span>
            </div>
            <div class="fa-box fa-box--plain">
              <span class="fa-label">AST</span>
              <span class="fa-box__value">{{ formatScore(viewing.ast) }}</span>
              <span class="fa-box__note">U/L</span>
            </div>
            <div class="fa-box fa-box--plain">
              <span class="fa-label">ALT</span>
              <span class="fa-box__value">{{ formatScore(viewing.alt) }}</span>
              <span class="fa-box__note">U/L</span>
            </div>
            <div class="fa-box fa-box--plain">
              <span class="fa-label">เกล็ดเลือด</span>
              <span class="fa-box__value">{{
                formatScore(view(viewing).pltG)
              }}</span>
              <span class="fa-box__note">×10⁹/L</span>
            </div>
          </div>
          <div v-if="viewing.ast === null" class="fa-notice">
            <q-icon name="info" size="16px" />
            ค่า FIB-4 / APRI ของ VN นี้กรอกเองจากหน้าผลแล็บ (ไม่มีค่า AST / ALT
            / PLT ที่ใช้คำนวณ)
          </div>

          <!-- ผู้ป่วย -->
          <h3 class="fa-section">
            <q-icon name="person" size="16px" /> ข้อมูลผู้ป่วย
          </h3>
          <div v-if="viewing.patient" class="fa-grid">
            <div class="fa-field">
              <span class="fa-label">HN</span>
              <span class="fa-value fa-mono">{{ viewing.hn || "—" }}</span>
            </div>
            <div class="fa-field">
              <span class="fa-label">เลขบัตรประชาชน</span>
              <span class="fa-value fa-mono">{{
                maskCid(viewing.patient.cid)
              }}</span>
            </div>
            <div class="fa-field">
              <span class="fa-label">เพศ</span>
              <span class="fa-value">
                <span
                  v-if="view(viewing).sex"
                  class="fa-sex"
                  :class="`fa-sex--${view(viewing).sex}`"
                  >{{ sexText(view(viewing).sex) }}</span
                >
                <span v-else class="fa-muted">ไม่ระบุ</span>
              </span>
            </div>
            <div class="fa-field">
              <span class="fa-label">วันเกิด</span>
              <span class="fa-value">{{
                formatDate(viewing.patient.birthday)
              }}</span>
            </div>
            <div class="fa-field">
              <span class="fa-label">ลงทะเบียนคลินิก</span>
              <span class="fa-value">
                <template v-if="view(viewing).regdate">
                  {{ formatDate(view(viewing).regdate) }}
                  <span class="fa-muted fa-value__note">{{
                    sinceText(view(viewing).regdate, view(viewing).orderDate)
                  }}</span>
                </template>
                <span v-else class="fa-muted">ไม่ได้เป็นสมาชิกคลินิก</span>
              </span>
            </div>
          </div>
          <div v-else class="fa-notice fa-notice--warn">
            <q-icon name="person_off" size="16px" />
            ไม่พบใบสั่งแล็บของ VN นี้ใน HOSxP จึงไม่มีข้อมูลผู้ป่วย
          </div>

          <!-- ใบสั่งแล็บ -->
          <h3 class="fa-section">
            <q-icon name="receipt_long" size="16px" /> ผล ALT / AST / PLT ใน VN
            นี้
            <span class="fa-section__note"
              >{{ viewing.lab_head.length }} ใบสั่ง</span
            >
          </h3>
          <div v-if="viewing.lab_head.length" class="fa-orders">
            <section
              v-for="h in viewing.lab_head"
              :key="h.lab_order_number"
              class="fa-order-card"
            >
              <header class="fa-order-card__head">
                <span class="fa-order">
                  <q-icon name="receipt_long" size="14px" /> ใบสั่ง
                  {{ h.lab_order_number }}
                </span>
                <span class="fa-sub">
                  สั่ง {{ formatDate(h.order_date) }} ·
                  <template v-if="h.report_date"
                    >รายงาน {{ formatDate(h.report_date) }}
                    {{ formatTime(h.report_time) }}</template
                  >
                  <template v-else>ยังไม่รายงานผล</template>
                </span>
              </header>
              <ul class="fa-lab-list">
                <li
                  v-for="lab in h.lab_orders"
                  :key="`${lab.lab_order_number}-${lab.lab_items_code}`"
                  class="fa-lab-list__item"
                >
                  <span class="fa-name">{{ labName(lab) }}</span>
                  <span
                    class="fa-chip fa-num"
                    :class="`fa-chip--${labTone(lab)}`"
                  >
                    <q-icon
                      v-if="labIcon(lab)"
                      :name="labIcon(lab)"
                      size="14px"
                    />
                    {{ lab.lab_order_result?.trim() || "รอผล" }}
                  </span>
                </li>
              </ul>
            </section>
          </div>
          <div v-else class="fa-notice">
            <q-icon name="info" size="16px" />
            ไม่พบใบสั่ง ALT / AST / PLT ของ VN นี้
          </div>
        </q-card-section>

        <q-card-actions align="right" class="fa-dialog__actions">
          <q-btn
            v-close-popup
            unelevated
            no-caps
            label="ปิด"
            class="fa-btn-primary"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- ===================== Dialog: เพิ่มรายการ ===================== -->
    <q-dialog
      v-model="formOpen"
      :maximized="isMobile"
      :persistent="saving || isDirty"
      :transition-show="isMobile ? 'slide-up' : 'scale'"
      :transition-hide="isMobile ? 'slide-down' : 'scale'"
    >
      <q-card
        class="fa-dialog fa-dialog--form"
        role="dialog"
        aria-labelledby="fa-form-title"
      >
        <q-form ref="formRef" class="fa-form" @submit="save">
          <q-card-section class="fa-dialog__header">
            <span class="fa-dialog__icon" aria-hidden="true">
              <q-icon name="add_chart" size="22px" />
            </span>
            <div class="fa-dialog__heading">
              <h2 id="fa-form-title" class="fa-dialog__title">
                เพิ่มค่า FIB-4 / APRI
              </h2>
              <div class="fa-dialog__sub">
                กรอก HN, VN และค่าแล็บ ระบบจะคำนวณ FIB-4 / APRI ให้
              </div>
            </div>
            <q-btn
              flat
              round
              dense
              icon="close"
              aria-label="ปิด"
              :disable="saving"
              @click="closeForm"
            />
          </q-card-section>

          <q-card-section class="fa-dialog__body">
            <h3 class="fa-section">
              <q-icon name="badge" size="16px" /> การมารับบริการ
            </h3>
            <div class="fa-form-grid fa-form-grid--2">
              <q-input
                v-model="form.hn"
                outlined
                label="HN *"
                autocomplete="off"
                :disable="saving"
                :rules="[required('กรุณากรอก HN')]"
                hide-bottom-space
                input-class="fa-mono"
              />
              <q-input
                v-model="form.vn"
                outlined
                label="VN *"
                autocomplete="off"
                :disable="saving"
                :rules="[required('กรุณากรอก VN')]"
                hide-bottom-space
                input-class="fa-mono"
              />
            </div>

            <h3 class="fa-section">
              <q-icon name="science" size="16px" /> ค่าแล็บ
            </h3>
            <div class="fa-form-grid fa-form-grid--3">
              <q-input
                v-model="form.ast"
                outlined
                inputmode="decimal"
                label="AST (U/L) *"
                placeholder="เช่น 45"
                autocomplete="off"
                :disable="saving"
                :rules="[numberRule]"
                hide-bottom-space
              />
              <q-input
                v-model="form.alt"
                outlined
                inputmode="decimal"
                label="ALT (U/L) *"
                placeholder="เช่น 52"
                autocomplete="off"
                :disable="saving"
                :rules="[numberRule]"
                hide-bottom-space
              />
              <q-input
                v-model="form.plt"
                outlined
                inputmode="decimal"
                label="เกล็ดเลือด *"
                placeholder="เช่น 267 หรือ 267000"
                autocomplete="off"
                :disable="saving"
                :rules="[numberRule]"
                :hint="pltHint"
                hide-bottom-space
              />
            </div>

            <!-- ตัวอย่างผลคำนวณ (สูตรเดียวกับ backend) -->
            <div class="fa-preview" aria-live="polite">
              <div
                v-for="p in previewScores"
                :key="p.label"
                class="fa-preview__item"
                :class="`fa-preview__item--${p.level.tone}`"
              >
                <div class="fa-preview__head">
                  <span class="fa-label">{{ p.label }}</span>
                  <span class="fa-preview__value">{{
                    formatScore(p.value)
                  }}</span>
                </div>
                <span class="fa-preview__note">{{ p.level.text }}</span>
              </div>
            </div>
            <div class="fa-formula">
              APRI = (AST ÷ {{ AST_ULN }}) × 100 ÷ เกล็ดเลือด · FIB-4 = (อายุ ×
              AST) ÷ (เกล็ดเลือด × √ALT) · อายุคำนวณที่ระบบจากวันเกิดใน HOSxP
            </div>
          </q-card-section>

          <q-card-actions align="right" class="fa-dialog__actions">
            <q-btn
              flat
              no-caps
              label="ยกเลิก"
              :disable="saving"
              @click="closeForm"
            />
            <q-btn
              unelevated
              no-caps
              type="submit"
              icon="save"
              label="บันทึก"
              class="fa-btn-primary"
              :loading="saving"
              :disable="!isDirty"
            />
          </q-card-actions>
        </q-form>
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
import { useQuasar, type QForm, type QSelect, type QTableColumn } from "quasar";
import { isAxiosError, isCancel } from "axios";
import { api } from "../boot/axios";
const $q = useQuasar();

/**
 * จุดเปลี่ยน layout — ต้องตรงกับ @container fa-page / @media ใน <style>
 *
 * หน้าเพจวัดจาก "ความกว้างของหน้าเอง" ไม่ใช่ความกว้างจอ เพราะเมนูข้างกินพื้นที่ได้
 *   page < desktop : การ์ดแทนตาราง
 *   page ≥ wide    : แสดงคอลัมน์ AST / ALT / PLT
 * dialog วัดจากความกว้างจอ (dialog ลอยทับทั้งจอ ไม่ได้อยู่ในหน้า)
 *   screen < tablet : dialog เต็มจอ
 */
const BREAKPOINTS = { tablet: 768, desktop: 1024, wide: 1180 } as const;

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

const API_PATH = "/fifo-apri";

/* =====================================================================
 * สูตร (ต้องตรงกับ fifo-apri.repositories.ts)
 * ===================================================================== */

/** AST ค่าปกติสูงสุด (U/L) — ค่าเดียวกับ AST_ULN ฝั่ง backend (fifo-apri.repositories.ts = 34) */
const AST_ULN = 34;

const AST_CODE = 99;
const ALT_CODE = 100;
const PLT_CODE = 11;

/** PLT นับเฉพาะ sub group 12 (CBC) — เหมือน backend */
const PLT_SUB_GROUP = 12;

/** หน้านี้แสดงเฉพาะ ALT / AST / PLT (ไม่แสดงผลตรวจตับอักเสบ) */
const LAB_NAMES: Record<number, string> = {
  [AST_CODE]: "AST",
  [ALT_CODE]: "ALT",
  [PLT_CODE]: "PLT Count"
};

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** PLT → /µL (เช่น 267000) — ค่า < 10,000 ถือเป็น 10³/µL แล้วคูณ 1,000 (เหมือน backend) */
const toPltPerUL = (v: number): number => (v < 10_000 ? v * 1000 : v);

function calcApri(ast: number | null, pltPerUL: number | null): number | null {
  if (!ast || !pltPerUL) return null;
  return round2((ast / AST_ULN / (pltPerUL / 1000)) * 100);
}

/* ----- การแปลผล (เกณฑ์จาก hepatitisc.uw.edu) ----- */

type LevelTone = "none" | "low" | "mid" | "high";
interface Level {
  tone: LevelTone;
  /** ป้ายสั้นในตาราง / การ์ด */
  short: string;
  /** คำอธิบายเต็มใน tooltip / dialog */
  text: string;
}

function fib4Level(v: number | null | undefined): Level {
  if (v === null || v === undefined)
    return {
      tone: "none",
      short: "—",
      text: "ต้องมีอายุ, AST, ALT และเกล็ดเลือด"
    };
  if (v > 3.25)
    return {
      tone: "high",
      short: "สูง",
      text: "> 3.25 · มีพังผืดระดับรุนแรง (advanced fibrosis)"
    };
  if (v < 1.45)
    return { tone: "low", short: "ต่ำ", text: "< 1.45 · โอกาสพังผืดรุนแรงต่ำ" };
  return {
    tone: "mid",
    short: "กลาง",
    text: "1.45–3.25 · ค่ากลาง ควรตรวจเพิ่ม"
  };
}

function apriLevel(v: number | null | undefined): Level {
  if (v === null || v === undefined)
    return { tone: "none", short: "—", text: "ต้องมีผล AST และเกล็ดเลือด" };
  if (v > 2.0)
    return {
      tone: "high",
      short: "สูง",
      text: "> 2.0 · น่าจะเป็นตับแข็ง (cirrhosis)"
    };
  if (v > 1.0)
    return { tone: "high", short: "สูง", text: "> 1.0 · สงสัยตับแข็ง" };
  if (v > 0.7)
    return {
      tone: "mid",
      short: "กลาง",
      text: "> 0.7 · สงสัยพังผืดระดับมีนัยสำคัญ"
    };
  if (v < 0.5)
    return { tone: "low", short: "ต่ำ", text: "< 0.5 · โอกาสตับแข็งต่ำ" };
  return {
    tone: "mid",
    short: "กลาง",
    text: "0.5–0.7 · ค่ากลาง แปลผลได้จำกัด"
  };
}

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

const todayYmd = (): string =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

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
  return p ? `${p.d} ${TH_MONTHS[p.m - 1]} ${p.y + 543}` : "—";
}

/** "HH:mm:ss" → "HH:mm น." */
function formatTime(value: string | null | undefined): string {
  return value && /^\d{2}:\d{2}/.test(value) ? `${value.slice(0, 5)} น.` : "";
}

/**
 * ระยะเวลาตั้งแต่ลงทะเบียนคลินิกถึงวันที่ตรวจ (ไม่มีวันที่ตรวจ = วันนี้)
 * "ลงทะเบียนวันเดียวกับที่ตรวจ" / "8 เดือนก่อนตรวจ" / "1 ปี 3 เดือนก่อนตรวจ" / "หลังวันตรวจ"
 */
function sinceText(
  regdate: string | null | undefined,
  at?: string | null
): string {
  const r = partsOf(regdate);
  const t = partsOf(at) ?? partsOf(todayYmd());
  if (!r || !t) return "";
  let months = (t.y - r.y) * 12 + (t.m - r.m) - (t.d < r.d ? 1 : 0);
  const sameDay = r.y === t.y && r.m === t.m && r.d === t.d;
  if (sameDay) return "ลงทะเบียนวันเดียวกับที่ตรวจ";
  if (`${regdate}`.slice(0, 10) > `${at ?? todayYmd()}`.slice(0, 10))
    return "ลงทะเบียนหลังวันตรวจ";
  if (months < 1) return "ไม่ถึง 1 เดือนก่อนตรวจ";
  const y = Math.floor(months / 12);
  months %= 12;
  return `${y ? `${y} ปี` : ""}${y && months ? " " : ""}${months ? `${months} เดือน` : ""}ก่อนตรวจ`;
}

/* ----- ปีงบประมาณ: 1 ต.ค. (ปีก่อน) – 30 ก.ย. ค่าในโค้ดเป็น ค.ศ. (backend กรองจาก VN) ----- */

const toBuddhistYear = (year: number): number => year + 543;

/** ปีงบแรกที่มีข้อมูล (1 ต.ค. 2566 = ปีงบ 2567) */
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

/* =====================================================================
 * ฟอร์แมต / แจ้งเตือน
 * ===================================================================== */

interface PersonName {
  pname: string | null;
  fname: string | null;
  lname: string | null;
}

function fullName(p: PersonName | null | undefined): string {
  if (!p) return "ไม่พบข้อมูลผู้ป่วย";
  return `${p.pname ?? ""}${p.fname ?? ""} ${p.lname ?? ""}`.trim() || "—";
}

/** อักษรย่อจากชื่อจริง — ข้ามสระหน้า เ แ โ ใ ไ */
function initialOf(p: PersonName | null | undefined): string {
  const name = (p?.fname ?? "").trim().replace(/^[เแโใไ]/, "");
  return name.charAt(0) || "?";
}

type Sex = "1" | "2" | null;

function sexText(sex: Sex): string {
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

const countFmt = new Intl.NumberFormat("th-TH");
const scoreFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

const formatCount = (n: number): string => countFmt.format(n);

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

/** แจ้งเตือน — ใช้ $q.notify ถ้าเปิด plugin Notify ไว้ ไม่งั้น fallback */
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
 * Types (ตรงกับ ResponseFiFOApriDto)
 * ===================================================================== */

interface FifoApriPatient extends PersonName {
  hn: string | null;
  cid: string | null;
  sex: string | null;
  birthday: string | null;
}

interface FifoApriLabOrder {
  lab_order_number: number;
  lab_items_code: number;
  lab_items_sub_group_code: number | null;
  lab_items_name_ref: string | null;
  lab_order_result: string | null;
}

interface FifoApriLabHead {
  lab_order_number: number;
  vn: string | null;
  hn: string | null;
  order_date: string | null;
  report_date: string | null;
  report_time: string | null;
  lab_orders: FifoApriLabOrder[];
}

interface FifoApriRow {
  id: number;
  vn: string;
  hn: string | null;
  /**
   * วันลงทะเบียนคลินิก 038 วันแรก "YYYY-MM-DD" จาก db2.clinicmember
   * null = ไม่ใช่สมาชิก / ไม่มีวันที่ · backend รุ่นก่อนไม่ส่งมา = undefined
   */
  regdate?: string | null;
  fib_a: number | null;
  apri: number | null;
  ast: number | null;
  alt: number | null;
  /** /µL เช่น 267000 */
  plt: number | null;
  patient: FifoApriPatient | null;
  /** เรียงใหม่ → เก่า */
  lab_head: FifoApriLabHead[];
}

interface Page<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

/**
 * ผลแบ่งหน้าจาก API — รองรับทั้ง { data, total, ... } และแบบห่อ { fifoApri: { data, ... } }
 * (เหมือน /lab-order ที่ห่อด้วย labOrder)
 */
function unwrapPage<T>(body: unknown): Page<T> | null {
  const isPage = (v: unknown): v is Page<T> =>
    !!v && typeof v === "object" && Array.isArray((v as Page<T>).data);
  if (isPage(body)) return body;
  if (body && typeof body === "object") {
    return (Object.values(body).find(isPage) as Page<T> | undefined) ?? null;
  }
  return null;
}

/** ALT / AST / PLT (PLT เฉพาะ sub group 12) */
const isExtraLab = (o: FifoApriLabOrder): boolean =>
  o.lab_items_code === AST_CODE ||
  o.lab_items_code === ALT_CODE ||
  (o.lab_items_code === PLT_CODE &&
    o.lab_items_sub_group_code === PLT_SUB_GROUP);

/**
 * แสดงเฉพาะ ALT / AST / PLT — กันไว้อีกชั้นเผื่อ backend รุ่นก่อนยังส่งผลตับอักเสบมา
 * ใบสั่งที่ไม่เหลือรายการ → ตัดทิ้ง
 */
function normalizeRow(row: FifoApriRow): FifoApriRow {
  const heads = Array.isArray(row.lab_head) ? row.lab_head : [];
  return {
    ...row,
    patient: row.patient ?? null,
    regdate: row.regdate ?? null,
    lab_head: heads
      .map(h => ({
        ...h,
        lab_orders: (h.lab_orders ?? []).filter(isExtraLab)
      }))
      .filter(h => h.lab_orders.length > 0)
  };
}

const labName = (lab: FifoApriLabOrder): string =>
  lab.lab_items_name_ref ||
  LAB_NAMES[lab.lab_items_code] ||
  `รหัส ${lab.lab_items_code}`;

/* ----- แปลผลแล็บ (สีเดียวกับหน้า lab-order) ----- */

/** ALT / AST / PLT เป็นค่าตัวเลข: รอผล / ตัวเลข / อื่น ๆ (เช่น "hemolysis") */
type ResultKind = "pending" | "value" | "other";
type ChipTone = "warning" | "outline" | "neutral";

function resultKind(result: string | null | undefined): ResultKind {
  const r = result?.trim();
  if (!r) return "pending";
  if (/^[<>]?\s*\d[\d,]*(\.\d+)?$/.test(r)) return "value";
  return "other";
}

const RESULT_TONE: Record<ResultKind, ChipTone> = {
  pending: "outline",
  value: "neutral",
  other: "warning"
};

const RESULT_ICON: Record<ResultKind, string> = {
  pending: "schedule",
  value: "",
  other: "info"
};

const labTone = (lab: FifoApriLabOrder): ChipTone =>
  RESULT_TONE[resultKind(lab.lab_order_result)];
const labIcon = (lab: FifoApriLabOrder): string =>
  RESULT_ICON[resultKind(lab.lab_order_result)];

/* ----- ข้อมูลสำหรับแสดงผลต่อแถว (คำนวณครั้งเดียวต่อแถว) ----- */

interface RowView {
  name: string;
  initial: string;
  sex: Sex;
  /** อายุ ณ วันที่ตรวจล่าสุดของ VN */
  age: number | null;
  /** วันที่สั่งตรวจของใบสั่งล่าสุด */
  orderDate: string | null;
  /** วันลงทะเบียนคลินิก (ไม่เป็นสมาชิก = null) */
  regdate: string | null;
  /** เกล็ดเลือดหน่วย 10⁹/L */
  pltG: number | null;
  fib4: Level;
  apri: Level;
  isHigh: boolean;
}

function buildView(row: FifoApriRow): RowView {
  const orderDate = row.lab_head[0]?.order_date ?? null;
  const sex = row.patient?.sex;
  const fib4 = fib4Level(row.fib_a);
  const apri = apriLevel(row.apri);
  return {
    name: fullName(row.patient),
    initial: initialOf(row.patient),
    sex: sex === "1" || sex === "2" ? sex : null,
    age: ageAt(row.patient?.birthday, orderDate),
    orderDate,
    regdate: row.regdate ?? null,
    pltG: row.plt === null ? null : round2(row.plt / 1000),
    fib4,
    apri,
    isHigh: fib4.tone === "high" || apri.tone === "high"
  };
}

/* =====================================================================
 * ตาราง (แบ่งหน้าฝั่ง server)
 * ===================================================================== */

const searchQuery = ref<string | null>("");
/** เริ่มต้นแสดงทุกปีงบ */
const financialYear = ref<number>(ALL_FY);

const fyLabel = computed(() =>
  financialYear.value === ALL_FY
    ? "ทุกปีงบประมาณ"
    : `ปีงบประมาณ ${toBuddhistYear(financialYear.value)}`
);
const hasFilters = computed(() => !!searchQuery.value?.trim());
const emptyText = computed(() => {
  if (riskFilter.value)
    return `ไม่พบรายการกลุ่ม "${RISK_META[riskFilter.value].label}" ใน${fyLabel.value}`;
  if (hasFilters.value) return "ไม่พบรายการที่ตรงกับคำค้นหา";
  return financialYear.value === ALL_FY
    ? "ยังไม่มีข้อมูล FIB-4 / APRI"
    : `ยังไม่มีข้อมูลใน${fyLabel.value}`;
});

const rows = shallowRef<FifoApriRow[]>([]);
const rowViews = computed(
  () => new Map(rows.value.map(r => [r.id, buildView(r)]))
);
/** แถวในหน้า / แถวในชุดทั้งหมด (ตัวกรองจากการ์ด) ใช้ค่าที่คำนวณไว้ · นอกนั้นคำนวณสด */
const view = (row: FifoApriRow): RowView =>
  rowViews.value.get(row.id) ?? allViews.value.get(row.id) ?? buildView(row);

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

/** ยกเลิกคำขอเก่าเมื่อมีคำขอใหม่ (กันผลเก่าทับผลใหม่) */
let listController: AbortController | null = null;

/** พารามิเตอร์ตัวกรอง (ใช้ทั้งรายการและยอดรวม) — ทุกปีงบ = ไม่ส่ง */
const filterParams = () => ({
  search: searchQuery.value?.trim() || undefined,
  financialYear:
    financialYear.value === ALL_FY ? undefined : financialYear.value
});

async function reload(): Promise<void> {
  listController?.abort();
  const current = new AbortController();
  listController = current;
  loading.value = true;

  try {
    const { data } = await api.get<unknown>(API_PATH, {
      signal: current.signal,
      params: {
        page: pagination.value.page,
        limit: pagination.value.rowsPerPage,
        ...filterParams()
      }
    });
    if (current.signal.aborted) return;

    const result = unwrapPage<FifoApriRow>(data);
    if (!result) throw new Error(`API ${API_PATH} ตอบกลับข้อมูลไม่ถูกต้อง`);

    rows.value = result.data.map(normalizeRow);
    total.value = Number(result.total) || 0;
    pagination.value = {
      page: Number(result.page) || pagination.value.page,
      rowsPerPage: Number(result.limit) || pagination.value.rowsPerPage,
      rowsNumber: total.value
    };
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    console.error("โหลดข้อมูล FIB-4 / APRI ไม่สำเร็จ", err);
    notify("negative", errorMessage(err, "โหลดข้อมูล FIB-4 / APRI ไม่สำเร็จ"));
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

const listRef = ref<HTMLElement | null>(null);

function onRequest(props: {
  pagination: { page: number; rowsPerPage: number };
}): void {
  const pageChanged = props.pagination.page !== pagination.value.page;
  pagination.value.page = props.pagination.page;
  pagination.value.rowsPerPage = props.pagination.rowsPerPage;
  // กรองจากการ์ด: มีข้อมูลทั้งชุดแล้ว แบ่งหน้าในเครื่อง (tableRows) ไม่ต้องเรียก API
  if (!riskFilter.value) void reload();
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

/* =====================================================================
 * กดการ์ดสรุป → แสดงเฉพาะกลุ่มนั้น
 *
 * backend กรองตามระดับความเสี่ยงไม่ได้ → โหลดรายการทั้งชุดตามตัวกรอง (ปีงบ + คำค้นหา)
 * ทีละ ALL_PAGE_SIZE แล้วกรอง / แบ่งหน้าในเครื่อง · เก็บไว้ใช้ซ้ำจนกว่าตัวกรองจะเปลี่ยน
 * ===================================================================== */

type RiskKey = "fib4" | "apri" | "low" | "high" | "mid";

const RISK_META: Record<
  RiskKey,
  { label: string; icon: string; tone: StatTone | "amber" }
> = {
  fib4: { label: "FIB-4 > 3.25 · พังผืดรุนแรง", icon: "warning", tone: "rose" },
  apri: {
    label: "APRI > 1.0 · สงสัยตับแข็ง",
    icon: "emergency",
    tone: "orange"
  },
  low: {
    label: "ความเสี่ยงต่ำทั้ง FIB-4 และ APRI",
    icon: "verified",
    tone: "green"
  },
  high: {
    label: "ความเสี่ยงสูง (FIB-4 หรือ APRI)",
    icon: "priority_high",
    tone: "rose"
  },
  mid: { label: "ค่ากลาง · ควรตรวจเพิ่ม", icon: "help_outline", tone: "amber" }
};

const isRiskKey = (k: string): k is RiskKey => k in RISK_META;

/** เกณฑ์เดียวกับตัวเลขบนการ์ด (summary) */
function matchRisk(v: RowView, key: RiskKey): boolean {
  switch (key) {
    case "fib4":
      return v.fib4.tone === "high";
    case "apri":
      return v.apri.tone === "high";
    case "high":
      return v.isHigh;
    case "mid":
      return !v.isHigh && (v.fib4.tone === "mid" || v.apri.tone === "mid");
    case "low":
      return v.fib4.tone === "low" && v.apri.tone === "low";
  }
}

/** null = แสดงทั้งหมด */
const riskFilter = ref<RiskKey | null>(null);

/** การ์ดที่กำลังแสดงอยู่ ("ทั้งหมด" ไม่ไฮไลต์ตอนไม่ได้กรอง) */
const isActiveCard = (key: string): boolean =>
  riskFilter.value !== null && riskFilter.value === key;

function cardCta(key: string): string {
  if (key === "total")
    return riskFilter.value ? "กดเพื่อดูทั้งหมด" : "กำลังแสดงทั้งหมด";
  return isActiveCard(key)
    ? "แสดงอยู่ · กดซ้ำเพื่อดูทั้งหมด"
    : "กดเพื่อดูรายการ";
}

/** กดการ์ด: กลุ่มเดิมซ้ำ / การ์ดทั้งหมด / null = ดูทั้งหมด */
function selectRisk(key: string | null): void {
  const next = key && isRiskKey(key) && riskFilter.value !== key ? key : null;
  if (next === riskFilter.value) return;
  riskFilter.value = next;
  // พาไปที่รายการ (มือถือการ์ดอยู่ไกล · เดสก์ท็อปเลื่อนแค่พอให้เห็น)
  requestAnimationFrame(() =>
    listRef.value?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: isCardView.value ? "start" : "nearest"
    })
  );
}

const ALL_PAGE_SIZE = 100;
/** กันวนไม่จบถ้า backend ตอบ total ผิด */
const MAX_ALL_PAGES = 300;

/** รายการทั้งชุดตามตัวกรอง (null = ยังไม่ได้โหลด / ตัวกรองเปลี่ยนแล้ว) */
const allRows = shallowRef<FifoApriRow[] | null>(null);
const allViews = computed(
  () => new Map((allRows.value ?? []).map(r => [r.id, buildView(r)]))
);
const allLoading = ref(false);
const allProgress = ref({ loaded: 0, total: 0 });
/** ตัวกรองที่ใช้โหลด allRows (ไม่ตรง = ต้องโหลดใหม่) */
let allKey = "";
let allController: AbortController | null = null;

const filterKey = (): string => JSON.stringify(filterParams());

async function loadAll(): Promise<void> {
  const key = filterKey();
  if (allRows.value && allKey === key) return;

  allController?.abort();
  const current = new AbortController();
  allController = current;
  allLoading.value = true;
  allProgress.value = { loaded: 0, total: 0 };

  try {
    const collected: FifoApriRow[] = [];
    let expected = Infinity;
    for (
      let page = 1;
      page <= MAX_ALL_PAGES && collected.length < expected;
      page++
    ) {
      const { data } = await api.get<unknown>(API_PATH, {
        signal: current.signal,
        params: { page, limit: ALL_PAGE_SIZE, ...filterParams() }
      });
      if (current.signal.aborted) return;
      const result = unwrapPage<FifoApriRow>(data);
      if (!result) throw new Error(`API ${API_PATH} ตอบกลับข้อมูลไม่ถูกต้อง`);
      expected = Number(result.total) || 0;
      if (!result.data.length) break;
      collected.push(...result.data.map(normalizeRow));
      allProgress.value = { loaded: collected.length, total: expected };
    }
    allRows.value = collected;
    allKey = key;
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    console.error("โหลดรายการทั้งหมด FIB-4 / APRI ไม่สำเร็จ", err);
    notify(
      "negative",
      errorMessage(err, "โหลดรายการทั้งหมดไม่สำเร็จ จึงกรองตามการ์ดไม่ได้")
    );
    allRows.value = null;
    allKey = "";
    riskFilter.value = null;
  } finally {
    if (allController === current) {
      allLoading.value = false;
      allController = null;
    }
  }
}

/** รายการที่ตรงกับการ์ดที่เลือก (ทั้งชุด) */
const filteredRows = computed<FifoApriRow[] | null>(() => {
  const key = riskFilter.value;
  if (!key || !allRows.value) return null;
  return allRows.value.filter(r => matchRisk(view(r), key));
});

/** แถวที่ส่งให้ q-table: กรองจากการ์ด = ตัดหน้าในเครื่อง · ปกติ = หน้าจาก server */
const tableRows = computed<FifoApriRow[]>(() => {
  if (!riskFilter.value) return rows.value;
  const list = filteredRows.value ?? [];
  const { page, rowsPerPage } = pagination.value;
  return list.slice((page - 1) * rowsPerPage, page * rowsPerPage);
});

const tableTotal = computed(() =>
  riskFilter.value ? (filteredRows.value?.length ?? 0) : total.value
);

// จำนวนแถวของตัวแบ่งหน้า + ไม่ให้ค้างอยู่หน้าที่เกินจำนวน
watch(filteredRows, list => {
  if (!riskFilter.value) return;
  const n = list?.length ?? 0;
  const maxPage = Math.max(1, Math.ceil(n / pagination.value.rowsPerPage));
  pagination.value = {
    ...pagination.value,
    rowsNumber: n,
    page: Math.min(pagination.value.page, maxPage)
  };
});

watch(riskFilter, key => {
  pagination.value.page = 1;
  if (key) void loadAll();
  else void reload(); // กลับไปแบ่งหน้าที่ server
});

onBeforeUnmount(() => allController?.abort());

/* ----- ยอดรวมทั้งชุด (การ์ดสรุป / KPI) — แบบเดียวกับ /patient/total -----
 * โหลดเมื่อตัวกรองเปลี่ยน (ไม่ต้องโหลดตอนเปลี่ยนหน้า)
 * backend ยังไม่มี GET /fifo-apri/total (404) → ใช้ตัวเลขจากรายการในหน้านี้แทน */

interface FifoApriTotals {
  total: number;
  fib4_high: number;
  apri_high: number;
  high: number;
  mid: number;
  low: number;
}

type FifoApriTotalsResponse =
  | FifoApriTotals
  | { fifoApri?: FifoApriTotals; data?: FifoApriTotals; message?: string };

function unwrapTotals(
  res: FifoApriTotalsResponse | null | undefined
): FifoApriTotals | null {
  if (!res || typeof res !== "object") return null;
  const r = res as Record<string, unknown>;
  const inner = (r.fifoApri ?? r.data ?? r) as Partial<
    Record<keyof FifoApriTotals, unknown>
  > | null;
  if (!inner || typeof inner !== "object") return null;
  const n = (v: unknown): number => {
    const x = Number(v);
    return Number.isFinite(x) ? x : 0;
  };
  if (!Number.isFinite(Number(inner.total))) return null;
  return {
    total: n(inner.total),
    fib4_high: n(inner.fib4_high),
    apri_high: n(inner.apri_high),
    high: n(inner.high),
    mid: n(inner.mid),
    low: n(inner.low)
  };
}

const totals = shallowRef<FifoApriTotals | null>(null);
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
    const { data } = await api.get<FifoApriTotalsResponse>(
      `${API_PATH}/total`,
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
    else console.error("โหลดยอดรวม FIB-4 / APRI ไม่สำเร็จ", err);
    totals.value = null;
  } finally {
    if (totalsController === current) {
      totalsLoading.value = false;
      totalsController = null;
    }
  }
}

function reloadAll(): void {
  // ข้อมูลทั้งชุดเก่าใช้ไม่ได้แล้ว (ปุ่มโหลดใหม่ / ตัวกรองเปลี่ยน)
  allKey = "";
  if (riskFilter.value) void loadAll();
  else void reload();
  void loadTotals();
}

watch([searchQuery, financialYear], () => {
  pagination.value.page = 1;
  allRows.value = null;
  reloadAll();
});

onMounted(reloadAll);
onBeforeUnmount(() => {
  listController?.abort();
  totalsController?.abort();
});

const WIDE_ONLY = new Set(["ast", "alt", "plt"]);

const columns: QTableColumn<FifoApriRow>[] = [
  { name: "no", label: "#", field: "id", align: "left" },
  { name: "patient", label: "ผู้ป่วย", field: "hn", align: "left" },
  { name: "visit", label: "VN / วันที่ตรวจ", field: "vn", align: "left" },
  { name: "ast", label: "AST", field: "ast", align: "right" },
  { name: "alt", label: "ALT", field: "alt", align: "right" },
  { name: "plt", label: "PLT ×10⁹/L", field: "plt", align: "right" },
  { name: "fib_a", label: "FIB-4", field: "fib_a", align: "left" },
  { name: "apri", label: "APRI", field: "apri", align: "left" },
  { name: "actions", label: "", field: "id", align: "center" }
];

const visibleColumns = computed(() =>
  columns.map(c => c.name).filter(name => isWide.value || !WIDE_ONLY.has(name))
);

/* ----- การ์ดสรุป + ตัวชี้วัดใน hero ----- */

/** % ทศนิยม 1 ตำแหน่ง — ไม่มีตัวหาร = null */
const pct = (part: number, whole: number): number | null =>
  whole ? Math.round((part / whole) * 1000) / 10 : null;
const clampPct = (v: number): number => Math.min(Math.max(v, 0), 100);

type StatTone = "teal" | "rose" | "orange" | "green" | "info";

interface StatCard {
  key: string;
  label: string;
  value: number;
  unit: string;
  /** % ของรายการทั้งหมด (null = ไม่แสดงแถบ) */
  share: number | null;
  /** ต่อท้ายหน่วย */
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
    return {
      scope: "ตามตัวกรอง",
      count: t.total,
      fib4High: t.fib4_high,
      apriHigh: t.apri_high,
      high: t.high,
      mid: t.mid,
      low: t.low
    };
  }
  // โหลดทั้งชุดแล้ว (เคยกดการ์ด) → นับทั้งชุด ตัวเลขบนการ์ดตรงกับรายการที่กรอง
  const views = (allRows.value ?? rows.value).map(view);
  return {
    scope: allRows.value ? "ตามตัวกรอง" : "หน้านี้",
    count: views.length,
    fib4High: views.filter(v => v.fib4.tone === "high").length,
    apriHigh: views.filter(v => v.apri.tone === "high").length,
    high: views.filter(v => v.isHigh).length,
    mid: views.filter(
      v => !v.isHigh && (v.fib4.tone === "mid" || v.apri.tone === "mid")
    ).length,
    low: views.filter(v => v.fib4.tone === "low" && v.apri.tone === "low")
      .length
  };
});

/** 4 การ์ด: ทั้งหมด + 3 ใบที่มี % และแถบ */
const stats = computed<StatCard[]>(() => {
  const p = summary.value;
  const card = (
    key: string,
    label: string,
    value: number,
    icon: string,
    tone: StatTone,
    hint: string
  ): StatCard => ({
    key,
    label,
    value,
    unit: "รายการ",
    share: pct(value, p.count),
    hint: `${hint} · ${p.scope}`,
    icon,
    tone
  });
  return [
    {
      key: "total",
      label: "รายการทั้งหมด (VN)",
      value: totals.value?.total ?? allRows.value?.length ?? total.value,
      unit: "รายการ",
      share: null,
      hint: fyLabel.value,
      icon: "monitor_heart",
      tone: "teal"
    },
    card("fib4", "FIB-4 > 3.25", p.fib4High, "warning", "rose", "พังผืดรุนแรง"),
    card(
      "apri",
      "APRI > 1.0",
      p.apriHigh,
      "emergency",
      "orange",
      "สงสัยตับแข็ง"
    ),
    card(
      "low",
      "ความเสี่ยงต่ำทั้งคู่",
      p.low,
      "verified",
      "green",
      "FIB-4 และ APRI ต่ำ"
    )
  ];
});

const kpis = computed(() => {
  const p = summary.value;
  const where = p.scope === "หน้านี้" ? " รายการในหน้านี้" : " รายการ";
  const of = (n: number) =>
    p.count
      ? `${formatCount(n)} จาก ${formatCount(p.count)}${where}`
      : "\u00a0";
  return [
    {
      key: "high",
      label: "ความเสี่ยงสูง",
      rate: pct(p.high, p.count),
      note: of(p.high)
    },
    {
      key: "mid",
      label: "ค่ากลาง · ควรตรวจเพิ่ม",
      rate: pct(p.mid, p.count),
      note: of(p.mid)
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
const viewing = shallowRef<FifoApriRow | null>(null);

function openView(row: FifoApriRow): void {
  viewing.value = row;
  viewOpen.value = true;
}

/**
 * แถบระดับใน dialog: ช่วงแกน (max) + เกณฑ์ ต่ำ | กลาง | สูง — ตรงกับ fib4Level / apriLevel
 *   FIB-4: < 1.45 ต่ำ · 1.45–3.25 กลาง · > 3.25 สูง
 *   APRI : < 0.5 ต่ำ · 0.5–1.0 กลาง · > 1.0 สูง
 * ค่าที่เกิน max วางไว้ปลายแถบ (ตัวเลขจริงแสดงอยู่ด้านบนแล้ว)
 */
const FIB4_SCALE = { max: 5, cuts: [1.45, 3.25] } as const;
const APRI_SCALE = { max: 2.5, cuts: [0.5, 1.0] } as const;

const gaugePos = (v: number, max: number): number =>
  Math.min(Math.max((v / max) * 100, 0), 100);
/** จุดไม่ชนขอบแถบ */
const gaugeMarker = (v: number, max: number): number =>
  Math.min(Math.max(gaugePos(v, max), 2), 98);

const viewScores = computed(() => {
  const row = viewing.value;
  if (!row) return [];
  return [
    {
      label: "FIB-4",
      value: row.fib_a,
      level: view(row).fib4,
      scale: FIB4_SCALE
    },
    {
      label: "APRI",
      value: row.apri,
      level: view(row).apri,
      scale: APRI_SCALE
    }
  ];
});

/* =====================================================================
 * Dialog เพิ่มรายการ
 * ===================================================================== */

const formOpen = ref(false);
const saving = ref(false);
const formRef = ref<QForm | null>(null);

interface FormState {
  hn: string;
  vn: string;
  ast: string;
  alt: string;
  plt: string;
}

const emptyForm = (): FormState => ({
  hn: "",
  vn: "",
  ast: "",
  alt: "",
  plt: ""
});
const form = ref<FormState>(emptyForm());

/** ช่องบังคับกรอก — สร้าง rule พร้อมข้อความ (ไม่เขียน type ใน template เพื่อให้ ESLint อ่านได้) */
const required =
  (message: string) =>
  (v: string | null | undefined): true | string =>
    !!v?.trim() || message;

/** ตัวเลข > 0 ("," = ตัวคั่นหลักพัน) — ว่าง = null, อ่านไม่ได้ = NaN */
function parseNum(value: string | null | undefined): number | null {
  const t = String(value ?? "")
    .trim()
    .replace(/,/g, "");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

const numberRule = (v: string) => {
  const n = parseNum(v);
  if (n === null) return "กรุณากรอกค่า";
  return (!Number.isNaN(n) && n > 0) || "ต้องเป็นตัวเลขมากกว่า 0";
};

const validNum = (v: string): number | null => {
  const n = parseNum(v);
  return n !== null && !Number.isNaN(n) && n > 0 ? n : null;
};

/** กรอกอะไรไปแล้วหรือยัง (กันปิด dialog แล้วข้อมูลหาย) */
const isDirty = computed(() =>
  Object.values(form.value).some(v => v.trim() !== "")
);

/* ----- ตัวอย่างผลคำนวณ ----- */

const previewPlt = computed(() => {
  const n = validNum(form.value.plt);
  return n === null ? null : toPltPerUL(n);
});

/** APRI ไม่ใช้อายุ → แสดงได้ทันที · FIB-4 ต้องใช้อายุจากวันเกิดใน HOSxP → คำนวณที่ backend */
const previewScores = computed(() => {
  const ast = validNum(form.value.ast);
  const alt = validNum(form.value.alt);
  const apri = calcApri(ast, previewPlt.value);
  const ready = !!(ast && alt && previewPlt.value);
  return [
    {
      label: "FIB-4",
      value: null,
      level: ready
        ? {
            tone: "none" as const,
            short: "—",
            text: "คำนวณหลังบันทึก (ใช้อายุจาก HOSxP)"
          }
        : fib4Level(null)
    },
    { label: "APRI", value: apri, level: apriLevel(apri) }
  ];
});

const pltHint = computed(() => {
  const p = previewPlt.value;
  return p === null
    ? "/µL หรือ 10³/µL ก็ได้"
    : `= ${formatScore(p / 1000)} ×10⁹/L`;
});

/* ----- เปิด / ปิด ----- */

// function openCreate(): void {
//   if (saving.value) return;
//   form.value = emptyForm();
//   formOpen.value = true;
// }

function closeForm(): void {
  if (!saving.value) formOpen.value = false;
}

/** POST /fifo-apri — backend คำนวณ FIB-4 / APRI */
async function save(): Promise<void> {
  if (!isDirty.value || saving.value) return;
  const valid = (await formRef.value?.validate()) ?? true;
  if (!valid) return;

  saving.value = true;
  try {
    await api.post(API_PATH, {
      hn: form.value.hn.trim(),
      vn: form.value.vn.trim(),
      ast: validNum(form.value.ast),
      alt: validNum(form.value.alt),
      plt: validNum(form.value.plt)
    });

    // ปิด dialog ก่อน แล้วค่อยแจ้งเตือน (แจ้งเตือนพังก็ไม่ค้าง)
    saving.value = false;
    formOpen.value = false;
    notify("positive", "เพิ่มรายการเรียบร้อย");
    pagination.value.page = 1;
    void reload();
  } catch (err) {
    // ผิดพลาด → คง dialog ไว้ให้แก้แล้วกดบันทึกใหม่
    console.error("บันทึกไม่สำเร็จ", err);
    notify("negative", errorMessage(err, "บันทึกไม่สำเร็จ"));
  } finally {
    saving.value = false;
  }
}
</script>

<!--
    สไตล์ไม่ใช้ scoped เพราะ q-dialog ถูก teleport ไปที่ body และต้องแต่ง element ภายในของ q-table
    ทุกคลาสขึ้นต้นด้วย fa- จึงไม่ชนกับหน้าอื่น · โทนสีเดียวกับหน้า lab-order (teal)
  -->
<!-- ฟอนต์: Anuphan (หัวข้อ/ตัวเลข) + IBM Plex Sans Thai Looped (เนื้อหา) — ชุดเดียวกับ Dashboard
     ถ้าเครื่องใช้งานออกอินเทอร์เน็ตไม่ได้ ใช้ @fontsource/anuphan + @fontsource/ibm-plex-sans-thai-looped แทน -->
<style>
@import url("https://fonts.googleapis.com/css2?family=Anuphan:wght@500;600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600;700&display=swap");
</style>

<style>
.fa-page,
.fa-dialog,
.fa-tooltip {
  --fa-bg: #edf2f0;
  --fa-surface: #fff;
  --fa-surface-alt: #f5f8f7;
  --fa-border: #d8e2de;
  --fa-divider: #e6edea;
  --fa-text: #14261f;
  --fa-text-body: #2f443b;
  --fa-text-strong: #3b4f46;
  --fa-text-muted: #5f7168;
  --fa-text-faint: #8a9a92;
  --fa-danger: #c62828;
  --fa-danger-bg: #fdecec;
  --fa-danger-border: #f6c4c4;
  --fa-success: #15803d;
  --fa-success-bg: #e8f7ee;
  --fa-success-border: #b9e4c9;
  --fa-warning: #8a5a00;
  --fa-warning-bg: #fbf0d8;
  --fa-warning-border: #ecd39a;
  --fa-info: #0369a1;
  --fa-info-bg: #e0f2fe;
  --fa-neutral: #64748b;
  --fa-neutral-bg: #f1f5f9;
  --fa-accent: #0e7c6b;
  --fa-accent-strong: #0b3b34;
  --fa-accent-soft: #dcefe9;
  --fa-accent-faint: #f0f7f4;
  --fa-accent-border: #a9d6cb;
  --fa-radius: 16px;
  --fa-radius-sm: 10px;
  --fa-shadow-sm:
    0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.05);
  --fa-shadow-md: 0 10px 24px rgba(15, 23, 42, 0.08);
  --fa-font:
    "IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai",
    "Sarabun", system-ui, sans-serif;
  --fa-display:
    "Anuphan", "IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif;
  --fa-lobule: #0b3b34;
  --fa-lobule-2: #0f4b42;
  --fa-jade-light: #5fd3bd;
  --fa-ochre-glow: #f2c14e;
  --fa-mono: var(--fa-font);

  font-family: var(--fa-font);
  color: var(--fa-text-body);
}

.fa-page .text-primary,
.fa-dialog .text-primary {
  color: var(--fa-accent) !important;
}

.fa-btn-primary {
  border-radius: 10px;
  background: var(--fa-accent, #0f766e) !important;
  color: #fff !important;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(15, 118, 110, 0.3);
}

.fa-tooltip {
  font-size: 0.76rem;
  line-height: 1.5;
  color: #fff;
}

/* ===================== Layout ===================== */
/* หน้าเป็น container — เนื้อหาปรับตามพื้นที่จริงที่หน้าได้ (หลังหักเมนูข้าง) */
.fa-page {
  min-height: 100%;
  background: var(--fa-bg);
  container: fa-page / inline-size;
}

.fa-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px 24px 48px;
}

/* ----- Hero (แบบเดียวกับ Dashboard / รายชื่อผู้ป่วย) ----- */
.fa-hero {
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

.fa-hero::before,
.fa-hero::after {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  content: "";
  pointer-events: none;
}

.fa-hero::before {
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

.fa-hero::after {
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

.fa-hero__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.fa-hero__text {
  min-width: 0;
}

.fa-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #99f6e4;
}

.fa-hero__eyebrow .q-icon {
  color: #fda4af;
}

.fa-hero__title {
  margin: 0;
  font-size: clamp(1.2rem, 1rem + 1vw, 1.65rem);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: normal;
}

.fa-hero__sub {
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

.fa-hero__range {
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

.fa-hero__kpis {
  display: grid;
  flex: none;
  grid-template-columns: repeat(2, 200px);
  gap: 10px;
}

.fa-kpi {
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

.fa-kpi__label {
  overflow: hidden;
  font-size: 0.74rem;
  font-weight: 600;
  color: #ccfbf1;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.fa-kpi__value {
  font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2rem);
  font-weight: 800;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.fa-kpi__value small {
  margin-left: 2px;
  font-size: 0.55em;
  font-weight: 700;
  opacity: 0.85;
}

.fa-kpi__note {
  overflow: hidden;
  font-size: 0.7rem;
  color: #a7f3d0;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ตัวกรองในแผงขาวโปร่งของ hero: [ปีงบ][↻] */
.fa-hero-filter {
  display: grid;
  grid-template-columns: minmax(0, 360px) auto;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.12);
}

.fa-hero-filter__fy {
  min-width: 0;
}

.fa-hero-filter .q-field--outlined .q-field__control {
  border-radius: 10px;
}

.fa-hero-filter .q-field--outlined .q-field__control::before {
  border-color: transparent;
}

.fa-hero-filter__fy .q-field__native,
.fa-hero-filter__fy .q-field__input {
  min-width: 0;
  font-weight: 600;
  text-overflow: ellipsis;
}

/* ปุ่มวงกลมพื้นโปร่ง ให้เห็นชัดบนพื้น hero */
.fa-hero-filter__refresh {
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

.fa-hero-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.26);
}

/* ระหว่างโหลดใหม่ (มีข้อมูลเก่าอยู่แล้ว): จางลงแทนการแสดง skeleton ซ้ำ */
.is-refreshing {
  opacity: 0.55;
  transition: opacity 0.2s ease;
}

/* ----- การ์ดสรุป (แบบเดียวกับ Dashboard) ----- */
.fa-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.fa-stat {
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
  background: var(--fa-surface);
  border: 1px solid var(--fa-border);
  border-radius: var(--fa-radius);
  box-shadow: var(--fa-shadow-sm);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

/* เส้นสีด้านซ้าย + แสงจาง ๆ มุมขวาบน */
.fa-stat::before {
  position: absolute;
  inset: 14px auto 14px 0;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--tone);
  content: "";
}

.fa-stat::after {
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
  .fa-stat:hover {
    transform: translateY(-2px);
    box-shadow: var(--fa-shadow-md);
  }
}

.fa-stat--rose {
  --tone: #e11d48;
  --tone-bg: #ffe4e9;
  --tone-strong: #9f1239;
}

.fa-stat--orange {
  --tone: #ea580c;
  --tone-bg: #ffedd5;
  --tone-strong: #b45309;
}

.fa-stat--green {
  --tone: #16a34a;
  --tone-bg: #dcfce7;
  --tone-strong: #137a4b;
}

.fa-stat--info {
  --tone: #0284c7;
  --tone-bg: #e0f2fe;
  --tone-strong: #075985;
}

.fa-stat__head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  min-height: 2.6em;
}

.fa-stat__label {
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--fa-text-strong);
  overflow-wrap: anywhere;
}

.fa-stat__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--tone-bg);
  color: var(--tone);
}

.fa-stat__value {
  position: relative;
  z-index: 1;
  font-size: clamp(1.6rem, 1.2rem + 1.6vw, 2.25rem);
  font-weight: 800;
  line-height: 1.1;
  color: var(--tone-strong);
  font-variant-numeric: tabular-nums;
}

.fa-stat__unit {
  position: relative;
  z-index: 1;
  overflow: hidden;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--fa-text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.fa-stat__unit b {
  color: var(--tone);
}

.fa-stat__meter {
  height: 5px;
  margin-top: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--fa-divider);
}

.fa-stat__meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--tone);
  transition: width 0.8s ease;
}

/* ----- การ์ดรายการ ----- */
.fa-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 18px 20px;
  scroll-margin-top: 16px;
  background: var(--fa-surface);
  border: 1px solid var(--fa-border);
  border-radius: var(--fa-radius);
  box-shadow: var(--fa-shadow-sm);
}

.fa-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

/* ค้นหาอยู่ขวาของหัวการ์ด (หน้าแคบขึ้นบรรทัดใหม่เต็มแถว) */
.fa-card__search {
  flex: 0 1 460px;
  min-width: 0;
}

.fa-card__search.q-field--outlined .q-field__control {
  border-radius: 10px;
}

/* placeholder ยาวกว่าช่อง → ตัดเป็น ... แทนการถูกตัดกลางคำ */
.fa-card__search input::placeholder {
  overflow: hidden;
  text-overflow: ellipsis;
}

.fa-search__help {
  cursor: help;
}

.fa-card__title {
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

.fa-card__title-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--fa-accent-faint);
  color: var(--fa-accent);
}

.fa-card__count {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--fa-accent-faint);
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--fa-accent);
  font-variant-numeric: tabular-nums;
}

.fa-fy__value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.fa-fy__badge {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--fa-accent-soft, #ccfbf1);
  font-size: 0.68rem;
  font-weight: 700;
  color: var(--fa-accent-strong, #115e59);
  white-space: nowrap;
}

.fa-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-top: -4px;
  font-size: 0.72rem;
  color: var(--fa-text-muted);
}

.fa-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.fa-dot {
  display: inline-block;
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #cbd5e1;
}

.fa-dot--low {
  background: var(--fa-success);
}

.fa-dot--mid {
  background: var(--fa-warning);
}

.fa-dot--high {
  background: var(--fa-danger);
}

/* ===================== ตาราง ===================== */
.fa-table.q-table__card {
  overflow: hidden;
  border: 1px solid var(--fa-divider);
  border-radius: 12px;
  box-shadow: none;
}

.fa-table thead tr {
  background: var(--fa-surface-alt);
}

.fa-table thead th {
  border-bottom: 1px solid var(--fa-border);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #5b6b7a;
  white-space: nowrap;
}

.fa-table tbody td {
  height: 64px;
  border-color: var(--fa-divider);
  font-size: 0.84rem;
  vertical-align: middle;
}

.fa-table tbody tr:nth-child(even) {
  background: #fcfdfd;
}

.fa-table .q-table__bottom {
  border-top: 1px solid var(--fa-divider);
  font-size: 0.78rem;
  color: #5b6b7a;
}

.fa-row {
  cursor: pointer;
  transition: background-color 0.12s;
}

.fa-row td:first-child {
  box-shadow: inset 3px 0 0 transparent;
  transition: box-shadow 0.12s;
}

.fa-row:focus-visible {
  outline: 2px solid var(--fa-accent);
  outline-offset: -2px;
}

@media (hover: hover) {
  .fa-row:hover,
  .fa-table tbody tr.fa-row:nth-child(even):hover {
    background: var(--fa-accent-faint);
  }

  .fa-row:hover td:first-child {
    box-shadow: inset 3px 0 0 var(--fa-accent);
  }
}

.fa-row--alert td:first-child,
.fa-row--alert:hover td:first-child {
  box-shadow: inset 3px 0 0 var(--fa-danger);
}

.fa-td-no {
  width: 44px;
  font-weight: 600;
  color: var(--fa-text-faint);
  font-variant-numeric: tabular-nums;
}

.fa-td-actions {
  width: 40px;
}

.fa-row__chevron {
  color: #cbd5e1;
  transition:
    color 0.15s ease,
    transform 0.15s ease;
}

@media (hover: hover) {
  .fa-row:hover .fa-row__chevron {
    color: var(--fa-accent);
    transform: translateX(2px);
  }
}

.fa-num {
  font-variant-numeric: tabular-nums;
}

.fa-table td.fa-num {
  font-weight: 600;
  color: var(--fa-text);
}

/* ----- ผู้ป่วย ----- */
.fa-patient {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.fa-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.fa-name {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--fa-text);
}

.fa-sub {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  line-height: 1.4;
  color: var(--fa-text-muted);
}

.fa-strong {
  font-weight: 600;
  color: var(--fa-text);
}

.fa-mono {
  font-family: var(--fa-mono);
  font-size: 0.92em;
}

.fa-muted {
  color: var(--fa-text-muted);
}

.fa-text-danger {
  color: var(--fa-danger);
}

.fa-avatar {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--fa-neutral-bg);
  font-size: 0.95rem;
  font-weight: 700;
  color: #5b6b7a;
}

.fa-avatar--1 {
  background: #e0f2fe;
  color: #0369a1;
}

.fa-avatar--2 {
  background: #fce7f3;
  color: #be185d;
}

.fa-avatar--lg {
  width: 44px;
  height: 44px;
  font-size: 1.1rem;
}

.fa-sex {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.6;
}

.fa-sex--1 {
  background: var(--fa-info-bg);
  color: var(--fa-info);
}

.fa-sex--2 {
  background: #fce7f3;
  color: #be185d;
}

/* ----- คะแนน ----- */
.fa-score {
  --tone: var(--fa-neutral);
  --tone-bg: var(--fa-neutral-bg);
  --tone-border: var(--fa-border);

  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px 4px 10px;
  border: 1px solid var(--tone-border);
  border-radius: 999px;
  background: var(--tone-bg);
  color: var(--tone);
  white-space: nowrap;
}

.fa-score b {
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}

.fa-score__level {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--fa-surface);
  font-size: 0.7rem;
  font-weight: 700;
}

.fa-score--low {
  --tone: var(--fa-success);
  --tone-bg: var(--fa-success-bg);
  --tone-border: var(--fa-success-border);
}

.fa-score--mid {
  --tone: var(--fa-warning);
  --tone-bg: var(--fa-warning-bg);
  --tone-border: var(--fa-warning-border);
}

.fa-score--high {
  --tone: var(--fa-danger);
  --tone-bg: var(--fa-danger-bg);
  --tone-border: var(--fa-danger-border);
}

.fa-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: 7px;
  background: var(--fa-neutral-bg);
  font-size: 0.76rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--fa-text-body);
  white-space: nowrap;
}

.fa-chip--success {
  background: var(--fa-success-bg);
  color: var(--fa-success);
}

.fa-chip--warning {
  background: var(--fa-warning-bg);
  color: var(--fa-warning);
}

.fa-chip--danger {
  background: var(--fa-danger-bg);
  color: var(--fa-danger);
}

.fa-chip--outline {
  border: 1px dashed #d3d9e1;
  background: transparent;
  font-weight: 500;
  color: var(--fa-text-faint);
}

/* ----- ว่าง ----- */
.fa-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 48px 16px;
  text-align: center;
}

.fa-empty__icon {
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  margin-bottom: 6px;
  border-radius: 50%;
  background: var(--fa-accent-faint);
  color: var(--fa-accent);
}

.fa-empty__title {
  font-weight: 700;
  color: var(--fa-text);
}

.fa-empty__hint {
  font-size: 0.82rem;
  color: var(--fa-text-muted);
}

.fa-empty__btn {
  margin-top: 8px;
}

/* ===================== การ์ด (มือถือ / แท็บเล็ต) ===================== */
.fa-table.q-table--grid {
  border: 0;
}

/* การ์ด: กริดปรับจำนวนคอลัมน์ตามความกว้าง (มือถือ 1 / แท็บเล็ต 2) */
.fa-table.q-table--grid .q-table__grid-content {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: 12px;
}

.fa-mcard-cell {
  min-width: 0;
}

.fa-table.q-table--grid .q-table__bottom {
  padding: 8px 0 0;
  border-top: 0;
}

.fa-mcard {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 14px 14px 10px 16px;
  overflow: hidden;
  border: 1px solid var(--fa-border);
  border-radius: 14px;
  background: var(--fa-surface);
  box-shadow: var(--fa-shadow-sm);
  cursor: pointer;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}

.fa-mcard::before {
  position: absolute;
  inset: 0 auto 0 0;
  width: 4px;
  background: var(--fa-accent);
  content: "";
}

.fa-mcard--alert::before {
  background: var(--fa-danger);
}

.fa-mcard:active {
  transform: scale(0.99);
}

@media (hover: hover) {
  .fa-mcard:hover {
    box-shadow: var(--fa-shadow-md);
  }
}

.fa-mcard:focus-visible {
  outline: 2px solid var(--fa-accent);
  outline-offset: 2px;
}

.fa-mcard__no {
  position: absolute;
  top: 12px;
  right: 14px;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--fa-text-faint);
  font-variant-numeric: tabular-nums;
}

.fa-mcard__head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-right: 32px;
}

.fa-mcard__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: 0.76rem;
  color: var(--fa-text-strong);
}

.fa-mcard__meta > span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.fa-mcard__meta .q-icon {
  color: var(--fa-text-faint);
}

.fa-mcard__scores {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.fa-mcard__score {
  --tone: var(--fa-neutral);
  --tone-bg: var(--fa-neutral-bg);
  --tone-border: var(--fa-border);

  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-areas:
    "label level"
    "value value";
  align-items: center;
  gap: 2px 6px;
  padding: 10px 12px;
  border: 1px solid var(--tone-border);
  border-radius: 12px;
  background: var(--tone-bg);
  color: var(--tone);
}

.fa-mcard__score .fa-label {
  grid-area: label;
  color: inherit;
}

.fa-mcard__score-value {
  grid-area: value;
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.fa-mcard__score-level {
  grid-area: level;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--fa-surface);
  font-size: 0.68rem;
  font-weight: 700;
}

.fa-mcard__score--low {
  --tone: var(--fa-success);
  --tone-bg: var(--fa-success-bg);
  --tone-border: var(--fa-success-border);
}

.fa-mcard__score--mid {
  --tone: var(--fa-warning);
  --tone-bg: var(--fa-warning-bg);
  --tone-border: var(--fa-warning-border);
}

.fa-mcard__score--high {
  --tone: var(--fa-danger);
  --tone-bg: var(--fa-danger-bg);
  --tone-border: var(--fa-danger-border);
}

.fa-mcard__labs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--fa-surface-alt);
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--fa-text);
  font-variant-numeric: tabular-nums;
}

.fa-mcard__labs > span {
  display: flex;
  flex-direction: column;
}

/* ===================== Dialog ===================== */
.fa-dialog {
  display: flex;
  flex-direction: column;
  width: 1040px;
  max-width: 94vw;
  max-height: 92vh;
  border-radius: 18px !important;
  background: var(--fa-surface);
}

/* Quasar จำกัด dialog ไว้ที่ 560px (.q-dialog__inner--minimized > div) → ต้องเจาะจงกว่าถึงจะขยายได้ */
.q-dialog__inner--minimized > .fa-dialog {
  max-width: 94vw;
}

.fa-dialog--form {
  width: 640px;
}

.fa-form {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.fa-dialog__header {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 20px;
  border-bottom: 1px solid var(--fa-divider);
}

.fa-dialog__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: var(--fa-accent-soft);
  color: var(--fa-accent);
}

.fa-dialog__heading {
  flex: 1 1 auto;
  min-width: 0;
}

.fa-dialog__title {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--fa-text);
}

.fa-dialog__sub {
  margin-top: 2px;
  font-size: 0.8rem;
  color: var(--fa-text-muted);
}

.fa-dialog__body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 4px 20px 20px;
  overflow-y: auto;
}

.fa-dialog__actions {
  gap: 6px;
  padding: 12px 16px;
  border-top: 1px solid var(--fa-divider);
}

.fa-section {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 18px 0 10px;
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--fa-text);
}

.fa-section .q-icon {
  color: var(--fa-accent);
}

.fa-section__note {
  margin-left: auto;
  font-size: 0.74rem;
  font-weight: 500;
  color: var(--fa-text-muted);
}

.fa-label {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--fa-text-muted);
}

/* ----- กล่องค่า ----- */
.fa-boxes {
  display: grid;
  gap: 10px;
}

.fa-boxes--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.fa-boxes--4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.fa-box {
  --tone: var(--fa-neutral);
  --tone-bg: var(--fa-neutral-bg);
  --tone-border: var(--fa-border);

  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--tone-border);
  border-radius: 12px;
  background: var(--tone-bg);
}

.fa-box__value {
  font-size: 1.35rem;
  font-weight: 800;
  line-height: 1.25;
  color: var(--tone);
  font-variant-numeric: tabular-nums;
}

.fa-box__note {
  font-size: 0.74rem;
  line-height: 1.45;
  color: var(--fa-text-strong);
}

.fa-box--plain {
  --tone: var(--fa-text);
  --tone-bg: var(--fa-surface-alt);
}

.fa-box--plain .fa-box__value {
  font-size: 1.1rem;
}

.fa-box--low {
  --tone: var(--fa-success);
  --tone-bg: var(--fa-success-bg);
  --tone-border: var(--fa-success-border);
}

.fa-box--mid {
  --tone: var(--fa-warning);
  --tone-bg: var(--fa-warning-bg);
  --tone-border: var(--fa-warning-border);
}

.fa-box--high {
  --tone: var(--fa-danger);
  --tone-bg: var(--fa-danger-bg);
  --tone-border: var(--fa-danger-border);
}

/* ----- ข้อมูลผู้ป่วย ----- */
.fa-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--fa-border);
  border-radius: 12px;
}

.fa-field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.fa-value {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--fa-text);
  overflow-wrap: anywhere;
}

/* HN / เลขบัตรประชาชน: อยู่บรรทัดเดียว */
.fa-value.fa-mono {
  white-space: nowrap;
}

.fa-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px solid var(--fa-border);
  border-radius: 10px;
  background: var(--fa-surface-alt);
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--fa-text-strong);
}

.fa-notice .q-icon {
  flex: 0 0 auto;
  margin-top: 2px;
  color: var(--fa-info);
}

.fa-notice--warn {
  border-color: var(--fa-warning-border);
  background: var(--fa-warning-bg);
}

.fa-notice--warn .q-icon {
  color: var(--fa-warning);
}

/* ----- ใบสั่งแล็บ ----- */
.fa-orders {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fa-order-card {
  overflow: hidden;
  border: 1px solid var(--fa-border);
  border-radius: 12px;
}

.fa-order-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--fa-divider);
  background: var(--fa-surface-alt);
}

.fa-order {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--fa-mono);
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--fa-accent-strong);
}

.fa-lab-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.fa-lab-list__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  font-size: 0.84rem;
}

.fa-lab-list__item + .fa-lab-list__item {
  border-top: 1px solid var(--fa-divider);
}

/* ----- ฟอร์ม ----- */
.fa-form-grid {
  display: grid;
  gap: 12px;
}

.fa-form-grid--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.fa-form-grid--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.fa-form-grid .q-field--outlined .q-field__control {
  border-radius: var(--fa-radius-sm);
}

.fa-preview {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 18px;
}

.fa-preview__item {
  --tone: var(--fa-neutral);
  --tone-bg: var(--fa-surface-alt);
  --tone-border: var(--fa-border);

  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  border: 1px dashed var(--tone-border);
  border-radius: 12px;
  background: var(--tone-bg);
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.fa-preview__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.fa-preview__value {
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--tone);
  font-variant-numeric: tabular-nums;
}

.fa-preview__note {
  font-size: 0.74rem;
  line-height: 1.45;
  color: var(--fa-text-strong);
}

.fa-preview__item--low {
  --tone: var(--fa-success);
  --tone-bg: var(--fa-success-bg);
  --tone-border: var(--fa-success-border);
}

.fa-preview__item--mid {
  --tone: var(--fa-warning);
  --tone-bg: var(--fa-warning-bg);
  --tone-border: var(--fa-warning-border);
}

.fa-preview__item--high {
  --tone: var(--fa-danger);
  --tone-bg: var(--fa-danger-bg);
  --tone-border: var(--fa-danger-border);
}

.fa-formula {
  margin-top: 10px;
  font-size: 0.72rem;
  line-height: 1.55;
  color: var(--fa-text-muted);
}

/* ===================== การ์ดกดได้ → กรองรายการ ===================== */
.fa-stat,
.fa-kpi {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

.fa-stat:focus-visible {
  outline: 2px solid var(--tone);
  outline-offset: 2px;
}

.fa-stat:active {
  transform: scale(0.98);
}

.fa-stat__cta {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--fa-text-faint);
  transition: color 0.15s ease;
}

@media (hover: hover) {
  .fa-stat:hover {
    border-color: color-mix(in srgb, var(--tone) 35%, var(--fa-border));
  }

  .fa-stat:hover .fa-stat__cta {
    color: var(--tone);
  }
}

/* การ์ดที่เลือก */
.fa-stat--active {
  border-color: var(--tone);
  background: linear-gradient(
    160deg,
    var(--fa-surface) 45%,
    color-mix(in srgb, var(--tone-bg) 70%, #fff)
  );
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--tone) 18%, transparent),
    var(--fa-shadow-md);
}

.fa-stat--active::before {
  inset: 0 auto 0 0;
  width: 5px;
  border-radius: 0;
}

.fa-stat--active .fa-stat__cta {
  color: var(--tone);
}

.fa-stat--active .fa-stat__icon {
  background: var(--tone);
  color: #fff;
}

/* ระหว่างกรอง: การ์ดอื่นจางลงเล็กน้อย */
.fa-stats--filtering .fa-stat:not(.fa-stat--active) {
  opacity: 0.72;
}

.fa-stats--filtering .fa-stat:not(.fa-stat--active):hover,
.fa-stats--filtering .fa-stat:not(.fa-stat--active):focus-visible {
  opacity: 1;
}

/* KPI ใน hero */
.fa-kpi {
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    transform 0.15s ease;
}

.fa-kpi__label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.fa-kpi__go {
  flex: none;
  opacity: 0.7;
  transition: transform 0.15s ease;
}

@media (hover: hover) {
  .fa-kpi:hover {
    border-color: rgba(255, 255, 255, 0.36);
    background: rgba(255, 255, 255, 0.18);
  }

  .fa-kpi:hover .fa-kpi__go {
    opacity: 1;
    transform: translateX(2px);
  }
}

.fa-kpi:active {
  transform: scale(0.98);
}

.fa-kpi:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

.fa-kpi--active {
  border-color: #fff;
  background: rgba(255, 255, 255, 0.26);
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.2);
}

.fa-kpi--active .fa-kpi__go {
  opacity: 1;
}

/* แถบบอกกลุ่มที่กำลังแสดง */
.fa-filterbar {
  --tone: var(--fa-accent);
  --tone-bg: var(--fa-accent-faint);

  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 10px 10px 10px 12px;
  border: 1px solid color-mix(in srgb, var(--tone) 30%, #fff);
  border-left: 4px solid var(--tone);
  border-radius: 12px;
  background: var(--tone-bg);
  animation: fa-filterbar-in 0.2s ease;
}

@keyframes fa-filterbar-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}

.fa-filterbar--rose {
  --tone: #e11d48;
  --tone-bg: #fff1f3;
}

.fa-filterbar--orange {
  --tone: #ea580c;
  --tone-bg: #fff4ea;
}

.fa-filterbar--amber {
  --tone: #b45309;
  --tone-bg: #fff8e8;
}

.fa-filterbar--green {
  --tone: #16a34a;
  --tone-bg: #effbf3;
}

.fa-filterbar__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--tone);
  color: #fff;
}

.fa-filterbar__text {
  display: flex;
  flex: 1 1 220px;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-width: 0;
  font-size: 0.84rem;
  color: var(--fa-text);
}

.fa-filterbar__label {
  font-size: 0.74rem;
  color: var(--fa-text-muted);
}

.fa-filterbar__text b {
  color: var(--tone);
}

.fa-filterbar__count {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--fa-text-strong);
  font-variant-numeric: tabular-nums;
}

.fa-filterbar__clear {
  margin-left: auto;
  border-radius: 8px;
  color: var(--tone);
  font-weight: 700;
}

@container fa-page (max-width: 599px) {
  .fa-filterbar__clear {
    width: 100%;
    border: 1px solid color-mix(in srgb, var(--tone) 30%, #fff);
    background: #fff;
  }
}
/* ===================== Responsive =====================
   หน้าเพจ: @container fa-page (ความกว้างของหน้าเอง) — ตรงกับ BREAKPOINTS ใน <script>
   dialog : @media (ความกว้างจอ)
   ====================================================== */

/* < 1100: การ์ดสรุป 2×2 */
@container fa-page (max-width: 1099px) {
  .fa-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* < 1024: hero ซ้อนกัน · ค้นหาเต็มแถว */
@container fa-page (max-width: 1023px) {
  .fa-container {
    gap: 14px;
    padding: 18px 16px 40px;
  }

  .fa-hero__top {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .fa-hero__kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .fa-card__search {
    flex: 1 1 100%;
  }
}

/* < 600: แบบมือถือ */
@container fa-page (max-width: 599px) {
  .fa-container {
    gap: 12px;
    padding: 12px 12px 32px;
  }

  .fa-hero {
    gap: 16px;
    padding: 18px 16px 16px;
    border-radius: 18px;
  }

  .fa-hero__eyebrow {
    font-size: 0.66rem;
  }

  .fa-hero__sub {
    font-size: 0.8rem;
  }

  .fa-hero-filter {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px;
  }

  /* การ์ดสรุป: 2×2 */
  .fa-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .fa-stat {
    padding: 14px;
  }

  .fa-stat__label {
    font-size: 0.8rem;
  }

  /* คำอธิบายใต้ตัวเลขขึ้นบรรทัดใหม่ได้ (การ์ดแคบ) */
  .fa-stat__unit {
    white-space: normal;
  }

  .fa-card {
    padding: 14px;
    border-radius: 14px;
  }

  /* คำอธิบายสีย่อเป็น 2 คอลัมน์ (สีมีความหมาย ไม่ซ่อน) */
  .fa-legend {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px 10px;
    font-size: 0.68rem;
  }

  .fa-table .q-table__bottom {
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 12px;
    min-height: 0;
  }

  /* กัน iOS zoom ตอนโฟกัสช่องกรอก */
  .fa-card__search input,
  .fa-hero-filter input {
    font-size: 16px;
  }
}

/* หน้าแคบมาก (มือถือจอเล็ก หรือเมนูข้างเปิดค้าง) */
@container fa-page (max-width: 380px) {
  .fa-hero__kpis {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .fa-hero-filter__refresh {
    min-width: 44px;
    min-height: 44px;
  }
}

/* dialog บนจอแท็บเล็ต */
@media (max-width: 1023px) {
  .fa-boxes--4,
  .fa-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* dialog บนจอโทรศัพท์ (เต็มจอ) */
@media (max-width: 767px) {
  .fa-dialog {
    width: 100%;
    max-width: none;
  }

  .q-dialog__inner--maximized > .fa-dialog {
    max-height: none;
    border-radius: 0 !important;
  }

  .fa-dialog__header {
    padding: 14px 16px;
  }

  .fa-dialog__body {
    padding: 2px 16px 16px;
  }

  .fa-form-grid--2,
  .fa-form-grid--3 {
    grid-template-columns: minmax(0, 1fr);
  }

  /* ปุ่มล่าง dialog เว้นที่ home indicator */
  .fa-dialog__actions {
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  }

  /* กัน iOS zoom ตอนโฟกัสช่องกรอก */
  .fa-form input {
    font-size: 16px;
  }
}

/* จอแคบมาก (< 380px) */
@media (max-width: 380px) {
  .fa-boxes--2,
  .fa-preview {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .fa-stat,
  .fa-stat__meter span,
  .is-refreshing,
  .fa-mcard,
  .fa-row,
  .fa-row td:first-child,
  .fa-row__chevron,
  .fa-preview__item {
    transition: none;
  }

  .fa-stat:hover,
  .fa-stat:active,
  .fa-kpi:active,
  .fa-mcard:active {
    transform: none;
  }

  .fa-kpi,
  .fa-kpi__go,
  .fa-stat__cta,
  .fa-filterbar {
    transition: none;
    animation: none;
  }
}

/* =====================================================================
   ภาษาออกแบบเดียวกับ Dashboard / หน้าผู้ป่วย / ผลแล็บ — ทับสไตล์ด้านบน ไม่เปลี่ยน layout
   สีระดับคะแนน: เขียว = ต่ำ · เหลืองอมส้ม = ค่ากลาง ควรตรวจเพิ่ม · แดง = สูง
   ===================================================================== */
.fa-page {
  background: var(--fa-bg);
  -webkit-font-smoothing: antialiased;
}

/* =====================================================================
   ภาษาออกแบบเดียวกับ Dashboard: hero เขียวหยกเข้ม + ลาย lobule,
   หัวข้อ/ตัวเลข Anuphan, การ์ดสงบ (ไม่มีแสงเรือง / แถบสี / ยกตัวตอน hover)
   ===================================================================== */
.fa-hero {
  border-radius: 24px;
  background: linear-gradient(
    180deg,
    var(--fa-lobule) 0%,
    var(--fa-lobule-2) 100%
  );
  box-shadow: none;
}

.fa-hero::before {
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

.fa-hero::after {
  display: none;
}

.fa-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
  margin: 0 0 6px;
}

.fa-brand__mark {
  font-family: var(--fa-display);
  font-size: 1.0625rem;
  font-weight: 700;
  color: #fff;
}

.fa-brand__mark span {
  color: var(--fa-ochre-glow);
}

.fa-brand__tag {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.66);
}

.fa-kpi {
  border-color: rgba(255, 255, 255, 0.12);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.05);
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}

.fa-kpi__label {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.82);
}

.fa-kpi__value {
  font-family: var(--fa-display);
  font-weight: 700;
}

.fa-kpi__value small {
  font-family: var(--fa-font);
  font-weight: 600;
}

.fa-kpi__note {
  overflow: visible;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.66);
  white-space: normal;
}

.fa-kpi__note.is-gap {
  font-weight: 600;
  color: var(--fa-ochre-glow);
}

/* ----- การ์ดตัวเลข: สงบลง สีของกลุ่มอยู่ที่ไอคอนและตัวเลข ----- */
.fa-stat {
  border-radius: 14px;
  box-shadow: none;
  transition:
    border-color 0.2s,
    background 0.2s,
    opacity 0.2s;
}

.fa-stat::before,
.fa-stat::after {
  display: none;
}

@media (hover: hover) {
  .fa-stat:hover {
    transform: none;
    box-shadow: none;
  }
}

.fa-stat__value {
  font-family: var(--fa-display);
  font-weight: 700;
}

.fa-stat__icon {
  border-radius: 10px;
}

/* ----- Hero ----- */
.fa-hero__title {
  font-family: var(--fa-display);
  font-size: clamp(1.4rem, 1.05rem + 1.4vw, 2.1rem);
  font-weight: 700;
  line-height: 1.35;
  color: #fff;
}

/* ตัดบรรทัดเป็นวลี */
.fa-hero__title span {
  display: inline-block;
}

.fa-hero__sub {
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.76);
}

.fa-hero__range {
  padding: 0;
  border-radius: 0;
  background: none;
  color: #d3efe8;
  font-size: 0.875rem;
}

/* KPI กดได้: เลือกอยู่ = ขอบขาว */
@media (hover: hover) {
  .fa-kpi:hover {
    border-color: rgba(255, 255, 255, 0.3);
    background: rgba(255, 255, 255, 0.09);
  }
}

.fa-kpi--active {
  border-color: #fff;
  background: rgba(255, 255, 255, 0.12);
  box-shadow: inset 0 0 0 1px #fff;
}

/* ตัวกรองมีแค่ปีงบ → แผงพอดีเนื้อหา ไม่ยืดเต็มแถว */
.fa-hero-filter {
  justify-self: start;
  width: min(100%, 460px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 14px;
  background: rgba(0, 20, 17, 0.28);
}

.fa-hero-filter__refresh {
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: transparent;
}

.fa-hero-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.12);
}

.fa-fy__badge {
  background: var(--fa-accent-faint);
  color: var(--fa-accent);
  font-size: 0.75rem;
}

/* ----- การ์ดสรุป ----- */
.fa-stat__label {
  font-size: 0.875rem;
}

.fa-stat__unit {
  font-size: 0.8125rem;
  font-weight: 500;
}

.fa-stat__unit b {
  color: var(--tone-strong);
}

.fa-stat__cta {
  font-size: 0.8125rem;
  color: var(--fa-text-muted);
}

.fa-stat--active {
  border-color: var(--tone);
  background: color-mix(in srgb, var(--tone-bg) 55%, var(--fa-surface));
  box-shadow: inset 0 0 0 1px var(--tone);
}

.fa-filterbar {
  border-left-width: 1px;
  border-radius: 14px;
}

.fa-filterbar--amber {
  --tone: #c8870a;
  --tone-bg: #fbf0d8;
}

.fa-filterbar__label,
.fa-filterbar__count {
  font-size: 0.8125rem;
}

/* ----- การ์ดรายการ ----- */
.fa-card {
  border-radius: 18px;
  box-shadow: none;
}

.fa-card__title {
  font-family: var(--fa-display);
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--fa-text);
}

.fa-card__title-icon {
  border-radius: 50%;
  background: var(--fa-accent-soft);
}

.fa-card__count {
  background: var(--fa-accent-soft);
  font-family: var(--fa-font);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--fa-accent-strong);
}

.fa-btn-primary {
  background: var(--fa-lobule) !important;
  box-shadow: none;
}

.fa-legend {
  font-size: 0.8125rem;
}

.fa-dot--mid {
  background: #c8870a;
}

/* ----- ตาราง ----- */
.fa-table.q-table__card {
  border-color: var(--fa-border);
  border-radius: 14px;
}

.fa-table thead th {
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: normal;
  color: var(--fa-text-muted);
}

.fa-table tbody td {
  font-size: 0.875rem;
}

.fa-table tbody tr:nth-child(even) {
  background: transparent;
}

.fa-row:hover,
.fa-table tbody tr.fa-row:nth-child(even):hover {
  background: var(--fa-accent-faint);
}

/* ความเสี่ยงสูง: แถบแดงซ้าย (คงไว้) + พื้นแดงจางมาก */
.fa-row--alert,
.fa-table tbody tr.fa-row--alert:nth-child(even) {
  background: #fff8f8;
}

.fa-row__chevron {
  color: var(--fa-text-faint);
}

.fa-td-no {
  color: var(--fa-text-muted);
}

.fa-num {
  font-family: var(--fa-display);
  font-weight: 600;
}

.fa-name {
  font-size: 0.9375rem;
  font-weight: 600;
}

.fa-sub,
.fa-label {
  font-size: 0.8125rem;
}

.fa-mono {
  font-size: inherit;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

.fa-avatar {
  font-family: var(--fa-display);
  font-weight: 600;
}

.fa-avatar--1 {
  background: #e3effa;
  color: #0b5f93;
}

.fa-avatar--2,
.fa-sex--2 {
  background: #f9e6ee;
  color: #a3245a;
}

.fa-sex {
  font-size: 0.75rem;
}

/* คะแนน: ตัวเลข Anuphan + ป้ายระดับ */
.fa-score b {
  font-family: var(--fa-display);
  font-size: 1rem;
  font-weight: 700;
}

.fa-score__level {
  font-size: 0.75rem;
}

.fa-chip {
  font-size: 0.8125rem;
}

.fa-empty__icon {
  background: var(--fa-surface-alt);
  box-shadow: inset 0 0 0 1px var(--fa-border);
  color: var(--fa-text-faint);
}

.fa-empty__title {
  font-family: var(--fa-display);
  font-size: 1.0625rem;
  font-weight: 600;
}

.fa-empty__hint {
  font-size: 0.875rem;
}

/* ----- การ์ด (หน้าแคบ) ----- */
.fa-mcard {
  border-radius: 16px;
  box-shadow: none;
}

.fa-mcard::before {
  display: none;
}

.fa-mcard--alert {
  border-color: var(--fa-danger-border);
  background: #fffafa;
}

.fa-mcard--alert::before {
  display: block;
}

@media (hover: hover) {
  .fa-mcard:hover {
    border-color: var(--fa-accent-border);
    background: var(--fa-accent-faint);
    box-shadow: none;
  }
}

.fa-mcard__no {
  font-size: 0.75rem;
  color: var(--fa-text-muted);
}

.fa-mcard__meta {
  font-size: 0.8125rem;
}

.fa-mcard__score-value {
  font-family: var(--fa-display);
  font-size: 1.5rem;
  font-weight: 700;
}

.fa-mcard__score-level {
  font-size: 0.75rem;
}

.fa-mcard__labs {
  font-family: var(--fa-display);
  font-size: 0.9375rem;
  font-weight: 600;
}

.fa-mcard__labs .fa-label {
  font-family: var(--fa-font);
  font-weight: 500;
}

/* ----- Dialog: หัวเป็นแถบเขียวหยกแบบเดียวกับ hero ----- */
.fa-dialog {
  overflow: hidden;
}

.fa-dialog__header {
  position: relative;
  isolation: isolate;
  border-bottom: 0;
  background: var(--fa-lobule);
  color: #fff;
}

.fa-dialog__header::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='59' viewBox='0 0 24.25 42'%3E%3Cpath d='M12.12 0 24.25 7v14l-12.13 7L0 21V7zM12.12 28v14' fill='none' stroke='%23ffffff' stroke-opacity='.08' stroke-width='.8'/%3E%3C/svg%3E")
    0 0 / 34px 59px;
  -webkit-mask-image: linear-gradient(105deg, transparent 40%, #000 100%);
  mask-image: linear-gradient(105deg, transparent 40%, #000 100%);
  content: "";
}

.fa-dialog__title {
  font-family: var(--fa-display);
  font-size: 1.25rem;
  font-weight: 700;
  color: #fff;
}

.fa-dialog__sub {
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.72);
}

.fa-dialog__icon {
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  color: var(--fa-jade-light);
}

.fa-section {
  font-family: var(--fa-display);
  font-size: 0.9375rem;
  font-weight: 600;
}

.fa-section__note {
  font-family: var(--fa-font);
  font-size: 0.8125rem;
}

.fa-value {
  font-size: 0.9375rem;
}

.fa-box {
  border-radius: 12px;
}

.fa-box__value {
  font-family: var(--fa-display);
  font-weight: 700;
}

.fa-box__note {
  font-size: 0.8125rem;
}

/* แถบระดับใต้คะแนน: ต่ำ | กลาง | สูง + จุดค่าของผู้ป่วย */
.fa-gauge {
  margin-top: 8px;
  padding-bottom: 16px;
}

.fa-gauge__track {
  position: relative;
  display: flex;
  height: 8px;
  border-radius: 999px;
}

.fa-gauge__seg {
  height: 100%;
}

.fa-gauge__seg--low {
  border-radius: 999px 0 0 999px;
  background: #8fd3a6;
}

.fa-gauge__seg--mid {
  background: #e9c46a;
}

.fa-gauge__seg--high {
  flex: 1 1 auto;
  border-radius: 0 999px 999px 0;
  background: #ef9a9a;
}

.fa-gauge__marker {
  position: absolute;
  top: 50%;
  width: 16px;
  height: 16px;
  border: 3px solid #fff;
  border-radius: 50%;
  background: var(--fa-text);
  box-shadow: 0 1px 4px rgba(11, 59, 52, 0.35);
  transform: translate(-50%, -50%);
}

.fa-gauge__ticks {
  position: relative;
  height: 0;
}

.fa-gauge__ticks span {
  position: absolute;
  top: 4px;
  font-family: var(--fa-display);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--fa-text-muted);
  transform: translateX(-50%);
}

.fa-preview__value {
  font-family: var(--fa-display);
  font-weight: 700;
}

.fa-preview__note,
.fa-formula {
  font-size: 0.8125rem;
}

.fa-order {
  font-family: var(--fa-display);
  font-size: 0.8125rem;
  font-weight: 600;
}

.fa-notice {
  border-color: var(--fa-border);
  font-size: 0.875rem;
}

/* มือถือ (หน้า < 600) */
@container fa-page (max-width: 599px) {
  .fa-hero__title {
    font-size: 1.45rem;
  }

  .fa-hero-filter {
    width: 100%;
  }

  .fa-stat__label {
    font-size: 0.875rem;
  }

  .fa-legend {
    font-size: 0.8125rem;
  }
}

/* วันลงทะเบียนคลินิก (แบบเดียวกับหน้านัดหมาย) */
.fa-regdate {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--fa-accent);
}

.fa-regdate .q-icon {
  color: inherit;
}

.fa-mcard__meta .fa-regdate .q-icon {
  color: var(--fa-accent);
}

.fa-value__note {
  display: block;
  font-size: 0.8125rem;
  font-weight: 500;
}

/* ข้อมูลผู้ป่วย 5 ช่อง: เดสก์ท็อป 5 คอลัมน์ */
@media (min-width: 1024px) {
  .fa-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}
</style>

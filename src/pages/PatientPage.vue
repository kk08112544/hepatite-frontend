<template>
  <q-page class="pl-page">
    <!-- วัดความกว้างจริงของหน้า (เมนูข้างอาจกินพื้นที่ไปแล้ว) -->
    <q-resize-observer :debounce="50" @resize="onPageResize" />

    <div class="pl-container" :aria-busy="loading">
      <!-- ===================== Hero + ตัวกรอง ===================== -->
      <header class="pl-hero">
        <div class="pl-hero__top">
          <div class="pl-hero__text">
            <p class="pl-brand">
              <span class="pl-brand__mark"
                >HepCare<span aria-hidden="true">+</span></span
              >
              <span class="pl-brand__tag">ทะเบียนผู้ป่วยคลินิก</span>
            </p>
            <h1 class="pl-hero__title">
              <span>รายชื่อผู้เข้าร่วม</span><span>คลินิกไวรัสตับอักเสบ</span>
            </h1>
            <p class="pl-hero__sub">
              ข้อมูลพื้นฐานและสิทธิการรักษา — ดูผลแล็บ นัดหมาย
              และยาได้ที่หน้ารายละเอียดผู้ป่วย
              <span class="pl-hero__range">
                <q-icon name="event" size="14px" />
                {{ fyLabel
                }}<template v-if="drugFilter !== ALL_DRUG">
                  · {{ currentDrug.label }}</template
                ><template v-if="allergyFilter !== ALL_DRUG">
                  · {{ currentAllergy.label }}</template
                >
              </span>
            </p>
          </div>

          <!-- ตัวชี้วัดหลัก (นับทั้งชุดตามตัวกรอง) -->
          <div class="pl-hero__kpis">
            <div v-for="k in kpis" :key="k.key" class="pl-kpi">
              <span class="pl-kpi__label">{{ k.label }}</span>
              <span class="pl-kpi__value">
                <q-skeleton
                  v-if="totalsLoading && !totals"
                  type="text"
                  width="56px"
                  dark
                />
                <template v-else-if="k.rate === null">—</template>
                <template v-else>{{ k.rate }}<small>%</small></template>
              </span>
              <!-- เหลืองอมส้ม = ผู้ป่วยที่ยังต้องติดตามผล (สีเดียวกับ "หลุดจากการดูแล" ใน Dashboard) -->
              <span
                class="pl-kpi__note"
                :class="{ 'is-gap': k.key === 'pending' && !!k.rate }"
                >{{ k.note }}</span
              >
            </div>
          </div>
        </div>

        <div class="pl-hero-filter">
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
            class="pl-hero-filter__fy"
            @filter="filterFy"
          >
            <template #prepend>
              <q-icon name="event" size="18px" class="pl-muted" />
            </template>
            <template v-if="financialYear === CURRENT_FY" #append>
              <span class="pl-fy__badge">ปัจจุบัน</span>
            </template>
            <template #no-option>
              <q-item dense>
                <q-item-section class="pl-muted"
                  >ไม่พบปีงบประมาณที่ค้นหา</q-item-section
                >
              </q-item>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section>
                  <q-item-label class="pl-fy__value">
                    {{ opt.label }}
                    <span v-if="opt.value === CURRENT_FY" class="pl-fy__badge"
                      >ปัจจุบัน</span
                    >
                  </q-item-label>
                  <q-item-label caption>{{ opt.range }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <!-- การรับยาไวรัสตับอักเสบ (opitemrece icode 1670002 ในช่วงปีงบ) -->
          <q-select
            v-model="drugFilter"
            :options="DRUG_FILTERS"
            emit-value
            map-options
            dense
            outlined
            options-dense
            label="การรับยา"
            bg-color="white"
            class="pl-hero-filter__drug"
          >
            <template #prepend>
              <q-icon
                :name="currentDrug.icon"
                size="18px"
                :class="drugFilter === 'Y' ? 'pl-text-violet' : 'pl-muted'"
              />
            </template>
            <template #selected>
              <span class="pl-fy__value">{{ currentDrug.label }}</span>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section avatar class="pl-dot-avatar">
                  <q-icon
                    :name="opt.icon"
                    size="18px"
                    :class="opt.value === 'Y' ? 'pl-text-violet' : 'pl-muted'"
                  />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="pl-fy__value">{{
                    opt.label
                  }}</q-item-label>
                  <q-item-label caption>{{ opt.caption }}</q-item-label>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <!-- ประวัติแพ้ยา (patient.drugallergy) -->
          <q-select
            v-model="allergyFilter"
            :options="ALLERGY_FILTERS"
            emit-value
            map-options
            dense
            outlined
            options-dense
            label="ประวัติแพ้ยา"
            bg-color="white"
            class="pl-hero-filter__allergy"
          >
            <template #prepend>
              <q-icon
                :name="currentAllergy.icon"
                size="18px"
                :class="allergyIconClass(allergyFilter)"
              />
            </template>
            <template #selected>
              <span class="pl-fy__value">{{ currentAllergy.label }}</span>
            </template>
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps" dense>
                <q-item-section avatar class="pl-dot-avatar">
                  <q-icon
                    :name="opt.icon"
                    size="18px"
                    :class="allergyIconClass(opt.value)"
                  />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="pl-fy__value">{{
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
            class="pl-hero-filter__refresh"
            :loading="loading || totalsLoading"
            @click="reloadAll"
          >
            <q-tooltip>โหลดใหม่</q-tooltip>
          </q-btn>
        </div>
      </header>

      <!-- ===================== การ์ดสรุป (กดการ์ด → รายการแสดงเฉพาะกลุ่มนั้น · กดซ้ำ / ผู้ป่วยทั้งหมด = ดูทั้งหมด) ===================== -->
      <div
        class="pl-stats"
        :class="{
          'is-refreshing': totalsLoading && totals,
          'pl-stats--filtering': hasCardFilter
        }"
        aria-live="polite"
      >
        <div
          v-for="s in stats"
          :key="s.key"
          class="pl-stat"
          :class="[
            `pl-stat--${s.tone}`,
            `pl-stat--k-${s.key}`,
            {
              'pl-stat--clickable': isClickableStat(s.key),
              'pl-stat--active': isStatActive(s.key),
              'pl-stat--dim': isStatDim(s.key)
            }
          ]"
          v-bind="statAttrs(s.key)"
          @click="onStatClick(s.key)"
          @keydown.enter.self="onStatClick(s.key)"
          @keydown.space.self.prevent="onStatClick(s.key)"
        >
          <div class="pl-stat__head">
            <span class="pl-stat__label">{{ s.label }}</span>
            <span class="pl-stat__icon" aria-hidden="true"
              ><q-icon :name="s.icon" size="20px"
            /></span>
          </div>
          <q-skeleton
            v-if="totalsLoading && !totals"
            type="text"
            width="72px"
            height="40px"
          />
          <span v-else class="pl-stat__value">{{
            s.value === null ? "—" : shownValue(s.key)
          }}</span>
          <span class="pl-stat__unit">
            ราย<template v-if="s.share !== null">
              · <b>{{ s.share }}%</b></template
            >
            · {{ s.hint }}
          </span>
          <span
            v-if="s.share !== null"
            class="pl-stat__meter"
            aria-hidden="true"
          >
            <span :style="{ width: `${clampPct(s.share)}%` }" />
          </span>
          <span
            v-if="isClickableStat(s.key)"
            class="pl-stat__cta"
            aria-hidden="true"
          >
            <q-icon
              :name="isStatActive(s.key) ? 'filter_alt' : 'touch_app'"
              size="14px"
            />
            {{ statCta(s.key) }}
          </span>
        </div>
      </div>

      <!-- ===================== รายการ ===================== -->
      <section ref="listRef" class="pl-card" aria-labelledby="pl-list-title">
        <div class="pl-card__header">
          <h2 id="pl-list-title" class="pl-card__title">
            <span class="pl-card__title-icon" aria-hidden="true"
              ><q-icon name="groups" size="18px"
            /></span>
            รายชื่อผู้ป่วย
            <span class="pl-card__count">{{ formatCount(total) }} ราย</span>
          </h2>
          <q-input
            v-model="searchQuery"
            dense
            outlined
            clearable
            debounce="400"
            :placeholder="
              isCardView
                ? 'ค้นหา HN / เลขบัตร / ชื่อ-สกุล'
                : 'ค้นหา HN, เลขบัตรประชาชน หรือชื่อ-นามสกุล'
            "
            aria-label="ค้นหา HN, เลขบัตรประชาชน หรือชื่อ-นามสกุล"
            class="pl-search pl-card__search"
          >
            <template #prepend>
              <q-icon name="search" size="18px" class="pl-muted" />
            </template>
          </q-input>
          <q-btn
            unelevated
            no-caps
            icon="download"
            :label="exportLabel"
            class="pl-btn-primary pl-card__export"
            :loading="exporting"
            :disable="exporting || loading || total === 0"
            @click="exportExcel"
          >
            <template #loading>
              <q-spinner size="16px" class="q-mr-sm" />
              {{ exportLabel }}
            </template>
            <q-tooltip
              >ดาวน์โหลดรายชื่อทั้งหมดตามตัวกรองปัจจุบัน (ทุกหน้า) เป็นไฟล์
              Excel</q-tooltip
            >
          </q-btn>
        </div>

        <!-- กลุ่มที่เลือกจากการ์ด / ตัวกรอง (แบบเดียวกับหน้าผลแล็บ) -->
        <div
          v-if="cardFilterInfo"
          class="pl-filterbar"
          :class="`pl-stat--${cardFilterInfo.tone}`"
          role="status"
        >
          <span class="pl-filterbar__icon" aria-hidden="true">
            <q-icon :name="cardFilterInfo.icon" size="18px" />
          </span>
          <span class="pl-filterbar__text">
            <span class="pl-filterbar__label">แสดงเฉพาะ</span>
            <b>{{ cardFilterInfo.label }}</b>
            <span class="pl-filterbar__count">
              <template v-if="loading && allProgress.total && sexFilter">
                กำลังโหลด {{ formatCount(allProgress.loaded) }} /
                {{ formatCount(allProgress.total) }} ราย…
              </template>
              <template v-else-if="loading">กำลังโหลด…</template>
              <template v-else
                >{{ formatCount(total) }} ราย · {{ fyLabel }}</template
              >
            </span>
          </span>
          <q-btn
            flat
            dense
            no-caps
            icon="close"
            label="ดูทั้งหมด"
            class="pl-filterbar__clear"
            aria-label="ล้างตัวกรอง แสดงผู้ป่วยทั้งหมด"
            @click="clearCardFilters"
          />
        </div>

        <q-table
          :pagination="pagination"
          @update:pagination="onPaginationUpdate"
          flat
          :rows="rows"
          :columns="columns"
          row-key="hn"
          :grid="isCardView"
          :visible-columns="visibleColumns"
          :rows-per-page-options="[10, 20, 50, 100]"
          :rows-per-page-label="isCompact ? 'ต่อหน้า:' : 'แถวต่อหน้า:'"
          :pagination-label="paginationLabel"
          :loading="loading"
          class="pl-table"
          @request="onRequest"
        >
          <template #loading>
            <q-inner-loading v-if="rows.length" showing>
              <q-spinner-dots size="32px" color="primary" />
            </q-inner-loading>
          </template>

          <template #no-data>
            <div v-if="loading" class="pl-skeletons" aria-hidden="true">
              <div v-for="i in 4" :key="i" class="pl-skeleton-row">
                <q-skeleton type="QAvatar" size="38px" />
                <div class="pl-skeleton-row__lines">
                  <q-skeleton type="text" width="35%" />
                  <q-skeleton type="text" width="65%" />
                </div>
              </div>
            </div>
            <div v-else class="pl-empty" role="status">
              <span class="pl-empty__icon" aria-hidden="true">
                <q-icon
                  :name="hasFilters ? 'search_off' : 'inventory_2'"
                  size="28px"
                />
              </span>
              <div class="pl-empty__title">{{ emptyText }}</div>
              <div v-if="hasFilters" class="pl-empty__hint">
                ลองเปลี่ยนคำค้นหา การรับยา ประวัติแพ้ยา หรือปีงบประมาณ
              </div>
              <q-btn
                v-if="hasCardFilter"
                flat
                no-caps
                icon="close"
                label="ดูผู้ป่วยทั้งหมด"
                class="pl-empty__btn"
                @click="clearCardFilters"
              />
            </div>
          </template>

          <!-- ---------- ตาราง (หน้ากว้าง) ---------- -->
          <template #body="props">
            <q-tr
              :props="props"
              class="pl-row"
              tabindex="0"
              :aria-label="`ดูข้อมูล ${props.row.name} HN ${props.row.hn}`"
              @click="openView(props.row)"
              @keydown.enter.self="openView(props.row)"
              @keydown.space.self.prevent="openView(props.row)"
            >
              <q-td key="no" :props="props" class="pl-td-no">{{
                rowNumber(props.pageIndex)
              }}</q-td>

              <q-td key="patient" :props="props">
                <div class="pl-person">
                  <span
                    class="pl-avatar"
                    :class="`pl-avatar--${props.row.sex ?? 'x'}`"
                    aria-hidden="true"
                  >
                    {{ props.row.initial }}
                  </span>
                  <div class="pl-stack">
                    <span class="pl-name">
                      {{ props.row.name }}
                      <span v-if="props.row.dead" class="pl-tag pl-tag--dead"
                        >เสียชีวิต</span
                      >
                      <span
                        v-if="props.row.registeredToday"
                        class="pl-tag pl-tag--today"
                        >ลงทะเบียนวันนี้</span
                      >
                      <q-icon
                        v-if="props.row.drugAllergy"
                        name="medication"
                        size="15px"
                        class="pl-text-danger"
                      >
                        <q-tooltip
                          >แพ้ยา: {{ props.row.drugAllergy }}</q-tooltip
                        >
                      </q-icon>
                    </span>
                    <span class="pl-sub">
                      HN <span class="pl-mono">{{ props.row.hn }}</span>
                      <template v-if="props.row.sex">
                        ·
                        <span
                          class="pl-sex"
                          :class="`pl-sex--${props.row.sex}`"
                          >{{ sexText(props.row.sex) }}</span
                        >
                      </template>
                      <template v-if="props.row.age !== null">
                        · {{ props.row.age }} ปี</template
                      >
                    </span>
                  </div>
                </div>
              </q-td>

              <q-td key="cid" :props="props" class="pl-mono pl-num">{{
                maskCid(props.row.cid)
              }}</q-td>

              <q-td key="birthday" :props="props" class="pl-num">{{
                formatDate(props.row.birthday)
              }}</q-td>

              <q-td key="phone" :props="props">
                <a
                  v-if="props.row.phone"
                  :href="`tel:${props.row.phone}`"
                  class="pl-link pl-num"
                  @click.stop
                  @keydown.stop
                >
                  <q-icon name="call" size="14px" />
                  {{ formatPhone(props.row.phone) }}
                </a>
                <span v-else class="pl-muted">—</span>
              </q-td>

              <q-td key="pttype" :props="props" class="pl-td-pttype">
                <span
                  v-if="props.row.pttype || props.row.pttypeName"
                  class="pl-pttype"
                >
                  <span class="pl-pttype__code">{{
                    props.row.pttype ?? "—"
                  }}</span>
                  <span class="pl-pttype__name">{{
                    props.row.pttypeName ?? "ไม่ทราบชื่อสิทธิ"
                  }}</span>
                  <q-tooltip v-if="props.row.pttypeName" class="pl-tooltip">{{
                    props.row.pttypeName
                  }}</q-tooltip>
                </span>
                <span v-else class="pl-muted">ไม่มีข้อมูลสิทธิ</span>
              </q-td>

              <q-td key="lastVisit" :props="props" class="pl-num pl-sub">{{
                formatDate(props.row.lastVisit)
              }}</q-td>

              <q-td key="actions" :props="props" class="pl-td-actions">
                <q-btn
                  flat
                  dense
                  round
                  size="sm"
                  icon="open_in_new"
                  color="primary"
                  aria-label="เปิดหน้ารายละเอียดผู้ป่วย"
                  @click.stop="goToDetail(props.row.hn)"
                  @keydown.stop
                >
                  <q-tooltip>เปิดหน้ารายละเอียดผู้ป่วย</q-tooltip>
                </q-btn>
                <q-icon
                  name="chevron_right"
                  size="20px"
                  class="pl-row__chevron"
                  aria-hidden="true"
                />
              </q-td>
            </q-tr>
          </template>

          <!-- ---------- การ์ด (หน้าแคบ: กริดปรับคอลัมน์ตามความกว้าง) ---------- -->
          <template #item="props">
            <div class="pl-mcard-cell">
              <article
                class="pl-mcard"
                tabindex="0"
                :aria-label="`ดูข้อมูล ${props.row.name} HN ${props.row.hn}`"
                @click="openView(props.row)"
                @keydown.enter.self="openView(props.row)"
                @keydown.space.self.prevent="openView(props.row)"
              >
                <span class="pl-mcard__no"
                  >#{{ rowNumber(props.pageIndex) }}</span
                >

                <div class="pl-mcard__head">
                  <span
                    class="pl-avatar"
                    :class="`pl-avatar--${props.row.sex ?? 'x'}`"
                    aria-hidden="true"
                  >
                    {{ props.row.initial }}
                  </span>
                  <div class="pl-stack">
                    <span class="pl-name">
                      {{ props.row.name }}
                      <span v-if="props.row.dead" class="pl-tag pl-tag--dead"
                        >เสียชีวิต</span
                      >
                      <span
                        v-if="props.row.registeredToday"
                        class="pl-tag pl-tag--today"
                        >ลงทะเบียนวันนี้</span
                      >
                      <q-icon
                        v-if="props.row.drugAllergy"
                        name="medication"
                        size="14px"
                        class="pl-text-danger"
                      />
                    </span>
                    <span class="pl-sub">
                      HN <span class="pl-mono">{{ props.row.hn }}</span>
                      <template v-if="props.row.sex">
                        ·
                        <span
                          class="pl-sex"
                          :class="`pl-sex--${props.row.sex}`"
                          >{{ sexText(props.row.sex) }}</span
                        >
                      </template>
                      <template v-if="props.row.age !== null">
                        · {{ props.row.age }} ปี</template
                      >
                    </span>
                  </div>
                </div>

                <!-- สิทธิการรักษา -->
                <div class="pl-mcard__right">
                  <span class="pl-mcard__right-icon" aria-hidden="true"
                    ><q-icon name="verified_user" size="18px"
                  /></span>
                  <span class="pl-stack">
                    <span class="pl-label">สิทธิการรักษา</span>
                    <span class="pl-value">{{
                      props.row.pttypeName ?? "ไม่มีข้อมูลสิทธิ"
                    }}</span>
                  </span>
                  <span v-if="props.row.pttype" class="pl-pttype__code">{{
                    props.row.pttype
                  }}</span>
                </div>

                <dl class="pl-mcard__meta">
                  <div>
                    <dt>เลขบัตรประชาชน</dt>
                    <dd class="pl-mono">{{ maskCid(props.row.cid) }}</dd>
                  </div>
                  <div>
                    <dt>วันเกิด</dt>
                    <dd>{{ formatDate(props.row.birthday) }}</dd>
                  </div>
                  <div>
                    <dt>มารับบริการล่าสุด</dt>
                    <dd>{{ formatDate(props.row.lastVisit) }}</dd>
                  </div>
                  <div>
                    <dt>แพ้ยา</dt>
                    <dd :class="{ 'pl-text-danger': props.row.drugAllergy }">
                      {{ props.row.drugAllergy ?? "ไม่มีประวัติ" }}
                    </dd>
                  </div>
                </dl>

                <div class="pl-mcard__foot">
                  <a
                    v-if="props.row.phone"
                    :href="`tel:${props.row.phone}`"
                    class="pl-call-btn"
                    :aria-label="`โทร ${formatPhone(props.row.phone)}`"
                    @click.stop
                    @keydown.stop
                  >
                    <q-icon name="call" size="15px" />
                    {{ formatPhone(props.row.phone) }}
                  </a>
                  <span v-else class="pl-sub">ไม่มีเบอร์โทร</span>
                  <q-btn
                    flat
                    dense
                    no-caps
                    icon-right="chevron_right"
                    label="รายละเอียด"
                    color="primary"
                    class="pl-detail-btn"
                    @click.stop="goToDetail(props.row.hn)"
                    @keydown.stop
                  />
                </div>
              </article>
            </div>
          </template>
        </q-table>
      </section>
    </div>

    <!-- ===================== Dialog: ข้อมูลผู้ป่วย ===================== -->
    <q-dialog
      v-model="viewOpen"
      :maximized="isPhone"
      :transition-show="isPhone ? 'slide-up' : 'scale'"
      :transition-hide="isPhone ? 'slide-down' : 'scale'"
    >
      <q-card
        v-if="viewing"
        class="pl-dialog"
        role="dialog"
        aria-labelledby="pl-view-title"
      >
        <q-card-section class="pl-dialog__header">
          <span
            class="pl-avatar pl-avatar--lg"
            :class="`pl-avatar--${viewing.sex ?? 'x'}`"
            aria-hidden="true"
          >
            {{ viewing.initial }}
          </span>
          <div class="pl-dialog__heading">
            <h2 id="pl-view-title" class="pl-dialog__title">
              {{ viewing.name }}
              <span v-if="viewing.dead" class="pl-tag pl-tag--dead"
                >เสียชีวิต</span
              >
              <span v-if="viewing.registeredToday" class="pl-tag pl-tag--today"
                >ลงทะเบียนวันนี้</span
              >
            </h2>
            <div class="pl-dialog__sub">
              HN {{ viewing.hn }}
              <template v-if="viewing.age !== null">
                · {{ viewing.age }} ปี</template
              >
              <template v-if="viewing.sex">
                · {{ sexText(viewing.sex) }}</template
              >
            </div>
          </div>
          <q-btn v-close-popup flat round dense icon="close" aria-label="ปิด" />
        </q-card-section>

        <q-card-section class="pl-dialog__body">
          <!-- สิทธิการรักษา -->
          <div class="pl-right-box">
            <span class="pl-right-box__icon" aria-hidden="true"
              ><q-icon name="verified_user" size="22px"
            /></span>
            <div class="pl-stack">
              <span class="pl-label">สิทธิการรักษาปัจจุบัน</span>
              <span class="pl-right-box__name">{{
                viewing.pttypeName ?? "ไม่มีข้อมูลสิทธิ"
              }}</span>
            </div>
            <span
              v-if="viewing.pttype"
              class="pl-pttype__code pl-pttype__code--lg"
              >รหัส {{ viewing.pttype }}</span
            >
          </div>

          <div v-if="viewing.drugAllergy" class="pl-allergy-box" role="note">
            <q-icon name="medication" size="18px" />
            <span><b>แพ้ยา:</b> {{ viewing.drugAllergy }}</span>
          </div>

          <!-- ข้อมูลส่วนตัว -->
          <h3 class="pl-section">
            <q-icon name="person" size="16px" /> ข้อมูลส่วนตัว
          </h3>
          <div class="pl-grid">
            <div class="pl-field">
              <span class="pl-label">เลขบัตรประชาชน</span>
              <span class="pl-value pl-mono">{{ maskCid(viewing.cid) }}</span>
            </div>
            <div class="pl-field">
              <span class="pl-label">วันเกิด (อายุ)</span>
              <span class="pl-value">
                {{ formatDate(viewing.birthday) }}
                <span v-if="viewing.age !== null" class="pl-muted"
                  >({{ viewing.age }} ปี)</span
                >
              </span>
            </div>
            <div class="pl-field">
              <span class="pl-label">เพศ</span>
              <span class="pl-value">
                <span
                  v-if="viewing.sex"
                  class="pl-sex"
                  :class="`pl-sex--${viewing.sex}`"
                  >{{ sexText(viewing.sex) }}</span
                >
                <span v-else class="pl-muted">ไม่ระบุ</span>
              </span>
            </div>
            <div class="pl-field">
              <span class="pl-label">หมู่เลือด</span>
              <span class="pl-value">{{ viewing.bloodGroup ?? "—" }}</span>
            </div>
          </div>

          <!-- การติดต่อ -->
          <h3 class="pl-section">
            <q-icon name="call" size="16px" /> การติดต่อ
          </h3>
          <div class="pl-grid">
            <div class="pl-field">
              <span class="pl-label">โทรศัพท์มือถือ</span>
              <span class="pl-value">
                <a
                  v-if="viewing.mobile"
                  :href="`tel:${viewing.mobile}`"
                  class="pl-link"
                  >{{ formatPhone(viewing.mobile) }}</a
                >
                <span v-else class="pl-muted">ไม่มีข้อมูล</span>
              </span>
            </div>
            <div class="pl-field">
              <span class="pl-label">โทรศัพท์บ้าน</span>
              <span class="pl-value">
                <a
                  v-if="viewing.homeTel"
                  :href="`tel:${viewing.homeTel}`"
                  class="pl-link"
                  >{{ formatPhone(viewing.homeTel) }}</a
                >
                <span v-else class="pl-muted">ไม่มีข้อมูล</span>
              </span>
            </div>
            <div class="pl-field pl-field--full">
              <span class="pl-label">ที่อยู่ที่ติดต่อได้</span>
              <span class="pl-value">{{ viewing.contact.address ?? "—" }}</span>
            </div>
            <div class="pl-field">
              <span class="pl-label">ผู้ติดต่อกรณีฉุกเฉิน</span>
              <span class="pl-value">
                {{ viewing.contact.name ?? "—" }}
                <span v-if="viewing.contact.relation" class="pl-muted"
                  >({{ viewing.contact.relation }})</span
                >
              </span>
            </div>
            <div class="pl-field">
              <span class="pl-label">เบอร์ผู้ติดต่อ</span>
              <span class="pl-value">
                <a
                  v-if="viewing.contact.tel"
                  :href="`tel:${viewing.contact.tel}`"
                  class="pl-link"
                >
                  {{ formatPhone(viewing.contact.tel) }}
                </a>
                <span v-else class="pl-muted">—</span>
              </span>
            </div>
          </div>

          <!-- การรับบริการ -->
          <h3 class="pl-section">
            <q-icon name="local_hospital" size="16px" /> การรับบริการ
          </h3>
          <div class="pl-grid">
            <div class="pl-field">
              <span class="pl-label">ลงทะเบียนครั้งแรก</span>
              <span class="pl-value">{{ formatDate(viewing.firstday) }}</span>
            </div>
            <div class="pl-field">
              <span class="pl-label">มารับบริการล่าสุด</span>
              <span class="pl-value">{{ formatDate(viewing.lastVisit) }}</span>
            </div>
          </div>
        </q-card-section>

        <q-card-actions class="pl-dialog__actions">
          <q-btn
            v-if="viewing.phone"
            flat
            no-caps
            icon="call"
            :label="isPhone ? undefined : 'โทรหาผู้ป่วย'"
            aria-label="โทรหาผู้ป่วย"
            color="primary"
            :href="`tel:${viewing.phone}`"
          />
          <q-space />
          <q-btn v-close-popup flat no-caps label="ปิด" />
          <q-btn
            unelevated
            no-caps
            icon-right="chevron_right"
            label="ผลแล็บ / นัดหมาย"
            class="pl-btn-primary"
            @click="goToDetail(viewing.hn)"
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
import * as XLSX from "xlsx";

const $q = useQuasar();
const router = useRouter();

/**
 * จุดเปลี่ยน layout — ต้องตรงกับ @container / @media ใน <style>
 *
 * หน้าเพจวัดจาก "ความกว้างของหน้าเอง" ไม่ใช่ความกว้างจอ เพราะเมนูข้าง (MainLayout)
 * อาจกินพื้นที่ไปแล้ว เช่น จอ 1280 + เมนู 300 = หน้าเหลือ 980
 *   page < compact : แบบมือถือ
 *   page < table   : แสดงเป็นการ์ด
 *   page ≥ wide    : แสดงคอลัมน์วันเกิด / มารับบริการล่าสุด
 * dialog เต็มจอวัดจากความกว้างจอ (dialog ลอยทับทั้งจอ ไม่ได้อยู่ในหน้า)
 */
const BREAKPOINTS = {
  compact: 600,
  table: 900,
  wide: 1200,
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
/** จอโทรศัพท์ — dialog เต็มจอ */
const isPhone = computed(() => $q.screen.width < BREAKPOINTS.phone);

/* =====================================================================
 * ตัวกรองการรับยาไวรัสตับอักเสบ (hep_drug ใน backend: Y / N)
 * ===================================================================== */

/** ค่าพิเศษ "ทุกคน" (ไม่ส่งไป backend) */
const ALL_DRUG = "ALL";

type DrugFilter = typeof ALL_DRUG | "Y" | "N";

const DRUG_FILTERS: {
  label: string;
  value: DrugFilter;
  icon: string;
  caption: string;
}[] = [
  {
    label: "ทุกคน",
    value: ALL_DRUG,
    icon: "groups",
    caption: "ไม่กรองตามการรับยา"
  },
  {
    label: "ได้รับยารักษา",
    value: "Y",
    icon: "vaccines",
    caption: "ได้ยาไวรัสตับอักเสบในช่วงปีงบ"
  },
  {
    label: "ยังไม่ได้รับยา",
    value: "N",
    icon: "block",
    caption: "ไม่มีประวัติรับยาในช่วงปีงบ"
  }
];

/** ?drug_allergy= ของ backend: Y = แพ้ยา · N = ไม่แพ้ยา (ใช้ค่า ALL_DRUG เป็น "ทุกคน" เหมือนกัน) */
type AllergyFilter = typeof ALL_DRUG | "Y" | "N";

const ALLERGY_FILTERS: {
  label: string;
  value: AllergyFilter;
  icon: string;
  caption: string;
}[] = [
  {
    label: "ทุกคน",
    value: ALL_DRUG,
    icon: "groups",
    caption: "ไม่กรองตามประวัติแพ้ยา"
  },
  {
    label: "แพ้ยา",
    value: "Y",
    icon: "medication",
    caption: "มีประวัติแพ้ยาในเวชระเบียน"
  },
  {
    label: "ไม่แพ้ยา",
    value: "N",
    icon: "verified_user",
    caption: "ไม่มีประวัติแพ้ยา"
  }
];

/** สีไอคอน: แพ้ยา = แดง · ไม่แพ้ยา = เขียว · ทุกคน = เทา */
const allergyIconClass = (v: AllergyFilter): string =>
  v === "Y" ? "pl-text-danger" : v === "N" ? "pl-text-ok" : "pl-muted";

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

/** อายุเต็มปีเทียบกับวันนี้ */
function ageOf(birthday: string | null | undefined): number | null {
  const b = partsOf(birthday);
  const t = partsOf(todayYmd());
  if (!b || !t) return null;
  let age = t.y - b.y;
  if (t.m < b.m || (t.m === b.m && t.d < b.d)) age--;
  return age >= 0 ? age : null;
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
 * ฟอร์แมต
 * ===================================================================== */

type Sex = "1" | "2";

const sexText = (sex: Sex | null): string =>
  sex === "1" ? "ชาย" : sex === "2" ? "หญิง" : "ไม่ระบุ";

/** ปิดบางหลักเลขบัตรประชาชน: 1-2345-xxxxx-67-8 */
function maskCid(cid: string | null): string {
  if (!cid) return "—";
  if (!/^\d{13}$/.test(cid)) return cid;
  return `${cid[0]}-${cid.slice(1, 5)}-xxxxx-${cid.slice(10, 12)}-${cid[12]}`;
}

/** 0812345678 → 081-234-5678 / 021234567 → 02-123-4567 / รูปแบบอื่นแสดงตามเดิม */
function formatPhone(value: string): string {
  const p = value.replace(/\D/g, "");
  if (p.length === 10) return `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`;
  if (p.length === 9) return `${p.slice(0, 2)}-${p.slice(2, 5)}-${p.slice(5)}`;
  return value;
}

// สร้าง Intl ครั้งเดียว (toLocaleString สร้างใหม่ทุกครั้งที่เรียก)
const countFmt = new Intl.NumberFormat("th-TH");
const formatCount = (n: number): string => countFmt.format(n);

const paginationLabel = (first: number, end: number, all: number): string =>
  `${formatCount(first)}–${formatCount(end)} จาก ${formatCount(all)}`;

function nonEmpty(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

/** ข้อความ error จาก API (NestJS ส่ง message เป็น string หรือ string[]) */
function errorMessage(err: unknown, fallback: string): string {
  if (isAxiosError<{ message?: string | string[] }>(err)) {
    if (err.response?.status === 401)
      return "เซสชันหมดอายุหรือยังไม่ได้เข้าสู่ระบบ";
    const msg = err.response?.data?.message;
    if (Array.isArray(msg) && msg.length) return msg.join(", ");
    if (typeof msg === "string" && msg) return msg;
    return fallback;
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

/* =====================================================================
 * Types: API (GET /patient) → ข้อมูลหน้าจอ
 * ใช้เฉพาะข้อมูลพื้นฐาน + สิทธิ (ผลแล็บ / นัด อยู่ในหน้ารายละเอียดผู้ป่วย)
 * ===================================================================== */

interface ApiPatient {
  hn: string;
  pname: string | null;
  fname: string | null;
  lname: string | null;
  cid: string | null;
  sex: string | null;
  birthday: string | null;
  bloodgrp: string | null;
  firstday: string | null;
  last_visit: string | null;
  death: string | null;
  drugallergy: string | null;
  hometel: string | null;
  mobile_phone_number: string | null;
  informname: string | null;
  informrelation: string | null;
  informtel: string | null;
  informaddr: string | null;
  pttype: string | null;
  pttype_name: { pttype: string; name: string | null } | null;
  /** ลงทะเบียนคลินิกวันนี้ (clinicmember.regdate = วันนี้) — backend รุ่นเก่าไม่มี */
  registered_today?: boolean;
}

interface PatientResponse {
  patient: {
    data: ApiPatient[];
    total: number;
    page: number;
    limit: number;
    totalPages?: number;
  };
  message?: string;
}

/** GET /patient/total — นับทั้งชุดตามตัวกรองเดียวกับรายการ */
interface PatientTotals {
  total: number;
  positive: number;
  negative: number;
  other: number;
  male: number;
  female: number;
  drug_allergy: number;
  /** ได้ยาไวรัสตับอักเสบ (icode 1670002) — backend รุ่นเก่าไม่มี */
  hep_drug?: number;
  /** ลงทะเบียนคลินิกวันนี้ — backend รุ่นเก่าไม่มี */
  registered_today?: number;
  /** วันที่ของ "วันนี้" ฝั่ง server 'YYYY-MM-DD' */
  today?: string;
}

/** backend ห่อผลใน { patient } (หรือ { data }) หรือส่งตรงก็ได้ */
type PatientTotalsResponse =
  | PatientTotals
  | { patient?: PatientTotals; data?: PatientTotals; message?: string };

function unwrapTotals(
  res: PatientTotalsResponse | null | undefined
): PatientTotals | null {
  if (!res) return null;
  if ("total" in res && typeof res.total === "number") return res;
  const inner =
    "patient" in res ? res.patient : "data" in res ? res.data : undefined;
  return inner && typeof inner.total === "number" ? inner : null;
}

interface Patient {
  hn: string;
  name: string;
  initial: string;
  cid: string | null;
  sex: Sex | null;
  age: number | null;
  birthday: string | null;
  bloodGroup: string | null;
  firstday: string | null;
  lastVisit: string | null;
  dead: boolean;
  drugAllergy: string | null;
  mobile: string | null;
  homeTel: string | null;
  /** มือถือก่อน ไม่มีใช้เบอร์บ้าน */
  phone: string | null;
  pttype: string | null;
  pttypeName: string | null;
  /** ลงทะเบียนคลินิกวันนี้ */
  registeredToday: boolean;
  contact: {
    name: string | null;
    relation: string | null;
    tel: string | null;
    address: string | null;
  };
}

/** อักษรย่อจากชื่อจริง (ไม่ใช่คำนำหน้า) — ข้ามสระหน้า เ แ โ ใ ไ */
const initialOf = (fname: string | null): string =>
  (fname ?? "")
    .trim()
    .replace(/^[เแโใไ]/, "")
    .charAt(0) || "?";

function toPatient(a: ApiPatient): Patient {
  const mobile = nonEmpty(a.mobile_phone_number);
  const homeTel = nonEmpty(a.hometel);
  return {
    hn: a.hn,
    name: `${a.pname ?? ""}${a.fname ?? ""} ${a.lname ?? ""}`.trim() || "—",
    initial: initialOf(a.fname),
    cid: a.cid,
    sex: a.sex === "1" || a.sex === "2" ? a.sex : null,
    age: ageOf(a.birthday),
    birthday: a.birthday,
    bloodGroup: nonEmpty(a.bloodgrp),
    firstday: a.firstday,
    lastVisit: a.last_visit,
    dead: a.death === "Y",
    drugAllergy: nonEmpty(a.drugallergy),
    mobile,
    homeTel,
    phone: mobile ?? homeTel,
    pttype: nonEmpty(a.pttype),
    pttypeName: nonEmpty(a.pttype_name?.name),
    registeredToday: a.registered_today === true,
    contact: {
      name: nonEmpty(a.informname),
      relation: nonEmpty(a.informrelation),
      tel: nonEmpty(a.informtel),
      address: nonEmpty(a.informaddr)
    }
  };
}

/* =====================================================================
 * ตัวกรอง + ตาราง (แบ่งหน้าฝั่ง server)
 * ===================================================================== */

const searchQuery = ref<string | null>("");
/** เริ่มต้นแสดงทุกปีงบ */
const financialYear = ref<number>(ALL_FY);
const drugFilter = ref<DrugFilter>(ALL_DRUG);
const allergyFilter = ref<AllergyFilter>(ALL_DRUG);
/** กดการ์ดชาย / หญิง (null = ทุกเพศ) */
const sexFilter = ref<Sex | null>(null);
/** กดการ์ด "ลงทะเบียนวันนี้" → ส่ง ?clinic_reg=today */
const regTodayFilter = ref(false);

const fyLabel = computed(() =>
  financialYear.value === ALL_FY
    ? "ทุกปีงบประมาณ"
    : `ปีงบประมาณ ${toBuddhistYear(financialYear.value)}`
);
const currentDrug = computed(
  () => DRUG_FILTERS.find(o => o.value === drugFilter.value) ?? DRUG_FILTERS[0]!
);
const currentAllergy = computed(
  () =>
    ALLERGY_FILTERS.find(o => o.value === allergyFilter.value) ??
    ALLERGY_FILTERS[0]!
);
const hasFilters = computed(
  () =>
    !!searchQuery.value?.trim() ||
    drugFilter.value !== ALL_DRUG ||
    allergyFilter.value !== ALL_DRUG ||
    sexFilter.value !== null ||
    regTodayFilter.value
);
const emptyText = computed(() => {
  if (hasFilters.value) return "ไม่พบผู้ป่วยที่ตรงกับเงื่อนไข";
  return financialYear.value === ALL_FY
    ? "ยังไม่มีข้อมูลผู้ป่วยที่ได้รับการตรวจคัดกรอง"
    : `ยังไม่มีข้อมูลผู้ป่วยที่ได้รับการตรวจคัดกรองใน${fyLabel.value}`;
});

const rows = shallowRef<Patient[]>([]);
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
let controller: AbortController | null = null;

/** พารามิเตอร์ตัวกรอง (ใช้ทั้งรายการและยอดรวม) — ทุกปีงบ / ทุกคน = ไม่ส่ง · ผลคัดกรอง: backend ใช้เฉพาะผลบวกเสมอ */
const filterParams = () => ({
  search: searchQuery.value?.trim() || undefined,
  financialYear:
    financialYear.value === ALL_FY ? undefined : financialYear.value,
  hep_drug: drugFilter.value === ALL_DRUG ? undefined : drugFilter.value,
  drug_allergy:
    allergyFilter.value === ALL_DRUG ? undefined : allergyFilter.value,
  clinic_reg: regTodayFilter.value ? ("today" as const) : undefined
});

/* ----- กรองเพศ (การ์ดชาย / หญิง) -----
 * ส่ง ?sex=1|2 ไปก่อน — backend กรองให้ = ใช้ได้เลย (เร็ว)
 * backend ยังไม่รองรับ (ได้คนเพศอื่นกลับมา / ตอบ 400) → โหลดรายชื่อทั้งชุดตามตัวกรอง
 * ทีละ ALL_PAGE_SIZE แล้วกรองเพศ + แบ่งหน้าในเครื่อง (เก็บไว้ใช้ซ้ำจนกว่าตัวกรองจะเปลี่ยน) */

/** null = ยังไม่รู้ · true = backend กรองเพศได้ · false = กรองในเครื่อง */
let sexSupported: boolean | null = null;
const ALL_PAGE_SIZE = 100;
/** กันวนไม่จบถ้า backend ตอบ total ผิด */
const MAX_ALL_PAGES = 400;
const allRows = shallowRef<Patient[] | null>(null);
let allKey = "";
const allProgress = ref({ loaded: 0, total: 0 });

/** โหลดรายชื่อทั้งชุดตามตัวกรอง (ไม่รวมเพศ) — ใช้ของเดิมถ้าตัวกรองไม่เปลี่ยน */
async function ensureAllRows(signal: AbortSignal): Promise<Patient[] | null> {
  const key = JSON.stringify(filterParams());
  if (allRows.value && allKey === key) return allRows.value;
  allProgress.value = { loaded: 0, total: 0 };
  const collected: Patient[] = [];
  let expected = Infinity;
  for (
    let page = 1;
    page <= MAX_ALL_PAGES && collected.length < expected;
    page++
  ) {
    const { data } = await api.get<PatientResponse>("/patient", {
      signal,
      params: { page, limit: ALL_PAGE_SIZE, ...filterParams() }
    });
    if (signal.aborted) return null;
    const result = data?.patient;
    if (!result || !Array.isArray(result.data))
      throw new Error("API /patient ตอบกลับข้อมูลไม่ถูกต้อง");
    expected = Number(result.total) || 0;
    if (!result.data.length) break;
    collected.push(...result.data.map(toPatient));
    allProgress.value = { loaded: collected.length, total: expected };
  }
  allRows.value = collected;
  allKey = key;
  return collected;
}

/** กรองเพศในเครื่อง + ตัดหน้า (ไม่เกินจำนวนหน้าที่มี) */
function applySexLocally(list: Patient[]): void {
  const filtered = list.filter(r => r.sex === sexFilter.value);
  const { rowsPerPage } = pagination.value;
  const page = Math.min(
    pagination.value.page,
    Math.max(1, Math.ceil(filtered.length / rowsPerPage))
  );
  rows.value = filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage);
  total.value = filtered.length;
  pagination.value = { page, rowsPerPage, rowsNumber: filtered.length };
}

async function reload(): Promise<void> {
  controller?.abort();
  const current = new AbortController();
  controller = current;
  loading.value = true;

  try {
    // backend กรองเพศไม่ได้ → ใช้รายชื่อทั้งชุดแล้วกรองในเครื่อง
    if (sexFilter.value && sexSupported === false) {
      const all = await ensureAllRows(current.signal);
      if (all && !current.signal.aborted) applySexLocally(all);
      return;
    }

    let data: PatientResponse;
    try {
      ({ data } = await api.get<PatientResponse>("/patient", {
        signal: current.signal,
        params: {
          page: pagination.value.page,
          limit: pagination.value.rowsPerPage,
          ...filterParams(),
          sex: sexFilter.value ?? undefined
        }
      }));
    } catch (err) {
      // backend รุ่นนี้ไม่รับ ?sex= (ValidationPipe ตอบ 400) → กรองในเครื่อง
      if (
        sexFilter.value &&
        isAxiosError(err) &&
        err.response?.status === 400
      ) {
        sexSupported = false;
        const all = await ensureAllRows(current.signal);
        if (all && !current.signal.aborted) applySexLocally(all);
        return;
      }
      throw err;
    }
    if (current.signal.aborted) return;

    const result = data?.patient;
    if (!result || !Array.isArray(result.data))
      throw new Error("API /patient ตอบกลับข้อมูลไม่ถูกต้อง");

    const mapped = result.data.map(toPatient);
    // ส่ง ?sex= แล้วยังได้คนเพศอื่น = backend ไม่ได้กรอง → กรองในเครื่องแทน
    if (sexFilter.value && sexSupported !== true) {
      if (mapped.some(r => r.sex !== sexFilter.value)) {
        sexSupported = false;
        const all = await ensureAllRows(current.signal);
        if (all && !current.signal.aborted) applySexLocally(all);
        return;
      }
      if (mapped.length) sexSupported = true;
    }

    rows.value = mapped;
    total.value = Number(result.total) || 0;
    pagination.value = {
      page: Number(result.page) || pagination.value.page,
      rowsPerPage: Number(result.limit) || pagination.value.rowsPerPage,
      rowsNumber: total.value
    };
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    console.error("โหลดข้อมูลผู้ป่วยไม่สำเร็จ", err);
    $q.notify({
      type: "negative",
      message: errorMessage(err, "โหลดข้อมูลผู้ป่วยไม่สำเร็จ"),
      actions: [
        { label: "ลองใหม่", color: "white", handler: () => void reload() }
      ]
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

/** ลำดับต่อเนื่องข้ามหน้า (หน้า 2 เริ่มที่ 11) */
const rowNumber = (pageIndex: number): number =>
  (pagination.value.page - 1) * pagination.value.rowsPerPage + pageIndex + 1;

/* ----- ยอดรวมทั้งชุด (การ์ดสรุป) — โหลดเมื่อตัวกรองเปลี่ยน ไม่ต้องโหลดตอนเปลี่ยนหน้า ----- */

const totals = shallowRef<PatientTotals | null>(null);
const totalsLoading = ref(false);
let totalsController: AbortController | null = null;

async function loadTotals(): Promise<void> {
  totalsController?.abort();
  const current = new AbortController();
  totalsController = current;
  totalsLoading.value = true;
  try {
    const { data } = await api.get<PatientTotalsResponse>("/patient/total", {
      signal: current.signal,
      params: filterParams()
    });
    if (current.signal.aborted) return;
    totals.value = unwrapTotals(data);
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    // ยอดรวมโหลดไม่ได้ไม่ใช่เรื่องใหญ่ — ซ่อนตัวเลข ไม่เด้งแจ้งเตือนซ้ำกับรายการ
    console.error("โหลดยอดรวมผู้ป่วยไม่สำเร็จ", err);
    totals.value = null;
  } finally {
    if (totalsController === current) {
      totalsLoading.value = false;
      totalsController = null;
    }
  }
}

function reloadAll(): void {
  allKey = ""; // รายชื่อทั้งชุดที่เก็บไว้ (กรองเพศในเครื่อง) ต้องโหลดใหม่
  void reload();
  void loadTotals();
}

watch(
  [searchQuery, financialYear, drugFilter, allergyFilter, regTodayFilter],
  () => {
    pagination.value.page = 1;
    reloadAll();
  }
);

// การ์ดชาย / หญิง → โหลดเฉพาะรายการ (ตัวเลขบนการ์ดไม่ขึ้นกับเพศ)
watch(sexFilter, () => {
  pagination.value.page = 1;
  void reload();
});

onMounted(reloadAll);
onBeforeUnmount(() => {
  controller?.abort();
  totalsController?.abort();
});

/* ----- คอลัมน์ ----- */

const WIDE_ONLY = new Set(["birthday", "lastVisit"]);

const columns: QTableColumn<Patient>[] = [
  { name: "no", label: "#", field: "hn", align: "center" },
  { name: "patient", label: "ผู้ป่วย", field: "name", align: "left" },
  { name: "cid", label: "เลขบัตรประชาชน", field: "cid", align: "left" },
  { name: "birthday", label: "วันเกิด", field: "birthday", align: "left" },
  { name: "phone", label: "เบอร์โทรศัพท์", field: "phone", align: "left" },
  {
    name: "pttype",
    label: "สิทธิการรักษา",
    field: r => r.pttypeName ?? "",
    align: "left"
  },
  {
    name: "lastVisit",
    label: "มารับบริการล่าสุด",
    field: "lastVisit",
    align: "left"
  },
  { name: "actions", label: "", field: "hn", align: "right" }
];

const visibleColumns = computed(() =>
  columns.map(c => c.name).filter(name => isWide.value || !WIDE_ONLY.has(name))
);

/* ----- การ์ดสรุป + ตัวชี้วัดใน hero: ตัวเลขทั้งชุดตามตัวกรอง (จาก /patient/total) ----- */

/** % ทศนิยม 1 ตำแหน่ง — ไม่มีตัวหาร = null (แสดง "—") */
const pct = (
  part: number | undefined,
  whole: number | undefined
): number | null =>
  whole ? Math.round(((part ?? 0) / whole) * 1000) / 10 : null;
const clampPct = (v: number): number => Math.min(Math.max(v, 0), 100);

type StatTone = "teal" | "info" | "pink" | "orange" | "violet" | "green";

interface StatCard {
  key: string;
  label: string;
  value: number | null;
  /** % ของผู้ป่วยทั้งหมด (null = ไม่แสดงแถบ) */
  share: number | null;
  /** ต่อท้ายหน่วย (แบบเดียวกับหน้าผลแล็บ) */
  hint: string;
  icon: string;
  tone: StatTone;
}

/** 6 การ์ด: ทั้งหมด · ชาย · หญิง · แพ้ยา · ได้รับยารักษา · ลงทะเบียนวันนี้ */
const stats = computed<StatCard[]>(() => {
  const t = totals.value;
  const all = t?.total;
  const of = "ของทั้งหมด";
  return [
    {
      key: "total",
      label: "ผู้ป่วยทั้งหมด",
      value: t?.total ?? total.value,
      share: null,
      hint: fyLabel.value,
      icon: "groups",
      tone: "teal"
    },
    {
      key: "male",
      label: "ชาย",
      value: t?.male ?? null,
      share: pct(t?.male, all),
      hint: of,
      icon: "man",
      tone: "info"
    },
    {
      key: "female",
      label: "หญิง",
      value: t?.female ?? null,
      share: pct(t?.female, all),
      hint: of,
      icon: "woman",
      tone: "pink"
    },
    {
      key: "allergy",
      label: "มีประวัติแพ้ยา",
      value: t?.drug_allergy ?? null,
      share: pct(t?.drug_allergy, all),
      hint: of,
      icon: "medication",
      tone: "orange"
    },
    {
      key: "hepdrug",
      label: "ได้รับยารักษา",
      value: t?.hep_drug ?? null,
      share: pct(t?.hep_drug, all),
      hint: of,
      icon: "vaccines",
      tone: "violet"
    },
    {
      key: "regtoday",
      label: "ลงทะเบียนคลินิกวันนี้",
      value: t?.registered_today ?? null,
      share: null,
      hint: formatDate(t?.today ?? todayYmd()),
      icon: "how_to_reg",
      tone: "green"
    }
  ];
});

/**
 * การ์ดที่กดได้ — สลับตัวกรองเปิด / ปิด
 *   "มีประวัติแพ้ยา" → ตัวกรองแพ้ยา · "ได้รับยารักษา" → ตัวกรองการรับยา
 */
const TOGGLE_STATS: Record<
  string,
  { filter: typeof drugFilter | typeof allergyFilter; on: string; off: string }
> = {
  allergy: {
    filter: allergyFilter,
    on: "แสดงเฉพาะผู้ที่แพ้ยา",
    off: "แสดงผู้ป่วยทุกคน"
  },
  hepdrug: {
    filter: drugFilter,
    on: "แสดงเฉพาะผู้ได้รับยา",
    off: "แสดงผู้ป่วยทุกคน"
  }
};

/** การ์ดเพศ → ค่า sexFilter */
const SEX_STATS: Record<string, Sex> = { male: "1", female: "2" };

const isToggleStat = (key: string): boolean => key in TOGGLE_STATS;
/** การ์ดที่กดได้: ผู้ป่วยทั้งหมด (= ล้างตัวกรอง) + ชาย / หญิง + แพ้ยา / ได้รับยา — ทุกใบ */
const isClickableStat = (key: string): boolean =>
  key === "total" ||
  key === "regtoday" ||
  key in SEX_STATS ||
  isToggleStat(key);
const isStatActive = (key: string): boolean => {
  if (key === "regtoday") return regTodayFilter.value;
  return key in SEX_STATS
    ? sexFilter.value === SEX_STATS[key]
    : TOGGLE_STATS[key]?.filter.value === "Y";
};

/** กำลังกรองเพศ / การรับยา / แพ้ยาอยู่ (จากการ์ดหรือช่องตัวกรอง) */
const hasCardFilter = computed(
  () =>
    sexFilter.value !== null ||
    drugFilter.value !== ALL_DRUG ||
    allergyFilter.value !== ALL_DRUG ||
    regTodayFilter.value
);
/** กรองอยู่ → การ์ดอื่นจางลง (ชี้ / โฟกัสแล้วชัดขึ้น) */
const isStatDim = (key: string): boolean =>
  hasCardFilter.value && !isStatActive(key);

/** ข้อความใต้การ์ด (แบบเดียวกับหน้าผลแล็บ) */
function statCta(key: string): string {
  if (key === "total")
    return hasCardFilter.value ? "กดเพื่อดูทั้งหมด" : "กำลังแสดงทั้งหมด";
  return isStatActive(key)
    ? "แสดงอยู่ · กดซ้ำเพื่อดูทั้งหมด"
    : "กดเพื่อดูรายการ";
}

/** ตัวกรองการรับยา / แพ้ยาที่เลือกอยู่ → แถบเหนือตาราง (ชื่อ / ไอคอน / สีตามการ์ด) */
const cardFilterInfo = computed(() => {
  const parts: { label: string; icon: string; tone: StatTone }[] = [];
  if (regTodayFilter.value) {
    parts.push({
      label: "ลงทะเบียนคลินิกวันนี้",
      icon: "how_to_reg",
      tone: "green"
    });
  }
  if (sexFilter.value) {
    parts.push(
      sexFilter.value === "1"
        ? { label: "ชาย", icon: "man", tone: "info" }
        : { label: "หญิง", icon: "woman", tone: "pink" }
    );
  }
  if (drugFilter.value !== ALL_DRUG) {
    parts.push({
      label:
        drugFilter.value === "Y" ? "ได้รับยารักษา" : currentDrug.value.label,
      icon: currentDrug.value.icon,
      tone: drugFilter.value === "Y" ? "violet" : "teal"
    });
  }
  if (allergyFilter.value !== ALL_DRUG) {
    parts.push({
      label:
        allergyFilter.value === "Y"
          ? "มีประวัติแพ้ยา"
          : currentAllergy.value.label,
      icon: currentAllergy.value.icon,
      tone: allergyFilter.value === "Y" ? "orange" : "teal"
    });
  }
  if (!parts.length) return null;
  return {
    label: parts.map(p => p.label).join(" · "),
    icon: parts[0]!.icon,
    tone: parts[0]!.tone
  };
});

function clearCardFilters(): void {
  sexFilter.value = null;
  drugFilter.value = ALL_DRUG;
  allergyFilter.value = ALL_DRUG;
  regTodayFilter.value = false;
}

/** รายการผู้ป่วย (เลื่อนไปหาเมื่อกดการ์ด) */
const listRef = ref<HTMLElement | null>(null);

/** กดการ์ด: ผู้ป่วยทั้งหมด = ล้างตัวกรอง · การ์ดแพ้ยา / ได้รับยา = สลับตัวกรอง (กดซ้ำ = ยกเลิก) */
function onStatClick(key: string): void {
  if (!isClickableStat(key)) return;
  if (key === "total") {
    clearCardFilters();
  } else if (key === "regtoday") {
    regTodayFilter.value = !regTodayFilter.value;
  } else if (key in SEX_STATS) {
    const sex = SEX_STATS[key]!;
    sexFilter.value = sexFilter.value === sex ? null : sex;
  } else {
    const t = TOGGLE_STATS[key]!;
    t.filter.value = t.filter.value === "Y" ? ALL_DRUG : "Y";
  }
  // พาไปที่รายการ (มือถือการ์ดอยู่ไกล · เดสก์ท็อปเลื่อนแค่พอให้เห็น)
  requestAnimationFrame(() =>
    listRef.value?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: isCardView.value ? "start" : "nearest"
    })
  );
}

function statAttrs(key: string): Record<string, string | number> {
  if (!isClickableStat(key)) return {};
  const label = stats.value.find(s => s.key === key)?.label ?? "";
  return {
    role: "button",
    tabindex: 0,
    "aria-pressed": String(isStatActive(key)),
    "aria-label": `${label} — ${statCta(key)}`
  };
}

const kpis = computed(() => {
  const t = totals.value;
  return [
    {
      key: "positive",
      label: "อัตราพบเชื้อ",
      rate: pct(t?.positive, t?.total),
      note: t
        ? `${formatCount(t.positive)} จาก ${formatCount(t.total)} ราย`
        : " "
    },
    {
      key: "pending",
      label: "รอผล / ผลอื่น",
      rate: pct(t?.other, t?.total),
      note: t ? `${formatCount(t.other)} ราย ต้องติดตามผล` : " "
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
    const p = Math.min((now - start) / COUNT_UP_MS, 1);
    shown[key] = Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))); // ease-out
    if (p < 1) rafIds.set(key, requestAnimationFrame(step));
    else rafIds.delete(key);
  };
  rafIds.set(key, requestAnimationFrame(step));
}

const shownValue = (key: string): string => formatCount(shown[key] ?? 0);

watch(
  () => stats.value.map(s => [s.key, s.value] as const),
  pairs => {
    for (const [k, v] of pairs) if (v !== null) countUp(k, v);
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  rafIds.forEach(id => cancelAnimationFrame(id));
  rafIds.clear();
});

/* =====================================================================
 * Export Excel — รายชื่อทั้งหมดตามตัวกรองปัจจุบัน (ทุกหน้า ไม่ใช่แค่หน้าที่เห็น)
 * ===================================================================== */

const exporting = ref(false);
let exportController: AbortController | null = null;

const exportLabel = computed(() => {
  if (!exporting.value) return isCompact.value ? "Excel" : "Export Excel";
  const { loaded, total: all } = allProgress.value;
  return all
    ? `กำลังเตรียม ${formatCount(loaded)} / ${formatCount(all)}`
    : "กำลังเตรียมไฟล์…";
});

/** 'YYYY-MM-DD' → '5 พ.ย. 2569' · ไม่มีค่า = ว่าง (Excel ไม่ต้องมี —) */
const xDate = (v: string | null | undefined): string =>
  partsOf(v) ? formatDate(v) : "";

async function exportExcel(): Promise<void> {
  if (exporting.value) return;
  exportController?.abort();
  const current = new AbortController();
  exportController = current;
  exporting.value = true;

  try {
    // ใช้รายชื่อทั้งชุดตามตัวกรอง (ใช้ของเดิมถ้าเคยโหลดไว้) แล้วกรองเพศในเครื่อง
    const all = await ensureAllRows(current.signal);
    if (!all || current.signal.aborted) return;
    const list = sexFilter.value
      ? all.filter(r => r.sex === sexFilter.value)
      : all;

    const filters = [
      fyLabel.value,
      `การรับยา: ${currentDrug.value.label}`,
      `ประวัติแพ้ยา: ${currentAllergy.value.label}`,
      sexFilter.value ? `เพศ: ${sexText(sexFilter.value)}` : "เพศ: ทุกเพศ",
      regTodayFilter.value
        ? `เฉพาะลงทะเบียนคลินิกวันนี้ (${formatDate(totals.value?.today ?? todayYmd())})`
        : "",
      searchQuery.value?.trim() ? `ค้นหา: "${searchQuery.value.trim()}"` : ""
    ]
      .filter(Boolean)
      .join(" · ");

    const header: (string | number)[][] = [
      ["รายชื่อผู้เข้าร่วมคลินิกไวรัสตับอักเสบ"],
      ["ตัวกรอง", filters],
      ["จำนวน", `${formatCount(list.length)} ราย`],
      [
        "วันที่ออกรายงาน",
        new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })
      ],
      []
    ];

    const wb = XLSX.utils.book_new();

    // ชีต 1: รายชื่อ — เลขบัตรประชาชนปิดบางหลักเหมือนบนหน้าจอ
    const cols: {
      head: string;
      width: number;
      get: (r: Patient) => string | number;
    }[] = [
      { head: "ลำดับ", width: 7, get: () => 0 },
      { head: "HN", width: 12, get: r => r.hn },
      { head: "ชื่อ-นามสกุล", width: 30, get: r => r.name },
      {
        head: "เลขบัตรประชาชน",
        width: 20,
        get: r => (r.cid ? maskCid(r.cid) : "")
      },
      { head: "เพศ", width: 8, get: r => (r.sex ? sexText(r.sex) : "") },
      { head: "วันเกิด", width: 14, get: r => xDate(r.birthday) },
      { head: "อายุ (ปี)", width: 9, get: r => r.age ?? "" },
      { head: "หมู่เลือด", width: 9, get: r => r.bloodGroup ?? "" },
      {
        head: "โทรศัพท์มือถือ",
        width: 15,
        get: r => (r.mobile ? formatPhone(r.mobile) : "")
      },
      {
        head: "โทรศัพท์บ้าน",
        width: 15,
        get: r => (r.homeTel ? formatPhone(r.homeTel) : "")
      },
      { head: "รหัสสิทธิ", width: 10, get: r => r.pttype ?? "" },
      { head: "สิทธิการรักษา", width: 40, get: r => r.pttypeName ?? "" },
      { head: "แพ้ยา", width: 30, get: r => r.drugAllergy ?? "" },
      { head: "ลงทะเบียนครั้งแรก", width: 16, get: r => xDate(r.firstday) },
      {
        head: "ลงทะเบียนคลินิกวันนี้",
        width: 12,
        get: r => (r.registeredToday ? "ใช่" : "")
      },
      { head: "มารับบริการล่าสุด", width: 16, get: r => xDate(r.lastVisit) },
      { head: "เสียชีวิต", width: 9, get: r => (r.dead ? "ใช่" : "") },
      { head: "ผู้ติดต่อฉุกเฉิน", width: 24, get: r => r.contact.name ?? "" },
      { head: "ความสัมพันธ์", width: 12, get: r => r.contact.relation ?? "" },
      {
        head: "เบอร์ผู้ติดต่อ",
        width: 15,
        get: r => (r.contact.tel ? formatPhone(r.contact.tel) : "")
      },
      {
        head: "ที่อยู่ที่ติดต่อได้",
        width: 45,
        get: r => r.contact.address ?? ""
      }
    ];
    const listSheet = XLSX.utils.aoa_to_sheet([
      ...header,
      cols.map(c => c.head),
      ...list.map((r, i) => cols.map((c, ci) => (ci === 0 ? i + 1 : c.get(r))))
    ]);
    listSheet["!cols"] = cols.map(c => ({ wch: c.width }));
    // ปุ่มกรองบนแถวหัวคอลัมน์ (เปิดใน Excel แล้วกรอง / เรียงได้ทันที)
    listSheet["!autofilter"] = {
      ref: XLSX.utils.encode_range({
        s: { r: header.length, c: 0 },
        e: { r: header.length + list.length, c: cols.length - 1 }
      })
    };
    XLSX.utils.book_append_sheet(wb, listSheet, "รายชื่อผู้ป่วย");

    // ชีต 2: สรุป (ตัวเลขเดียวกับการ์ดบนหน้า — ไม่ขึ้นกับการกรองเพศ)
    const t = totals.value;
    if (t) {
      const summary = XLSX.utils.aoa_to_sheet([
        ...header,
        ["รายการ", "จำนวน (ราย)", "% ของผู้ป่วยทั้งหมด"],
        ["ผู้ป่วยทั้งหมด", t.total, ""],
        ["ชาย", t.male, pct(t.male, t.total) ?? ""],
        ["หญิง", t.female, pct(t.female, t.total) ?? ""],
        ["มีประวัติแพ้ยา", t.drug_allergy, pct(t.drug_allergy, t.total) ?? ""],
        ...(t.hep_drug !== undefined
          ? [["ได้รับยารักษา", t.hep_drug, pct(t.hep_drug, t.total) ?? ""]]
          : []),
        ...(t.registered_today !== undefined
          ? [
              [
                `ลงทะเบียนคลินิกวันนี้ (${formatDate(t.today ?? todayYmd())})`,
                t.registered_today,
                pct(t.registered_today, t.total) ?? ""
              ]
            ]
          : []),
        ["ผลบวก (พบเชื้อ)", t.positive, pct(t.positive, t.total) ?? ""],
        ["รอผล / ผลอื่น", t.other, pct(t.other, t.total) ?? ""]
      ]);
      summary["!cols"] = [{ wch: 22 }, { wch: 40 }, { wch: 20 }];
      XLSX.utils.book_append_sheet(wb, summary, "สรุป");
    }

    const fy =
      financialYear.value === ALL_FY
        ? "ทุกปีงบ"
        : `ปีงบ${toBuddhistYear(financialYear.value)}`;
    XLSX.writeFile(
      wb,
      `รายชื่อผู้ป่วย_${fy}_${todayYmd()}.xlsx`.replace(/[\\/:*?"<>|]/g, "-")
    );
    $q.notify({
      type: "positive",
      message: `Export ${formatCount(list.length)} ราย เรียบร้อย`,
      timeout: 2000
    });
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    console.error("Export Excel ไม่สำเร็จ", err);
    $q.notify({
      type: "negative",
      message: errorMessage(err, "Export Excel ไม่สำเร็จ"),
      actions: [
        { label: "ลองใหม่", color: "white", handler: () => void exportExcel() }
      ]
    });
  } finally {
    if (exportController === current) {
      exporting.value = false;
      exportController = null;
    }
  }
}

onBeforeUnmount(() => exportController?.abort());

/* =====================================================================
 * Dialog / หน้ารายละเอียด
 * ===================================================================== */

const viewOpen = ref(false);
const viewing = shallowRef<Patient | null>(null);

function openView(row: Patient): void {
  viewing.value = row;
  viewOpen.value = true;
}

function goToDetail(hn: string): void {
  viewOpen.value = false;
  void router.push(`/patient/${encodeURIComponent(hn)}`);
}
</script>

<!-- ฟอนต์: Anuphan (หัวข้อ/ตัวเลข) + IBM Plex Sans Thai Looped (เนื้อหา) — ชุดเดียวกับ Dashboard
     ถ้าเครื่องใช้งานออกอินเทอร์เน็ตไม่ได้ ใช้ @fontsource/anuphan + @fontsource/ibm-plex-sans-thai-looped แทน -->
<style>
@import url("https://fonts.googleapis.com/css2?family=Anuphan:wght@500;600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600;700&display=swap");
</style>

<!--
  ไม่ใช้ scoped เพราะ q-dialog ถูก teleport ไปที่ body และต้องแต่ง element ภายในของ q-table / q-field
  ทุกคลาสขึ้นต้นด้วย pl- (patient list) — ไม่ใช้ pt- เพราะหน้ารายละเอียดผู้ป่วยใช้ pt- อยู่ สไตล์จะชนกัน
  responsive: หน้าเพจใช้ @container ตามความกว้างของหน้าเอง · dialog ใช้ @media ตามความกว้างจอ
-->
<style>
.pl-page,
.pl-dialog,
.pl-tooltip {
  --pl-bg: #edf2f0;
  --pl-surface: #fff;
  --pl-surface-alt: #f5f8f7;
  --pl-border: #d8e2de;
  --pl-divider: #e6edea;
  --pl-text: #14261f;
  --pl-text-body: #2f443b;
  --pl-text-strong: #3b4f46;
  --pl-text-subtle: #4f6158;
  --pl-text-muted: #5f7168;
  --pl-text-faint: #8a9a92;
  --pl-heading: #14261f;
  --pl-danger: #c62828;
  --pl-danger-bg: #fdecec;
  --pl-danger-border: #f6c4c4;
  --pl-success: #15803d;
  --pl-success-bg: #e8f7ee;
  --pl-success-border: #b9e4c9;
  --pl-warning: #b45309;
  --pl-warning-bg: #fff6e5;
  --pl-warning-border: #fcdca4;
  --pl-info: #0369a1;
  --pl-info-bg: #e0f2fe;
  --pl-info-border: #bae0f7;
  --pl-score: #1e3a8a;
  --pl-score-bg: #eef4ff;
  --pl-score-border: #d6e2fb;
  --pl-neutral: #64748b;
  --pl-neutral-bg: #f1f5f9;
  --pl-accent: #0e7c6b;
  --pl-accent-strong: #0b3b34;
  --pl-accent-soft: #dcefe9;
  --pl-accent-faint: #f0f7f4;
  --pl-accent-border: #a9d6cb;
  --pl-radius: 16px;
  --pl-radius-sm: 10px;
  --pl-shadow-sm:
    0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.05);
  --pl-shadow-md: 0 10px 24px rgba(15, 23, 42, 0.08);
  --pl-font:
    "IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai",
    "Sarabun", system-ui, sans-serif;
  --pl-display:
    "Anuphan", "IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif;
  --pl-lobule: #0b3b34;
  --pl-lobule-2: #0f4b42;
  --pl-jade-light: #5fd3bd;
  --pl-ochre-glow: #f2c14e;
  --pl-mono: var(--pl-font);

  font-family: var(--pl-font);
  color: var(--pl-text-body);
}

.pl-page .text-primary,
.pl-dialog .text-primary {
  color: var(--pl-accent) !important;
}

.pl-btn-primary {
  border-radius: 10px;
  background: var(--pl-lobule, #0b3b34) !important;
  color: #fff !important;
  font-weight: 600;
}

.pl-tooltip {
  font-size: 0.76rem;
  line-height: 1.5;
  color: #fff;
}

/* ===================== Layout ===================== */
/* หน้าเป็น container — เนื้อหาปรับตามพื้นที่จริงที่หน้าได้ (หลังหักเมนูข้าง) */
.pl-page {
  min-height: 100%;
  background: var(--pl-bg);
  container: pl-page / inline-size;
}

.pl-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px 24px 48px;
}

/* ----- Hero (แบบเดียวกับ Dashboard) ----- */
.pl-hero {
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

.pl-hero::before,
.pl-hero::after {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  content: "";
  pointer-events: none;
}

.pl-hero::before {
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

.pl-hero::after {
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

.pl-hero__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.pl-hero__text {
  min-width: 0;
}

.pl-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #99f6e4;
}

.pl-hero__eyebrow .q-icon {
  color: #fda4af;
}

.pl-hero__title {
  margin: 0;
  font-size: clamp(1.2rem, 1rem + 1vw, 1.65rem);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: normal;
}

.pl-hero__sub {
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

.pl-hero__range {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-size: 0.76rem;
  font-weight: 600;
  white-space: nowrap;
}

.pl-hero__kpis {
  display: grid;
  flex: none;
  grid-template-columns: repeat(2, 190px);
  gap: 10px;
}

.pl-kpi {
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

.pl-kpi__label {
  font-size: 0.74rem;
  font-weight: 600;
  color: #ccfbf1;
}

.pl-kpi__value {
  font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2rem);
  font-weight: 800;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.pl-kpi__value small {
  margin-left: 2px;
  font-size: 0.55em;
  font-weight: 700;
  opacity: 0.85;
}

.pl-kpi__note {
  overflow: hidden;
  font-size: 0.7rem;
  color: #a7f3d0;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ตัวกรองในแผงขาวโปร่งของ hero: [ปีงบ][การรับยา][แพ้ยา][↻] */
.pl-hero-filter {
  display: grid;
  grid-template-areas: "fy drug allergy refresh";
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.12);
}

.pl-hero-filter__fy {
  grid-area: fy;
  min-width: 0;
}

.pl-hero-filter__drug {
  grid-area: drug;
  min-width: 0;
}

.pl-hero-filter__allergy {
  grid-area: allergy;
  min-width: 0;
}

.pl-text-violet {
  color: #7c3aed;
}

.pl-text-ok {
  color: var(--pl-success);
}

/* ===== การ์ดกดได้ → กรองรายการ (แบบเดียวกับหน้าผลแล็บ / นัดหมาย) ===== */
.pl-stat--clickable {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}

.pl-stat--clickable:focus-visible {
  outline: 2px solid var(--tone);
  outline-offset: 2px;
}

.pl-stat--clickable:active {
  transform: scale(0.98);
}

/* ข้อความใต้การ์ด: "กดเพื่อดูรายการ" / "แสดงอยู่" */
.pl-stat__cta {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--pl-text-faint);
  transition: color 0.15s ease;
}

@media (hover: hover) {
  .pl-stat--clickable:hover {
    border-color: color-mix(in srgb, var(--tone) 35%, var(--pl-border));
  }

  .pl-stat--clickable:hover .pl-stat__cta {
    color: var(--tone);
  }
}

/* การ์ดที่เลือก */
.pl-stat--active {
  border-color: var(--tone);
  background: linear-gradient(
    160deg,
    var(--pl-surface) 45%,
    color-mix(in srgb, var(--tone-bg) 70%, #fff)
  );
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--tone) 18%, transparent),
    var(--pl-shadow-md);
}

.pl-stat--active::before {
  inset: 0 auto 0 0;
  width: 5px;
  border-radius: 0;
}

.pl-stat--active .pl-stat__icon {
  background: var(--tone);
  color: #fff;
}

.pl-stat--active .pl-stat__cta {
  color: var(--tone);
}

/* ระหว่างกรอง: การ์ดอื่นจางลงเล็กน้อย */
.pl-stat--dim {
  opacity: 0.72;
}

.pl-stat--dim:hover,
.pl-stat--dim:focus-visible {
  opacity: 1;
}

/* แถบบอกกลุ่มที่กำลังแสดง (เหนือตาราง) — สีมาจากคลาส pl-stat--<tone> */
.pl-filterbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 10px 10px 10px 12px;
  border: 1px solid color-mix(in srgb, var(--tone, #0d9488) 30%, #fff);
  border-left: 4px solid var(--tone, #0d9488);
  border-radius: 12px;
  background: color-mix(in srgb, var(--tone-bg, #ccfbf1) 45%, #fff);
  animation: pl-filterbar-in 0.2s ease;
}

@keyframes pl-filterbar-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}

.pl-filterbar__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--tone, #0d9488);
  color: #fff;
}

.pl-filterbar__text {
  display: flex;
  flex: 1 1 220px;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-width: 0;
  font-size: 0.84rem;
  color: var(--pl-text);
}

.pl-filterbar__label {
  font-size: 0.74rem;
  color: var(--pl-text-muted);
}

.pl-filterbar__text b {
  color: var(--tone, #0d9488);
}

.pl-filterbar__count {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--pl-text-strong);
  font-variant-numeric: tabular-nums;
}

.pl-filterbar__clear {
  margin-left: auto;
  border-radius: 8px;
  color: var(--tone, #0d9488);
  font-weight: 700;
}

.pl-empty__btn {
  margin-top: 6px;
  color: var(--pl-accent);
}

@container pl-page (max-width: 599px) {
  .pl-filterbar__clear {
    width: 100%;
    border: 1px solid color-mix(in srgb, var(--tone, #0d9488) 30%, #fff);
    background: #fff;
  }
}

.pl-hero-filter .q-field--outlined .q-field__control {
  border-radius: 10px;
}

.pl-hero-filter .q-field--outlined .q-field__control::before {
  border-color: transparent;
}

.pl-hero-filter__fy .q-field__native,
.pl-hero-filter__fy .q-field__input {
  min-width: 0;
  font-weight: 600;
  text-overflow: ellipsis;
}

/* ปุ่มวงกลมพื้นโปร่ง ให้เห็นชัดบนพื้น hero */
.pl-hero-filter__refresh {
  grid-area: refresh;
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

.pl-hero-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.26);
}

/* ระหว่างโหลดใหม่ (มีข้อมูลเก่าอยู่แล้ว): จางลงแทนการแสดง skeleton ซ้ำ */
.is-refreshing {
  opacity: 0.55;
  transition: opacity 0.2s ease;
}

/* ----- การ์ดสรุป (แบบเดียวกับ Dashboard) — 6 ใบ: กว้าง 6×1 · กลาง 3×2 · แคบ 2×3 ----- */
.pl-stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
}

@container pl-page (max-width: 1199px) {
  .pl-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.pl-stat {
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
  background: var(--pl-surface);
  border: 1px solid var(--pl-border);
  border-radius: var(--pl-radius);
  box-shadow: var(--pl-shadow-sm);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

/* เส้นสีด้านซ้าย + แสงจาง ๆ มุมขวาบน */
.pl-stat::before {
  position: absolute;
  inset: 14px auto 14px 0;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--tone);
  content: "";
}

.pl-stat::after {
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
  .pl-stat:hover {
    transform: translateY(-2px);
    box-shadow: var(--pl-shadow-md);
  }
}

.pl-stat--info {
  --tone: #0284c7;
  --tone-bg: #e0f2fe;
  --tone-strong: #075985;
}

.pl-stat--pink {
  --tone: #db2777;
  --tone-bg: #fce7f3;
  --tone-strong: #9d174d;
}

.pl-stat--violet {
  --tone: #7c3aed;
  --tone-bg: #ede9fe;
  --tone-strong: #5b21b6;
}

.pl-stat--green {
  --tone: #16a34a;
  --tone-bg: #dcfce7;
  --tone-strong: #166534;
}

.pl-stat--orange {
  --tone: #ea580c;
  --tone-bg: #ffedd5;
  --tone-strong: #b45309;
}

.pl-stat__head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  min-height: 2.6em;
}

.pl-stat__label {
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--pl-text-strong);
  overflow-wrap: anywhere;
}

.pl-stat__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--tone-bg);
  color: var(--tone);
}

.pl-stat__value {
  position: relative;
  z-index: 1;
  font-size: clamp(1.6rem, 1.2rem + 1.6vw, 2.25rem);
  font-weight: 800;
  line-height: 1.1;
  color: var(--tone-strong);
  font-variant-numeric: tabular-nums;
}

.pl-stat__unit {
  position: relative;
  z-index: 1;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--pl-text-muted);
}

.pl-stat__unit b {
  color: var(--tone);
}

.pl-stat__meter {
  height: 5px;
  margin-top: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--pl-divider);
}

.pl-stat__meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--tone);
  transition: width 0.8s ease;
}

/* ----- Card รายการ ----- */
.pl-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 18px 20px;
  background: var(--pl-surface);
  border: 1px solid var(--pl-border);
  border-radius: var(--pl-radius);
  box-shadow: var(--pl-shadow-sm);
}

.pl-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

/* ค้นหาอยู่ขวาของหัวการ์ด (หน้าแคบขึ้นบรรทัดใหม่เต็มแถว) */
.pl-card__search {
  flex: 0 1 420px;
  min-width: 0;
}

/* ปุ่ม Export ข้างช่องค้นหา */
.pl-card__export {
  flex: none;
  min-height: 40px;
}

.pl-card__search.q-field--outlined .q-field__control {
  border-radius: 10px;
}

.pl-card__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--pl-heading);
}

.pl-card__title-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--pl-accent-faint);
  color: var(--pl-accent);
}

.pl-card__count {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--pl-accent-faint);
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--pl-accent);
}

.pl-fy__value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  white-space: nowrap;
}

.pl-fy__badge {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--pl-accent-faint);
  color: var(--pl-accent);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.5;
}

.pl-dot-avatar {
  min-width: 24px !important;
}

.pl-dot {
  display: inline-block;
  flex: 0 0 auto;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #cbd5e1;
}

/* สีตามผลตรวจ — ชื่อและสีเดียวกับ lo-dot ของหน้าผลแล็บ */
.pl-dot--positive {
  background: var(--pl-danger);
}

.pl-dot--negative {
  background: var(--pl-success);
}

.pl-dot--other {
  background: #d97706;
}

.pl-dot--all {
  background: var(--pl-accent);
}

/* ----- Table ----- */
.pl-table.q-table__card {
  border: 1px solid var(--pl-divider);
  border-radius: 12px;
  overflow: hidden;
}

.pl-table thead tr {
  background: var(--pl-surface-alt);
}

/* ช่องห่างแนวนอนแคบกว่าค่าเริ่มต้นของ Quasar (16px) ให้ตารางพอดีข้างเมนู */
.pl-table thead th,
.pl-table tbody td {
  padding-right: 10px;
  padding-left: 10px;
}

.pl-table thead th:first-child,
.pl-table tbody td:first-child {
  padding-left: 14px;
}

.pl-table thead th {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--pl-text-subtle);
  white-space: nowrap;
  border-bottom: 1px solid var(--pl-border);
}

.pl-table tbody td {
  height: 64px;
  padding-top: 10px;
  padding-bottom: 10px;
  font-size: 0.84rem;
  color: var(--pl-text-body);
  border-color: var(--pl-divider);
  vertical-align: middle;
}

.pl-table tbody tr:nth-child(even) {
  background: #fcfdfd;
}

.pl-table .q-table__bottom {
  border-top: 1px solid var(--pl-divider);
  font-size: 0.78rem;
  color: var(--pl-text-subtle);
}

.pl-table.q-table--grid {
  border: 0;
  box-shadow: none;
}

/* การ์ด: กริดปรับจำนวนคอลัมน์ตามความกว้าง (มือถือ 1 / แท็บเล็ต 2) */
.pl-table.q-table--grid .q-table__grid-content {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: 12px;
}

.pl-table.q-table--grid .q-table__bottom {
  border-top: 0;
  padding: 8px 0 0;
}

.pl-mcard-cell {
  min-width: 0;
}

.pl-row {
  cursor: pointer;
  transition: background 0.12s;
}

.pl-row td:first-child {
  box-shadow: inset 3px 0 0 transparent;
  transition: box-shadow 0.12s;
}

.pl-row:hover,
.pl-table tbody tr.pl-row:nth-child(even):hover {
  background: var(--pl-accent-faint);
}

.pl-row:hover td:first-child {
  box-shadow: inset 3px 0 0 var(--pl-accent);
}

.pl-row:focus-visible {
  outline: 2px solid var(--pl-accent);
  outline-offset: -2px;
}

.pl-row__chevron {
  margin-left: 2px;
  color: #cbd5e1;
  vertical-align: middle;
  transition:
    color 0.12s,
    transform 0.12s;
}

.pl-row:hover .pl-row__chevron {
  color: var(--pl-accent);
  transform: translateX(2px);
}

.pl-td-no {
  width: 44px;
  color: var(--pl-text-faint);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.pl-td-actions {
  width: 72px;
  white-space: nowrap;
}

/* ผู้ป่วย + อวาตาร์ */
.pl-person {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.pl-avatar {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--pl-neutral-bg);
  color: var(--pl-text-subtle);
  font-size: 0.95rem;
  font-weight: 700;
}

.pl-avatar--1 {
  background: #e0f2fe;
  color: #0369a1;
}

.pl-avatar--2 {
  background: #fce7f3;
  color: #be185d;
}

.pl-avatar--lg {
  width: 46px;
  height: 46px;
  font-size: 1.15rem;
}

/* ----- Loading / Empty ----- */
.pl-skeletons {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  padding: 18px 8px;
}

.pl-skeleton-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.pl-skeleton-row__lines {
  flex: 1 1 auto;
}

.pl-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 48px 16px;
  text-align: center;
}

.pl-empty__icon {
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--pl-accent-faint);
  color: var(--pl-accent);
}

.pl-empty__title {
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--pl-text-strong);
}

.pl-empty__hint {
  font-size: 0.78rem;
  color: var(--pl-text-muted);
}

/* ----- การ์ด (หน้าแคบ) ----- */
.pl-mcard {
  --stripe: var(--pl-accent);

  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  padding: 14px;
  background: var(--pl-surface);
  border: 1px solid var(--pl-border);
  border-radius: var(--pl-radius);
  box-shadow: var(--pl-shadow-sm);
  cursor: pointer;
  transition:
    transform 0.15s,
    box-shadow 0.15s;
}

.pl-mcard::before {
  position: absolute;
  inset: 14px auto 14px 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--stripe);
  content: "";
}

.pl-mcard:active {
  transform: scale(0.995);
  box-shadow: var(--pl-shadow-md);
}

@media (hover: hover) {
  .pl-mcard:hover {
    border-color: var(--pl-accent-border);
    box-shadow: var(--pl-shadow-md);
  }
}

.pl-mcard:focus-visible {
  outline: 2px solid var(--pl-accent);
  outline-offset: 2px;
}

.pl-mcard__no {
  position: absolute;
  top: 12px;
  right: 14px;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--pl-text-faint);
}

.pl-mcard__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-right: 36px;
}

/* ดันส่วนท้ายลงล่างสุด ให้การ์ดในแถวเดียวกันปุ่มตรงกัน */
.pl-mcard__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 10px;
}

.pl-call-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  background: var(--pl-accent-faint);
  color: var(--pl-accent-strong);
  font-size: 0.76rem;
  font-weight: 700;
  text-decoration: none;
}

.pl-call-btn:hover {
  background: var(--pl-accent-soft);
}

.pl-detail-btn {
  font-size: 0.78rem;
  font-weight: 700;
}

/* ----- สิทธิการรักษา ----- */
/* q-table ตั้ง td เป็น nowrap — คอลัมน์สิทธิต้องตัดบรรทัดได้ */
.pl-table tbody td.pl-td-pttype {
  white-space: normal;
}

/* ชื่อสิทธิยาว (เช่น "ต่างจังหวัด - หลักประกันสุขภาพ [89](...)") → ขึ้นบรรทัดใหม่ได้ 2 บรรทัด แทนการตัดเป็น ... */
.pl-pttype {
  display: inline-flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  min-width: 220px;
  max-width: 340px;
}

.pl-pttype__code {
  flex: 0 0 auto;
  margin-top: 1px;
  padding: 2px 8px;
  border: 1px solid var(--pl-accent-border);
  border-radius: 7px;
  background: var(--pl-accent-faint);
  color: var(--pl-accent-strong);
  font-family: var(--pl-mono);
  font-size: 0.74rem;
  font-weight: 700;
  white-space: nowrap;
}

.pl-pttype__code--lg {
  padding: 4px 10px;
  font-size: 0.8rem;
}

.pl-pttype__name {
  display: -webkit-box;
  min-width: 0;
  overflow: hidden;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.45;
  color: var(--pl-text);
  white-space: normal;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.pl-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.66rem;
  font-weight: 700;
  line-height: 1.6;
}

.pl-tag--dead {
  background: #1f2937;
  color: #fff;
}

.pl-tag--today {
  gap: 3px;
  background: #dcfce7;
  color: #166534;
  white-space: nowrap;
}

/* การ์ด: กล่องสิทธิการรักษา */
.pl-mcard__right {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pl-accent-soft);
  border-radius: var(--pl-radius-sm);
  background: var(--pl-accent-faint);
}

.pl-mcard__right .pl-stack {
  flex: 1 1 auto;
}

.pl-mcard__right .pl-value {
  overflow-wrap: anywhere;
}

.pl-mcard__right-icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--pl-surface);
  color: var(--pl-accent);
}

/* การ์ด: ข้อมูลพื้นฐาน 2 คอลัมน์ */
.pl-mcard__meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
  margin: 12px 0 0;
}

.pl-mcard__meta dt {
  font-size: 0.68rem;
  color: var(--pl-text-muted);
}

.pl-mcard__meta dd {
  margin: 0;
  overflow: hidden;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--pl-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pl-mcard__meta dd.pl-text-danger {
  color: var(--pl-danger);
}

/* dialog: สิทธิการรักษา */
.pl-right-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--pl-accent-soft);
  border-radius: 14px;
  background: linear-gradient(
    120deg,
    var(--pl-accent-faint),
    var(--pl-surface) 80%
  );
}

.pl-right-box .pl-stack {
  flex: 1 1 auto;
}

.pl-right-box__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--pl-accent);
  color: #fff;
  box-shadow: 0 4px 12px rgba(15, 118, 110, 0.25);
}

.pl-right-box__name {
  font-size: 1rem;
  font-weight: 800;
  line-height: 1.4;
  color: var(--pl-heading);
  overflow-wrap: anywhere;
}

.pl-allergy-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-left: 3px solid var(--pl-danger);
  border-radius: var(--pl-radius-sm);
  background: var(--pl-danger-bg);
  color: var(--pl-danger);
  font-size: 0.84rem;
}

/* ===================== Primitives ===================== */
.pl-mono {
  font-family: var(--pl-mono);
  font-size: 0.8rem;
}

.pl-muted {
  color: var(--pl-text-faint);
}

.pl-num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.pl-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.pl-name {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-weight: 700;
  color: var(--pl-text);
}

.pl-sub {
  font-size: 0.74rem;
  color: var(--pl-text-muted);
}

.pl-label {
  font-size: 0.72rem;
  color: var(--pl-text-muted);
}

.pl-value {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--pl-text);
  word-break: break-word;
}

.pl-link {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--pl-accent);
  font-weight: 600;
  text-decoration: none;
}

.pl-link:hover {
  text-decoration: underline;
}

.pl-text-danger {
  color: var(--pl-danger);
}

.pl-sex {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.6;
}

.pl-sex--1 {
  background: var(--pl-info-bg);
  color: var(--pl-info);
}

.pl-sex--2 {
  background: #fce7f3;
  color: #be185d;
}

/* ===================== Dialog ===================== */
.q-dialog__inner--minimized > .pl-dialog {
  max-width: 780px;
}

.pl-dialog {
  display: flex;
  flex-direction: column;
  width: 100%;
  border-radius: 18px !important;
}

.pl-dialog__header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid var(--pl-divider);
  background: linear-gradient(
    120deg,
    var(--pl-accent-faint),
    var(--pl-surface) 70%
  );
}

.pl-dialog__heading {
  flex: 1 1 auto;
  min-width: 0;
}

.pl-dialog__title {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--pl-text);
}

.pl-dialog__sub {
  margin-top: 2px;
  font-size: 0.78rem;
  color: var(--pl-text-muted);
}

.pl-dialog__body {
  display: grid;
  flex: 1 1 auto;
  grid-auto-rows: max-content;
  gap: 14px;
  max-height: 72vh;
  padding: 18px 20px;
  overflow-y: auto;
}

.pl-dialog__actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  padding: 12px 16px;
  border-top: 1px solid var(--pl-divider);
  background: var(--pl-surface-alt);
}

/* ปุ่มที่มีทั้งไอคอนและข้อความ: ไม่ให้ไอคอนตกไปอยู่บนข้อความเมื่อพื้นที่แคบ */
.pl-dialog__actions .q-btn__content {
  flex-wrap: nowrap;
  white-space: nowrap;
}

.pl-section {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0 0;
  font-size: 0.84rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--pl-text);
}

.pl-section > .q-icon:first-child {
  color: var(--pl-accent);
}

.pl-section::after {
  flex: 1 1 auto;
  height: 1px;
  background: var(--pl-divider);
  content: "";
}

.pl-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 20px;
}

.pl-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  padding: 4px 0;
}

.pl-field--full {
  grid-column: 1 / -1;
}

/* ===================== Responsive =====================
   หน้าเพจ: @container pl-page (ความกว้างของหน้าเอง) — ตรงกับ BREAKPOINTS ใน <script>
   dialog : @media (ความกว้างจอ)
   ====================================================== */

/* < 900: hero ซ้อนกัน · การ์ดสรุป 2×2 · ค้นหาเต็มแถว */
@container pl-page (max-width: 899px) {
  .pl-container {
    gap: 14px;
    padding: 18px 16px 40px;
  }

  .pl-hero__top {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .pl-hero__kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .pl-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* 6 ใบ = 2×3 พอดี ไม่ต้องให้ใบไหนเต็มแถว */
  /* ค้นหายืดเต็มที่เหลือ แต่ไม่แคบกว่า 220px — ไม่พอให้ขึ้นบรรทัดใหม่ (ไม่บีบจนพิมพ์ไม่ได้) */
  .pl-card__search {
    flex: 1 1 220px;
    min-width: 220px;
  }

  /* ตัวกรอง: [ปีงบ][การรับยา][↻]
              [แพ้ยา..........] */
  .pl-hero-filter {
    grid-template-areas:
      "fy      drug    refresh"
      "allergy allergy allergy";
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  }
}

/* < 600: แบบมือถือ */
@container pl-page (max-width: 599px) {
  .pl-container {
    gap: 12px;
    padding: 12px 12px 32px;
  }

  .pl-hero {
    gap: 16px;
    padding: 18px 16px 16px;
    border-radius: 18px;
  }

  .pl-hero__eyebrow {
    font-size: 0.66rem;
  }

  .pl-hero__sub {
    font-size: 0.8rem;
  }

  /* ตัวกรอง: [ปีงบ.......][↻]
              [การรับยา.......]
              [แพ้ยา..........] */
  .pl-hero-filter {
    grid-template-areas:
      "fy      refresh"
      "drug    drug"
      "allergy allergy";
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px;
  }

  /* การ์ดสรุป 2×2 */
  .pl-stats {
    gap: 10px;
  }

  .pl-stat {
    padding: 14px;
  }

  .pl-stat__label {
    font-size: 0.8rem;
  }

  .pl-card {
    gap: 12px;
    padding: 14px 12px;
    border-radius: 14px;
  }

  /* หัวการ์ดมือถือ: [รายชื่อผู้ป่วย 310 ราย ....... Excel]
                    [ค้นหา............................] */
  .pl-card__header {
    gap: 10px;
  }

  .pl-card__title {
    flex: 1 1 auto;
    min-width: 0;
  }

  .pl-card__export {
    order: 2;
  }

  .pl-card__search {
    order: 3;
    flex: 1 1 100%;
    min-width: 0;
  }

  .pl-table .q-table__bottom {
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 12px;
    min-height: 0;
  }

  /* กัน iOS zoom ตอนโฟกัสช่องกรอก (16px) + ให้สระ/วรรณยุกต์ไทยบน-ล่างไม่ถูกตัด */
  .pl-card__search input,
  .pl-hero-filter input {
    font-size: 16px;
    line-height: 1.6;
    padding-top: 0;
    padding-bottom: 0;
  }

  .pl-card__search input::placeholder {
    font-size: 14px;
    text-overflow: ellipsis;
  }
}

/* หน้าแคบมาก (มือถือจอเล็ก หรือเมนูข้างเปิดค้าง) */
@container pl-page (max-width: 340px) {
  .pl-mcard__meta,
  .pl-stats,
  .pl-hero__kpis {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .pl-hero-filter__refresh,
  .pl-call-btn,
  .pl-detail-btn {
    min-width: 44px;
    min-height: 44px;
  }
}

/* dialog บนจอโทรศัพท์ (เต็มจอ) */
@media (max-width: 767px) {
  .pl-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .q-dialog__inner--maximized > .pl-dialog {
    border-radius: 0 !important;
  }

  .pl-dialog__header {
    padding: 14px 16px 12px;
  }

  .pl-dialog__body {
    max-height: none;
    padding: 16px;
  }

  .pl-dialog__actions {
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  }
}

@media (prefers-reduced-motion: reduce) {
  .pl-row,
  .pl-row td:first-child,
  .pl-row__chevron,
  .pl-stat,
  .pl-stat__meter span,
  .is-refreshing,
  .pl-mcard {
    transition: none;
  }

  .pl-mcard:active,
  .pl-stat--clickable:active {
    transform: none;
  }

  .pl-stat__cta,
  .pl-filterbar {
    transition: none;
    animation: none;
  }
}

/* =====================================================================
   ภาษาออกแบบเดียวกับ Dashboard: hero เขียวหยกเข้ม + ลาย lobule,
   หัวข้อ/ตัวเลข Anuphan, การ์ดสงบ (ไม่มีแสงเรือง / แถบสี / ยกตัวตอน hover)
   ===================================================================== */
.pl-hero {
  border-radius: 24px;
  background: linear-gradient(
    180deg,
    var(--pl-lobule) 0%,
    var(--pl-lobule-2) 100%
  );
  box-shadow: none;
}

.pl-hero::before {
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

.pl-hero::after {
  display: none;
}

.pl-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
  margin: 0 0 6px;
}

.pl-brand__mark {
  font-family: var(--pl-display);
  font-size: 1.0625rem;
  font-weight: 700;
  color: #fff;
}

.pl-brand__mark span {
  color: var(--pl-ochre-glow);
}

.pl-brand__tag {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.66);
}

.pl-kpi {
  border-color: rgba(255, 255, 255, 0.12);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.05);
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}

.pl-kpi__label {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.82);
}

.pl-kpi__value {
  font-family: var(--pl-display);
  font-weight: 700;
}

.pl-kpi__value small {
  font-family: var(--pl-font);
  font-weight: 600;
}

.pl-kpi__note {
  overflow: visible;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.66);
  white-space: normal;
}

.pl-kpi__note.is-gap {
  font-weight: 600;
  color: var(--pl-ochre-glow);
}

/* ----- การ์ดตัวเลข: สงบลง สีของกลุ่มอยู่ที่ไอคอนและตัวเลข ----- */
.pl-stat {
  border-radius: 14px;
  box-shadow: none;
  transition:
    border-color 0.2s,
    background 0.2s,
    opacity 0.2s;
}

.pl-stat::before,
.pl-stat::after {
  display: none;
}

@media (hover: hover) {
  .pl-stat:hover {
    transform: none;
    box-shadow: none;
  }
}

.pl-stat__value {
  font-family: var(--pl-display);
  font-weight: 700;
}

.pl-stat__icon {
  border-radius: 10px;
}

.pl-hero__title {
  font-family: var(--pl-display);
  font-size: clamp(1.4rem, 1.05rem + 1.4vw, 2.1rem);
  font-weight: 700;
  line-height: 1.35;
}

/* ตัดบรรทัดเป็นวลี ไม่ให้ตัดกลางคำ เช่น "ไวรัสตับ|อักเสบ" */
.pl-hero__title span {
  display: inline-block;
}

.pl-hero__sub {
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.76);
}

.pl-hero__range {
  padding: 0;
  border-radius: 0;
  background: none;
  color: #d3efe8;
  font-size: 0.875rem;
}

.pl-hero-filter {
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(0, 20, 17, 0.28);
}

.pl-hero-filter__refresh {
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: transparent;
}

.pl-hero-filter__refresh:hover {
  background: rgba(255, 255, 255, 0.12);
}

/* การ์ดที่เลือก: ขอบสี + พื้นอ่อน (ไม่ใช้เงา) */
.pl-stat--active {
  border-color: var(--tone);
  background: color-mix(in srgb, var(--tone-bg) 55%, var(--pl-surface));
  box-shadow: inset 0 0 0 1px var(--tone);
}

.pl-stat__label {
  font-size: 0.875rem;
}

.pl-stat__unit {
  font-size: 0.8125rem;
  font-weight: 500;
}

.pl-stat__unit b {
  color: var(--tone-strong);
}

.pl-stat__cta {
  font-size: 0.8125rem;
  color: var(--pl-text-muted);
}

.pl-filterbar {
  border-left-width: 1px;
  border-radius: 14px;
}

.pl-filterbar__label,
.pl-filterbar__count {
  font-size: 0.8125rem;
}

/* ----- การ์ดรายการ ----- */
.pl-card {
  border-radius: 18px;
  box-shadow: none;
}

.pl-card__title {
  font-family: var(--pl-display);
  font-size: 1.125rem;
  font-weight: 600;
}

.pl-card__title-icon {
  border-radius: 50%;
  background: var(--pl-accent-soft);
}

.pl-card__count {
  background: var(--pl-accent-soft);
  font-size: 0.8125rem;
  color: var(--pl-accent-strong);
}

/* ----- ตาราง ----- */
.pl-table.q-table__card {
  border-color: var(--pl-border);
  border-radius: 14px;
}

.pl-table thead tr {
  background: var(--pl-surface-alt);
}

.pl-table thead th {
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: normal;
  color: var(--pl-text-muted);
}

.pl-table tbody td {
  font-size: 0.875rem;
}

.pl-table tbody tr:nth-child(even) {
  background: transparent;
}

.pl-row:hover,
.pl-table tbody tr.pl-row:nth-child(even):hover {
  background: var(--pl-accent-faint);
}

.pl-row__chevron {
  color: var(--pl-text-faint);
}

.pl-td-no {
  color: var(--pl-text-muted);
}

.pl-name {
  font-size: 0.9375rem;
  font-weight: 600;
}

.pl-sub {
  font-size: 0.8125rem;
}

.pl-label {
  font-size: 0.8125rem;
}

.pl-mono {
  font-size: inherit;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

/* อวาตาร์: ตัวอักษรชื่อจริง สีตามเพศ (โทนอ่อนลง) */
.pl-avatar {
  font-family: var(--pl-display);
  font-weight: 600;
}

.pl-avatar--1 {
  background: #e3effa;
  color: #0b5f93;
}

.pl-avatar--2 {
  background: #f9e6ee;
  color: #a3245a;
}

.pl-sex--2 {
  background: #f9e6ee;
  color: #a3245a;
}

.pl-tag {
  font-size: 0.75rem;
}

.pl-tag--dead {
  background: var(--pl-text);
}

.pl-pttype__code {
  border-color: var(--pl-accent-border);
  font-family: var(--pl-display);
  font-size: 0.8125rem;
  font-weight: 600;
}

/* ----- การ์ดผู้ป่วย (หน้าแคบ) ----- */
.pl-mcard {
  border-radius: 16px;
  box-shadow: none;
}

.pl-mcard::before {
  display: none;
}

@media (hover: hover) {
  .pl-mcard:hover {
    border-color: var(--pl-accent-border);
    background: var(--pl-accent-faint);
    box-shadow: none;
  }
}

.pl-mcard__no {
  font-size: 0.75rem;
  color: var(--pl-text-muted);
}

.pl-mcard__right {
  border-color: var(--pl-divider);
  background: var(--pl-surface-alt);
}

.pl-mcard__meta dt {
  font-size: 0.75rem;
}

.pl-mcard__meta dd {
  font-size: 0.875rem;
}

.pl-call-btn {
  background: var(--pl-accent-soft);
  color: var(--pl-lobule);
  font-size: 0.8125rem;
}

.pl-detail-btn {
  font-size: 0.8125rem;
}

.pl-empty__icon {
  background: var(--pl-surface-alt);
  box-shadow: inset 0 0 0 1px var(--pl-border);
  color: var(--pl-text-faint);
}

/* ----- Dialog: หัวเป็นแถบเขียวหยกแบบเดียวกับ hero ----- */
.pl-dialog__header {
  position: relative;
  isolation: isolate;
  border-bottom: 0;
  background: var(--pl-lobule);
  color: #fff;
}

.pl-dialog__header::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='59' viewBox='0 0 24.25 42'%3E%3Cpath d='M12.12 0 24.25 7v14l-12.13 7L0 21V7zM12.12 28v14' fill='none' stroke='%23ffffff' stroke-opacity='.08' stroke-width='.8'/%3E%3C/svg%3E")
    0 0 / 34px 59px;
  -webkit-mask-image: linear-gradient(105deg, transparent 40%, #000 100%);
  mask-image: linear-gradient(105deg, transparent 40%, #000 100%);
  content: "";
}

.pl-dialog__title {
  font-family: var(--pl-display);
  font-size: 1.25rem;
  font-weight: 700;
  color: #fff;
}

.pl-dialog__sub {
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.72);
}

.pl-right-box {
  border-color: var(--pl-divider);
  background: var(--pl-surface-alt);
}

.pl-right-box__icon {
  background: var(--pl-lobule);
  box-shadow: none;
}

.pl-right-box__name {
  font-family: var(--pl-display);
  font-weight: 600;
  color: var(--pl-text);
}

.pl-section {
  font-family: var(--pl-display);
  font-size: 0.9375rem;
  font-weight: 600;
}

.pl-value {
  font-size: 0.9375rem;
}

.pl-allergy-box {
  border-left-width: 1px;
  border: 1px solid var(--pl-danger-border);
  font-size: 0.875rem;
}

/* กันพื้นหลังโปร่งของ Quasar dialog ทำให้หัวเขียวมีขอบขาว */
.pl-dialog {
  overflow: hidden;
}

/* มือถือ (หน้า < 600): ตัวอักษรเล็กไม่ต่ำกว่า 13px */
@container pl-page (max-width: 599px) {
  .pl-hero__title {
    font-size: 1.45rem;
  }

  .pl-stat__label {
    font-size: 0.875rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pl-stat {
    transition: none;
  }
}
</style>

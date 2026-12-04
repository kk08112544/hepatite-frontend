<template>
  <q-page class="pt-detail">
    <!-- วัดความกว้างจริงของหน้า (เมนูข้างอาจกินพื้นที่ไปแล้ว) -->
    <q-resize-observer :debounce="50" @resize="onPageResize" />

    <div class="pt-shell">
      <!-- ===================== Back ===================== -->
      <div class="pt-topbar">
        <q-btn
          flat
          dense
          no-caps
          icon="arrow_back"
          :label="isCompact ? 'กลับ' : 'กลับไปหน้ารายชื่อผู้ป่วย'"
          class="pt-back"
          @click="goBack"
        />
        <q-btn
          v-if="patient"
          flat
          dense
          round
          icon="refresh"
          color="grey-7"
          aria-label="โหลดใหม่"
          :loading="loading"
          @click="fetchPatient"
        >
          <q-tooltip>โหลดใหม่</q-tooltip>
        </q-btn>
      </div>

      <!-- ===================== Loading (ครั้งแรก) ===================== -->
      <div
        v-if="loading && !patient"
        class="pt-skeleton"
        aria-busy="true"
        aria-label="กำลังโหลดข้อมูลผู้ป่วย"
      >
        <div class="pt-panel pt-skeleton__profile">
          <q-skeleton type="QAvatar" size="56px" />
          <div class="pt-skeleton__lines">
            <q-skeleton type="text" width="40%" height="28px" />
            <q-skeleton type="text" width="60%" />
          </div>
        </div>
        <div class="pt-overview">
          <q-skeleton
            v-for="i in 4"
            :key="i"
            height="96px"
            class="pt-skeleton__card"
          />
        </div>
        <div class="pt-columns">
          <q-skeleton height="260px" class="pt-skeleton__card" />
          <q-skeleton height="260px" class="pt-skeleton__card" />
        </div>
      </div>

      <!-- ===================== ไม่พบ / ผิดพลาด ===================== -->
      <div v-else-if="!patient" class="pt-panel pt-state" role="alert">
        <span class="pt-state__icon" aria-hidden="true">
          <q-icon :name="errorState.icon" size="30px" />
        </span>
        <div class="pt-state__title">{{ errorState.title }}</div>
        <div class="pt-state__hint">{{ errorState.hint }}</div>
        <div class="pt-state__actions">
          <q-btn
            flat
            no-caps
            icon="arrow_back"
            label="กลับไปหน้ารายชื่อ"
            @click="goBack"
          />
          <q-btn
            unelevated
            no-caps
            icon="refresh"
            label="ลองใหม่"
            class="pt-btn-primary"
            @click="fetchPatient"
          />
        </div>
      </div>

      <template v-else>
        <!-- ===================== Hero: ผู้ป่วย (แบบเดียวกับ Dashboard / รายชื่อผู้ป่วย) ===================== -->
        <header class="pt-hero">
          <div class="pt-hero__top">
            <div class="pt-hero__who">
              <span
                class="pt-hero__avatar"
                :class="`pt-hero__avatar--${patient.sex ?? 'x'}`"
                aria-hidden="true"
              >
                {{ initial }}
              </span>
              <div class="pt-hero__text">
                <p class="pt-brand">
                  <span class="pt-brand__mark"
                    >HepCare<span aria-hidden="true">+</span></span
                  >
                  <span class="pt-brand__tag">ข้อมูลผู้ป่วยรายบุคคล</span>
                </p>
                <h1 class="pt-hero__name">
                  {{ patient.name }}
                  <span v-if="patient.dead" class="pt-tag pt-tag--death"
                    >เสียชีวิต</span
                  >
                </h1>
                <div class="pt-hero__meta">
                  <span class="pt-hero__chip pt-mono">HN {{ patient.hn }}</span>
                  <span v-if="patient.age !== null" class="pt-hero__chip"
                    >{{ patient.age }} ปี</span
                  >
                  <span v-if="patient.sex" class="pt-hero__chip">{{
                    sexText(patient.sex)
                  }}</span>
                  <span
                    v-if="patient.drugAllergy"
                    class="pt-hero__chip pt-hero__chip--alert"
                  >
                    <q-icon name="medication" size="13px" /> แพ้ยา
                  </span>
                  <!-- สมาชิกคลินิก 038 -->
                  <span v-if="patient.clinicRegdate" class="pt-hero__chip">
                    <q-icon name="how_to_reg" size="13px" /> คลินิก
                    {{ CLINIC_CODE }} ตั้งแต่
                    {{ formatDate(patient.clinicRegdate) }}
                  </span>
                  <span
                    v-else-if="!patient.isClinicMember"
                    class="pt-hero__chip pt-hero__chip--muted"
                  >
                    <q-icon name="person_off" size="13px" />
                    ไม่ได้เป็นสมาชิกคลินิก {{ CLINIC_CODE }}
                  </span>
                </div>
              </div>
            </div>

            <!-- ตัวชี้วัดของผู้ป่วยรายนี้ -->
            <div class="pt-hero__kpis">
              <div v-for="k in heroKpis" :key="k.key" class="pt-kpi">
                <span class="pt-kpi__label">{{ k.label }}</span>
                <span class="pt-kpi__value">
                  <template v-if="k.value === null">—</template>
                  <template v-else
                    >{{ k.value }}<small>{{ k.unit }}</small></template
                  >
                </span>
                <span class="pt-kpi__note">{{ k.note }}</span>
              </div>
            </div>
          </div>

          <!-- แผงโปร่ง: สิทธิการรักษา + โทร -->
          <div class="pt-hero__panel">
            <div class="pt-hero__right">
              <span class="pt-hero__right-icon" aria-hidden="true"
                ><q-icon name="verified_user" size="20px"
              /></span>
              <span class="pt-stack">
                <span class="pt-hero__right-label"
                  >สิทธิการรักษา<template v-if="patient.pttype">
                    · รหัส {{ patient.pttype }}</template
                  ></span
                >
                <span class="pt-hero__right-name">{{
                  patient.pttypeName ?? "ไม่มีข้อมูลสิทธิ"
                }}</span>
              </span>
            </div>
            <a
              v-if="patient.phone"
              :href="`tel:${patient.phone}`"
              class="pt-call"
            >
              <q-icon name="call" size="16px" />
              {{ formatPhone(patient.phone) }}
            </a>
          </div>
        </header>

        <!-- ===================== วันลงทะเบียนคลินิก (แสดงข้อมูลทั้งหมด รวมก่อนวันลงทะเบียน) ===================== -->
        <div v-if="patient.clinicRegdate" class="pt-scope" role="note">
          <span class="pt-scope__icon" aria-hidden="true"
            ><q-icon name="event_available" size="20px"
          /></span>
          <div class="pt-stack">
            <span class="pt-scope__title">
              ลงทะเบียนคลินิก {{ CLINIC_CODE }} เมื่อ
              {{ formatDate(patient.clinicRegdate) }}
              <span class="pt-scope__since">{{
                memberForText(patient.clinicRegdate)
              }}</span>
            </span>
            <span class="pt-scope__text">
              ผลแล็บ นัดหมาย ยารักษาไวรัสตับอักเสบ และการมารับบริการ แสดงทั้งหมด
              รวมก่อนวันลงทะเบียนคลินิก
            </span>
          </div>
        </div>

        <!-- ===================== สรุปผลคัดกรอง + FIB-4/APRI + นัดถัดไป ===================== -->
        <div v-if="hasPositive" class="pt-alert" role="status">
          <q-icon name="warning" size="22px" />
          <div>
            <strong>ผลคัดกรองเป็นบวก</strong>
            <span> — ต้องติดตาม / ส่งต่อพบแพทย์</span>
          </div>
        </div>

        <div class="pt-overview">
          <div
            v-for="c in overviewCards"
            :key="c.key"
            class="pt-stat"
            :class="[`pt-stat--${c.tone}`, `pt-stat--k-${c.key}`]"
          >
            <div class="pt-stat__head">
              <span class="pt-stat__label">{{ c.label }}</span>
              <span class="pt-stat__icon" aria-hidden="true"
                ><q-icon :name="c.icon" size="20px"
              /></span>
            </div>
            <span
              class="pt-stat__value"
              :class="{ 'pt-stat__value--long': c.value.length > 12 }"
            >
              {{ c.value }}<small v-if="c.small">{{ c.small }}</small>
            </span>
            <span
              class="pt-stat__unit"
              :class="{ 'pt-ellipsis': c.ellipsis }"
              >{{ c.note }}</span
            >
          </div>
        </div>

        <!-- เมนูลัดไปแต่ละส่วน (หน้าแคบ: คอลัมน์เดียว เนื้อหายาว) -->
        <nav class="pt-jump" aria-label="ไปยังส่วน">
          <button
            v-for="s in SECTIONS"
            :key="s.id"
            type="button"
            class="pt-jump__chip"
            @click="jumpTo(s.id)"
          >
            <q-icon :name="s.icon" size="15px" /> {{ s.label }}
            <span v-if="sectionCount(s.id) !== null" class="pt-jump__count">{{
              sectionCount(s.id)
            }}</span>
          </button>
        </nav>

        <div class="pt-columns">
          <!-- ===================== ซ้าย ===================== -->
          <div class="pt-column">
            <!-- ข้อมูลผู้ป่วย -->
            <section
              id="pt-sec-info"
              class="pt-panel"
              aria-labelledby="pt-h-info"
            >
              <h2 id="pt-h-info" class="pt-panel__title">
                <q-icon name="person" size="18px" /> ข้อมูลผู้ป่วย
              </h2>
              <div class="pt-grid">
                <div class="pt-field">
                  <span class="pt-label">เลขบัตรประชาชน</span>
                  <span class="pt-value pt-mono">{{
                    maskCid(patient.cid)
                  }}</span>
                </div>
                <div class="pt-field">
                  <span class="pt-label">วันเกิด</span>
                  <span class="pt-value">{{
                    formatDate(patient.birthday)
                  }}</span>
                </div>
                <div class="pt-field">
                  <span class="pt-label">เบอร์โทรศัพท์</span>
                  <span class="pt-value">
                    <a
                      v-if="patient.phone"
                      :href="`tel:${patient.phone}`"
                      class="pt-link pt-num"
                    >
                      {{ formatPhone(patient.phone) }}
                    </a>
                    <span v-else class="pt-muted">ไม่มีข้อมูล</span>
                  </span>
                </div>
                <div class="pt-field">
                  <span class="pt-label">รหัสสิทธิ</span>
                  <span class="pt-value pt-mono">{{
                    patient.pttype ?? "—"
                  }}</span>
                </div>
                <div class="pt-field">
                  <span class="pt-label">ลงทะเบียนครั้งแรก</span>
                  <span class="pt-value">{{
                    formatDate(patient.firstday)
                  }}</span>
                </div>
                <div class="pt-field">
                  <span class="pt-label">มารับบริการล่าสุด</span>
                  <span class="pt-value">{{
                    formatDate(patient.lastVisit)
                  }}</span>
                </div>
                <div class="pt-field">
                  <span class="pt-label"
                    >ลงทะเบียนคลินิก {{ CLINIC_CODE }}</span
                  >
                  <span class="pt-value">
                    <template v-if="patient.clinicRegdate">
                      {{ formatDate(patient.clinicRegdate) }}
                      <span class="pt-muted"
                        >({{ memberForText(patient.clinicRegdate) }})</span
                      >
                    </template>
                    <span v-else class="pt-muted">{{
                      patient.isClinicMember
                        ? "ไม่ระบุวันที่"
                        : "ไม่ได้เป็นสมาชิก"
                    }}</span>
                  </span>
                </div>
                <div class="pt-field">
                  <span class="pt-label">มาคลินิกล่าสุด</span>
                  <span class="pt-value">{{
                    formatDate(patient.clinicLastVisit)
                  }}</span>
                </div>
                <div class="pt-field pt-field--full">
                  <span class="pt-label">แพ้ยา</span>
                  <span v-if="patient.drugAllergy" class="pt-allergy">
                    <q-icon name="medication" size="16px" />
                    {{ patient.drugAllergy }}
                  </span>
                  <span v-else class="pt-value">ไม่มีประวัติ</span>
                </div>
              </div>
            </section>

            <!-- ผลตรวจคัดกรอง -->
            <section
              id="pt-sec-lab"
              class="pt-panel"
              aria-labelledby="pt-h-lab"
            >
              <h2 id="pt-h-lab" class="pt-panel__title">
                <q-icon name="biotech" size="18px" /> ผลตรวจคัดกรอง
                <span class="pt-panel__count"
                  >{{ sectionCount("lab") }} ใบสั่ง</span
                >
              </h2>
              <div v-if="patient.labHeads.length" class="pt-labs">
                <article
                  v-for="h in patient.labHeads"
                  :key="h.lab_order_number"
                  class="pt-lab"
                  :class="{ 'pt-lab--prior': h.priorPositive }"
                >
                  <div class="pt-lab__meta">
                    <span class="pt-value">{{ formatDate(h.order_date) }}</span>
                    <span class="pt-label pt-mono"
                      >ใบสั่ง {{ h.lab_order_number }}</span
                    >
                    <span v-if="h.vn" class="pt-label pt-mono"
                      >VN {{ h.vn }}</span
                    >
                    <span
                      v-if="h.priorPositive"
                      class="pt-badge pt-badge--prior"
                    >
                      <q-icon name="history" size="12px" /> ผลบวกล่าสุดก่อนปีงบ
                      2567
                    </span>
                  </div>
                  <div v-if="h.priorPositive" class="pt-lab__prior-note">
                    ผลคัดกรองแรกของปีงบ 2567 เป็นลบ และมีการตรวจ ALT / AST / PLT
                    จึงแสดงผลบวกล่าสุดก่อนหน้า (ที่ยังไม่มีการตรวจ ALT / AST /
                    PLT ตามมา) ไว้อ้างอิง
                  </div>
                  <ul class="pt-lab__items">
                    <li
                      v-for="o in h.lab_orders"
                      :key="`${h.lab_order_number}-${o.lab_items_code}`"
                      class="pt-lab__item"
                    >
                      <span class="pt-value">{{ labName(o) }}</span>
                      <span
                        class="pt-chip"
                        :class="`pt-chip--${TONE[resultKind(o.lab_order_result)]}`"
                      >
                        <q-icon
                          v-if="RESULT_ICON[resultKind(o.lab_order_result)]"
                          :name="RESULT_ICON[resultKind(o.lab_order_result)]"
                          size="14px"
                        />
                        {{ o.lab_order_result?.trim() || PENDING }}
                      </span>
                    </li>
                  </ul>
                  <div v-if="h.report_date" class="pt-lab__report">
                    <q-icon name="task_alt" size="14px" />
                    รายงานผล {{ formatDate(h.report_date) }}
                    {{ formatTime(h.report_time) }}
                    <span v-if="h.reporter_name"> · {{ h.reporter_name }}</span>
                  </div>
                </article>
              </div>
              <div v-else class="pt-notice">
                <q-icon name="info" size="16px" /> ไม่มีผลตรวจ{{ sinceNote }}
              </div>
            </section>

            <!-- FIB-4 / APRI (db2.labResult) — แยกจากผลตรวจ 1 รายการต่อ VN -->
            <section
              id="pt-sec-score"
              class="pt-panel"
              aria-labelledby="pt-h-score"
            >
              <h2 id="pt-h-score" class="pt-panel__title">
                <q-icon name="monitor_heart" size="18px" /> FIB-4 / APRI
                <span class="pt-panel__count"
                  >{{ patient.scoreVisits.length }} ครั้ง</span
                >
              </h2>
              <div v-if="patient.scoreVisits.length" class="pt-labs">
                <article
                  v-for="s in patient.scoreVisits"
                  :key="s.vn"
                  class="pt-lab pt-lab--score"
                  :class="`pt-lab--${s.score.tone}`"
                >
                  <div class="pt-lab__meta">
                    <span class="pt-value">{{ formatDate(s.date) }}</span>
                    <span class="pt-label pt-mono">VN {{ s.vn }}</span>
                    <span
                      class="pt-badge pt-score-level"
                      :class="`pt-score-level--${s.score.tone}`"
                    >
                      {{ s.score.levelText }}
                    </span>
                  </div>
                  <div class="pt-scores pt-scores--plain">
                    <span
                      v-for="c in s.score.cells"
                      :key="c.key"
                      class="pt-score"
                      :class="`pt-score--${c.tone}`"
                    >
                      {{ c.label }} <b>{{ c.text }}</b>
                      <span class="pt-score__level">{{ c.levelText }}</span>
                    </span>
                  </div>
                  <div class="pt-tags">
                    <span
                      v-for="x in s.inputs"
                      :key="x"
                      class="pt-vital pt-vital--lab"
                      >{{ x }}</span
                    >
                  </div>
                </article>
              </div>
              <div v-else class="pt-notice">
                <q-icon name="info" size="16px" /> ยังไม่มีการบันทึก FIB-4 /
                APRI
              </div>
            </section>

            <!-- ผู้ติดต่อ -->
            <section
              id="pt-sec-contact"
              class="pt-panel"
              aria-labelledby="pt-h-contact"
            >
              <h2 id="pt-h-contact" class="pt-panel__title">
                <q-icon name="contact_emergency" size="18px" />
                ผู้ติดต่อกรณีฉุกเฉิน
              </h2>
              <div class="pt-grid">
                <div class="pt-field">
                  <span class="pt-label">ชื่อ</span>
                  <span class="pt-value">{{
                    patient.contact.name ?? "—"
                  }}</span>
                </div>
                <div class="pt-field">
                  <span class="pt-label">ความสัมพันธ์</span>
                  <span class="pt-value">{{
                    patient.contact.relation ?? "—"
                  }}</span>
                </div>
                <div class="pt-field">
                  <span class="pt-label">เบอร์โทรศัพท์</span>
                  <span class="pt-value">
                    <a
                      v-if="patient.contact.tel"
                      :href="`tel:${patient.contact.tel}`"
                      class="pt-link pt-num"
                    >
                      {{ formatPhone(patient.contact.tel) }}
                    </a>
                    <span v-else class="pt-muted">—</span>
                  </span>
                </div>
                <div class="pt-field pt-field--full">
                  <span class="pt-label">ที่อยู่</span>
                  <span class="pt-value">{{
                    patient.contact.address ?? "—"
                  }}</span>
                </div>
              </div>
            </section>
          </div>

          <!-- ===================== ขวา ===================== -->
          <div class="pt-column">
            <!-- นัดหมาย -->
            <section
              id="pt-sec-oapp"
              class="pt-panel"
              aria-labelledby="pt-h-oapp"
            >
              <h2 id="pt-h-oapp" class="pt-panel__title">
                <q-icon name="event_available" size="18px" /> นัดหมาย
                <span class="pt-panel__count"
                  >{{ patient.oapps.length }} รายการ</span
                >
              </h2>
              <ol v-if="patient.oapps.length" class="pt-timeline">
                <li
                  v-for="a in patient.oapps"
                  :key="a.oapp_id"
                  class="pt-timeline__item"
                  :class="`pt-timeline__item--${oappStatus(a).tone}`"
                >
                  <div class="pt-timeline__head">
                    <span class="pt-value">
                      {{ formatDate(a.nextdate) }}
                      <span class="pt-label pt-mono">{{
                        formatTime(a.nexttime)
                      }}</span>
                    </span>
                    <span
                      class="pt-badge"
                      :class="`pt-badge--${oappStatus(a).tone}`"
                      >{{ oappStatus(a).text }}</span
                    >
                  </div>
                  <div class="pt-timeline__text">
                    {{ a.app_cause?.trim() || "—"
                    }}<span v-if="a.note" class="pt-muted">
                      · {{ a.note }}</span
                    >
                  </div>
                  <div
                    v-if="a.appointment?.comment"
                    class="pt-label pt-oapp-comment"
                  >
                    <q-icon name="sticky_note_2" size="13px" />
                    {{ a.appointment.comment }}
                  </div>
                  <div v-if="a.lab_list_text" class="pt-label">
                    <q-icon name="science" size="13px" /> แล็บ:
                    {{ a.lab_list_text }}
                  </div>
                  <div class="pt-label">
                    ออกนัดเมื่อ {{ formatDate(a.vstdate)
                    }}<span v-if="a.app_user"> · {{ a.app_user }}</span>
                  </div>
                </li>
              </ol>
              <div v-else class="pt-notice">
                <q-icon name="info" size="16px" /> ไม่มีนัดหมาย{{ sinceNote }}
              </div>
            </section>

            <!-- ยารักษาไวรัสตับอักเสบ (opitemrece icode 1670002) แยกตาม VN -->
            <section
              id="pt-sec-drug"
              class="pt-panel"
              aria-labelledby="pt-h-drug"
            >
              <h2 id="pt-h-drug" class="pt-panel__title">
                <q-icon name="medication" size="18px" /> ยารักษาไวรัสตับอักเสบ
                <span class="pt-panel__count"
                  >{{ patient.drugVisits.length }} ครั้ง</span
                >
              </h2>
              <div v-if="patient.drugVisits.length" class="pt-rx">
                <q-expansion-item
                  v-for="(v, i) in patient.drugVisits"
                  :key="v.vn"
                  :default-opened="i === 0"
                  dense
                  header-class="pt-rx__header"
                  class="pt-rx__visit"
                >
                  <template #header>
                    <q-item-section>
                      <div class="pt-rx__head">
                        <span class="pt-value">{{ formatDate(v.date) }}</span>
                        <span class="pt-label pt-mono">VN {{ v.vn }}</span>
                        <span class="pt-rx__counts">
                          <span class="pt-rx__kind pt-rx__kind--drug">{{
                            v.qtyText
                          }}</span>
                        </span>
                      </div>
                    </q-item-section>
                  </template>
                  <ul class="pt-rx__items">
                    <li
                      v-for="it in v.items"
                      :key="it.key"
                      class="pt-rx__item pt-rx__item--drug"
                    >
                      <div class="pt-stack">
                        <span class="pt-value">{{ it.name }}</span>
                        <span v-if="it.detail" class="pt-label">{{
                          it.detail
                        }}</span>
                      </div>
                      <span class="pt-rx__qty pt-num">{{ it.qtyText }}</span>
                    </li>
                  </ul>
                </q-expansion-item>
              </div>
              <div v-else class="pt-notice">
                <q-icon name="info" size="16px" /> ไม่ได้รับยาไวรัสตับอักเสบ{{
                  sinceNote
                }}
              </div>
            </section>

            <!-- การมารับบริการ -->
            <section
              id="pt-sec-visit"
              class="pt-panel"
              aria-labelledby="pt-h-visit"
            >
              <h2 id="pt-h-visit" class="pt-panel__title">
                <q-icon name="local_hospital" size="18px" /> การมารับบริการ
                <span class="pt-panel__count"
                  >{{ patient.visits.length }} ครั้ง</span
                >
              </h2>
              <ol v-if="patient.visits.length" class="pt-timeline">
                <li
                  v-for="v in patient.visits"
                  :key="v.vn"
                  class="pt-timeline__item"
                >
                  <div class="pt-timeline__head">
                    <span class="pt-value">{{ formatDate(v.vstdate) }}</span>
                    <span class="pt-label pt-mono"
                      >{{ formatTime(v.vsttime) }} · VN {{ v.vn }}</span
                    >
                  </div>
                  <div class="pt-timeline__text">{{ v.cc?.trim() || "—" }}</div>
                  <div
                    v-if="vitalsOf(v).length || labsOf(v).length"
                    class="pt-tags"
                  >
                    <span v-for="x in vitalsOf(v)" :key="x" class="pt-vital">{{
                      x
                    }}</span>
                    <span
                      v-for="x in labsOf(v)"
                      :key="x"
                      class="pt-vital pt-vital--lab"
                      >{{ x }}</span
                    >
                  </div>
                  <q-expansion-item
                    v-if="v.hpi || v.pmh"
                    dense
                    dense-toggle
                    switch-toggle-side
                    label="ประวัติการเจ็บป่วย"
                    header-class="pt-exp__header"
                    class="pt-exp"
                  >
                    <div v-if="v.hpi" class="pt-note">
                      <span class="pt-label">HPI</span>
                      <div>{{ v.hpi }}</div>
                    </div>
                    <div v-if="v.pmh" class="pt-note">
                      <span class="pt-label">PMH</span>
                      <div>{{ v.pmh }}</div>
                    </div>
                  </q-expansion-item>
                </li>
              </ol>
              <div v-else class="pt-notice">
                <q-icon name="info" size="16px" />
                {{
                  patient.drugVisits.length
                    ? `ไม่มีข้อมูล${sinceNote}`
                    : "แสดงเฉพาะผู้ป่วยที่ได้รับยาไวรัสตับอักเสบ"
                }}
              </div>
            </section>
          </div>
        </div>
      </template>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useQuasar } from "quasar";
import { isAxiosError, isCancel } from "axios";
import { api } from "../boot/axios";

const $q = useQuasar();
const route = useRoute();
const router = useRouter();

/**
 * วัดจากความกว้างของหน้าเอง ไม่ใช่ความกว้างจอ (เมนูข้างอาจกินพื้นที่ไปแล้ว)
 * ต้องตรงกับ @container ใน <style>
 */
const COMPACT_WIDTH = 600;
const pageWidth = ref($q.screen.width);
function onPageResize(size: { width: number }): void {
  if (size.width > 0) pageWidth.value = size.width;
}
const isCompact = computed(() => pageWidth.value < COMPACT_WIDTH);

/* =====================================================================
 * ค่าคงที่
 * ===================================================================== */

/** รหัสแล็บคัดกรองใน HOSxP (สรุปผลล่าสุดด้านบน) */
const SCREENING_LABS = [
  { code: 228, label: "HBsAg" },
  { code: 230, label: "Anti-HCV" },
  { code: 897, label: "HCV viral load" }
] as const;

const PENDING = "รอผล";

/** คลินิกที่ใช้ในระบบ — ตรงกับ CLINIC_CODE ของ backend */
const CLINIC_CODE = "022";

/** icode ยารักษาไวรัสตับอักเสบ — ตรงกับ HEP_DRUG_ICODE ของ backend (appointment / patient) */
const HEP_DRUG_ICODE = "1670002";

/** trim กันช่องว่างท้าย icode ของ HOSxP */
const isHepDrug = (o: { icode: string | null }): boolean =>
  o.icode?.trim() === HEP_DRUG_ICODE;

/** ส่วนต่าง ๆ ของหน้า (ใช้กับเมนูลัด) */
const SECTIONS = [
  { id: "info", label: "ข้อมูล", icon: "person" },
  { id: "lab", label: "ผลตรวจ", icon: "biotech" },
  { id: "score", label: "FIB-4 / APRI", icon: "monitor_heart" },
  { id: "oapp", label: "นัดหมาย", icon: "event_available" },
  { id: "drug", label: "ยาไวรัสตับอักเสบ", icon: "medication" },
  { id: "visit", label: "มารับบริการ", icon: "local_hospital" },
  { id: "contact", label: "ผู้ติดต่อ", icon: "contact_emergency" }
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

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
const MS_PER_DAY = 86_400_000;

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
  return p ? `${p.d} ${TH_MONTHS[p.m - 1]} ${p.y + 543}` : "—";
}

/** รองรับทั้ง "08:30:00" และ "1970-01-01T08:30:00.000Z" → "08:30 น." */
function formatTime(value: string | null | undefined): string {
  if (!value) return "";
  const hhmm = value.includes("T") ? value.slice(11, 16) : value.slice(0, 5);
  return /^\d{2}:\d{2}$/.test(hhmm) ? `${hhmm} น.` : "";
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

/** ระยะเวลาที่เป็นสมาชิกคลินิก: "เป็นสมาชิก 1 ปี 3 เดือน" / "เป็นสมาชิก 12 วัน" / "ลงทะเบียนวันนี้" */
function memberForText(regdate: string | null | undefined): string {
  const r = partsOf(regdate);
  const t = partsOf(todayYmd());
  if (!r || !t) return "";
  const days = Math.round(
    (Date.UTC(t.y, t.m - 1, t.d) - Date.UTC(r.y, r.m - 1, r.d)) / MS_PER_DAY
  );
  if (days < 0) return "";
  if (days === 0) return "ลงทะเบียนวันนี้";
  let months = (t.y - r.y) * 12 + (t.m - r.m);
  if (t.d < r.d) months--;
  if (months < 1) return `เป็นสมาชิก ${days} วัน`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return `เป็นสมาชิก ${[y ? `${y} ปี` : "", m ? `${m} เดือน` : ""].filter(Boolean).join(" ")}`;
}

/** "วันนี้" / "พรุ่งนี้" / "อีก N วัน" */
function daysUntilText(value: string | null | undefined): string {
  const target = partsOf(value);
  const today = partsOf(todayYmd());
  if (!target || !today) return "";
  const diff = Math.round(
    (Date.UTC(target.y, target.m - 1, target.d) -
      Date.UTC(today.y, today.m - 1, today.d)) /
      MS_PER_DAY
  );
  if (diff === 0) return "วันนี้";
  if (diff === 1) return "พรุ่งนี้";
  return `อีก ${diff} วัน`;
}

/* =====================================================================
 * ฟอร์แมต
 * ===================================================================== */

type Sex = "1" | "2";

const sexText = (sex: Sex): string => (sex === "1" ? "ชาย" : "หญิง");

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

function nonEmpty(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

function toNumberOrNull(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/* =====================================================================
 * แปลผลแล็บ
 * ===================================================================== */

type ResultKind = "positive" | "negative" | "pending" | "value" | "other";
type Tone = "danger" | "success" | "warning" | "outline" | "neutral";

function resultKind(result: string | null | undefined): ResultKind {
  const r = result?.trim().toLowerCase();
  if (!r) return "pending";
  // ตรวจ negative ก่อน เพราะ "non-reactive" / "not detected" มีคำของผลบวกอยู่ด้วย
  if (
    r.startsWith("neg") ||
    r.startsWith("non") ||
    r.includes("not detect") ||
    r.includes("undetect")
  ) {
    return "negative";
  }
  if (r.startsWith("pos") || r.startsWith("reac") || r === "detected")
    return "positive";
  // ตัวเลขล้วน (AST / ALT / PLT) → สีกลาง ไม่ใช่ผลผิดปกติ
  if (/^[<>]?\s*\d[\d,]*(\.\d+)?$/.test(r)) return "value";
  return "other"; // เช่น ค่า HCV viral load
}

const TONE: Record<ResultKind, Tone> = {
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

/* ----- FIB-4 / APRI (db2.labResult)
 * เกณฑ์ทั่วไป ใช้ระบายสีเท่านั้น — การแปลผลจริงขึ้นกับแพทย์
 *   FIB-4: < 1.30 ต่ำ, 1.30–2.67 ก้ำกึ่ง, > 2.67 สูง
 *   APRI : < 0.5 ต่ำ, 0.5–1.5 ก้ำกึ่ง, > 1.5 สูง ----- */

type ScoreLevel = "low" | "mid" | "high";

const SCORE_OPTIONS = [
  { key: "fib_a", label: "FIB-4", low: 1.3, high: 2.67 },
  { key: "apri", label: "APRI", low: 0.5, high: 1.5 }
] as const;

const LEVEL_RANK: Record<ScoreLevel, number> = { low: 0, mid: 1, high: 2 };
const LEVEL_TEXT: Record<ScoreLevel, string> = {
  low: "ความเสี่ยงต่ำ",
  mid: "ก้ำกึ่ง",
  high: "ความเสี่ยงสูง"
};
const LEVEL_TONE: Record<ScoreLevel, Tone> = {
  low: "success",
  mid: "warning",
  high: "danger"
};

interface ScoreCell {
  key: string;
  label: string;
  text: string;
  level: ScoreLevel;
  levelText: string;
  tone: Tone;
}

/** สรุปคะแนนของ 1 VN — ระดับรวมใช้ค่าที่เสี่ยงสูงสุด */
interface ScoreSummary {
  cells: ScoreCell[];
  levelText: string;
  tone: Tone;
  /** "AST 52 · ALT 61 · PLT 167,000" */
  inputs: string;
}

function toScoreSummary(r: LabScore | null | undefined): ScoreSummary | null {
  if (!r) return null;
  const cells: ScoreCell[] = [];
  for (const opt of SCORE_OPTIONS) {
    const value = toNumberOrNull(r[opt.key]);
    if (value === null) continue;
    const level: ScoreLevel =
      value < opt.low ? "low" : value > opt.high ? "high" : "mid";
    cells.push({
      key: opt.key,
      label: opt.label,
      text: value.toFixed(2),
      level,
      levelText: LEVEL_TEXT[level],
      tone: LEVEL_TONE[level]
    });
  }
  if (!cells.length) return null;

  const worst = cells.reduce((a, b) =>
    LEVEL_RANK[b.level] > LEVEL_RANK[a.level] ? b : a
  ).level;
  const plt = r.plt != null ? Number(r.plt).toLocaleString("en-US") : "—";
  return {
    cells,
    levelText: LEVEL_TEXT[worst],
    tone: LEVEL_TONE[worst],
    inputs: `AST ${r.ast ?? "—"} · ALT ${r.alt ?? "—"} · PLT ${plt}`
  };
}

/* =====================================================================
 * Types
 * ===================================================================== */

interface LabOrder {
  lab_order_number: number;
  lab_items_code: number;
  lab_order_result: string | null;
  lab_items_name_ref: string | null;
  lab_items: { lab_items_code: number; lab_items_name: string | null } | null;
}

/** GET /patient/:hn → lab_heads[].lab_result (db2.labResult ของ VN นั้น) */
interface LabScore {
  fib_a: number | null;
  apri: number | null;
  ast: number | null;
  alt: number | null;
  plt: number | null;
}

interface LabHead {
  lab_order_number: number;
  vn: string | null;
  order_date: string | null;
  order_time: string | null;
  report_date: string | null;
  report_time: string | null;
  reporter_name: string | null;
  lab_orders: LabOrder[];
  /** FIB-4 / APRI ของ VN นี้ (null = ยังไม่บันทึก) */
  score: ScoreSummary | null;
  /** ผลบวกล่าสุดก่อนปีงบ 2567 ที่ backend แนบมาอ้างอิง (prior_positive) */
  priorPositive: boolean;
}

/** FIB-4 / APRI ของ 1 VN (แยกจากผลตรวจ) */
interface ScoreVisit {
  vn: string;
  /** วันที่สั่งแล็บล่าสุดของ VN นี้ */
  date: string | null;
  score: ScoreSummary;
  /** ["AST 59", "ALT 50", "PLT 91,000"] */
  inputs: string[];
}

interface ScreenVisit {
  vn: string;
  vstdate: string | null;
  vsttime: string | null;
  cc: string | null;
  hpi: string | null;
  pmh: string | null;
  bps: number | null;
  bpd: number | null;
  pulse: number | null;
  temperature: number | null;
  bw: number | null;
  bmi: number | null;
  fbs: number | null;
}

/** patient.hep_drugs — ยาไวรัสตับอักเสบของผู้ป่วย (backend กรอง icode ให้แล้ว) */
interface ApiHepDrug {
  hos_guid: string;
  vn: string | null;
  icode: string | null;
  qty: number | null;
  drugusage: string | null;
  vstdate: string | null;
  vsttime: string | null;
  drugitem: {
    name: string | null;
    strength: string | null;
    units: string | null;
    dosageform: string | null;
  } | null;
}

interface OpItem {
  key: string;
  name: string;
  /** "400 mg · TAB · วิธีใช้ 0011" */
  detail: string;
  /** "28 เม็ด" */
  qtyText: string;
}

/** ยาไวรัสตับอักเสบของ 1 ครั้งที่มารับบริการ */
interface DrugVisit {
  vn: string;
  date: string | null;
  items: OpItem[];
  /** จำนวนรวมของ VN นี้ เช่น "28 เม็ด" */
  qtyText: string;
}

interface Oapp {
  oapp_id: number;
  vstdate: string | null;
  nextdate: string | null;
  nexttime: string | null;
  app_cause: string | null;
  app_user: string | null;
  note: string | null;
  lab_list_text: string | null;
  patient_visit: string | null;
  /** สถานะนัดจาก db2.appointment (ทะเบียนการนัด) — ไม่มี = null */
  appointment?: OappAppointment | null;
}

/** db2.appointment ของนัด 1 รายการ */
interface OappAppointment {
  oapp_id: number;
  status: string;
  comment: string | null;
}

/**
 * ข้อมูลดิบจาก API (GET /patient/:hn)
 * - relation อาจไม่มีมา
 * - oapps ซ้อนอยู่ใน lab_heads[] (join ผ่าน vn)
 * - opdscreen / hep_drugs อยู่ระดับ patient — มีเฉพาะผู้ป่วยที่ได้ยาไวรัสตับอักเสบ (ไม่ได้รับยา = [])
 */
type RawLabHead = Omit<LabHead, "lab_orders" | "score" | "priorPositive"> & {
  /** true = ผลบวกล่าสุดก่อนปีงบ 2567 (ไม่ใช่ใบสั่งในช่วงที่แสดง) */
  prior_positive?: boolean | null;
  lab_orders?: LabOrder[] | null;
  lab_result?: LabScore | null;
  oapps?: Oapp[] | null;
};

interface RawPatient {
  hn: string;
  pname: string | null;
  fname: string | null;
  lname: string | null;
  cid: string | null;
  sex: string | null;
  birthday: string | null;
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
  /** วันลงทะเบียนคลินิก 038 'YYYY-MM-DD' ที่ backend ใช้ตัดข้อมูล (null = ไม่ตัด) — แสดงผลอย่างเดียว */
  clinic_regdate?: string | null;
  /** แถวสมาชิกคลินิก 038 (ไม่ใช่สมาชิก = []) */
  clinicmembers?: ApiClinicMember[] | null;
  /** นัดทั้งหมดของผู้ป่วย (ในทะเบียนการนัด db2) + สถานะ — backend รุ่นเก่าไม่มี */
  appointments?: Oapp[] | null;
  lab_heads?: RawLabHead[] | null;
  /** visit ที่ตรวจแล็บ + visit ที่รับยา — เฉพาะผู้ได้ยาไวรัสตับอักเสบ */
  opdscreen?: ScreenVisit[] | null;
  /** ยาไวรัสตับอักเสบ (ล่าสุดก่อน) */
  hep_drugs?: ApiHepDrug[] | null;
  oapps?: Oapp[] | null;
}

/** db2.clinicmember (= ResponseClinicMemberDto) — ทั้งตารางเป็นคลินิก 038 ไม่มี clinic / lastvisit */
interface ApiClinicMember {
  id: number;
  hn: string | null;
  regdate: string | null;
}

interface PatientDetailResponse {
  patient?: RawPatient | null;
  message?: string | string[];
}

/** ข้อมูลหน้าจอ (เรียงประวัติล่าสุดก่อนแล้ว) */
interface Patient {
  hn: string;
  fname: string | null;
  name: string;
  cid: string | null;
  sex: Sex | null;
  age: number | null;
  birthday: string | null;
  firstday: string | null;
  lastVisit: string | null;
  dead: boolean;
  drugAllergy: string | null;
  /** มือถือก่อน ไม่มีใช้เบอร์บ้าน */
  phone: string | null;
  pttype: string | null;
  pttypeName: string | null;
  contact: {
    name: string | null;
    relation: string | null;
    tel: string | null;
    address: string | null;
  };
  /** เป็นสมาชิกคลินิก 038 (มีแถวใน clinicmember) */
  isClinicMember: boolean;
  /** วันลงทะเบียนคลินิก 038 'YYYY-MM-DD' — แสดงผลอย่างเดียว (ไม่ใช้ซ่อนข้อมูล) */
  clinicRegdate: string | null;
  /** มาคลินิกล่าสุด = วันล่าสุดของผลตรวจ / รับยา / ซักประวัติ (db2.clinicmember ไม่มี lastvisit) */
  clinicLastVisit: string | null;
  labHeads: LabHead[];
  /** FIB-4 / APRI แยกตาม VN (ล่าสุดก่อน) */
  scoreVisits: ScoreVisit[];
  visits: ScreenVisit[];
  oapps: Oapp[];
  /** ยาไวรัสตับอักเสบ แยกตาม VN (ล่าสุดก่อน) */
  drugVisits: DrugVisit[];
}

/** รวม array ย่อยของทุกตัวเป็น array เดียว (แทน flatMap — Vetur / lib เก่าไม่รู้จัก flatMap) */
function collect<T, R>(
  items: T[],
  pick: (item: T) => R[] | null | undefined
): R[] {
  const out: R[] = [];
  for (const item of items) {
    const list = pick(item);
    if (list) out.push(...list);
  }
  return out;
}

/** รวม array และตัดตัวซ้ำตาม key (ตัวแรกที่เจอชนะ) */
function uniqueBy<T>(items: T[], key: (item: T) => string | number): T[] {
  const seen = new Map<string | number, T>();
  for (const item of items) {
    const k = key(item);
    if (!seen.has(k)) seen.set(k, item);
  }
  return Array.from(seen.values());
}

const byDesc = (a: string, b: string): number => b.localeCompare(a);

const qtyFmt = new Intl.NumberFormat("th-TH");

function toOpItem(o: ApiHepDrug, index: number): OpItem {
  const d = o.drugitem;
  const usage = nonEmpty(o.drugusage);
  const units = nonEmpty(d?.units);
  const qty = toNumberOrNull(o.qty);
  return {
    key: o.hos_guid || `${o.icode ?? ""}-${index}`,
    name: nonEmpty(d?.name) ?? `รหัส ${o.icode ?? "—"}`,
    detail: [
      nonEmpty(d?.strength),
      nonEmpty(d?.dosageform),
      usage ? `วิธีใช้ ${usage}` : null
    ]
      .filter(Boolean)
      .join(" · "),
    qtyText:
      qty === null ? "—" : `${qtyFmt.format(qty)}${units ? ` ${units}` : ""}`
  };
}

/**
 * ยาไวรัสตับอักเสบ (icode 1670002) ระดับผู้ป่วย → จัดกลุ่มตาม VN, ตัดรายการซ้ำด้วย hos_guid
 * (กรอง icode ซ้ำอีกชั้นกันพลาด)
 */
function toDrugVisits(drugs: ApiHepDrug[]): DrugVisit[] {
  const byVn = new Map<
    string,
    {
      date: string | null;
      items: Map<string, OpItem>;
      qty: number;
      units: string | null;
    }
  >();

  drugs.filter(isHepDrug).forEach((o, i) => {
    if (!o.vn) return;
    const entry = byVn.get(o.vn) ?? {
      date: o.vstdate,
      items: new Map<string, OpItem>(),
      qty: 0,
      units: null
    };
    const item = toOpItem(o, i);
    if (!entry.items.has(item.key)) {
      entry.items.set(item.key, item);
      entry.qty += toNumberOrNull(o.qty) ?? 0;
      entry.units ??= nonEmpty(o.drugitem?.units);
    }
    byVn.set(o.vn, entry);
  });

  return Array.from(byVn, ([vn, { date, items, qty, units }]) => ({
    vn,
    date,
    items: Array.from(items.values()),
    qtyText: `${qtyFmt.format(qty)}${units ? ` ${units}` : ""}`
  })).sort((a, b) => byDesc(a.date ?? "", b.date ?? ""));
}

/** lab_heads ดิบ → FIB-4 / APRI 1 รายการต่อ VN (วันที่ = ใบสั่งล่าสุดของ VN) — ล่าสุดก่อน */
function toScoreVisits(heads: RawLabHead[]): ScoreVisit[] {
  const byVn = new Map<string, { date: string | null; raw: LabScore }>();
  for (const h of heads) {
    if (!h.vn || !h.lab_result) continue;
    const cur = byVn.get(h.vn);
    if (!cur || (h.order_date ?? "") > (cur.date ?? "")) {
      byVn.set(h.vn, { date: h.order_date, raw: h.lab_result });
    }
  }

  const out: ScoreVisit[] = [];
  byVn.forEach(({ date, raw }, vn) => {
    const score = toScoreSummary(raw);
    if (!score) return;
    const ast = toNumberOrNull(raw.ast);
    const alt = toNumberOrNull(raw.alt);
    const plt = toNumberOrNull(raw.plt);
    out.push({
      vn,
      date,
      score,
      inputs: [
        ast !== null ? `AST ${ast}` : null,
        alt !== null ? `ALT ${alt}` : null,
        plt !== null ? `PLT ${plt.toLocaleString("en-US")}` : null
      ].filter((x): x is string => !!x)
    });
  });
  return out.sort((a, b) => byDesc(a.date ?? "", b.date ?? ""));
}

/** ข้อมูลดิบ → ข้อมูลหน้าจอ (ดึง opdscreen / oapps ที่ซ้อนใน lab_heads ขึ้นมา, เติม array ที่ขาด, เรียงล่าสุดก่อน) */
function toPatient(p: RawPatient): Patient {
  // วันลงทะเบียนคลินิก: ใช้ค่าจาก backend ก่อน ไม่มี → regdate แรกสุดของ clinicmembers
  const members = p.clinicmembers ?? [];
  const regdate =
    p.clinic_regdate?.slice(0, 10) ||
    members
      .map(m => m.regdate?.slice(0, 10) ?? "")
      .filter(Boolean)
      .sort()[0] ||
    null;
  // แสดงข้อมูลทั้งหมด รวมก่อนวันลงทะเบียนคลินิก (ไม่กรองตาม regdate)
  const rawHeads = p.lab_heads ?? [];

  const labHeads: LabHead[] = rawHeads
    .map(({ oapps: _a, lab_orders, lab_result, prior_positive, ...head }) => ({
      ...head,
      vn: head.vn ?? null,
      lab_orders: lab_orders ?? [],
      score: toScoreSummary(lab_result),
      priorPositive: !!prior_positive
    }))
    .sort((a, b) =>
      byDesc(
        `${a.order_date ?? ""}${a.order_time ?? ""}`,
        `${b.order_date ?? ""}${b.order_time ?? ""}`
      )
    );

  // FIB-4 / APRI: 1 รายการต่อ VN (ใบสั่งใน VN เดียวกันได้ lab_result ชุดเดียวกัน → ตัดซ้ำ)
  const scoreVisits = toScoreVisits(rawHeads);

  // opdscreen ระดับผู้ป่วย (เฉพาะผู้ได้ยาไวรัสตับอักเสบ)
  const visits = uniqueBy(p.opdscreen ?? [], v => v.vn).sort((a, b) =>
    byDesc(
      `${a.vstdate ?? ""}${a.vsttime ?? ""}`,
      `${b.vstdate ?? ""}${b.vsttime ?? ""}`
    )
  );

  // นัดทั้งหมด (รวมที่ออกก่อนวันลงทะเบียนคลินิก)
  const oapps = uniqueBy(
    [
      ...(p.appointments ?? []),
      ...(p.oapps ?? []),
      ...collect(rawHeads, h => h.oapps)
    ],
    a => a.oapp_id
  ).sort((a, b) => byDesc(a.nextdate ?? "", b.nextdate ?? ""));

  const drugVisits = toDrugVisits(p.hep_drugs ?? []);

  // มาคลินิกล่าสุด: วันล่าสุดที่มีผลตรวจ / รับยา / ซักประวัติ (ไม่นับวันในอนาคต)
  const today = todayYmd();
  const clinicLastVisit =
    [
      ...labHeads.map(h => h.order_date),
      ...drugVisits.map(d => d.date),
      ...visits.map(v => v.vstdate)
    ]
      .map(d => d?.slice(0, 10) ?? "")
      .filter(d => d && d <= today)
      .sort()
      .pop() ?? null;

  return {
    hn: p.hn,
    fname: p.fname,
    name: `${p.pname ?? ""}${p.fname ?? ""} ${p.lname ?? ""}`.trim() || "—",
    cid: p.cid,
    sex: p.sex === "1" || p.sex === "2" ? p.sex : null,
    age: ageOf(p.birthday),
    birthday: p.birthday,
    firstday: p.firstday,
    lastVisit: p.last_visit,
    dead: p.death === "Y",
    drugAllergy: nonEmpty(p.drugallergy),
    phone: nonEmpty(p.mobile_phone_number) ?? nonEmpty(p.hometel),
    pttype: nonEmpty(p.pttype),
    pttypeName: nonEmpty(p.pttype_name?.name),
    contact: {
      name: nonEmpty(p.informname),
      relation: nonEmpty(p.informrelation),
      tel: nonEmpty(p.informtel),
      address: nonEmpty(p.informaddr)
    },
    // backend รุ่นเก่าไม่ส่ง clinicmembers → ถือว่าไม่ทราบ (ไม่แสดงป้าย "ไม่ได้เป็นสมาชิก")
    isClinicMember: p.clinicmembers == null || members.length > 0 || !!regdate,
    clinicRegdate: regdate,
    clinicLastVisit,
    labHeads,
    scoreVisits,
    visits,
    oapps,
    drugVisits
  };
}

const labName = (o: LabOrder): string =>
  o.lab_items?.lab_items_name ||
  o.lab_items_name_ref ||
  `รหัส ${o.lab_items_code}`;

function vitalsOf(v: ScreenVisit): string[] {
  const list: string[] = [];
  if (v.bps) list.push(`BP ${v.bps}/${v.bpd ?? "—"}`);
  if (v.pulse) list.push(`PR ${v.pulse}`);
  if (v.temperature) list.push(`T ${v.temperature}°C`);
  if (v.bw) list.push(`${v.bw} kg`);
  if (v.bmi) list.push(`BMI ${v.bmi}`);
  return list;
}

function labsOf(v: ScreenVisit): string[] {
  return v.fbs ? [`FBS ${v.fbs}`] : [];
}

type OappTone = "done" | "wait" | "miss";

/** สถานะในทะเบียนการนัด (db2) → ข้อความ + สี (ตรงกับหน้าทะเบียนการนัด) */
const APPT_STATUS_META: Record<string, { text: string; tone: OappTone }> = {
  SCHEDULED: { text: "อยู่ระหว่างการนัด", tone: "wait" },
  IN_TREATMENT: { text: "อยู่ระหว่างการรักษา", tone: "wait" },
  WAITING_DRUG: { text: "รอรับยา", tone: "wait" },
  ATTENDED: { text: "มาตามนัด", tone: "done" },
  MISSED: { text: "ขาดนัด", tone: "miss" },
  CURED: { text: "รักษาหาย", tone: "done" },
  OTHER: { text: "อื่นๆ", tone: "wait" }
};

/**
 * สถานะนัด: ใช้สถานะที่บันทึกในทะเบียนการนัด (db2.appointment) ก่อน
 * ไม่มีใน db2 → คำนวณจาก HOSxP (มาตามนัด / รอถึงวันนัด / ไม่มาตามนัด)
 */
function oappStatus(a: Oapp): { text: string; tone: OappTone } {
  const saved = a.appointment?.status
    ? APPT_STATUS_META[a.appointment.status]
    : undefined;
  if (saved) return saved;
  if (a.patient_visit === "Y") return { text: "มาตามนัด", tone: "done" };
  const next = a.nextdate?.slice(0, 10) ?? "";
  return next && next >= todayYmd()
    ? { text: "รอถึงวันนัด", tone: "wait" }
    : { text: "ไม่มาตามนัด", tone: "miss" };
}

/* =====================================================================
 * โหลดข้อมูล
 * ===================================================================== */

const hn = computed(() => String(route.params.hn ?? ""));
const patient = shallowRef<Patient | null>(null);
const loading = ref(false);
/** สถานะ HTTP ของความผิดพลาดล่าสุด (0 = ไม่มี response / ไม่ใช่ HTTP) */
const errorStatus = ref<number | null>(null);
const errorText = ref("");

/** ยกเลิกคำขอเก่าเมื่อเปลี่ยน HN (กันผลของคนเดิมทับคนใหม่) */
let controller: AbortController | null = null;

async function fetchPatient(): Promise<void> {
  if (!hn.value) return;
  controller?.abort();
  const current = new AbortController();
  controller = current;
  loading.value = true;
  errorStatus.value = null;
  errorText.value = "";

  try {
    const { data } = await api.get<PatientDetailResponse>(
      `/patient/${encodeURIComponent(hn.value)}`,
      {
        signal: current.signal
      }
    );
    if (current.signal.aborted) return;

    const p = data?.patient;
    if (p && typeof p === "object" && p.hn) {
      patient.value = toPatient(p);
    } else {
      patient.value = null;
      errorStatus.value = 404;
      const msg = data?.message;
      errorText.value = (Array.isArray(msg) ? msg.join(", ") : msg) ?? "";
    }
  } catch (err) {
    if (isCancel(err) || current.signal.aborted) return;
    console.error("โหลดข้อมูลผู้ป่วยไม่สำเร็จ", err);
    patient.value = null;
    if (isAxiosError<{ message?: string | string[] }>(err)) {
      errorStatus.value = err.response?.status ?? 0;
      const msg = err.response?.data?.message;
      errorText.value = (Array.isArray(msg) ? msg.join(", ") : msg) ?? "";
    } else {
      errorStatus.value = 0;
      errorText.value = err instanceof Error ? err.message : "";
    }
  } finally {
    if (controller === current) {
      loading.value = false;
      controller = null;
    }
  }
}

/** ข้อความหน้าผิดพลาดตามสถานะ HTTP */
const errorState = computed(() => {
  switch (errorStatus.value) {
    case 404:
      return {
        icon: "person_off",
        title: `ไม่พบผู้ป่วย HN ${hn.value}`,
        hint: errorText.value || "ตรวจสอบ HN อีกครั้ง"
      };
    case 401:
      return {
        icon: "lock",
        title: "เซสชันหมดอายุหรือยังไม่ได้เข้าสู่ระบบ",
        hint: "กรุณาเข้าสู่ระบบใหม่"
      };
    case 403:
      return {
        icon: "block",
        title: "ไม่มีสิทธิ์ดูข้อมูลผู้ป่วยรายนี้",
        hint: errorText.value || "ติดต่อผู้ดูแลระบบ"
      };
    default:
      return {
        icon: "cloud_off",
        title: "โหลดข้อมูลไม่สำเร็จ",
        hint: errorText.value || "ตรวจสอบการเชื่อมต่อ แล้วลองใหม่"
      };
  }
});

// โหลดใหม่เมื่อ HN ใน URL เปลี่ยน (รวมครั้งแรก)
watch(
  hn,
  () => {
    patient.value = null;
    void fetchPatient();
  },
  { immediate: true }
);

onBeforeUnmount(() => controller?.abort());

function goBack(): void {
  if (window.history.state?.back) router.back();
  else void router.push("/patient");
}

/* =====================================================================
 * ค่าที่คำนวณจากข้อมูล
 * ===================================================================== */

/** อักษรย่อจากชื่อจริง (ข้ามสระหน้า เ แ โ ใ ไ) */
const initial = computed(
  () =>
    (patient.value?.fname ?? "")
      .trim()
      .replace(/^[เแโใไ]/, "")
      .charAt(0) || "?"
);

/** ต่อท้ายข้อความ "ไม่มีข้อมูล" ของแต่ละส่วน — แสดงข้อมูลทั้งหมดแล้ว จึงไม่ต้องต่อท้าย */
const sinceNote = computed(() => "");

/** ผลล่าสุดของแต่ละรายการคัดกรอง (labHeads เรียงล่าสุดก่อนแล้ว) */
const screeningSummary = computed(() =>
  SCREENING_LABS.map(lab => {
    for (const h of patient.value?.labHeads ?? []) {
      const o = h.lab_orders.find(x => x.lab_items_code === lab.code);
      if (o) {
        const kind = resultKind(o.lab_order_result);
        return {
          ...lab,
          result: o.lab_order_result?.trim() || PENDING,
          date: h.order_date,
          tone: TONE[kind],
          icon: RESULT_ICON[kind]
        };
      }
    }
    return { ...lab, result: "—", date: null, tone: "none", icon: "remove" };
  })
);

const hasPositive = computed(() =>
  screeningSummary.value.some(s => s.tone === "danger")
);

/** FIB-4 / APRI ล่าสุด (ใบสั่งใหม่สุดที่มีการบันทึก) */
const latestScore = computed(() => {
  const s = patient.value?.scoreVisits[0];
  return s ? { ...s.score, date: s.date } : null;
});

/** นัดที่ใกล้ที่สุดซึ่งยังไม่ถึงวันหรือเป็นวันนี้ */
const nextAppointment = computed<Oapp | null>(() => {
  const today = todayYmd();
  return (
    (patient.value?.oapps ?? [])
      .filter(
        a =>
          (a.nextdate?.slice(0, 10) ?? "") >= today &&
          oappStatus(a).tone === "wait"
      )
      .sort((a, b) => (a.nextdate ?? "").localeCompare(b.nextdate ?? ""))[0] ??
    null
  );
});

/* ----- การ์ดสรุปด้านบน (ผลคัดกรอง 3 รายการ + FIB-4/APRI + นัดถัดไป) ----- */

type CardTone =
  | "danger"
  | "success"
  | "warning"
  | "outline"
  | "neutral"
  | "info"
  | "none";

interface OverviewCard {
  key: string;
  label: string;
  value: string;
  /** ต่อท้ายค่า (ตัวเล็ก) เช่น เวลานัด */
  small?: string;
  note: string;
  icon: string;
  tone: CardTone;
  /** บรรทัดล่างยาว → ตัดเป็น ... */
  ellipsis?: boolean;
}

const overviewCards = computed<OverviewCard[]>(() => {
  const screening: OverviewCard[] = screeningSummary.value.map(s => ({
    key: `lab-${s.code}`,
    label: s.label,
    value: s.result,
    note: s.date ? `ตรวจล่าสุด ${formatDate(s.date)}` : "ยังไม่เคยตรวจ",
    icon: s.icon || "science",
    tone: s.tone as CardTone
  }));

  const score = latestScore.value;
  const next = nextAppointment.value;
  const nextNote = next
    ? [daysUntilText(next.nextdate), next.app_cause || next.note]
        .filter(Boolean)
        .join(" · ")
    : "ไม่มีนัดที่รออยู่";

  return [
    ...screening,
    {
      key: "score",
      label: "FIB-4 / APRI ล่าสุด",
      value: score ? score.cells.map(c => c.text).join(" / ") : "—",
      note: score
        ? `${score.levelText} · ${formatDate(score.date)}`
        : "ยังไม่มีการบันทึก",
      icon: "monitor_heart",
      tone: score?.tone ?? "none"
    },
    {
      key: "next",
      label: "นัดครั้งถัดไป",
      value: next ? formatDate(next.nextdate) : "—",
      ...(next?.nexttime ? { small: formatTime(next.nexttime) } : {}),
      note: nextNote,
      icon: "event_available",
      tone: next ? "info" : "none",
      ellipsis: true
    }
  ];
});

/** ตัวชี้วัดใน hero: จำนวนครั้งที่ตรวจ / อัตรามาตามนัด */
const heroKpis = computed(() => {
  const p = patient.value;
  const oapps = p?.oapps ?? [];
  // ไม่นับใบสั่งผลบวกก่อนปีงบ 2567 ที่แนบมาอ้างอิง
  const screened = p?.labHeads.filter(h => !h.priorPositive) ?? [];
  const due = oapps.filter(a => oappStatus(a).tone !== "wait");
  const done = due.filter(a => oappStatus(a).tone === "done").length;
  const rate = due.length ? Math.round((done / due.length) * 1000) / 10 : null;
  return [
    {
      key: "lab",
      label: "ตรวจคัดกรอง",
      value: p ? screened.length : null,
      unit: " ใบสั่ง",
      note: screened[0]
        ? `ล่าสุด ${formatDate(screened[0].order_date)}`
        : "ยังไม่เคยตรวจ"
    },
    {
      key: "attend",
      label: "มาตามนัด",
      value: rate,
      unit: "%",
      note: due.length
        ? `${done} จาก ${due.length} นัดที่ถึงกำหนด`
        : "ยังไม่มีนัดที่ถึงกำหนด"
    }
  ];
});

function sectionCount(id: SectionId): number | null {
  const p = patient.value;
  if (!p) return null;
  if (id === "lab") return p.labHeads.filter(h => !h.priorPositive).length;
  if (id === "score") return p.scoreVisits.length;
  if (id === "oapp") return p.oapps.length;
  if (id === "drug") return p.drugVisits.length;
  if (id === "visit") return p.visits.length;
  return null;
}

function jumpTo(id: SectionId): void {
  const reduce = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  document
    .getElementById(`pt-sec-${id}`)
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}
</script>

<!-- ฟอนต์: Anuphan (หัวข้อ/ตัวเลข) + IBM Plex Sans Thai Looped (เนื้อหา) — ชุดเดียวกับ Dashboard
     ถ้าเครื่องใช้งานออกอินเทอร์เน็ตไม่ได้ ใช้ @fontsource/anuphan + @fontsource/ibm-plex-sans-thai-looped แทน -->
<style>
@import url("https://fonts.googleapis.com/css2?family=Anuphan:wght@500;600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600;700&display=swap");
</style>

<!--
  scoped: หน้านี้ไม่มี dialog จึงไม่ต้องแต่ง element ที่ถูก teleport
  responsive ใช้ @container ตามความกว้างของหน้า (ไม่ใช่ความกว้างจอ) เพราะเมนูข้างกินพื้นที่ได้
    < 1024 คอลัมน์เดียว + เมนูลัด · < 600 แบบมือถือ · ≤ 340 แคบมาก
-->
<style scoped>
.pt-detail {
  --pt-bg: #edf2f0;
  --pt-surface: #fff;
  --pt-surface-alt: #f5f8f7;
  --pt-border: #d8e2de;
  --pt-divider: #e6edea;
  --pt-text: #14261f;
  --pt-text-body: #2f443b;
  --pt-text-strong: #3b4f46;
  --pt-text-subtle: #4f6158;
  --pt-text-muted: #5f7168;
  --pt-text-faint: #8a9a92;
  --pt-heading: #14261f;
  --pt-danger: #c62828;
  --pt-danger-bg: #fdecec;
  --pt-danger-border: #f6c4c4;
  --pt-success: #15803d;
  --pt-success-bg: #e8f7ee;
  --pt-success-border: #b9e4c9;
  --pt-warning: #b45309;
  --pt-warning-bg: #fff6e5;
  --pt-warning-border: #fcdca4;
  --pt-info: #0369a1;
  --pt-info-bg: #e0f2fe;
  --pt-info-border: #bae0f7;
  --pt-neutral: #64748b;
  --pt-neutral-bg: #f1f5f9;
  --pt-accent: #0e7c6b;
  --pt-accent-strong: #0b3b34;
  --pt-accent-soft: #dcefe9;
  --pt-accent-faint: #f0f7f4;
  --pt-accent-border: #a9d6cb;
  --pt-radius: 16px;
  --pt-radius-sm: 10px;
  --pt-shadow-sm:
    0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.05);
  --pt-font:
    "IBM Plex Sans Thai Looped", "IBM Plex Sans Thai", "Noto Sans Thai",
    "Sarabun", system-ui, sans-serif;
  --pt-display:
    "Anuphan", "IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif;
  --pt-lobule: #0b3b34;
  --pt-lobule-2: #0f4b42;
  --pt-jade-light: #5fd3bd;
  --pt-ochre-glow: #f2c14e;
  --pt-mono: var(--pt-font);
  /** ระยะเว้นด้านข้างของเนื้อหา (เมนูลัดใช้ยืดเต็มขอบ) */
  --pt-gutter: 24px;

  min-height: 100%;
  background: var(--pt-bg);
  font-family: var(--pt-font);
  color: var(--pt-text-body);
  container: pt-detail / inline-size;
}

.pt-detail :deep(.text-primary) {
  color: var(--pt-accent) !important;
}

.pt-shell {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1440px;
  margin: 0 auto;
  padding: 20px var(--pt-gutter) 48px;
}

.pt-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pt-back {
  color: var(--pt-accent);
  font-weight: 600;
}

.pt-btn-primary {
  border-radius: 10px;
  background: var(--pt-lobule) !important;
  color: #fff !important;
  font-weight: 600;
}

/* ----- Panel (การ์ดทั่วไปของหน้า) ----- */
.pt-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 18px 20px;
  background: var(--pt-surface);
  border: 1px solid var(--pt-border);
  border-radius: var(--pt-radius);
  box-shadow: var(--pt-shadow-sm);
  scroll-margin-top: 16px;
}

.pt-panel__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--pt-heading);
}

.pt-panel__title .q-icon {
  color: var(--pt-accent);
}

.pt-panel__count {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--pt-accent-faint);
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--pt-accent);
}

/* ----- Loading / error ----- */
.pt-skeleton {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pt-skeleton__profile {
  flex-direction: row;
  align-items: center;
}

.pt-skeleton__lines {
  flex: 1 1 auto;
}

.pt-skeleton__card {
  border-radius: var(--pt-radius);
}

.pt-state {
  align-items: center;
  gap: 8px;
  padding: 48px 16px;
  text-align: center;
}

.pt-state__icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--pt-accent-faint);
  color: var(--pt-accent);
}

.pt-state__title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--pt-text);
}

.pt-state__hint {
  font-size: 0.82rem;
  color: var(--pt-text-muted);
}

.pt-state__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 8px;
}

/* ----- Hero ผู้ป่วย (แบบเดียวกับ Dashboard / รายชื่อผู้ป่วย) ----- */
.pt-hero {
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

.pt-hero::before,
.pt-hero::after {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  content: "";
  pointer-events: none;
}

.pt-hero::before {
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

.pt-hero::after {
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

.pt-hero__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.pt-hero__who {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.pt-hero__avatar {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 64px;
  height: 64px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 1.6rem;
  font-weight: 800;
  backdrop-filter: blur(6px);
}

.pt-hero__text {
  min-width: 0;
}

.pt-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 4px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #99f6e4;
}

.pt-hero__eyebrow .q-icon {
  color: #fda4af;
}

.pt-hero__name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: clamp(1.2rem, 1rem + 1vw, 1.65rem);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: normal;
}

.pt-hero__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.pt-hero__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-size: 0.76rem;
  font-weight: 600;
  white-space: nowrap;
}

.pt-hero__chip.pt-mono {
  font-size: 0.74rem;
}

.pt-hero__chip--alert {
  background: #fff;
  color: var(--pt-danger);
  font-weight: 700;
}

.pt-hero__kpis {
  display: grid;
  flex: none;
  grid-template-columns: repeat(2, 190px);
  gap: 10px;
}

.pt-kpi {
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

.pt-kpi__label {
  font-size: 0.74rem;
  font-weight: 600;
  color: #ccfbf1;
}

.pt-kpi__value {
  font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2rem);
  font-weight: 800;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.pt-kpi__value small {
  margin-left: 2px;
  font-size: 0.5em;
  font-weight: 700;
  opacity: 0.85;
}

.pt-kpi__note {
  overflow: hidden;
  font-size: 0.7rem;
  color: #a7f3d0;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* แผงขาวโปร่ง: สิทธิการรักษา | ปุ่มโทร */
.pt-hero__panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.12);
}

.pt-hero__right {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.pt-hero__right-icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: #fff;
  color: var(--pt-accent);
}

.pt-hero__right-label {
  font-size: 0.72rem;
  color: #99f6e4;
}

.pt-hero__right-name {
  font-size: 0.92rem;
  font-weight: 700;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.pt-call {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 16px;
  border-radius: 10px;
  background: #fff;
  color: var(--pt-accent-strong);
  font-size: 0.86rem;
  font-weight: 700;
  text-decoration: none;
  font-variant-numeric: tabular-nums;
}

.pt-call:hover {
  background: var(--pt-accent-faint);
}

.pt-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 9px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.6;
}

.pt-tag--death {
  background: #1f2937;
  color: #fff;
}

.pt-hero__chip--muted {
  background: rgba(255, 255, 255, 0.08);
  color: #ccfbf1;
  font-weight: 500;
}

/* ----- ขอบเขตข้อมูล: ตั้งแต่วันลงทะเบียนคลินิก ----- */
.pt-scope {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pt-accent-border);
  border-left: 4px solid var(--pt-accent);
  border-radius: var(--pt-radius-sm);
  background: var(--pt-accent-faint);
}

.pt-scope__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: var(--pt-surface);
  color: var(--pt-accent);
}

.pt-scope__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--pt-heading);
}

.pt-scope__since {
  padding: 1px 9px;
  border-radius: 999px;
  background: var(--pt-accent-soft);
  color: var(--pt-accent-strong);
  font-size: 0.7rem;
  font-weight: 700;
  white-space: nowrap;
}

.pt-scope__text {
  font-size: 0.78rem;
  color: var(--pt-text-subtle);
}

/* ----- Alert ผลบวก ----- */
.pt-alert {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border: 1px solid var(--pt-danger-border);
  border-left: 4px solid var(--pt-danger);
  border-radius: var(--pt-radius-sm);
  background: var(--pt-danger-bg);
  color: var(--pt-danger);
  font-size: 0.86rem;
}

/* ----- การ์ดสรุป (แบบเดียวกับ Dashboard) ----- */
.pt-overview {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.pt-stat {
  --tone: var(--pt-text-faint);
  --tone-bg: var(--pt-neutral-bg);
  --tone-strong: var(--pt-text);

  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 16px 18px;
  overflow: hidden;
  background: var(--pt-surface);
  border: 1px solid var(--pt-border);
  border-radius: var(--pt-radius);
  box-shadow: var(--pt-shadow-sm);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

/* เส้นสีด้านซ้าย + แสงจาง ๆ มุมขวาบน */
.pt-stat::before {
  position: absolute;
  inset: 14px auto 14px 0;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--tone);
  content: "";
}

.pt-stat::after {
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
  .pt-stat:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08);
  }
}

.pt-stat--danger {
  --tone: #e11d48;
  --tone-bg: #ffe4e9;
  --tone-strong: #9f1239;
  border-color: var(--pt-danger-border);
}

.pt-stat--success {
  --tone: #16a34a;
  --tone-bg: #dcfce7;
  --tone-strong: #137a4b;
}

.pt-stat--warning,
.pt-stat--outline {
  --tone: #ea580c;
  --tone-bg: #ffedd5;
  --tone-strong: #b45309;
}

.pt-stat--neutral {
  --tone: #64748b;
  --tone-bg: #f1f5f9;
  --tone-strong: #334155;
}

.pt-stat--info {
  --tone: #0284c7;
  --tone-bg: #e0f2fe;
  --tone-strong: #075985;
}

.pt-stat__head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.pt-stat__label {
  font-size: 0.84rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--pt-text-strong);
}

.pt-stat__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--tone-bg);
  color: var(--tone);
}

/* ค่าขึ้นบรรทัดใหม่ได้ (เช่น viral load ยาว) — ไม่ตัดท้ายทิ้ง เพราะเป็นผลตรวจที่ต้องอ่านครบ */
.pt-stat__value {
  position: relative;
  z-index: 1;
  font-size: clamp(1.15rem, 1rem + 0.9vw, 1.5rem);
  font-weight: 800;
  line-height: 1.2;
  color: var(--tone-strong);
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.pt-stat__value--long {
  font-size: 1.05rem;
}

.pt-stat__value small {
  margin-left: 6px;
  font-size: 0.6em;
  font-weight: 600;
  color: var(--pt-text-muted);
}

.pt-stat__unit {
  position: relative;
  z-index: 1;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--pt-text-muted);
}

/* ----- เมนูลัด (แสดงเมื่อหน้าแคบ) ----- */
.pt-jump {
  display: none;
}

.pt-jump__chip {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  min-height: 34px;
  padding: 6px 12px;
  border: 1px solid var(--pt-border);
  border-radius: 999px;
  background: var(--pt-surface);
  color: var(--pt-text-strong);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.pt-jump__chip .q-icon {
  color: var(--pt-accent);
}

.pt-jump__chip:focus-visible {
  outline: 2px solid var(--pt-accent);
  outline-offset: 2px;
}

.pt-jump__count {
  padding: 0 6px;
  border-radius: 999px;
  background: var(--pt-accent-faint);
  color: var(--pt-accent);
  font-size: 0.68rem;
}

/* ----- Layout 2 คอลัมน์ ----- */
.pt-columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

.pt-column {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

/* ===================== Primitives ===================== */
.pt-mono {
  font-family: var(--pt-mono);
  font-size: 0.8rem;
}

.pt-muted {
  color: var(--pt-text-faint);
}

.pt-num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.pt-ellipsis {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pt-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.pt-label {
  font-size: 0.72rem;
  color: var(--pt-text-muted);
}

.pt-value {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--pt-text);
  word-break: break-word;
}

.pt-link {
  color: var(--pt-accent);
  font-weight: 600;
  text-decoration: none;
}

.pt-link:hover {
  text-decoration: underline;
}

.pt-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 20px;
}

.pt-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  padding: 4px 0;
}

.pt-field--full {
  grid-column: 1 / -1;
}

.pt-allergy {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 8px;
  background: var(--pt-danger-bg);
  color: var(--pt-danger);
  font-size: 0.86rem;
  font-weight: 700;
}

.pt-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.pt-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 60%;
  padding: 3px 9px;
  overflow: hidden;
  border-radius: 7px;
  background: var(--pt-neutral-bg);
  color: var(--pt-neutral);
  font-size: 0.76rem;
  font-weight: 700;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pt-chip--success {
  background: var(--pt-success-bg);
  color: var(--pt-success);
}

.pt-chip--warning {
  background: var(--pt-warning-bg);
  color: var(--pt-warning);
}

.pt-chip--danger {
  background: var(--pt-danger-bg);
  color: var(--pt-danger);
}

.pt-chip--neutral {
  color: var(--pt-text-body);
  font-variant-numeric: tabular-nums;
}

.pt-chip--outline {
  background: transparent;
  color: var(--pt-text-faint);
  border: 1px dashed #d3d9e1;
  font-weight: 500;
}

.pt-sex {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.6;
}

.pt-sex--1 {
  background: var(--pt-info-bg);
  color: var(--pt-info);
}

.pt-sex--2 {
  background: #fce7f3;
  color: #be185d;
}

.pt-badge {
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
}

.pt-badge--done {
  background: var(--pt-success-bg);
  color: var(--pt-success);
}

.pt-badge--wait {
  background: var(--pt-info-bg);
  color: var(--pt-info);
}

.pt-badge--miss {
  background: var(--pt-danger-bg);
  color: var(--pt-danger);
}

.pt-vital {
  padding: 1px 7px;
  border-radius: 6px;
  background: #eef4ff;
  color: #1e4fb8;
  font-family: var(--pt-mono);
  font-size: 0.72rem;
  font-weight: 600;
}

.pt-vital--lab {
  background: #f3effd;
  color: #5b3cc4;
}

.pt-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px dashed #cbd5e1;
  border-radius: var(--pt-radius-sm);
  background: var(--pt-surface-alt);
  font-size: 0.78rem;
  color: var(--pt-text-subtle);
}

/* ----- ผลตรวจคัดกรอง ----- */
.pt-labs {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pt-lab {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--pt-border);
  border-left: 3px solid var(--pt-accent);
  border-radius: var(--pt-radius-sm);
  background: var(--pt-surface-alt);
}

.pt-lab__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
}

.pt-lab__items {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pt-lab__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.pt-lab__report {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-size: 0.72rem;
  color: var(--pt-text-muted);
}

/* FIB-4 / APRI ของใบสั่ง */
.pt-scores {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px dashed var(--pt-divider);
}

.pt-score {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  padding: 3px 9px;
  border: 1px solid #d6e2fb;
  border-radius: 8px;
  background: #f5f8ff;
  color: #3b5b9a;
  font-size: 0.72rem;
  font-weight: 600;
  white-space: nowrap;
}

.pt-score b {
  font-size: 0.86rem;
  font-variant-numeric: tabular-nums;
}

.pt-score__level {
  font-size: 0.66rem;
  font-weight: 600;
}

.pt-score--success b,
.pt-score--success .pt-score__level {
  color: var(--pt-success);
}

.pt-score--warning b,
.pt-score--warning .pt-score__level {
  color: var(--pt-warning);
}

.pt-score--danger {
  border-color: var(--pt-danger-border);
  background: #fff8f8;
}

.pt-score--danger b,
.pt-score--danger .pt-score__level {
  color: var(--pt-danger);
}

/* ----- ส่วน FIB-4 / APRI (แยกจากผลตรวจ) ----- */
.pt-lab--score {
  border-left-color: #94a3b8;
}

.pt-lab--success {
  border-left-color: #16a34a;
}

.pt-lab--warning {
  border-left-color: #ea580c;
}

.pt-lab--danger {
  border-left-color: #e11d48;
}

.pt-scores--plain {
  padding-top: 0;
  border-top: 0;
}

.pt-score-level {
  margin-left: auto;
  background: var(--pt-neutral-bg);
  color: var(--pt-neutral);
}

.pt-score-level--success {
  background: var(--pt-success-bg);
  color: var(--pt-success);
}

.pt-score-level--warning {
  background: var(--pt-warning-bg);
  color: var(--pt-warning);
}

.pt-score-level--danger {
  background: var(--pt-danger-bg);
  color: var(--pt-danger);
}

/* ----- Timeline นัดหมาย / การมารับบริการ ----- */
.pt-timeline {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0 0 0 18px;
  list-style: none;
}

.pt-timeline::before {
  content: "";
  position: absolute;
  top: 6px;
  bottom: 6px;
  left: 5px;
  width: 2px;
  border-radius: 2px;
  background: var(--pt-divider);
}

.pt-timeline__item {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--pt-divider);
  border-radius: var(--pt-radius-sm);
  background: var(--pt-surface);
}

.pt-timeline__item::before {
  content: "";
  position: absolute;
  top: 15px;
  left: -17px;
  width: 10px;
  height: 10px;
  border: 2px solid var(--pt-surface);
  border-radius: 50%;
  background: var(--pt-accent);
  box-shadow: 0 0 0 1px var(--pt-accent-border);
}

.pt-timeline__item--wait {
  border-color: var(--pt-info-border);
  background: #f7fbff;
}

.pt-timeline__item--wait::before {
  background: var(--pt-info);
  box-shadow: 0 0 0 1px var(--pt-info-border);
}

.pt-timeline__item--miss::before {
  background: var(--pt-danger);
  box-shadow: 0 0 0 1px var(--pt-danger-border);
}

.pt-timeline__item--done::before {
  background: #16a34a;
  box-shadow: 0 0 0 1px var(--pt-success-border);
}

.pt-timeline__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 8px;
}

.pt-timeline__text {
  font-size: 0.84rem;
  color: var(--pt-text-body);
  word-break: break-word;
}

.pt-exp {
  margin: 0 -4px;
}

.pt-exp :deep(.pt-exp__header) {
  min-height: 28px;
  padding: 0 4px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--pt-accent);
}

.pt-note {
  margin: 4px 0;
  padding: 4px 0 4px 10px;
  border-left: 2px solid var(--pt-accent-soft);
  font-size: 0.8rem;
  color: var(--pt-text-body);
  white-space: pre-line;
}

/* ----- ยารักษาไวรัสตับอักเสบ ----- */
.pt-rx {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pt-rx__visit {
  overflow: hidden;
  border: 1px solid var(--pt-border);
  border-radius: var(--pt-radius-sm);
  background: var(--pt-surface);
}

.pt-rx__visit :deep(.pt-rx__header) {
  min-height: 44px;
  padding: 6px 12px;
  background: var(--pt-surface-alt);
}

.pt-rx__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}

.pt-rx__counts {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-left: auto;
}

.pt-rx__kind {
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.6;
  white-space: nowrap;
}

.pt-rx__kind--drug {
  background: var(--pt-accent-soft);
  color: var(--pt-accent-strong);
  font-variant-numeric: tabular-nums;
}

.pt-rx__items {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pt-rx__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px 8px 14px;
  border-top: 1px solid var(--pt-divider);
  box-shadow: inset 3px 0 0 #cbd5e1;
}

.pt-rx__item--drug {
  box-shadow: inset 3px 0 0 var(--pt-accent);
}

.pt-rx__qty {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--pt-neutral-bg);
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--pt-text-body);
}

/* ===================== Responsive (ตามความกว้างของหน้า) ===================== */

/* < 1024: คอลัมน์เดียว เนื้อหายาวลงมา → มีเมนูลัดไปแต่ละส่วน */
@container pt-detail (max-width: 1023px) {
  .pt-shell {
    --pt-gutter: 16px;
    padding-top: 16px;
  }

  .pt-columns {
    grid-template-columns: minmax(0, 1fr);
  }

  /* การ์ดสรุป 6 คอลัมน์: ผลคัดกรอง 3 ใบ (ใบละ 2) แล้ว FIB-4 / นัดถัดไป (ใบละ 3) */
  .pt-overview {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }

  .pt-stat {
    grid-column: span 2;
  }

  .pt-stat--k-score,
  .pt-stat--k-next {
    grid-column: span 3;
  }

  .pt-jump {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    gap: 6px;
    margin: 0 calc(var(--pt-gutter) * -1);
    padding: 8px var(--pt-gutter);
    overflow-x: auto;
    background: color-mix(in srgb, var(--pt-bg) 88%, transparent);
    backdrop-filter: blur(6px);
    scrollbar-width: none;
  }

  .pt-jump::-webkit-scrollbar {
    display: none;
  }

  .pt-panel {
    scroll-margin-top: 60px;
  }
}

/* < 900: hero ซ้อนกัน (KPI ลงไปใต้ชื่อ) */
@container pt-detail (max-width: 899px) {
  .pt-hero__top {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .pt-hero__kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* < 600: แบบมือถือ */
@container pt-detail (max-width: 599px) {
  .pt-shell {
    --pt-gutter: 12px;
    gap: 12px;
    padding-top: 10px;
    padding-bottom: 32px;
  }

  .pt-hero {
    gap: 16px;
    padding: 18px 16px 16px;
    border-radius: 18px;
  }

  .pt-hero__top {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  .pt-hero__avatar {
    width: 52px;
    height: 52px;
    border-radius: 16px;
    font-size: 1.3rem;
  }

  .pt-hero__kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* สิทธิบน · ปุ่มโทรเต็มแถวด้านล่าง */
  .pt-hero__panel {
    flex-direction: column;
    align-items: stretch;
  }

  .pt-call {
    justify-content: center;
  }

  /* การ์ดสรุป 2 คอลัมน์ · นัดถัดไปเต็มแถว */
  .pt-overview {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .pt-stat,
  .pt-stat--k-score {
    grid-column: auto;
    padding: 14px;
  }

  .pt-stat--k-next {
    grid-column: 1 / -1;
  }

  .pt-stat__label {
    font-size: 0.8rem;
  }

  .pt-panel {
    gap: 12px;
    padding: 14px 12px;
    border-radius: 14px;
  }

  .pt-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* หน้าแคบมาก (มือถือจอเล็ก หรือเมนูข้างเปิดค้าง) */
@container pt-detail (max-width: 340px) {
  .pt-overview,
  .pt-hero__kpis {
    grid-template-columns: minmax(0, 1fr);
  }

  .pt-chip {
    max-width: 55%;
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .pt-jump__chip,
  .pt-call {
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pt-stat {
    transition: none;
  }

  .pt-stat:hover {
    transform: none;
  }
}

.pt-oapp-comment {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  color: #475569;
  white-space: pre-line;
}

/* =====================================================================
   ภาษาออกแบบเดียวกับ Dashboard: hero เขียวหยกเข้ม + ลาย lobule,
   หัวข้อ/ตัวเลข Anuphan, การ์ดสงบ (ไม่มีแสงเรือง / แถบสี / ยกตัวตอน hover)
   ===================================================================== */
.pt-hero {
  border-radius: 24px;
  background: linear-gradient(
    180deg,
    var(--pt-lobule) 0%,
    var(--pt-lobule-2) 100%
  );
  box-shadow: none;
}

.pt-hero::before {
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

.pt-hero::after {
  display: none;
}

.pt-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
  margin: 0 0 6px;
}

.pt-brand__mark {
  font-family: var(--pt-display);
  font-size: 1.0625rem;
  font-weight: 700;
  color: #fff;
}

.pt-brand__mark span {
  color: var(--pt-ochre-glow);
}

.pt-brand__tag {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.66);
}

.pt-kpi {
  border-color: rgba(255, 255, 255, 0.12);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.05);
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}

.pt-kpi__label {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.82);
}

.pt-kpi__value {
  font-family: var(--pt-display);
  font-weight: 700;
}

.pt-kpi__value small {
  font-family: var(--pt-font);
  font-weight: 600;
}

.pt-kpi__note {
  overflow: visible;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.66);
  white-space: normal;
}

.pt-kpi__note.is-gap {
  font-weight: 600;
  color: var(--pt-ochre-glow);
}

/* ----- การ์ดตัวเลข: สงบลง สีของกลุ่มอยู่ที่ไอคอนและตัวเลข ----- */
.pt-stat {
  border-radius: 14px;
  box-shadow: none;
  transition:
    border-color 0.2s,
    background 0.2s,
    opacity 0.2s;
}

.pt-stat::before,
.pt-stat::after {
  display: none;
}

@media (hover: hover) {
  .pt-stat:hover {
    transform: none;
    box-shadow: none;
  }
}

.pt-stat__value {
  font-family: var(--pt-display);
  font-weight: 700;
}

.pt-stat__icon {
  border-radius: 10px;
}

.pt-back {
  font-weight: 600;
}

/* ----- Hero ผู้ป่วย ----- */
.pt-hero__avatar {
  border-color: rgba(255, 255, 255, 0.22);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.1);
  font-family: var(--pt-display);
  font-weight: 700;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}

.pt-hero__name {
  font-family: var(--pt-display);
  font-size: clamp(1.45rem, 1.1rem + 1.4vw, 2.1rem);
  font-weight: 700;
  line-height: 1.35;
}

.pt-hero__chip {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.08);
  font-size: 0.8125rem;
}

.pt-hero__chip.pt-mono {
  font-size: 0.8125rem;
}

/* แพ้ยา: ป้ายขาวตัวแดง เด่นที่สุดในแถบ (ความปลอดภัยผู้ป่วย) */
.pt-hero__chip--alert {
  border-color: #fff;
  background: #fff;
}

.pt-hero__chip--muted {
  background: transparent;
  color: rgba(255, 255, 255, 0.66);
}

.pt-hero__panel {
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(0, 20, 17, 0.28);
}

.pt-hero__right-label {
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.7);
}

.pt-hero__right-name {
  font-family: var(--pt-display);
  font-size: 1rem;
  font-weight: 600;
}

.pt-hero__right-icon {
  border-radius: 50%;
  color: var(--pt-lobule);
}

.pt-call {
  color: var(--pt-lobule);
}

.pt-call:hover {
  background: #e7f4f0;
}

.pt-tag {
  font-size: 0.75rem;
}

/* ----- ลงทะเบียนคลินิก ----- */
.pt-scope {
  border: 1px solid var(--pt-border);
  border-radius: 14px;
  background: var(--pt-surface);
}

.pt-scope__icon {
  border-radius: 50%;
  background: var(--pt-accent-soft);
}

.pt-scope__title {
  font-family: var(--pt-display);
  font-size: 1rem;
  font-weight: 600;
}

.pt-scope__since {
  font-family: var(--pt-font);
  font-size: 0.75rem;
}

.pt-scope__text {
  font-size: 0.8125rem;
}

/* ผลบวก: คงแถบแดงไว้ เพราะเป็นคำเตือนทางคลินิก */
.pt-alert {
  border-radius: 14px;
  font-size: 0.9375rem;
}

/* ----- การ์ดสรุป ----- */
.pt-stat--danger {
  background: #fff6f7;
}

.pt-stat__label {
  font-size: 0.875rem;
}

.pt-stat__value {
  font-size: clamp(1.3rem, 1.05rem + 0.9vw, 1.7rem);
}

.pt-stat__value--long {
  font-size: 1.15rem;
}

.pt-stat__value small {
  font-family: var(--pt-font);
}

.pt-stat__unit {
  font-size: 0.8125rem;
  font-weight: 500;
}

/* ----- แผงเนื้อหา ----- */
.pt-panel {
  border-radius: 18px;
  box-shadow: none;
}

.pt-panel__title {
  font-family: var(--pt-display);
  font-size: 1.125rem;
  font-weight: 600;
}

.pt-panel__count {
  font-family: var(--pt-font);
  background: var(--pt-accent-soft);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--pt-accent-strong);
}

.pt-label {
  font-size: 0.8125rem;
}

.pt-value {
  font-size: 0.9375rem;
}

.pt-mono {
  font-size: inherit;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

/* ใบสั่งแล็บ: กรอบเรียบ (แถบสีด้านซ้ายเหลือเฉพาะ FIB-4 / APRI ที่บอกระดับความเสี่ยง) */
.pt-lab {
  border-left: 1px solid var(--pt-border);
  border-radius: 12px;
}

.pt-lab--score {
  border-left: 3px solid #94a3b8;
}

.pt-lab--success {
  border-left-color: #16a34a;
}

.pt-lab--warning {
  border-left-color: #d98b0b;
}

.pt-lab--danger {
  border-left-color: #e11d48;
}

.pt-chip {
  font-size: 0.8125rem;
}

.pt-lab__report {
  font-size: 0.8125rem;
}

.pt-score {
  font-size: 0.8125rem;
}

.pt-score b {
  font-family: var(--pt-display);
  font-size: 0.9375rem;
}

.pt-score__level,
.pt-badge {
  font-size: 0.75rem;
}

.pt-vital {
  font-family: var(--pt-font);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
}

.pt-notice {
  border-color: var(--pt-border);
  font-size: 0.875rem;
}

/* ----- Timeline ----- */
.pt-timeline__item {
  border-color: var(--pt-border);
  border-radius: 12px;
}

.pt-timeline__item--wait {
  background: #f5f9fd;
}

.pt-timeline__text {
  font-size: 0.875rem;
}

.pt-rx__visit {
  border-radius: 12px;
}

.pt-rx__kind {
  font-size: 0.75rem;
}

.pt-rx__qty {
  font-family: var(--pt-display);
  font-size: 0.875rem;
}

.pt-note {
  font-size: 0.875rem;
}

.pt-jump__chip {
  font-size: 0.8125rem;
}

.pt-jump__count {
  font-size: 0.75rem;
}

.pt-state__icon {
  background: var(--pt-accent-soft);
}

.pt-state__title {
  font-family: var(--pt-display);
  font-size: 1.125rem;
  font-weight: 600;
}

.pt-state__hint {
  font-size: 0.875rem;
}

/* ใบสั่งผลบวกล่าสุดก่อนปีงบ 2567 (แนบมาอ้างอิง) — เส้นประ + แถบแดงด้านซ้าย */
.pt-lab--prior {
  border-style: dashed;
  border-left: 3px solid var(--pt-danger);
  background: #fffafa;
}

.pt-badge--prior {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  background: var(--pt-danger-bg);
  color: var(--pt-danger);
}

.pt-lab__prior-note {
  font-size: 0.8125rem;
  line-height: 1.5;
  color: var(--pt-text-subtle);
}

@container pt-detail (max-width: 599px) {
  .pt-hero__who {
    align-items: flex-start;
  }

  .pt-hero__name {
    font-size: 1.4rem;
  }

  .pt-stat__label {
    font-size: 0.875rem;
  }
}
</style>

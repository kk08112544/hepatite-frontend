<!--
  หน้าแก้ไขนัดหมาย (แยกจากหน้ารายการนัด AppointmentPage)
  route: /appointment/:id/edit — โหลดนัดจาก GET /appointment/:id แล้วบันทึกด้วย PATCH /appointment/:id
  HN ล็อกไว้ · VN เลือกจาก visit ของ HN นี้ได้ (เปลี่ยน VN → วันที่ออกนัด = วันนี้ ไม่ผูกกับวันที่ของ VN) · ส่งไป backend เฉพาะฟิลด์ที่เปลี่ยน
-->
<!-- ฟอนต์: Anuphan (หัวข้อ/ตัวเลข) + IBM Plex Sans Thai Looped (เนื้อหา) — ชุดเดียวกับ Dashboard
     ถ้าเครื่องใช้งานออกอินเทอร์เน็ตไม่ได้ ใช้ @fontsource/anuphan + @fontsource/ibm-plex-sans-thai-looped แทน -->
<style>
@import url("https://fonts.googleapis.com/css2?family=Anuphan:wght@500;600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600;700&display=swap");
</style>

<template>
  <q-page
    class="ap-page ap-create-page ap-edit-page"
    :class="{ 'ap-edit-page--readonly': readonly }"
  >
    <div class="ap-create">
      <!-- ===================== Hero ===================== -->
      <header class="ap-hero ap-create__hero">
        <div class="ap-hero__top">
          <div class="ap-hero__text">
            <button
              type="button"
              class="ap-create__back ap-edit-back"
              @click="requestCloseForm"
            >
              <q-icon name="arrow_back" size="16px" /> กลับไปรายการนัด
            </button>
            <div class="ap-edit-hero">
              <span
                class="ap-edit-hero__avatar"
                :class="patientSex ? `ap-edit-hero__avatar--${patientSex}` : ''"
                aria-hidden="true"
              >
                <q-skeleton v-if="loading" type="circle" size="56px" />
                <template v-else>{{ patientInitial }}</template>
              </span>
              <div class="ap-edit-hero__heading">
                <p class="ap-edit-hero__eyebrow ap-brand">
                  <span class="ap-brand__mark"
                    >HepCare<span aria-hidden="true">+</span></span
                  >
                  <span class="ap-brand__tag">{{
                    readonly ? "รายละเอียดนัดหมาย" : "แก้ไขนัดหมาย"
                  }}</span>
                  <span v-if="original" class="ap-edit-id">#{{ oappId }}</span>
                  <span v-if="readonly && original" class="ap-edit-ro-chip"
                    ><q-icon name="lock" size="12px" /> ดูอย่างเดียว</span
                  >
                </p>
                <h1 class="ap-hero__title">
                  <q-skeleton v-if="loading" type="text" width="220px" dark />
                  <template v-else>{{
                    original
                      ? patientName
                      : readonly
                        ? "รายละเอียดนัดหมาย"
                        : "แก้ไขนัดหมาย"
                  }}</template>
                </h1>
                <p class="ap-hero__sub">
                  <template v-if="readonly">ดูข้อมูลนัดอย่างเดียว</template>
                  <template v-else
                    >แก้ได้เฉพาะสถานะนัด — ข้อมูลอื่นดูได้อย่างเดียว</template
                  >
                </p>
              </div>
            </div>
          </div>
          <span class="ap-create__hero-icon" aria-hidden="true"
            ><q-icon
              :name="readonly ? 'visibility' : 'edit_calendar'"
              size="30px"
          /></span>
        </div>

        <!-- ข้อมูลนัดเดิมแบบย่อ -->
        <ul v-if="original" class="ap-edit-facts" aria-label="ข้อมูลนัดเดิม">
          <li v-for="f in heroFacts" :key="f.key" class="ap-edit-facts__item">
            <span class="ap-edit-facts__icon" aria-hidden="true"
              ><q-icon :name="f.icon" size="16px"
            /></span>
            <span class="ap-edit-facts__text">
              <small>{{ f.label }}</small>
              <b :class="{ 'ap-mono': f.mono }">{{ f.value }}</b>
            </span>
          </li>
        </ul>

        <template v-if="original">
          <!-- ทางลัดไปแต่ละส่วน (จุดสีส้ม = แก้แล้ว) -->
          <ol class="ap-steps" aria-label="ส่วนของฟอร์ม">
            <li
              v-for="sec in sections"
              :key="sec.key"
              class="ap-steps__item"
              :class="{ 'ap-steps__item--changed': sec.changed }"
            >
              <a
                :href="`#ap-sec-${sec.key}`"
                class="ap-steps__link"
                @click.prevent="scrollToSection(sec.key)"
              >
                <span class="ap-steps__dot"
                  ><q-icon :name="sec.changed ? 'edit' : sec.icon" size="14px"
                /></span>
                <span class="ap-steps__label">{{ sec.label }}</span>
              </a>
            </li>
          </ol>
          <div
            v-if="readonly"
            class="ap-edit-banner ap-edit-banner--readonly"
            role="status"
          >
            <q-icon name="lock" size="18px" />
            <span>
              โหมดดูอย่างเดียว · ออกนัดโดย
              <b>{{ original?.app_user || "ไม่ระบุ" }}</b>
              <template v-if="viewOnlyReason"> — {{ viewOnlyReason }}</template>
            </span>
            <button
              v-if="canEdit"
              type="button"
              class="ap-edit-banner__reset"
              @click="switchToEdit"
            >
              <q-icon name="edit" size="15px" /> แก้ไขนัดนี้
            </button>
          </div>
          <div
            v-else
            class="ap-edit-banner"
            :class="{ 'ap-edit-banner--dirty': changeCount > 0 }"
            role="status"
          >
            <q-icon :name="changeCount ? 'pending' : 'task_alt'" size="18px" />
            <span v-if="changeCount"
              >แก้ไขแล้ว <b>{{ changeCount }}</b> รายการ — ยังไม่ได้บันทึก</span
            >
            <span v-else
              >ยังไม่มีการเปลี่ยนแปลง — แก้ช่องไหน ช่องนั้นจะเป็นสีส้ม</span
            >
            <button
              v-if="changeCount"
              type="button"
              class="ap-edit-banner__reset"
              :disabled="saving"
              @click="resetAll"
            >
              <q-icon name="restart_alt" size="15px" /> คืนค่าเดิมทั้งหมด
            </button>
          </div>
        </template>
      </header>

      <!-- ===================== กำลังโหลด ===================== -->
      <div v-if="loading" class="ap-create__layout" aria-busy="true">
        <div class="ap-create__main">
          <div v-for="i in 3" :key="i" class="ap-create__card">
            <div class="row items-center no-wrap q-gutter-sm">
              <q-skeleton type="QAvatar" size="32px" />
              <div class="col">
                <q-skeleton type="text" width="40%" /><q-skeleton
                  type="text"
                  width="65%"
                />
              </div>
            </div>
            <div class="ap-edit-skel-grid">
              <q-skeleton type="QInput" />
              <q-skeleton type="QInput" />
            </div>
          </div>
        </div>
        <aside class="ap-create__aside">
          <div class="ap-summary">
            <q-skeleton height="220px" class="ap-edit-skel" />
          </div>
        </aside>
      </div>

      <!-- ===================== โหลดไม่สำเร็จ / ไม่พบนัด ===================== -->
      <section
        v-else-if="loadError"
        class="ap-create__card ap-edit-error"
        role="alert"
      >
        <span
          class="ap-confirm__icon ap-confirm__icon--warning"
          aria-hidden="true"
        >
          <q-icon :name="notFound ? 'event_busy' : 'cloud_off'" size="30px" />
        </span>
        <h2 class="ap-dialog__title">
          {{
            notFound
              ? `ไม่พบนัดเลขที่ ${oappId || "—"}`
              : "โหลดข้อมูลนัดไม่สำเร็จ"
          }}
        </h2>
        <p class="ap-confirm__text">{{ loadError }}</p>
        <div class="ap-edit-error__btns">
          <q-btn
            outline
            no-caps
            icon="arrow_back"
            label="กลับไปรายการนัด"
            class="ap-create__cancel"
            @click="leave"
          />
          <q-btn
            v-if="!notFound"
            unelevated
            no-caps
            icon="refresh"
            label="ลองใหม่"
            class="ap-btn-primary"
            @click="load"
          />
        </div>
      </section>

      <!-- ===================== ฟอร์ม ===================== -->
      <q-form
        v-else-if="original"
        ref="formRef"
        greedy
        novalidate
        class="ap-form ap-create__form"
        @submit="submitForm"
        @keydown.ctrl.enter.prevent="formRef?.submit()"
        @keydown.meta.enter.prevent="formRef?.submit()"
      >
        <div class="ap-create__layout">
          <div class="ap-create__main">
            <!-- 1) ผู้ป่วย + ข้อมูลที่ล็อก -->
            <section
              id="ap-sec-patient"
              class="ap-create__card ap-edit-card--locked"
              :class="{ 'ap-edit-card--changed': sectionChanged('patient') }"
            >
              <header class="ap-card-head">
                <span class="ap-card-head__num" aria-hidden="true"
                  ><q-icon name="person" size="16px"
                /></span>
                <div class="ap-card-head__text">
                  <h3 class="ap-card-head__title">
                    <q-icon name="person" size="18px" /> ผู้ป่วยและการออกนัด
                  </h3>
                  <p class="ap-card-head__sub">
                    HN แก้ไม่ได้ — ถ้าผิดคน ให้ลบนัดแล้วเพิ่มนัดใหม่ · VN
                    เลือกจากการมารับบริการของผู้ป่วยได้
                  </p>
                </div>
                <q-btn
                  v-if="sectionChanged('patient')"
                  flat
                  dense
                  no-caps
                  icon="undo"
                  label="คืนค่าเดิม"
                  class="ap-edit-undo"
                  @click="resetSection('patient')"
                />
              </header>

              <div v-if="patient" class="ap-patient">
                <div class="ap-patient__head">
                  <span class="ap-patient__avatar" aria-hidden="true"
                    ><q-icon name="person" size="20px"
                  /></span>
                  <div class="ap-stack ap-patient__id">
                    <span class="ap-name">
                      {{ fullName(patient) }}
                      <span
                        v-if="patientSex"
                        class="ap-sex"
                        :class="`ap-sex--${patientSex}`"
                        >{{ sexText(patientSex) }}</span
                      >
                    </span>
                    <span class="ap-sub">
                      HN
                      <span class="ap-mono">{{
                        patient.hn || original.hn || "—"
                      }}</span>
                    </span>
                  </div>
                </div>
                <div class="ap-grid">
                  <div class="ap-field">
                    <span class="ap-label">เลขบัตรประชาชน</span>
                    <span class="ap-value ap-mono">{{
                      maskCid(patient.cid)
                    }}</span>
                  </div>
                  <div class="ap-field">
                    <span class="ap-label">วันเกิด (อายุ)</span>
                    <span class="ap-value">
                      {{ formatDate(patient.birthday) }}
                      <span v-if="patient.birthday" class="ap-muted"
                        >({{ ageText(patient.birthday) }})</span
                      >
                    </span>
                  </div>
                  <div class="ap-field">
                    <span class="ap-label">เบอร์มือถือ</span>
                    <span class="ap-value">
                      <a
                        v-if="patientPhone"
                        :href="`tel:${patientPhone}`"
                        class="ap-link"
                        >{{ formatPhone(patientPhone) }}</a
                      >
                      <span v-else class="ap-muted">ไม่มีข้อมูล</span>
                    </span>
                  </div>
                  <div class="ap-field">
                    <span class="ap-label">เบอร์บ้าน</span>
                    <span class="ap-value">
                      <a
                        v-if="patientHometel"
                        :href="`tel:${patientHometel}`"
                        class="ap-link"
                        >{{ formatPhone(patientHometel) }}</a
                      >
                      <span v-else class="ap-muted">ไม่มีข้อมูล</span>
                    </span>
                  </div>
                  <div class="ap-field ap-field--full">
                    <span class="ap-label">ที่อยู่</span>
                    <span class="ap-value">
                      <template v-if="patientAddress">{{
                        patientAddress
                      }}</template>
                      <span v-else class="ap-muted">ไม่มีข้อมูล</span>
                    </span>
                  </div>
                </div>
              </div>

              <!-- VN ที่ออกนัด: เลือกจาก visit ของ HN นี้ · ล้าง = ไม่ผูกกับ visit -->
              <q-select
                :readonly="fieldLocked"
                :model-value="form.vn"
                :options="visitOptions"
                label="VN ที่ออกนัด"
                outlined
                emit-value
                map-options
                clearable
                use-input
                fill-input
                hide-selected
                input-debounce="0"
                new-value-mode="add-unique"
                options-dense
                :maxlength="FIELD_MAX.vn"
                :loading="visitLoading"
                :rules="fieldLocked ? [] : rules.vn"
                lazy-rules
                :hint="vnHint"
                :class="['ap-mono-input', { 'ap-changed': isChanged('vn') }]"
                @update:model-value="onVnChange"
                @filter="filterVisits"
              >
                <template #prepend
                  ><q-icon
                    name="confirmation_number"
                    size="20px"
                    class="ap-muted"
                /></template>
                <template #option="{ itemProps, opt, selected }">
                  <q-item v-bind="itemProps" class="ap-doctor-opt">
                    <q-item-section avatar>
                      <span
                        class="ap-doctor-opt__avatar"
                        :class="{ 'ap-doctor-opt__avatar--on': selected }"
                      >
                        <q-icon
                          :name="selected ? 'check' : 'event'"
                          size="16px"
                        />
                      </span>
                    </q-item-section>
                    <q-item-section>
                      <q-item-label class="ap-doctor-opt__name ap-mono">{{
                        opt.value
                      }}</q-item-label>
                      <q-item-label caption class="ap-doctor-opt__meta">{{
                        opt.caption
                      }}</q-item-label>
                    </q-item-section>
                  </q-item>
                </template>
                <template #no-option>
                  <q-item dense>
                    <q-item-section class="ap-muted">
                      {{
                        visitLoading
                          ? "กำลังโหลด..."
                          : "ไม่พบการมารับบริการ — พิมพ์ VN แล้วกด Enter"
                      }}
                    </q-item-section>
                  </q-item>
                </template>
              </q-select>

              <dl class="ap-edit-locked">
                <div
                  v-for="item in lockedItems"
                  :key="item.label"
                  class="ap-edit-locked__item"
                >
                  <dt>
                    <q-icon :name="item.icon" size="15px" /> {{ item.label }}
                  </dt>
                  <dd
                    :class="{ 'ap-mono': item.mono, 'ap-muted': !item.value }"
                  >
                    {{ item.value || item.empty }}
                  </dd>
                </div>
              </dl>
            </section>

            <!-- 2) วันและเวลานัด -->
            <section
              id="ap-sec-date"
              class="ap-create__card"
              :class="{ 'ap-edit-card--changed': sectionChanged('date') }"
            >
              <header class="ap-card-head">
                <span class="ap-card-head__num" aria-hidden="true">1</span>
                <div class="ap-card-head__text">
                  <h3 class="ap-card-head__title">
                    <q-icon name="event" size="18px" /> วันและเวลานัด
                  </h3>
                  <p class="ap-card-head__sub">
                    เดิม: {{ formatDateLong(original.nextdate)
                    }}{{
                      original.nexttime ? ` · ${original.nexttime} น.` : ""
                    }}
                  </p>
                </div>
                <q-btn
                  v-if="sectionChanged('date')"
                  flat
                  dense
                  no-caps
                  icon="undo"
                  label="คืนค่าเดิม"
                  class="ap-edit-undo"
                  @click="resetSection('date')"
                />
              </header>
              <div class="ap-form-grid ap-form-grid--2">
                <q-input
                  :readonly="fieldLocked"
                  v-model="form.nextdate"
                  type="date"
                  label="วันนัด *"
                  stack-label
                  dense
                  outlined
                  :class="{ 'ap-changed': isChanged('nextdate') }"
                  :min="minNextdate"
                  :rules="fieldLocked ? [] : rules.nextdate"
                  :hint="nextdateHint"
                />
                <q-input
                  :readonly="fieldLocked"
                  v-model="form.nexttime"
                  type="time"
                  label="เวลานัด *"
                  stack-label
                  dense
                  outlined
                  :class="{ 'ap-changed': isChanged('nexttime') }"
                  :rules="fieldLocked ? [] : rules.nexttime"
                  lazy-rules
                  :hint="
                    isChanged('nexttime') && original.nexttime
                      ? `เดิม ${original.nexttime} น.`
                      : undefined
                  "
                />
              </div>
              <div v-if="!fieldLocked" class="ap-quick-row">
                <div class="ap-quick">
                  <span class="ap-label">เลื่อนเป็นอีก</span>
                  <button
                    v-for="m in QUICK_MONTHS"
                    :key="m"
                    type="button"
                    class="ap-quick__chip"
                    :class="{ 'ap-quick__chip--active': isQuickMonth(m) }"
                    :aria-pressed="isQuickMonth(m)"
                    @click="setNextInMonths(m)"
                  >
                    {{ m }} เดือน
                  </button>
                </div>
                <div class="ap-quick">
                  <span class="ap-label">เวลา</span>
                  <button
                    v-for="t in QUICK_TIMES"
                    :key="t"
                    type="button"
                    class="ap-quick__chip"
                    :class="{ 'ap-quick__chip--active': form.nexttime === t }"
                    :aria-pressed="form.nexttime === t"
                    @click="form.nexttime = t"
                  >
                    {{ t }}
                  </button>
                </div>
              </div>
              <!-- เดิม → ใหม่ (เห็นชัดทันทีบนมือถือ ไม่ต้องเลื่อนไปดูสรุป) -->
              <transition name="ap-fade">
                <div
                  v-if="sectionChanged('date')"
                  class="ap-edit-compare"
                  role="status"
                >
                  <div class="ap-edit-compare__box ap-edit-compare__box--old">
                    <small>เดิม</small>
                    <b>{{ formatDate(original.nextdate) }}</b>
                    <span>{{
                      original.nexttime
                        ? `${original.nexttime} น.`
                        : "ไม่ระบุเวลา"
                    }}</span>
                  </div>
                  <span class="ap-edit-compare__arrow" aria-hidden="true"
                    ><q-icon name="arrow_forward" size="18px"
                  /></span>
                  <div class="ap-edit-compare__box ap-edit-compare__box--new">
                    <small>ใหม่</small>
                    <b>{{
                      form.nextdate ? formatDate(form.nextdate) : "ยังไม่เลือก"
                    }}</b>
                    <span>
                      {{
                        form.nexttime ? `${form.nexttime} น.` : "ไม่ระบุเวลา"
                      }}
                      <template v-if="summaryDate?.relative">
                        · {{ summaryDate.relative }}</template
                      >
                    </span>
                  </div>
                </div>
              </transition>
              <div v-if="nextdateWarning" class="ap-form-warn" role="status">
                <q-icon name="warning_amber" size="16px" />
                {{ nextdateWarning }}
              </div>
            </section>

            <!-- 3) สถานะ + แพทย์ -->
            <section
              id="ap-sec-doctor"
              class="ap-create__card"
              :class="{ 'ap-edit-card--changed': sectionChanged('doctor') }"
            >
              <header class="ap-card-head">
                <span class="ap-card-head__num" aria-hidden="true">2</span>
                <div class="ap-card-head__text">
                  <h3 class="ap-card-head__title">
                    <q-icon name="medical_services" size="18px" /> สถานะ แพทย์
                    <span class="ap-nowrap">และรายละเอียดนัด</span>
                  </h3>
                  <p class="ap-card-head__sub">
                    อัปเดตสถานะเมื่อผู้ป่วยมาตามนัด ขาดนัด หรือรักษาหาย
                  </p>
                </div>
                <q-btn
                  v-if="sectionChanged('doctor')"
                  flat
                  dense
                  no-caps
                  icon="undo"
                  label="คืนค่าเดิม"
                  class="ap-edit-undo"
                  @click="resetSection('doctor')"
                />
              </header>

              <!-- เลือกสถานะแบบปุ่ม (กดง่ายบนมือถือ) -->
              <div
                class="ap-edit-status"
                role="radiogroup"
                aria-label="สถานะนัด"
              >
                <button
                  v-for="(opt, i) in STATUS_OPTIONS"
                  :key="opt.value"
                  :ref="el => setStatusBtn(el, i)"
                  type="button"
                  role="radio"
                  :tabindex="statusTabIndex(opt.value, i)"
                  @keydown="onStatusKey($event, i)"
                  class="ap-edit-status__btn"
                  :class="[
                    `ap-edit-status__btn--${opt.tone}`,
                    { 'ap-edit-status__btn--on': form.status === opt.value }
                  ]"
                  :aria-checked="form.status === opt.value"
                  :aria-readonly="readonly"
                  :disabled="readonly && form.status !== opt.value"
                  @click="pickStatus(opt.value)"
                >
                  <span class="ap-edit-status__ico" aria-hidden="true">
                    <q-icon
                      :name="form.status === opt.value ? 'check' : opt.icon"
                      size="17px"
                    />
                  </span>
                  <span class="ap-edit-status__text">{{ opt.label }}</span>
                  <span
                    v-if="original.status === opt.value"
                    class="ap-edit-status__was"
                    >เดิม</span
                  >
                </button>
              </div>
              <p v-if="!form.status && !readonly" class="ap-edit-note">
                <q-icon name="info" size="15px" /> นัดนี้ยังไม่มีสถานะ —
                เลือกเพื่อบันทึก (ไม่เลือกก็บันทึกส่วนอื่นได้)
              </p>

              <div class="ap-form-grid ap-form-grid--1 ap-form-lg">
                <!-- สถานะ "อื่นๆ" → ต้องระบุรายละเอียด (note3 ใน db2) -->
                <transition name="ap-fade">
                  <q-input
                    :readonly="readonly"
                    v-if="isOtherStatus"
                    v-model="form.note3"
                    type="textarea"
                    label="ระบุรายละเอียดสถานะ *"
                    placeholder="เช่น ส่งต่อโรงพยาบาลอื่น, ย้ายที่อยู่"
                    outlined
                    autogrow
                    clearable
                    counter
                    :maxlength="FIELD_MAX.note3"
                    input-class="ap-textarea"
                    :rules="rules.otherNote"
                    lazy-rules
                    :class="{ 'ap-changed': isChanged('note3') }"
                  >
                    <template #prepend
                      ><q-icon name="edit_note" size="20px" class="ap-muted"
                    /></template>
                  </q-input>
                </transition>

                <q-select
                  :readonly="fieldLocked"
                  v-model="form.doctor"
                  :options="doctors.filteredOptions.value"
                  label="แพทย์ผู้นัด *"
                  outlined
                  use-input
                  fill-input
                  hide-selected
                  input-debounce="0"
                  emit-value
                  map-options
                  new-value-mode="add-unique"
                  options-dense
                  :loading="doctors.loading.value"
                  :rules="fieldLocked ? [] : rules.doctor"
                  lazy-rules
                  :hint="doctors.hintOf(clean(form.doctor))"
                  :class="{ 'ap-changed': isChanged('doctor') }"
                  @filter="doctors.onFilter"
                >
                  <template #prepend>
                    <q-icon
                      name="medical_services"
                      size="20px"
                      class="ap-muted"
                    />
                  </template>
                  <template #option="{ itemProps, opt, selected }">
                    <q-item v-bind="itemProps" class="ap-doctor-opt">
                      <q-item-section avatar>
                        <span
                          class="ap-doctor-opt__avatar"
                          :class="{ 'ap-doctor-opt__avatar--on': selected }"
                        >
                          <q-icon
                            :name="selected ? 'check' : 'person'"
                            size="16px"
                          />
                        </span>
                      </q-item-section>
                      <q-item-section>
                        <q-item-label class="ap-doctor-opt__name">{{
                          opt.label
                        }}</q-item-label>
                        <q-item-label caption class="ap-doctor-opt__meta">
                          รหัส <span class="ap-mono">{{ opt.value }}</span>
                          <template v-if="opt.licenseno">
                            · ใบอนุญาต
                            <span class="ap-mono">{{ opt.licenseno }}</span>
                          </template>
                        </q-item-label>
                      </q-item-section>
                    </q-item>
                  </template>
                  <template #no-option>
                    <q-item dense>
                      <q-item-section class="ap-muted"
                        >ไม่พบในรายชื่อ — พิมพ์รหัสแพทย์แล้วกด
                        Enter</q-item-section
                      >
                    </q-item>
                  </template>
                </q-select>

                <q-input
                  :readonly="fieldLocked"
                  v-model="form.app_cause"
                  type="textarea"
                  label="สาเหตุนัด"
                  placeholder="เช่น ติดตามผลแล็บ, ตรวจ HCV viral load"
                  outlined
                  autogrow
                  clearable
                  counter
                  input-class="ap-textarea"
                  :maxlength="FIELD_MAX.app_cause"
                  :rules="fieldLocked ? [] : rules.app_cause"
                  lazy-rules
                  :class="{ 'ap-changed': isChanged('app_cause') }"
                >
                  <template #prepend
                    ><q-icon name="assignment" size="20px" class="ap-muted"
                  /></template>
                </q-input>
                <q-input
                  :readonly="fieldLocked"
                  v-model="form.contact_point"
                  label="จุดติดต่อ"
                  placeholder="เช่น คลินิกตับ, ห้องแล็บ"
                  outlined
                  clearable
                  :class="{ 'ap-changed': isChanged('contact_point') }"
                >
                  <template #prepend
                    ><q-icon name="place" size="20px" class="ap-muted"
                  /></template>
                </q-input>
              </div>
            </section>

            <!-- 4) หมายเหตุ -->
            <section
              id="ap-sec-note"
              class="ap-create__card"
              :class="{ 'ap-edit-card--changed': sectionChanged('note') }"
            >
              <header class="ap-card-head">
                <span class="ap-card-head__num" aria-hidden="true">3</span>
                <div class="ap-card-head__text">
                  <h3 class="ap-card-head__title">
                    <q-icon name="sticky_note_2" size="18px" />
                    หมายเหตุถึงผู้ป่วย
                  </h3>
                  <p class="ap-card-head__sub">
                    ไม่บังคับ — ข้อความที่จะพิมพ์ในใบนัด
                  </p>
                </div>
                <q-btn
                  v-if="sectionChanged('note')"
                  flat
                  dense
                  no-caps
                  icon="undo"
                  label="คืนค่าเดิม"
                  class="ap-edit-undo"
                  @click="resetSection('note')"
                />
              </header>
              <div
                v-if="NOTE_TEMPLATES.length && !fieldLocked"
                class="ap-quick"
              >
                <span class="ap-label">ข้อความสำเร็จรูป</span>
                <button
                  v-for="t in NOTE_TEMPLATES"
                  :key="t.label"
                  type="button"
                  class="ap-quick__chip"
                  @click="form.note1 = t.text"
                >
                  {{ t.label }}
                </button>
              </div>
              <div class="ap-form-grid ap-form-grid--1 ap-form-lg">
                <q-input
                  :readonly="fieldLocked"
                  v-model="form.note1"
                  type="textarea"
                  label="หมายเหตุ 1"
                  placeholder="เช่น งดน้ำงดอาหารหลังเที่ยงคืน"
                  outlined
                  autogrow
                  clearable
                  input-class="ap-textarea ap-textarea--lg"
                  :class="{ 'ap-changed': isChanged('note1') }"
                />
                <q-input
                  :readonly="fieldLocked"
                  v-model="form.note2"
                  type="textarea"
                  label="หมายเหตุ 2"
                  placeholder="เช่น นำบัตรประชาชนและใบนัดมาด้วย"
                  outlined
                  autogrow
                  clearable
                  input-class="ap-textarea ap-textarea--lg"
                  :class="{ 'ap-changed': isChanged('note2') }"
                />
              </div>
            </section>
          </div>

          <!-- ===================== สรุปการแก้ไข (ติดข้างบนจอกว้าง) ===================== -->
          <aside class="ap-create__aside" aria-label="สรุปการแก้ไข">
            <div class="ap-summary">
              <div class="ap-summary__head">
                <span class="ap-summary__eyebrow">นัดเลขที่ {{ oappId }}</span>
                <span
                  class="ap-summary__progress"
                  :class="{ 'ap-edit-count--dirty': changeCount > 0 }"
                >
                  {{
                    changeCount ? `แก้ ${changeCount} รายการ` : "ไม่มีการแก้ไข"
                  }}
                </span>
              </div>

              <!-- วันนัด (ใหม่) -->
              <div
                class="ap-summary__date"
                :class="{ 'ap-summary__date--empty': !summaryDate }"
              >
                <div class="ap-summary__cal" aria-hidden="true">
                  <span class="ap-summary__cal-month">{{
                    summaryDate?.month ?? "—"
                  }}</span>
                  <span class="ap-summary__cal-day">{{
                    summaryDate?.day ?? "?"
                  }}</span>
                </div>
                <div class="ap-summary__date-text">
                  <template v-if="summaryDate">
                    <b>{{ summaryDate.long }}</b>
                    <span>
                      <q-icon name="schedule" size="14px" />
                      {{
                        form.nexttime
                          ? `${form.nexttime} น.`
                          : "ยังไม่เลือกเวลา"
                      }}
                      <template v-if="summaryDate.relative">
                        · {{ summaryDate.relative }}</template
                      >
                    </span>
                  </template>
                  <template v-else>
                    <b>ยังไม่เลือกวันนัด</b>
                    <span
                      >เลือกวันหรือกดปุ่ม เลื่อนเป็นอีก 1 / 3 / 6 เดือน</span
                    >
                  </template>
                </div>
              </div>

              <!-- รายการที่เปลี่ยน: เดิม → ใหม่ -->
              <div v-if="diffs.length" class="ap-edit-diff">
                <span class="ap-summary__label">สิ่งที่จะเปลี่ยน</span>
                <ul>
                  <li v-for="d in diffs" :key="d.key">
                    <span class="ap-edit-diff__label">{{ d.label }}</span>
                    <span class="ap-edit-diff__vals">
                      <s class="ap-edit-diff__old">{{ d.from }}</s>
                      <q-icon
                        name="arrow_forward"
                        size="14px"
                        class="ap-muted"
                      />
                      <b class="ap-edit-diff__new">{{ d.to }}</b>
                    </span>
                  </li>
                </ul>
              </div>
              <ul v-else class="ap-summary__list">
                <li>
                  <span class="ap-summary__icon"
                    ><q-icon name="medical_services" size="18px"
                  /></span>
                  <div class="ap-summary__item">
                    <span class="ap-summary__label">แพทย์ผู้นัด</span>
                    <span class="ap-summary__value">{{
                      doctorLabel || "—"
                    }}</span>
                  </div>
                </li>
                <li>
                  <span class="ap-summary__icon"
                    ><q-icon
                      :name="
                        form.status ? statusMeta(form.status).icon : 'flag'
                      "
                      size="18px"
                  /></span>
                  <div class="ap-summary__item">
                    <span class="ap-summary__label">สถานะนัด</span>
                    <span class="ap-summary__value">{{
                      form.status
                        ? statusMeta(form.status).label
                        : "ยังไม่มีสถานะ"
                    }}</span>
                  </div>
                </li>
              </ul>

              <div v-if="readonly" class="ap-summary__actions">
                <q-btn
                  v-if="canEdit"
                  unelevated
                  no-caps
                  icon="edit"
                  label="แก้ไขนัดนี้"
                  class="ap-btn-primary ap-summary__save"
                  @click="switchToEdit"
                />
                <q-btn
                  flat
                  no-caps
                  icon="arrow_back"
                  label="กลับไปรายการนัด"
                  class="ap-summary__cancel"
                  @click="leave"
                />
              </div>
              <div v-else class="ap-summary__actions">
                <q-btn
                  unelevated
                  no-caps
                  icon="save"
                  type="submit"
                  class="ap-btn-primary ap-summary__save"
                  :label="
                    changeCount
                      ? `บันทึกการแก้ไข (${changeCount})`
                      : 'บันทึกการแก้ไข'
                  "
                  :loading="saving"
                  :disable="!changeCount"
                />
                <q-btn
                  v-if="changeCount"
                  flat
                  no-caps
                  icon="restart_alt"
                  label="คืนค่าเดิมทั้งหมด"
                  class="ap-summary__cancel"
                  :disable="saving"
                  @click="resetAll"
                />
                <q-btn
                  flat
                  no-caps
                  label="ยกเลิก"
                  class="ap-summary__cancel"
                  :disable="saving"
                  @click="requestCloseForm"
                />
                <span class="ap-summary__hint"
                  ><q-icon name="keyboard" size="14px" /> Ctrl + Enter
                  เพื่อบันทึก</span
                >
              </div>
            </div>
          </aside>
        </div>

        <!-- แถบปุ่มติดล่าง (จอแคบ — จอกว้างใช้ปุ่มในสรุป) -->
        <div class="ap-create__actions">
          <div class="ap-create__actions-info">
            <b>{{ summaryDate ? summaryDate.short : "ยังไม่เลือกวันนัด" }}</b>
            <span v-if="readonly">ดูอย่างเดียว</span>
            <span v-else>{{
              changeCount
                ? `แก้ไขแล้ว ${changeCount} รายการ`
                : "ยังไม่มีการเปลี่ยนแปลง"
            }}</span>
          </div>
          <div v-if="readonly" class="ap-create__actions-btns">
            <q-btn
              outline
              no-caps
              icon="arrow_back"
              label="กลับ"
              class="ap-create__cancel"
              @click="leave"
            />
            <q-btn
              v-if="canEdit"
              unelevated
              no-caps
              icon="edit"
              label="แก้ไขนัดนี้"
              class="ap-btn-primary"
              @click="switchToEdit"
            />
          </div>
          <div v-else class="ap-create__actions-btns">
            <q-btn
              outline
              no-caps
              icon="close"
              label="ยกเลิก"
              class="ap-create__cancel"
              :disable="saving"
              @click="requestCloseForm"
            />
            <q-btn
              unelevated
              no-caps
              icon="save"
              type="submit"
              class="ap-btn-primary"
              :label="changeCount ? `บันทึก (${changeCount})` : 'บันทึก'"
              :loading="saving"
              :disable="!changeCount"
            />
          </div>
        </div>
      </q-form>

      <!-- ===================== Dialog: ทิ้งการแก้ไข ===================== -->
      <q-dialog v-model="discardOpen">
        <q-card
          class="ap-dialog ap-dialog--sm"
          role="alertdialog"
          aria-labelledby="ap-discard-title"
        >
          <q-card-section class="ap-confirm">
            <span
              class="ap-confirm__icon ap-confirm__icon--warning"
              aria-hidden="true"
            >
              <q-icon name="edit_off" size="28px" />
            </span>
            <h2 id="ap-discard-title" class="ap-dialog__title">
              ทิ้งการแก้ไข?
            </h2>
            <p class="ap-confirm__text">
              แก้ไขไว้ {{ changeCount }} รายการและยังไม่ได้บันทึก —
              ถ้าออกตอนนี้การแก้ไขจะหายไป
            </p>
          </q-card-section>
          <q-card-actions align="right" class="ap-dialog__actions">
            <q-btn
              v-close-popup
              flat
              no-caps
              label="กลับไปแก้ต่อ"
              color="primary"
            />
            <q-btn
              unelevated
              no-caps
              color="negative"
              label="ทิ้งการแก้ไข"
              @click="closeForm"
            />
          </q-card-actions>
        </q-card>
      </q-dialog>
    </div>
  </q-page>
</template>

<script setup lang="ts">
/**
 * EditAppointmentPage — แก้ไขนัดหมาย 1 รายการ
 *
 * ขั้นตอน:  GET /appointment/:id  →  ฟอร์ม (ค่าเดิม)  →  PATCH /appointment/:id (เฉพาะฟิลด์ที่เปลี่ยน)
 * ล็อก:     HN / VN / วันที่ออกนัด / ผู้บันทึกนัด (UpdateAppointmentDto ไม่รับ)
 * กันหาย:   ออกจากหน้า / ปิดแท็บ ระหว่างแก้ → ถามยืนยันก่อน
 */
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch
} from "vue";
import { onBeforeRouteLeave, useRoute, useRouter } from "vue-router";
import { useQuasar, type QForm } from "quasar";
import { isAxiosError } from "axios";
import { api } from "../boot/axios";

/* =====================================================================
 * ค่าคงที่
 * ===================================================================== */

/** path ของหน้ารายการนัด — ต้องตรงกับ router/routes.ts */
const APPOINTMENT_PATH = "/appointment";

/** ความยาวสูงสุดของฟิลด์ (ตรงกับ UpdateAppointmentDto) */
const FIELD_MAX = {
  vn: 13,
  doctor: 10,
  app_cause: 250,
  note3: 255
} as const;

const QUICK_MONTHS = [1, 3, 6] as const;
/** TODO: ปรับตามเวลาคลินิกจริง */
const QUICK_TIMES = ["08:30", "09:00", "10:00", "13:00"] as const;
/** วันนัดห่างเกินกี่วันถือว่าผิดปกติ (เตือน — ไม่บล็อก) */
const FAR_NEXTDATE_DAYS = 400;
/** TODO: ใส่ข้อความจริงของคลินิก — ปุ่มที่ text ว่างจะถูกซ่อน */
const NOTE_TEMPLATES = [
  { label: "นำบัตร + ใบนัด", text: "" },
  { label: "งดน้ำงดอาหาร", text: "" }
].filter(t => t.text.trim() !== "");

/* =====================================================================
 * Types จาก API (เฉพาะฟิลด์ที่หน้านี้ใช้)
 * ===================================================================== */

type Sex = "1" | "2";

interface PersonName {
  pname: string | null;
  fname: string | null;
  lname: string | null;
}

interface ApiPatient extends PersonName {
  hn: string | null;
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

interface ApiAppointment {
  oapp_id: number;
  hn: string | null;
  vn: string | null;
  vstdate: string | null;
  nextdate: string | null;
  /** "HH:mm:ss" */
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
  /** สถานะนัด (db2) — นัดเก่าที่ยังไม่บันทึกสถานะ = null */
  appointment_status?: string | null;
  /** รายละเอียดสถานะ "อื่นๆ" */
  note3?: string | null;
  /** backend ใหม่: แถว db2.appointment ทั้งก้อน (หรือรหัสสถานะ) */
  status?: ApiStatusRecord | string | null;
}

/** แถว db2.appointment — ชื่อฟิลด์ต่างกันตามรุ่น backend จึงรับไว้หลายชื่อ */
interface ApiStatusRecord {
  status?: string | null;
  appointmentStatus?: string | null;
  appointment_status?: string | null;
  note3?: string | null;
  comment?: string | null;
}

const doctorOf = (a: ApiAppointment | null | undefined): ApiDoctor | null =>
  a?.doctorProfile ?? a?.doctorInfo ?? null;

/** รหัสสถานะ + รายละเอียด "อื่นๆ" จาก API ทั้งรูปแบบเดิมและใหม่ */
function statusOf(a: ApiAppointment): { code: string | null; note: string } {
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
    note: a.note3 ?? rec?.note3 ?? rec?.comment ?? ""
  };
}

/** "09:00:00" หรือ "1970-01-01T09:00:00.000Z" → "09:00" (ไม่แปลง timezone) */
function hmOf(value: string | null | undefined): string {
  const m = /(?:^|T)(\d{2}):(\d{2})/.exec(value ?? "");
  return m ? `${m[1]}:${m[2]}` : "";
}

/** app_user ที่บันทึกผิดจากบั๊กเดิม ("undefined" / "[object Object]") ถือว่าไม่มี */
function cleanAppUser(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  return ["undefined", "null", "[object Object]"].includes(v) ? "" : v;
}

/** GET /appointment/:id — รองรับทั้ง { appointment } และ object ตรง ๆ */
type ApiAppointmentResponse =
  | { appointment?: ApiAppointment | null }
  | ApiAppointment
  | null;

/** object นี้คือนัดเอง (มี oapp_id) ไม่ใช่ตัวห่อ { appointment } */
function isApiAppointment(v: unknown): v is ApiAppointment {
  return !!v && typeof v === "object" && "oapp_id" in v;
}

/** แกะนัดออกจาก response ทั้ง 2 รูปแบบ */
function unwrapAppointment(
  data: ApiAppointmentResponse | undefined
): ApiAppointment | null {
  if (!data) return null;
  if (isApiAppointment(data)) return data;
  return (data as { appointment?: ApiAppointment | null }).appointment ?? null;
}

interface ApiMutationResponse {
  appointment?: ApiAppointment;
  message?: string;
}

/* =====================================================================
 * วันที่ — สตริง 'YYYY-MM-DD' ตามเวลาไทย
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
const MS_PER_DAY = 86_400_000;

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

/** + n เดือน (วันเกินสิ้นเดือน → วันสุดท้ายของเดือน) */
function addMonths(ymd: string, months: number): string {
  const p = partsOf(ymd);
  if (!p) return ymd;
  const lastDay = new Date(Date.UTC(p.y, p.m + months, 0)).getUTCDate();
  return new Date(Date.UTC(p.y, p.m - 1 + months, Math.min(p.d, lastDay)))
    .toISOString()
    .slice(0, 10);
}

/** + n วัน */
function addDays(ymd: string, days: number): string {
  const p = partsOf(ymd);
  if (!p) return ymd;
  return new Date(Date.UTC(p.y, p.m - 1, p.d + days))
    .toISOString()
    .slice(0, 10);
}

/** จำนวนวันจากวันนี้ (ลบ = ผ่านมาแล้ว) */
function daysFromToday(value: string | null | undefined): number | null {
  const target = partsOf(value);
  const today = partsOf(todayYmd());
  return target && today
    ? Math.round((utcMs(target) - utcMs(today)) / MS_PER_DAY)
    : null;
}

/** 0 = อาทิตย์ */
function weekdayOf(value: string | null | undefined): number | null {
  const p = partsOf(value);
  return p ? new Date(utcMs(p)).getUTCDay() : null;
}

/** "5 พ.ย. 2569" */
function formatDate(value: string | null | undefined): string {
  const p = partsOf(value);
  return p ? `${p.d} ${TH_MONTHS[p.m - 1]} ${toBuddhistYear(p.y)}` : "—";
}

/** "วันพฤหัสบดีที่ 5 พฤศจิกายน 2569" */
function formatDateLong(value: string | null | undefined): string {
  const p = partsOf(value);
  if (!p) return "—";
  return `วัน${TH_DAYS[new Date(utcMs(p)).getUTCDay()]}ที่ ${p.d} ${TH_MONTHS_LONG[p.m - 1]} ${toBuddhistYear(p.y)}`;
}

/** อายุเต็มปีเทียบกับวันนี้ */
function ageText(birthday: string | null | undefined): string {
  const b = partsOf(birthday);
  const t = partsOf(todayYmd());
  if (!b || !t) return "—";
  const age = t.y - b.y - (t.m < b.m || (t.m === b.m && t.d < b.d) ? 1 : 0);
  return age >= 0 ? `${age} ปี` : "—";
}

/* =====================================================================
 * ฟอร์แมตทั่วไป
 * ===================================================================== */

const countFmt = new Intl.NumberFormat("th-TH");
const formatCount = (n: number): string => countFmt.format(n);

/** ตัดช่องว่างหัวท้าย (null / undefined = "") */
const clean = (v: unknown): string => String(v ?? "").trim();

/** ความยาว HN ของโรงพยาบาล — เหมือนหน้าเพิ่มนัด (35608 → 0035608) */
const HN_LENGTH = 7;

/** เติมศูนย์หน้า HN ให้ครบ — ใช้แบบเดียวกับหน้าเพิ่มนัด ก่อนค้น /opdscreen?hn= */
function padHn(hn: string | null | undefined): string {
  const t = (hn ?? "").trim();
  return /^\d+$/.test(t) && t.length < HN_LENGTH
    ? t.padStart(HN_LENGTH, "0")
    : t;
}

/** ข้อความยาว → ตัดให้สั้นในสรุป */
const truncate = (s: string, n = 40): string =>
  s.length > n ? `${s.slice(0, n)}…` : s;

function fullName(p: PersonName | null | undefined): string {
  if (!p) return "—";
  return `${p.pname ?? ""}${p.fname ?? ""} ${p.lname ?? ""}`.trim() || "—";
}

function normalizeSex(sex: unknown): Sex | null {
  const s = clean(sex);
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

/**
 * ชื่อแพทย์ HOSxP "ชื่อ  สกุล,ตำแหน่ง"
 *   คำย่อ (พญ / นพ ...)        → "พญ.ชื่อ สกุล"
 *   คำเต็ม (พยาบาล / เภสัชกร) → "ชื่อ สกุล (พยาบาล)"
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
      return clean(err.response.data?.message) || "ไม่มีสิทธิ์ทำรายการนี้";
    const msg = err.response?.data?.message;
    if (Array.isArray(msg) && msg.length) return msg.join(", ");
    if (typeof msg === "string" && msg) return msg;
    if (!err.response) return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง";
    return fallback;
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

/* =====================================================================
 * สถานะนัด (db2.appointment · enum AppointmentStatus)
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

const STATUS_OPTIONS: readonly StatusMeta[] = APPOINTMENT_STATUSES.map(
  s => STATUS_META[s]
);

const isAppointmentStatus = (v: unknown): v is AppointmentStatus =>
  typeof v === "string" &&
  (APPOINTMENT_STATUSES as readonly string[]).includes(v);

const statusMeta = (s: AppointmentStatus): StatusMeta => STATUS_META[s];

/* =====================================================================
 * ฟอร์มแก้ไขนัด (ตรงกับ UpdateAppointmentDto)
 * ===================================================================== */

interface EditForm {
  /** VN ที่ออกนัด — "" = ไม่ผูกกับ visit */
  vn: string;
  nextdate: string;
  nexttime: string;
  doctor: string;
  app_cause: string;
  contact_point: string;
  note1: string;
  note2: string;
  status: AppointmentStatus | null;
  /** รายละเอียดสถานะ "อื่นๆ" */
  note3: string;
}

type EditableField = keyof EditForm;

/** ลำดับฟิลด์ = ลำดับในสรุปการแก้ไข */
const EDITABLE_FIELDS: readonly EditableField[] = [
  "vn",
  "nextdate",
  "nexttime",
  "status",
  "note3",
  "doctor",
  "app_cause",
  "contact_point",
  "note1",
  "note2"
];

const FIELD_LABELS: Record<EditableField, string> = {
  vn: "VN ที่ออกนัด",
  nextdate: "วันนัด",
  nexttime: "เวลานัด",
  status: "สถานะนัด",
  note3: "รายละเอียดสถานะ",
  doctor: "แพทย์ผู้นัด",
  app_cause: "สาเหตุนัด",
  contact_point: "จุดติดต่อ",
  note1: "หมายเหตุ 1",
  note2: "หมายเหตุ 2"
};

/** การ์ดในฟอร์ม → ฟิลด์ในการ์ดนั้น (แสดง "แก้แล้ว" + ปุ่มคืนค่าเดิมรายการ์ด) */
const SECTION_FIELDS = {
  patient: ["vn"],
  date: ["nextdate", "nexttime"],
  doctor: ["status", "note3", "doctor", "app_cause", "contact_point"],
  note: ["note1", "note2"]
} as const satisfies Record<string, readonly EditableField[]>;

type SectionKey = keyof typeof SECTION_FIELDS;

/** ข้อมูลนัดเดิม: ส่วนที่ล็อก + ค่าเริ่มต้นของฟอร์ม */
interface OriginalAppointment extends EditForm {
  hn: string;
  vstdate: string;
  app_user: string;
}

/**
 * body ของ PATCH — null = ล้างค่า
 * สถานะ / รายละเอียด ส่งในชื่อของ DTO (appointmentStatus / comment) ไม่ใช่ชื่อในฟอร์ม
 */
type AppointmentPatch = Partial<
  Record<"appointmentStatus" | "comment", string | null>
>;

function toOriginal(a: ApiAppointment): OriginalAppointment {
  const st = statusOf(a);
  return {
    hn: a.hn ?? a.patient?.hn ?? "",
    vn: a.vn ?? "",
    vstdate: ymdOf(a.vstdate) ?? "",
    app_user: cleanAppUser(a.app_user),
    nextdate: ymdOf(a.nextdate) ?? "",
    nexttime: hmOf(a.nexttime),
    doctor: a.doctor ?? "",
    app_cause: a.app_cause ?? "",
    contact_point: a.contact_point ?? "",
    note1: a.note1 ?? "",
    note2: a.note2 ?? "",
    status: isAppointmentStatus(st.code) ? st.code : null,
    note3: st.note
  };
}

const formFrom = (o: OriginalAppointment): EditForm => ({
  vn: o.vn,
  nextdate: o.nextdate,
  nexttime: o.nexttime,
  doctor: o.doctor,
  app_cause: o.app_cause,
  contact_point: o.contact_point,
  note1: o.note1,
  note2: o.note2,
  status: o.status,
  note3: o.note3
});

/** คัดลอกค่าฟิลด์เดียว (คง type ของแต่ละ key) */
function copyField<K extends EditableField>(
  target: EditForm,
  source: EditForm,
  key: K
): void {
  target[key] = source[key];
}

/* =====================================================================
 * Composable: รายชื่อแพทย์ — โหลดทั้งหมดครั้งเดียวจาก GET /doctor/* แล้วกรองในหน้า
 * ===================================================================== */

const ALL_DOCTORS_TERM = "*";

const normalize = (s: string): string =>
  s.replace(/\s+/g, " ").trim().toLowerCase();

interface DoctorOption {
  value: string;
  /** ชื่อที่จัดรูปแล้ว */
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

  /** รวมรายชื่อ — ข้อมูลใหม่เติมช่องที่ของเดิมว่าง */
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

  /** เรียกซ้ำระหว่างโหลด = รอ request เดิม */
  function loadAll(): Promise<void> {
    if (allLoaded.value) return Promise.resolve();
    allRequest ??= (async () => {
      loading.value = true;
      try {
        const found = await searchDoctors(ALL_DOCTORS_TERM);
        merge(found);
        allLoaded.value = found.length > 0;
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

  /** @filter ของ q-select: กรองในหน้าก่อน ไม่เจอ → ค้นผ่าน API */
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

  /** รู้รายชื่อครบแล้ว และไม่มีรหัสนี้ (กันพิมพ์ผิด) */
  const isUnknown = (code: string): boolean =>
    allLoaded.value && !doctorMap.value.has(code);

  /** ชื่อแพทย์จากรหัส (ไม่ขึ้นกับคำค้นใน dropdown) */
  function labelOf(code: string): string {
    if (!code) return "";
    const d = doctorMap.value.get(code);
    const label = d ? cleanDoctorName(d.name) : "—";
    return label === "—" ? `รหัส ${code}` : label;
  }

  /** ข้อความใต้ช่อง: "รหัส 123 · ใบอนุญาต ว.4567" */
  function hintOf(code: string): string {
    const d = code ? doctorMap.value.get(code) : undefined;
    if (!d) return code ? `รหัส ${code}` : "พิมพ์ชื่อ รหัส หรือเลขใบอนุญาต";
    return `รหัส ${d.code}${d.licenseno ? ` · ใบอนุญาต ${d.licenseno}` : ""}`;
  }

  return {
    loading,
    filteredOptions,
    merge,
    onFilter,
    isUnknown,
    labelOf,
    hintOf
  };
}

/* =====================================================================
 * Composable: กันข้อมูลที่ยังไม่บันทึกหาย (เปลี่ยนหน้า / ปิดแท็บ)
 * ===================================================================== */

function useUnsavedGuard(isDirty: () => boolean) {
  const confirmOpen = ref(false);
  /** บันทึกแล้ว / ยืนยันทิ้งแล้ว → ปล่อยผ่าน */
  let bypass = false;
  /** ปลายทางที่ถูกกันไว้ (กดเมนู / ปุ่มย้อนกลับของเบราว์เซอร์) */
  let pendingPath: string | null = null;

  onBeforeRouteLeave(to => {
    if (bypass || !isDirty()) return true;
    pendingPath = to.fullPath;
    confirmOpen.value = true;
    return false;
  });

  function onBeforeUnload(e: BeforeUnloadEvent): void {
    if (bypass || !isDirty()) return;
    e.preventDefault();
    e.returnValue = ""; // Chrome รุ่นเก่าต้องตั้งค่านี้
  }
  onMounted(() => window.addEventListener("beforeunload", onBeforeUnload));
  onBeforeUnmount(() =>
    window.removeEventListener("beforeunload", onBeforeUnload)
  );

  /** ถามก่อนออก (ปุ่มยกเลิก / กลับ) — คืน true ถ้าออกได้ทันที */
  function request(): boolean {
    pendingPath = null;
    if (!isDirty()) return true;
    confirmOpen.value = true;
    return false;
  }

  /** ยืนยันทิ้ง → คืนปลายทางที่ถูกกันไว้ (null = ใช้ปลายทางปกติ) */
  function confirm(): string | null {
    confirmOpen.value = false;
    bypass = true;
    return pendingPath;
  }

  const allow = (): void => {
    bypass = true;
  };

  return { confirmOpen, request, confirm, allow };
}

/* #####################################################################
          * หน้าแก้ไขนัด
          ##################################################################### */

const route = useRoute();
const router = useRouter();
const $q = useQuasar();
const doctors = useDoctors();

/**
 * เลขที่นัดจาก route — รองรับทั้ง /appointment/:id/edit, /appointment/:oapp_id/edit
 * และ ?oapp_id= / ?id= (ชื่อ param ใน routes.ts ไม่ตรงกัน = เดิมหน้าค้างที่ skeleton)
 * ไม่ถูกต้อง = 0
 */
const ID_KEYS = ["id", "oapp_id", "oappId"] as const;

function firstParam(source: Record<string, unknown>): unknown {
  for (const key of ID_KEYS) {
    const v = source[key];
    const value = Array.isArray(v) ? v[0] : v;
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

const oappId = computed(() => {
  const n = Number(firstParam(route.params) ?? firstParam(route.query));
  return Number.isInteger(n) && n > 0 ? n : 0;
});

const loading = ref(true);
const loadError = ref<string | null>(null);
const notFound = ref(false);
const saving = ref(false);
const formRef = ref<QForm | null>(null);

const appointment = shallowRef<ApiAppointment | null>(null);
const original = shallowRef<OriginalAppointment | null>(null);
const form = ref<EditForm>({
  vn: "",
  nextdate: "",
  nexttime: "",
  doctor: "",
  app_cause: "",
  contact_point: "",
  note1: "",
  note2: "",
  status: null,
  note3: ""
});

/* ----- โหลดนัด ----- */

let loadSeq = 0;

async function load(): Promise<void> {
  const current = ++loadSeq;
  loading.value = true;
  loadError.value = null;
  notFound.value = false;

  if (!oappId.value) {
    loading.value = false;
    notFound.value = true;
    loadError.value = "เลขที่นัดในลิงก์ไม่ถูกต้อง";
    return;
  }

  try {
    const { data } = await api.get<ApiAppointmentResponse>(
      `/appointment/${oappId.value}`
    );
    if (current !== loadSeq) return; // มีคำขอใหม่แซง
    const a = unwrapAppointment(data);
    if (import.meta.env.DEV)
      console.debug("[appointment] GET", `/appointment/${oappId.value}`, data);
    if (!a) {
      notFound.value = true;
      loadError.value = "นัดนี้อาจถูกลบไปแล้ว";
      return;
    }
    appointment.value = a;
    original.value = toOriginal(a);
    form.value = formFrom(original.value);
    doctors.merge([doctorOf(a)]);
    // โหลด visit ทั้งหมดของ HN → dropdown เลือก VN ได้หลายรายการ (เหมือนหน้าเพิ่มนัด)
    void loadVisits({
      hn: original.value.hn || a.patient?.hn,
      vn: original.value.vn
    });
    void nextTick(() => formRef.value?.resetValidation());
  } catch (err) {
    if (current !== loadSeq) return;
    console.error("[appointment] โหลดนัดไม่สำเร็จ", err);
    notFound.value = isAxiosError(err) && err.response?.status === 404;
    loadError.value = notFound.value
      ? "นัดนี้อาจถูกลบไปแล้ว"
      : errorMessage(err, "โหลดข้อมูลนัดไม่สำเร็จ");
  } finally {
    if (current === loadSeq) loading.value = false;
  }
}

// โหลดครั้งแรกเสมอ (เลขนัดผิด → แสดงข้อความ ไม่ค้างที่ skeleton)
// ภายหลัง: โหลดใหม่เมื่อเลขนัดใน URL เปลี่ยน — ไม่สนตอนกำลังออกจากหน้า (เลขนัดหายไป = 0)
watch(
  oappId,
  (id, prev) => {
    if (prev === undefined || id) void load();
  },
  { immediate: true }
);

/* ----- ผู้ป่วย / ข้อมูลที่ล็อก ----- */

const patient = computed(() => appointment.value?.patient ?? null);
const patientName = computed(() =>
  patient.value ? fullName(patient.value) : "ไม่พบข้อมูลผู้ป่วย"
);
const patientSex = computed(() => normalizeSex(patient.value?.sex));
const patientPhone = computed(() => clean(patient.value?.mobile_phone_number));
const patientHometel = computed(() => clean(patient.value?.hometel));
const patientAddress = computed(() => clean(patient.value?.informaddr));

/* ----- VN ที่ออกนัด: การมารับบริการของ HN นี้ (GET /opdscreen?hn=) ----- */

interface OpdScreenVisit {
  vn: string | null;
  hn?: string | null;
  vstdate: string | null;
}

interface VisitOption {
  value: string;
  /** ข้อความในช่อง (q-select ใช้ option.label) */
  label: string;
  /** "13 พ.ย. 2569 · มารับบริการวันนี้" */
  caption: string;
  /** สำหรับค้น */
  search: string;
}

const visits = shallowRef<OpdScreenVisit[]>([]);
const visitLoading = ref(false);
const visitFilter = ref("");
let visitSeq = 0;

/**
 * โหลด VN ทั้งหมดของผู้ป่วย (GET /opdscreen?hn=) — แบบเดียวกับหน้าเพิ่มนัด
 * ไม่มี HN → หา HN จาก VN ก่อน แล้วค่อยโหลดทุก VN ของ HN นั้น
 * (ห้ามโหลดด้วย ?vn= อย่างเดียว เพราะจะได้แค่ VN เดียว)
 */
async function loadVisits(params: {
  hn?: string | null;
  vn?: string | null;
}): Promise<void> {
  const current = ++visitSeq;
  visits.value = [];
  let hn = padHn(params.hn); // แบบเดียวกับหน้าเพิ่มนัด
  const vn = clean(params.vn);
  if (!hn && !vn) return;

  visitLoading.value = true;
  try {
    if (!hn) {
      const { data } = await api.get<{ opdscreen: OpdScreenVisit[] | null }>(
        "/opdscreen",
        { params: { vn } }
      );
      if (current !== visitSeq) return;
      hn = padHn(data?.opdscreen?.[0]?.hn);
      if (!hn) {
        visits.value = Array.isArray(data?.opdscreen) ? data.opdscreen : [];
        return;
      }
    }
    const { data } = await api.get<{ opdscreen: OpdScreenVisit[] | null }>(
      "/opdscreen",
      { params: { hn } }
    );
    if (current === visitSeq)
      visits.value = Array.isArray(data?.opdscreen) ? data.opdscreen : [];
  } catch (err) {
    // ไม่บล็อกการแก้ไข — VN เดิมยังอยู่ในรายการ
    if (current === visitSeq)
      console.warn("[appointment] โหลดการมารับบริการไม่สำเร็จ", err);
  } finally {
    if (current === visitSeq) visitLoading.value = false;
  }
}

const findVisit = (vn: string): OpdScreenVisit | undefined =>
  visits.value.find(v => v.vn === vn);

/** visit ของ HN (backend เรียงล่าสุดก่อน) + VN เดิมของนัด (เผื่อไม่อยู่ในผลค้น) */
const allVisitOptions = computed<VisitOption[]>(() => {
  const today = todayYmd();
  const seen = new Set<string>();
  const out: VisitOption[] = [];
  const add = (vn: string, vstdate: string | null, note: string): void => {
    if (!vn || seen.has(vn)) return;
    seen.add(vn);
    const date = ymdOf(vstdate);
    const caption = [
      date ? formatDate(date) : "",
      date === today ? "วันนี้" : "",
      note
    ]
      .filter(Boolean)
      .join(" · ");
    out.push({
      value: vn,
      label: vn,
      caption: caption || "—",
      search: `${vn} ${caption}`.toLowerCase()
    });
  };
  for (const v of visits.value)
    add(clean(v.vn), v.vstdate, v.vn === original.value?.vn ? "VN เดิม" : "");
  const o = original.value;
  if (o?.vn) add(o.vn, o.vstdate, "VN เดิม");
  return out;
});

const visitOptions = computed(() => {
  const f = visitFilter.value.trim().toLowerCase();
  return f
    ? allVisitOptions.value.filter(o => o.search.includes(f))
    : allVisitOptions.value;
});

function filterVisits(val: unknown, update: (fn: () => void) => void): void {
  update(() => (visitFilter.value = clean(val))); // Quasar อาจส่งค่าที่ไม่ใช่ string มา
}

/** เลือก / ล้าง VN (ล้าง = "" → ไม่ผูกกับ visit) */
function onVnChange(value: string | null): void {
  form.value.vn = clean(value);
}

/**
 * วันที่ออกนัดที่จะใช้ (ไม่ผูกกับวันที่ของ VN):
 *   VN ไม่เปลี่ยน → วันที่ออกนัดเดิม
 *   เปลี่ยน / ล้าง VN → วันนี้ (วันปัจจุบัน)
 */
const effectiveVstdate = computed(() => {
  const o = original.value;
  if (!o) return "";
  return clean(form.value.vn) === clean(o.vn) ? o.vstdate : todayYmd();
});

/**
 * วันนัดที่เลือกได้เร็วสุดในปฏิทิน: พรุ่งนี้ (ตรงกับกฎ "ต้องมากกว่าวันปัจจุบัน")
 * และไม่ก่อนวันที่ออกนัด — พิมพ์เองยังพิมพ์ได้ จึงยังต้องมี rules.nextdate
 */
const minNextdate = computed(() => {
  const tomorrow = addDays(todayYmd(), 1);
  const vst = effectiveVstdate.value;
  return vst && vst > tomorrow ? vst : tomorrow;
});

const vnHint = computed(() => {
  const vn = clean(form.value.vn);
  // จำนวน VN ที่เลือกได้ (เห็นทันทีว่า backend ส่งมากี่ VN)
  const count = visitLoading.value
    ? ""
    : ` · มี ${allVisitOptions.value.length} VN ให้เลือก`;
  if (!vn) return `ไม่ผูกกับ visit — แล็บของนัดนี้จะไม่แสดง${count}`;
  const visit = findVisit(vn);
  if (visit?.vstdate) return `มารับบริการ ${formatDate(visit.vstdate)}${count}`;
  if (vn === original.value?.vn) return `VN เดิมของนัดนี้${count}`;
  return visitLoading.value
    ? ""
    : "ไม่พบ VN นี้ในการมารับบริการของผู้ป่วย — ตรวจสอบอีกครั้ง";
});

const lockedItems = computed(() => {
  const o = original.value;
  if (!o) return [];
  return [
    {
      icon: "tag",
      label: "เลขที่นัด",
      value: String(oappId.value),
      mono: true,
      empty: "—"
    },
    { icon: "badge", label: "HN", value: o.hn, mono: true, empty: "—" },
    {
      icon: "today",
      label: "วันที่ออกนัด",
      value: effectiveVstdate.value ? formatDate(effectiveVstdate.value) : "",
      mono: false,
      empty: "—"
    },
    {
      icon: "person_outline",
      label: "ผู้บันทึกนัด",
      value: o.app_user,
      mono: false,
      empty: "ไม่ระบุ"
    }
  ];
});

const currentStatus = computed(() =>
  original.value?.status ? statusMeta(original.value.status) : null
);

/** อักษรย่อจากชื่อจริงสำหรับอวาตาร์ (ข้ามสระหน้า เ แ โ ใ ไ) */
const patientInitial = computed(() => {
  const name = clean(patient.value?.fname).replace(/^[เแโใไ]/, "");
  return name.charAt(0) || "?";
});

/** ข้อมูลนัดเดิมใน hero */
const heroFacts = computed(() => {
  const o = original.value;
  if (!o) return [];
  return [
    { key: "hn", icon: "badge", label: "HN", value: o.hn || "—", mono: true },
    {
      key: "date",
      icon: "event",
      label: "วันนัดเดิม",
      value: `${formatDate(o.nextdate)}${o.nexttime ? ` · ${o.nexttime} น.` : ""}`,
      mono: false
    },
    {
      key: "doctor",
      icon: "medical_services",
      label: "แพทย์เดิม",
      value: doctors.labelOf(o.doctor) || "—",
      mono: false
    },
    {
      key: "status",
      icon: currentStatus.value?.icon ?? "flag",
      label: "สถานะเดิม",
      value: currentStatus.value?.label ?? "ยังไม่มีสถานะ",
      mono: false
    }
  ];
});

/* =====================================================================
 * โหมดดูอย่างเดียว
 *   - มาจากปุ่ม "ดู" ในหน้ารายการ (?mode=view)
 *   (ผู้ที่ไม่ใช่ผู้ออกนัดก็แก้ได้ — แก้ได้เฉพาะสถานะ)
 * หน้าเว็บแค่ล็อกฟอร์ม — backend ต้องตรวจซ้ำ (PATCH ตอบ 403)
 * ===================================================================== */

/** มาจากปุ่ม "ดู" */
const viewMode = computed(() => {
  const m = route.query.mode;
  return (Array.isArray(m) ? m[0] : m) === "view";
});

/** คำนำหน้าชื่อที่อาจมี / ไม่มีในค่าใดค่าหนึ่ง */
const NAME_PREFIX =
  /^(นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|mr\.?|mrs\.?|ms\.?|miss)\s*/i;

function normalizeName(name: string | null | undefined): string {
  return (name ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(NAME_PREFIX, "");
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function namesFromObject(o: unknown): string[] {
  if (!o || typeof o !== "object") return [];
  const r = o as Record<string, unknown>;
  const inner =
    r.user && typeof r.user === "object" ? namesFromObject(r.user) : [];
  return [
    r.name,
    r.fullname,
    r.fullName,
    r.displayName,
    r.username,
    ...inner
  ].filter((v): v is string => typeof v === "string" && !!v.trim());
}

function jwtPayload(token: string | null): unknown {
  const part = token?.replace(/^Bearer\s+/i, "").split(".")[1];
  if (!part) return null;
  try {
    const bytes = Uint8Array.from(
      atob(part.replace(/-/g, "+").replace(/_/g, "/")),
      c => c.charCodeAt(0)
    );
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/** ชื่อผู้ใช้ที่ล็อกอิน (ทุกแหล่ง เหมือนหน้ารายการนัด) */
function readUserNames(): string[] {
  const names: string[] = [];
  for (const k of [
    "name",
    "fullname",
    "fullName",
    "userName",
    "username",
    "displayName"
  ]) {
    const v = safeGet(k);
    if (v?.trim()) names.push(v);
  }
  for (const k of ["user", "auth", "profile", "userInfo", "currentUser"]) {
    try {
      names.push(...namesFromObject(JSON.parse(safeGet(k) ?? "null")));
    } catch {
      /* ไม่ใช่ JSON */
    }
  }
  for (const k of ["token", "access_token", "accessToken", "jwt"])
    names.push(...namesFromObject(jwtPayload(safeGet(k))));
  return names;
}

const myNames = new Set(readUserNames().map(normalizeName).filter(Boolean));

/** ผู้ใช้ที่ล็อกอินเป็นผู้ออกนัด */
const isOwner = computed(() => {
  const owner = normalizeName(original.value?.app_user);
  return !!owner && myNames.has(owner);
});

/** แก้ไขได้จริง (ใช้ตัดสินว่าจะแสดงปุ่ม "แก้ไขนัดนี้" ในโหมดดู) */
// ทุกคนแก้ได้ (แก้ได้เฉพาะสถานะ — ดู STATUS_ONLY) · isOwner ใช้แสดงผลเท่านั้น
const canEdit = computed(() => true);

/** ล็อกฟอร์ม */
const readonly = computed(() => viewMode.value);

/**
 * แก้ได้เฉพาะสถานะนัด (+ รายละเอียดเมื่อเลือก "อื่นๆ")
 * true → VN / วันนัด / เวลา / แพทย์ / สาเหตุนัด / จุดติดต่อ / หมายเหตุ เป็นอ่านอย่างเดียว และไม่ตรวจ rules ของช่องเหล่านั้น
 * (ไม่งั้นนัดเก่าที่ไม่มีแพทย์ ฯลฯ จะบันทึกสถานะไม่ได้) · false = แก้ได้ทุกช่องเหมือนเดิม
 */
const STATUS_ONLY = true;

/** ล็อกช่องที่ไม่ใช่สถานะ */
const fieldLocked = computed(() => readonly.value || STATUS_ONLY);

/** เหตุผลที่ดูได้อย่างเดียว (แสดงในแถบด้านบน) */
const viewOnlyReason = computed(() => "");

/** โหมดดู → โหมดแก้ไข */
function switchToEdit(): void {
  if (!canEdit.value) return;
  const query = { ...route.query };
  delete query.mode;
  void router.replace({ query });
}

/** เลือกสถานะ (โหมดดู = ไม่ทำอะไร) */
function pickStatus(value: AppointmentStatus): void {
  if (!readonly.value) form.value.status = value;
}

/* ----- การเปลี่ยนแปลง ----- */

/** รายละเอียด (note3) มีผลเฉพาะสถานะ "อื่นๆ" */
const isOtherStatus = computed(() => form.value.status === "OTHER");

const changedFields = computed<EditableField[]>(() => {
  const o = original.value;
  if (!o) return [];
  return EDITABLE_FIELDS.filter(k => {
    if (k === "note3" && !isOtherStatus.value) return false;
    return clean(form.value[k]) !== clean(o[k]);
  });
});

const changeCount = computed(() => changedFields.value.length);
const isChanged = (key: EditableField): boolean =>
  changedFields.value.includes(key);
const sectionChanged = (key: SectionKey): boolean =>
  SECTION_FIELDS[key].some(isChanged);

const sections = computed(() => [
  {
    key: "patient",
    label: "ผู้ป่วย / VN",
    icon: "person",
    changed: sectionChanged("patient")
  },
  {
    key: "date",
    label: "วันและเวลา",
    icon: "event",
    changed: sectionChanged("date")
  },
  {
    key: "doctor",
    label: "สถานะ / แพทย์",
    icon: "medical_services",
    changed: sectionChanged("doctor")
  },
  {
    key: "note",
    label: "หมายเหตุ",
    icon: "sticky_note_2",
    changed: sectionChanged("note")
  }
]);

function resetSection(key: SectionKey): void {
  const o = original.value;
  if (!o) return;
  const next = { ...form.value };
  for (const field of SECTION_FIELDS[key]) copyField(next, o, field);
  form.value = next;
  void nextTick(() => formRef.value?.resetValidation());
}

function resetAll(): void {
  if (!original.value) return;
  form.value = formFrom(original.value);
  void nextTick(() => formRef.value?.resetValidation());
}

/* ----- เลือกสถานะ: radiogroup (ลูกศรเลื่อน / roving tabindex ตาม WAI-ARIA) ----- */

const statusBtns: (HTMLButtonElement | null)[] = [];

/** :ref ของปุ่มสถานะ (ไม่เขียน TypeScript ใน template — eslint-plugin-vue parse ไม่ได้) */
function setStatusBtn(el: unknown, index: number): void {
  statusBtns[index] = el instanceof HTMLButtonElement ? el : null;
}

/** Tab เข้ากลุ่มได้ครั้งเดียว — ที่ปุ่มที่เลือก (ยังไม่เลือก = ปุ่มแรก) */
const statusTabIndex = (value: AppointmentStatus, index: number): number =>
  form.value.status
    ? form.value.status === value
      ? 0
      : -1
    : index === 0
      ? 0
      : -1;

const STATUS_KEY_STEP: Partial<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1
};

function onStatusKey(e: KeyboardEvent, index: number): void {
  const step = STATUS_KEY_STEP[e.key];
  if (!step || readonly.value) return;
  e.preventDefault();
  const next = (index + step + STATUS_OPTIONS.length) % STATUS_OPTIONS.length;
  form.value.status = STATUS_OPTIONS[next]!.value;
  statusBtns[next]?.focus();
}

const doctorLabel = computed(() => doctors.labelOf(clean(form.value.doctor)));

/** ค่าที่แสดงในสรุป */
function displayOf(key: EditableField, value: unknown): string {
  const v = clean(value);
  if (!v)
    return key === "status"
      ? "ไม่มีสถานะ"
      : key === "vn"
        ? "ไม่ผูก VN"
        : "ว่าง";
  switch (key) {
    case "nextdate":
      return formatDate(v);
    case "nexttime":
      return `${v} น.`;
    case "status":
      return isAppointmentStatus(v) ? statusMeta(v).label : v;
    case "doctor":
      return doctors.labelOf(v);
    default:
      return truncate(v);
  }
}

/** เดิม → ใหม่ ของทุกฟิลด์ที่เปลี่ยน */
const diffs = computed(() => {
  const o = original.value;
  if (!o) return [];
  return changedFields.value.map(key => ({
    key,
    label: FIELD_LABELS[key],
    from: displayOf(key, o[key]),
    to: displayOf(key, form.value[key])
  }));
});

/* ----- ออกจากหน้า ----- */

const guard = useUnsavedGuard(() => changeCount.value > 0 && !saving.value);
const discardOpen = guard.confirmOpen;

function leave(): void {
  guard.allow();
  if (window.history.state?.back) router.back();
  else void router.push(APPOINTMENT_PATH);
}

/** ปุ่ม "ยกเลิก" / "กลับไปรายการนัด" */
function requestCloseForm(): void {
  if (saving.value) return;
  if (guard.request()) leave();
}

/** ยืนยันทิ้งการแก้ไข */
function closeForm(): void {
  const pending = guard.confirm();
  if (pending) void router.push(pending);
  else leave();
}

/* ----- วันนัด ----- */

/** นับจากวันนี้ (ไม่นับจากวันนัดเดิมที่อาจผ่านไปแล้ว) */
function setNextInMonths(months: number): void {
  if (readonly.value) return;
  form.value.nextdate = addMonths(todayYmd(), months);
}

const isQuickMonth = (months: number): boolean =>
  !!form.value.nextdate &&
  form.value.nextdate === addMonths(todayYmd(), months);

const nextdateWarning = computed<string | null>(() => {
  const n = form.value.nextdate;
  if (!n || !isChanged("nextdate")) return null;
  const wd = weekdayOf(n);
  if (wd === 0 || wd === 6)
    return `วันนัดตรงกับวัน${TH_DAYS[wd]} — ตรวจสอบว่าคลินิกเปิดให้บริการ`;
  const diff = daysFromToday(n);
  if (diff !== null && diff > FAR_NEXTDATE_DAYS) {
    return `วันนัดห่างจากวันนี้ ${formatCount(diff)} วัน — ตรวจสอบปี พ.ศ./ค.ศ. อีกครั้ง`;
  }
  return null;
});

const nextdateHint = computed(() => {
  const n = form.value.nextdate;
  if (!n) return "เลือกวันนัดใหม่";
  if (!isChanged("nextdate")) return "วันนัดเดิม";
  const diff = daysFromToday(n);
  return diff && diff > 0 ? `${formatDateLong(n)} (อีก ${diff} วัน)` : "";
});

/* ----- validation (ตรงกับ UpdateAppointmentDto) ----- */

const required = (msg: string) => (v: unknown) => clean(v) !== "" || msg;
const maxLen = (n: number) => (v: unknown) =>
  String(v ?? "").length <= n || `ยาวได้ไม่เกิน ${n} ตัวอักษร`;

const rules = {
  vn: [
    maxLen(FIELD_MAX.vn),
    // VN เดิม / VN ที่อยู่ในการมารับบริการของผู้ป่วย / ยังโหลดไม่เสร็จ → ผ่าน
    (v: string) => {
      const vn = clean(v);
      return (
        !vn ||
        vn === original.value?.vn ||
        visitLoading.value ||
        !!findVisit(vn) ||
        !visits.value.length ||
        "VN นี้ไม่ใช่การมารับบริการของผู้ป่วยรายนี้"
      );
    }
  ],
  nextdate: [
    required("กรุณาระบุวันนัด"),
    // ไม่เปลี่ยนวันนัด → คงวันเดิมได้ แม้ผ่านมาแล้ว
    (v: string) =>
      !v ||
      v === original.value?.nextdate ||
      v > todayYmd() ||
      "วันนัดใหม่ต้องมากกว่าวันปัจจุบัน",
    (v: string) =>
      !v ||
      !effectiveVstdate.value ||
      v >= effectiveVstdate.value ||
      "วันนัดต้องไม่ก่อนวันที่ออกนัด"
  ],
  nexttime: [required("กรุณาระบุเวลานัด")],
  doctor: [
    required("กรุณาระบุแพทย์"),
    maxLen(FIELD_MAX.doctor),
    (v: string) => {
      const code = clean(v);
      return (
        !code ||
        code === original.value?.doctor ||
        !doctors.isUnknown(code) ||
        "ไม่พบรหัสแพทย์นี้ในระบบ"
      );
    }
  ],
  app_cause: [maxLen(FIELD_MAX.app_cause)],
  otherNote: [
    required("กรุณาระบุรายละเอียดเมื่อเลือกสถานะ อื่นๆ"),
    maxLen(FIELD_MAX.note3)
  ]
};

/* ----- บันทึก ----- */

/** ชื่อฟิลด์ในฟอร์ม → ชื่อใน UpdateAppointmentDto */
const PATCH_KEY = { status: "appointmentStatus", note3: "comment" } as const;

/**
 * body ของ PATCH — ส่งแค่ appointmentStatus / comment (เฉพาะที่เปลี่ยน)
 * ช่องอื่น (VN / วันนัด / แพทย์ / หมายเหตุ ฯลฯ) ไม่ส่งไปเลย แม้จะถูกแก้ในฟอร์ม
 */
function buildPatch(o: OriginalAppointment): AppointmentPatch {
  const patch: AppointmentPatch = {};
  if (isChanged("status"))
    patch[PATCH_KEY.status] = clean(form.value.status) || null;
  if (isChanged("note3"))
    patch[PATCH_KEY.note3] = clean(form.value.note3) || null;
  // เปลี่ยนออกจากสถานะ "อื่นๆ" → ล้างรายละเอียดเดิม
  if ("appointmentStatus" in patch && !isOtherStatus.value && clean(o.note3))
    patch.comment = null;
  return patch;
}

/** submit ของ q-form (เรียกหลัง validate ผ่าน) */
async function submitForm(): Promise<void> {
  const o = original.value;
  if (saving.value || !o || readonly.value) return;
  if (!changeCount.value) {
    $q.notify({ type: "info", message: "ไม่มีข้อมูลที่เปลี่ยนแปลง" });
    return;
  }

  // ส่งแค่สถานะ / comment — ไม่มี 2 อย่างนี้เปลี่ยน = ไม่มีอะไรต้องบันทึก
  const patch = buildPatch(o);
  if (!Object.keys(patch).length) {
    $q.notify({
      type: "info",
      message: "บันทึกได้เฉพาะสถานะนัด — สถานะยังไม่เปลี่ยน"
    });
    return;
  }

  saving.value = true;
  const fallback = "แก้ไขนัดไม่สำเร็จ";
  const count = Object.keys(patch).length;
  try {
    const { data } = await api.patch<ApiMutationResponse>(
      `/appointment/${oappId.value}`,
      patch
    );
    doctors.merge([doctorOf(data?.appointment)]);
    $q.notify({
      type: "positive",
      icon: "edit_calendar",
      message: data?.message ?? "แก้ไขนัดสำเร็จ",
      caption: `เลขที่นัด ${oappId.value} · แก้ ${count} รายการ`
    });
    guard.allow();
    void router.push(APPOINTMENT_PATH); // หน้ารายการโหลดข้อมูลใหม่ตอนเปิด
  } catch (err) {
    console.error(`[appointment] ${fallback}`, err);
    if (isAxiosError(err)) {
      console.error(
        "[appointment] request:",
        err.config?.method?.toUpperCase(),
        err.config?.url,
        err.config?.data
      );
      console.error(
        "[appointment] response:",
        err.response?.status,
        JSON.stringify(err.response?.data)
      );
    }
    $q.notify({
      type: "negative",
      message: errorMessage(err, fallback),
      timeout: 0, // ข้อความ validation อาจยาว — ค้างไว้จนกดปิด
      actions: [{ icon: "close", color: "white", round: true }]
    });
  } finally {
    saving.value = false;
  }
}

/* ----- สรุป ----- */

function scrollToSection(key: string): void {
  document
    .getElementById(`ap-sec-${key}`)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

const summaryDate = computed(() => {
  const p = partsOf(form.value.nextdate);
  if (!p) return null;
  const month = `${TH_MONTHS[p.m - 1]} ${String(toBuddhistYear(p.y)).slice(-2)}`;
  const inDays = daysFromToday(form.value.nextdate);
  return {
    day: String(p.d),
    month,
    long: formatDateLong(form.value.nextdate),
    short: `${p.d} ${month}${form.value.nexttime ? ` · ${form.value.nexttime} น.` : ""}`,
    relative:
      inDays === null
        ? ""
        : inDays > 0
          ? `อีก ${inDays} วัน`
          : inDays === 0
            ? "วันนี้"
            : `ผ่านมา ${-inDays} วัน`
  };
});
</script>

<style>
/*
           สไตล์หน้าแก้ไขนัด — คลาส ap- ชุดเดียวกับ AppointmentPage / AppointmentCreatePage (เฉพาะที่หน้านี้ใช้)
           ap-edit- = เฉพาะหน้านี้ · ไม่ใช้ scoped เพราะ q-dialog ถูก teleport ไปที่ body และต้องแต่ง element ภายในของ q-field
         */
/*
             สไตล์หน้านัดหมาย (คลาส ap-) — ใช้ร่วมกัน: AppointmentPage / AppointmentCreatePage / AppointmentFormCard
             ไม่ใช้ scoped เพราะ q-dialog ถูก teleport ไปที่ body และต้องแต่ง element ภายในของ q-table / q-field
           */
.ap-page,
.ap-dialog {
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
/* หน้าเป็น container — เนื้อหาปรับตามพื้นที่จริงที่หน้าได้ (หลังหักเมนูข้าง) ไม่ใช่ตามความกว้างจอ */
.ap-page {
  min-height: 100%;
  background: var(--ap-bg);
  container: ap-page / inline-size;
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

/* ระหว่างโหลดใหม่ (มีข้อมูลเก่าอยู่แล้ว): จางลงแทนการแสดง skeleton ซ้ำ */
.is-refreshing {
  opacity: 0.55;
  transition: opacity 0.2s ease;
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

/* ใน dialog แสดงเต็ม ขึ้นบรรทัดใหม่ได้ */
.ap-status--wrap {
  white-space: normal;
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

/* ===================== Primitives ===================== */
.ap-mono {
  font-family: var(--ap-mono);
  font-size: 0.8rem;
}

.ap-muted {
  color: var(--ap-text-faint);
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

/* ยารักษาไวรัสตับอักเสบ (SOF/VEL) */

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

.ap-dialog__title {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 800;
  line-height: 1.4;
  letter-spacing: normal;
  color: var(--ap-text);
}

.ap-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 12px 16px;
  border-top: 1px solid var(--ap-divider);
  background: var(--ap-surface-alt);
}

/* ปุ่มที่มีทั้งไอคอนและข้อความ: ไม่ให้ไอคอนตกไปอยู่บนข้อความเมื่อพื้นที่แคบ */
.ap-dialog__actions .q-btn__content {
  flex-wrap: nowrap;
  white-space: nowrap;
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

.ap-confirm__icon--warning {
  background: var(--ap-warning-bg);
  color: var(--ap-warning);
  box-shadow: 0 0 0 8px rgba(255, 246, 229, 0.6);
}

.ap-confirm__text {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.6;
  color: var(--ap-text-subtle);
}

/* ===================== ฟอร์มเพิ่ม / แก้ไขนัด ===================== */
.ap-form {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}

.ap-form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px 12px;
}

.ap-form-grid--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ap-form .q-field--outlined .q-field__control {
  border-radius: 10px;
}

.ap-form-lg {
  gap: 10px;
}

.ap-form-lg .q-field__native,
.ap-form-lg .q-field__input {
  font-size: 0.95rem;
}

.ap-form-lg .q-field__bottom {
  padding-top: 4px;
  font-size: 0.76rem;
}

.ap-textarea {
  min-height: 56px;
  padding-top: 6px !important;
  line-height: 1.6;
}

.ap-textarea--lg {
  min-height: 72px;
}

.ap-doctor-opt {
  min-height: 48px;
}

.ap-doctor-opt .q-item__section--avatar {
  min-width: 40px;
}

.ap-doctor-opt__avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--ap-neutral-bg);
  color: var(--ap-text-subtle);
}

.ap-doctor-opt__avatar--on {
  background: var(--ap-accent);
  color: #fff;
}

.ap-doctor-opt__name {
  font-weight: 600;
  color: var(--ap-text);
}

.ap-doctor-opt__meta {
  font-size: 0.74rem;
}

/* การ์ดผู้ป่วยในฟอร์ม */
.ap-patient {
  display: grid;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--ap-accent-soft);
  border-radius: 14px;
  background: linear-gradient(
    135deg,
    var(--ap-accent-faint),
    var(--ap-surface) 70%
  );
}

.ap-patient__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.ap-patient__avatar {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--ap-accent);
  color: #fff;
}

.ap-patient__id {
  flex: 1 1 auto;
}

.ap-quick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: -6px;
}

.ap-quick-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin-top: -6px;
}

.ap-quick-row > .ap-quick {
  margin-top: 0;
}

.ap-quick__chip {
  min-height: 32px;
  padding: 4px 12px;
  border: 1px solid var(--ap-accent-border);
  border-radius: 8px;
  background: var(--ap-surface);
  color: var(--ap-accent-strong);
  font: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    background 0.12s,
    border-color 0.12s;
}

.ap-quick__chip:hover {
  background: var(--ap-accent-faint);
}

.ap-quick__chip:focus-visible {
  outline: 2px solid var(--ap-accent);
  outline-offset: 2px;
}

.ap-quick__chip--active,
.ap-quick__chip--active:hover {
  border-color: var(--ap-accent);
  background: var(--ap-accent);
  color: #fff;
}

.ap-form-warn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-left: 3px solid #d97706;
  border-radius: var(--ap-radius-sm);
  background: var(--ap-warning-bg);
  color: #92400e;
  font-size: 0.78rem;
  font-weight: 600;
}

/* ฟิลด์ที่แก้แล้ว (โหมดแก้ไข) */
.ap-changed .q-field__control {
  background: var(--ap-warning-bg);
}

.ap-changed .q-field__control::before {
  border-color: var(--ap-warning-border);
}

/* < 900: hero ซ้อนกัน · ค้นหาเต็มแถว (ตาราง ↔ การ์ด สลับที่ BREAKPOINTS.table ใน <script>) */
@container ap-page (max-width: 899px) {
  .ap-hero__top {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }
}

/* < compact (600): แบบมือถือ */
@container ap-page (max-width: 599px) {
  .ap-hero {
    gap: 16px;
    padding: 18px 16px 16px;
    border-radius: 18px;
  }

  .ap-hero__sub {
    font-size: 0.8rem;
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .ap-quick__chip {
    min-height: 44px;
  }
}

/* dialog บนจอโทรศัพท์ (เต็มจอ) */
@media (max-width: 767px) {
  .ap-grid,
  .ap-form-grid--2 {
    grid-template-columns: 1fr;
  }

  .ap-dialog {
    max-width: none;
  }

  .q-dialog__inner--maximized > .ap-dialog {
    border-radius: 0 !important;
  }

  .ap-dialog__actions {
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  }

  /* กัน iOS zoom ตอนโฟกัสช่องกรอก */
  .ap-form input,
  .ap-form textarea {
    font-size: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .is-refreshing,
  .ap-quick__chip {
    transition: none;
  }
}

/* =====================================================================
            * หน้าเพิ่มนัด — responsive ตาม "ความกว้างของหน้าเอง" (@container ap-page)
            * ไม่ใช้ @media เพราะเมนูข้าง (MainLayout) อาจกินพื้นที่ไปแล้ว
            *   หน้า ≥ 1000px : ฟอร์ม + การ์ดสรุปติดข้าง (มีปุ่มบันทึก)
            *   หน้า < 1000px : คอลัมน์เดียว + แถบบันทึกติดล่าง
            *   หน้า < 600px  : มือถือ (ขั้นตอนเลื่อนแนวนอน, ปุ่มเต็มแถว)
            * ช่องในการ์ดเรียงตามความกว้างของการ์ด (@container ap-card)
            * ===================================================================== */
.ap-create-page {
  background:
    radial-gradient(
      900px 360px at 100% -10%,
      rgba(20, 161, 150, 0.1),
      transparent 60%
    ),
    radial-gradient(
      700px 300px at -10% 20%,
      rgba(59, 130, 246, 0.06),
      transparent 60%
    ),
    var(--ap-bg, #f4f6f9);
}

.ap-create {
  max-width: 1240px;
  margin: 0 auto;
  padding: 24px 24px 0;
}

/* ----- Hero ----- */
.ap-create__hero {
  margin-bottom: 20px;
  padding-bottom: 20px;
}

.ap-create__back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 6px;
  padding: 3px 10px 3px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: #e6fffb;
  font-size: 0.78rem;
  font-weight: 600;
  text-decoration: none;
  transition: background 0.15s ease;
}

.ap-create__back:hover {
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
}

.ap-create__hero-icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 64px;
  height: 64px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

/* ----- ขั้นตอน ----- */
.ap-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ap-steps__link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px 6px 6px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #e6fffb;
  font-size: 0.8rem;
  font-weight: 600;
  text-decoration: none;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.ap-steps__link:hover {
  background: rgba(255, 255, 255, 0.16);
}

.ap-steps__link:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

.ap-steps__dot {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
  font-size: 0.74rem;
  font-weight: 800;
}

/* ----- Layout ----- */
.ap-create__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 20px;
  align-items: start;
}

.ap-create__main {
  display: grid;
  gap: 18px;
  min-width: 0;
}

/* ----- การ์ดแต่ละขั้น ----- */
.ap-create__card {
  container: ap-card / inline-size;
  position: relative;
  display: grid;
  gap: 14px;
  padding: 20px 22px 22px;
  border: 1px solid var(--ap-border, #e2e8f0);
  border-radius: 18px;
  background: var(--ap-surface, #fff);
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 8px 24px -12px rgba(15, 23, 42, 0.12);
  scroll-margin-top: 16px;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.ap-create__card::before {
  position: absolute;
  top: 18px;
  bottom: 18px;
  left: -1px;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--ap-border, #e2e8f0);
  content: "";
  transition: background 0.2s ease;
}

.ap-create__card:focus-within {
  border-color: #99e2d8;
  box-shadow:
    0 0 0 3px rgba(20, 161, 150, 0.1),
    0 8px 24px -12px rgba(15, 23, 42, 0.16);
}

.ap-create__card:focus-within::before {
  background: #14a196;
}

.ap-card-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px dashed var(--ap-divider, #e2e8f0);
}

.ap-card-head__num {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: #e6f6f4;
  color: #0f766e;
  font-size: 0.9rem;
  font-weight: 800;
  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.ap-card-head__text {
  min-width: 0;
}

.ap-card-head__title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.4;
  color: var(--ap-text, #0f172a);
}

.ap-card-head__title .q-icon {
  color: #14a196;
}

.ap-card-head__sub {
  margin: 2px 0 0;
  font-size: 0.78rem;
  color: var(--ap-text-muted, #64748b);
}

/* ----- สรุปนัด (ติดข้าง) ----- */
.ap-create__aside {
  position: sticky;
  top: 16px;
  min-width: 0;
}

.ap-summary {
  display: grid;
  gap: 16px;
  padding: 20px;
  overflow: hidden;
  border: 1px solid var(--ap-border, #e2e8f0);
  border-radius: 20px;
  background: var(--ap-surface, #fff);
  box-shadow: 0 18px 40px -20px rgba(15, 118, 110, 0.35);
}

.ap-summary__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ap-summary__eyebrow {
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #0f766e;
}

.ap-summary__progress {
  padding: 2px 10px;
  border-radius: 999px;
  background: #e6f6f4;
  color: #0f766e;
  font-size: 0.72rem;
  font-weight: 700;
}

.ap-summary__date {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, #0f766e, #14a196);
  color: #fff;
}

.ap-summary__date--empty {
  background: repeating-linear-gradient(
    135deg,
    #f1f5f9 0 10px,
    #f8fafc 10px 20px
  );
  color: var(--ap-text-muted, #64748b);
}

.ap-summary__cal {
  display: grid;
  flex: 0 0 auto;
  width: 64px;
  overflow: hidden;
  border-radius: 12px;
  background: #fff;
  text-align: center;
  box-shadow: 0 6px 14px -6px rgba(0, 0, 0, 0.35);
}

.ap-summary__cal-month {
  padding: 3px 0;
  background: #f43f5e;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
}

.ap-summary__cal-day {
  padding: 4px 0 6px;
  color: #0f172a;
  font-size: 1.6rem;
  font-weight: 800;
  line-height: 1.1;
}

.ap-summary__date--empty .ap-summary__cal-month {
  background: #cbd5e1;
}

.ap-summary__date--empty .ap-summary__cal-day {
  color: #94a3b8;
}

.ap-summary__date-text {
  display: grid;
  gap: 4px;
  min-width: 0;
  font-size: 0.78rem;
  line-height: 1.45;
}

.ap-summary__date-text b {
  font-size: 0.9rem;
}

.ap-summary__date-text span {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  opacity: 0.9;
}

.ap-summary__list {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ap-summary__list li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.ap-summary__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: #f1f5f9;
  color: #0f766e;
}

.ap-summary__item {
  display: grid;
  min-width: 0;
}

.ap-summary__label {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--ap-text-muted, #64748b);
}

.ap-summary__value {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--ap-text, #0f172a);
  overflow-wrap: anywhere;
}

.ap-summary__actions {
  display: grid;
  gap: 8px;
  padding-top: 14px;
  border-top: 1px solid var(--ap-divider, #e2e8f0);
}

.ap-summary__save {
  min-height: 46px;
  border-radius: 12px !important;
  font-size: 0.95rem;
  box-shadow: 0 10px 20px -10px rgba(15, 118, 110, 0.7);
}

.ap-summary__cancel {
  border-radius: 12px !important;
}

.ap-summary__hint {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 0.72rem;
  color: var(--ap-text-muted, #64748b);
}

/* ----- แถบบันทึกติดล่าง (จอแคบ) ----- */
.ap-create__actions {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: none;
  align-items: center;
  gap: 8px;
  margin: 18px -24px 0;
  padding: 10px 24px calc(10px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--ap-divider, #e2e8f0);
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 -10px 24px -16px rgba(15, 23, 42, 0.35);
  backdrop-filter: blur(8px);
}

.ap-create__actions-info {
  display: grid;
  flex: 1 1 auto;
  min-width: 0;
  font-size: 0.74rem;
  line-height: 1.35;
  color: var(--ap-text-muted, #64748b);
}

.ap-create__actions-info b {
  font-size: 0.86rem;
  color: var(--ap-text, #0f172a);
}

.ap-create__actions-info b,
.ap-create__actions-info span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-create__actions-btns {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}

.ap-create__cancel {
  min-height: 44px;
  border-radius: 12px !important;
  color: var(--ap-text-muted, #475569) !important;
}

.ap-create__cancel::before {
  border-color: var(--ap-border, #cbd5e1) !important;
}

.ap-create__actions .ap-btn-primary {
  min-height: 44px;
  border-radius: 12px !important;
  padding: 0 18px;
}

/* ----- Responsive ----- */
@container ap-page (max-width: 999px) {
  .ap-create__layout {
    grid-template-columns: minmax(0, 1fr);
  }

  /* สรุปนัดไปอยู่ท้ายฟอร์ม · ปุ่มย้ายไปแถบติดล่าง */
  .ap-create__aside {
    position: static;
  }

  .ap-summary__actions {
    display: none;
  }

  .ap-create__actions {
    display: flex;
  }
}

@container ap-page (max-width: 599px) {
  .ap-create {
    padding: 12px 12px 0;
  }

  .ap-create__hero {
    padding: 18px 16px 16px;
    border-radius: 18px;
  }

  .ap-create__hero-icon {
    display: none;
  }

  /* ขั้นตอน: เลื่อนแนวนอน */
  .ap-steps {
    flex-wrap: nowrap;
    margin: 0 -16px;
    padding: 0 16px 2px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .ap-steps::-webkit-scrollbar {
    display: none;
  }

  .ap-steps__link {
    white-space: nowrap;
  }

  .ap-create__card {
    padding: 16px 14px 18px;
    border-radius: 16px;
  }

  .ap-card-head__sub {
    display: none;
  }

  .ap-summary {
    padding: 16px;
  }

  .ap-create__actions {
    margin: 14px -12px 0;
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  }

  /* มือถือ: ข้อมูลนัดบรรทัดบน · ปุ่ม ยกเลิก / บันทึกนัด เต็มแถวบรรทัดล่าง */
  .ap-create__actions {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .ap-create__actions-info {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }

  .ap-create__actions-info span::before {
    content: "· ";
  }

  .ap-create__actions-btns .ap-create__cancel {
    flex: 1 1 0;
  }

  .ap-create__actions-btns .ap-btn-primary {
    flex: 2 1 0;
  }
}

/* ช่องกรอกในการ์ด: เรียงตามความกว้างของการ์ด */

@container ap-card (max-width: 460px) {
  .ap-create__card .ap-form-grid--2,
  .ap-create__card .ap-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .ap-create__card .ap-quick-row,
  .ap-create__card .ap-quick {
    flex-wrap: wrap;
  }
}

/* หน้ากลาง / มือถือ: ซ่อนไอคอนใหญ่ใน hero (ไม่ให้ตกลงมาอีกบรรทัด) */
@container ap-page (max-width: 899px) {
  .ap-create__hero-icon {
    display: none;
  }
}

/* สรุปนัดท้ายฟอร์ม (หน้ากลาง): วันนัดกับรายการเรียง 2 คอลัมน์ */
@container ap-page (min-width: 700px) and (max-width: 999px) {
  .ap-summary {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
  }

  .ap-summary__head {
    grid-column: 1 / -1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ap-create__card,
  .ap-create__card::before {
    transition: none;
  }
}

/* =====================================================================
            * หน้าแก้ไขนัด (ap-edit-) — ต่อจากสไตล์หน้าเพิ่มนัด
            * สีส้ม (warning) = ส่วนที่แก้แล้วแต่ยังไม่บันทึก
            * ===================================================================== */
.ap-edit-back {
  border: 0;
  font-family: inherit;
  cursor: pointer;
}

.ap-edit-back:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

.ap-edit-id {
  display: inline-block;
  margin-left: 6px;
  padding: 2px 10px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  font-family: var(--ap-mono);
  font-size: 0.6em;
  font-weight: 700;
  vertical-align: middle;
}

.ap-steps__item--changed .ap-steps__link {
  border-color: rgba(253, 186, 116, 0.75);
  background: rgba(251, 146, 60, 0.22);
  color: #fff;
}

.ap-steps__item--changed .ap-steps__dot {
  background: #fdba74;
  color: #7c2d12;
}

.ap-steps__item--changed .ap-steps__label::after {
  content: " · แก้แล้ว";
  font-weight: 400;
  opacity: 0.85;
}

.ap-edit-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  margin-top: 14px;
  padding: 10px 14px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.1);
  color: #e6fffb;
  font-size: 0.84rem;
}

.ap-edit-banner--dirty {
  border-color: rgba(253, 186, 116, 0.6);
  background: rgba(251, 146, 60, 0.18);
  color: #fff;
}

.ap-edit-banner__status {
  margin-left: auto;
}

/* ----- การ์ดที่ล็อก / แก้แล้ว ----- */
.ap-edit-card--locked {
  background:
    repeating-linear-gradient(
      135deg,
      transparent 0 14px,
      rgba(148, 163, 184, 0.05) 14px 28px
    ),
    var(--ap-surface, #fff);
}

.ap-edit-card--locked .ap-card-head__num {
  background: var(--ap-neutral-bg, #f1f5f9);
  color: var(--ap-neutral, #64748b);
}

.ap-edit-card--changed {
  border-color: var(--ap-warning-border, #fcdca4);
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 10px 28px -14px rgba(180, 83, 9, 0.35);
}

.ap-edit-card--changed::before {
  background: #f59e0b;
}

.ap-edit-card--changed .ap-card-head__num {
  background: var(--ap-warning-bg, #fff6e5);
  color: var(--ap-warning, #b45309);
}

.ap-edit-undo {
  flex: 0 0 auto;
  margin-left: auto;
  border-radius: 8px;
  color: var(--ap-warning, #b45309);
  font-size: 0.78rem;
  font-weight: 600;
}

/* ----- ข้อมูลที่ล็อก ----- */
.ap-edit-locked {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
  margin: 0;
}

.ap-edit-locked__item {
  min-width: 0;
  padding: 10px 12px;
  border: 1px dashed var(--ap-border, #e2e8f0);
  border-radius: 12px;
  background: var(--ap-surface-alt, #f7fafa);
}

.ap-edit-locked__item dt {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--ap-text-muted, #7c8798);
  font-size: 0.72rem;
  font-weight: 600;
}

.ap-edit-locked__item dd {
  margin: 3px 0 0;
  overflow: hidden;
  color: var(--ap-text, #0f172a);
  font-size: 0.9rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-edit-locked__item dd.ap-muted {
  color: var(--ap-text-faint, #9aa4b2);
  font-weight: 500;
}

/* ----- เลือกสถานะแบบปุ่ม ----- */
.ap-edit-status {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
  gap: 8px;
}

.ap-edit-status__btn {
  --tone: var(--ap-neutral, #64748b);
  --tone-bg: var(--ap-neutral-bg, #f1f5f9);
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 46px;
  padding: 8px 12px;
  border: 1.5px solid var(--ap-border, #e2e8f0);
  border-radius: 12px;
  background: var(--ap-surface, #fff);
  color: var(--ap-text-body, #334155);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    transform 0.1s ease,
    box-shadow 0.15s ease;
}

.ap-edit-status__btn .q-icon {
  color: var(--tone);
}

.ap-edit-status__btn:hover {
  border-color: var(--tone);
  background: var(--tone-bg);
}

.ap-edit-status__btn:active {
  transform: scale(0.98);
}

.ap-edit-status__btn:focus-visible {
  outline: 2px solid var(--tone);
  outline-offset: 2px;
}

.ap-edit-status__btn--on {
  border-color: var(--tone);
  background: var(--tone-bg);
  color: var(--tone);
  box-shadow: 0 4px 14px -8px var(--tone);
}

.ap-edit-status__btn--info {
  --tone: var(--ap-info);
  --tone-bg: var(--ap-info-bg);
}
.ap-edit-status__btn--treat {
  --tone: var(--ap-treat);
  --tone-bg: var(--ap-treat-bg);
}
.ap-edit-status__btn--warning {
  --tone: var(--ap-warning);
  --tone-bg: var(--ap-warning-bg);
}
.ap-edit-status__btn--success {
  --tone: var(--ap-success);
  --tone-bg: var(--ap-success-bg);
}
.ap-edit-status__btn--danger {
  --tone: var(--ap-danger);
  --tone-bg: var(--ap-danger-bg);
}
.ap-edit-status__btn--accent {
  --tone: var(--ap-accent);
  --tone-bg: var(--ap-accent-faint);
}
.ap-edit-status__btn--neutral {
  --tone: var(--ap-neutral);
  --tone-bg: var(--ap-neutral-bg);
}

.ap-edit-status__was {
  margin-left: auto;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--ap-neutral-bg, #f1f5f9);
  color: var(--ap-text-muted, #7c8798);
  font-size: 0.68rem;
  font-weight: 700;
}

.ap-edit-note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--ap-info, #0369a1);
  font-size: 0.8rem;
}

/* ----- สรุป: เดิม → ใหม่ ----- */
.ap-edit-count--dirty {
  background: var(--ap-warning-bg, #fff6e5);
  color: var(--ap-warning, #b45309);
}

.ap-edit-diff {
  display: grid;
  gap: 8px;
}

.ap-edit-diff ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ap-edit-diff li {
  display: grid;
  gap: 3px;
  padding: 9px 11px;
  border: 1px solid var(--ap-warning-border, #fcdca4);
  border-radius: 10px;
  background: var(--ap-warning-bg, #fff6e5);
  animation: ap-edit-pop 0.18s ease;
}

.ap-edit-diff__label {
  color: var(--ap-warning, #b45309);
  font-size: 0.72rem;
  font-weight: 700;
}

.ap-edit-diff__vals {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
  font-size: 0.84rem;
}

.ap-edit-diff__old {
  color: var(--ap-text-muted, #7c8798);
  overflow-wrap: anywhere;
}

.ap-edit-diff__new {
  color: var(--ap-text, #0f172a);
  overflow-wrap: anywhere;
}

@keyframes ap-edit-pop {
  from {
    opacity: 0;
    transform: translateY(-3px);
  }
}

/* ----- โหลด / error ----- */
.ap-edit-skel-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.ap-edit-skel {
  border-radius: 14px;
}

.ap-edit-error {
  max-width: 520px;
  margin: 24px auto;
  justify-items: center;
  padding: 32px 24px;
  text-align: center;
}

.ap-edit-error__btns {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

@container ap-page (max-width: 599px) {
  .ap-edit-banner__status {
    margin-left: 0;
  }

  .ap-steps__item--changed .ap-steps__label::after {
    content: "";
  }

  .ap-edit-skel-grid {
    grid-template-columns: 1fr;
  }
}

@container ap-card (max-width: 460px) {
  .ap-edit-status {
    grid-template-columns: 1fr 1fr;
  }

  .ap-edit-status__btn {
    font-size: 0.8rem;
  }

  .ap-edit-locked {
    grid-template-columns: 1fr 1fr;
  }

  .ap-edit-undo .q-btn__content > span:not(.q-icon) {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ap-edit-diff li {
    animation: none;
  }
}

/* =====================================================================
        * ปรับโฉมหน้าแก้ไขนัด (v2) — ทับสไตล์ด้านบน
        *   เดสก์ท็อป ≥ 1000px : ฟอร์ม + สรุปติดข้าง
        *   แท็บเล็ต 600–999px  : คอลัมน์เดียว + แถบบันทึกติดล่าง
        *   มือถือ < 600px      : การ์ดชิดขอบ ปุ่มใหญ่ กดง่าย
        * ===================================================================== */
.ap-edit-page {
  background:
    radial-gradient(
      1000px 420px at 100% -12%,
      rgba(20, 161, 150, 0.14),
      transparent 60%
    ),
    radial-gradient(
      800px 360px at -12% 30%,
      rgba(99, 102, 241, 0.07),
      transparent 60%
    ),
    linear-gradient(180deg, #f3f7f8 0%, #f6f8fb 100%);
}

.ap-edit-page .ap-create {
  padding-bottom: 40px;
  animation: ap-edit-rise 0.35s ease both;
}

@keyframes ap-edit-rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

/* ----- Hero ----- */
.ap-edit-page .ap-hero {
  padding: 22px 24px;
  background:
    radial-gradient(
      circle at 85% 0%,
      rgba(253, 186, 116, 0.22),
      transparent 38%
    ),
    linear-gradient(125deg, #0b3d3a 0%, #0f766e 52%, #14a196 100%);
  box-shadow: 0 20px 40px -18px rgba(15, 118, 110, 0.55);
}

.ap-edit-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.ap-edit-hero__avatar {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 56px;
  height: 56px;
  border: 2px solid rgba(255, 255, 255, 0.55);
  border-radius: 50%;
  background: linear-gradient(135deg, #5eead4, #14b8a6);
  color: #053b37;
  font-size: 1.45rem;
  font-weight: 800;
  box-shadow: 0 8px 18px -8px rgba(0, 0, 0, 0.45);
}

.ap-edit-hero__avatar--1 {
  background: linear-gradient(135deg, #bae6fd, #38bdf8);
  color: #0c4a6e;
}

.ap-edit-hero__avatar--2 {
  background: linear-gradient(135deg, #fbcfe8, #f472b6);
  color: #831843;
}

.ap-edit-hero__heading {
  min-width: 0;
}

.ap-edit-hero__eyebrow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0 0 2px;
  color: #99f6e4;
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.ap-edit-hero__eyebrow .ap-edit-id {
  margin-left: 0;
  font-size: 0.72rem;
}

.ap-edit-page .ap-hero__title {
  overflow-wrap: anywhere;
}

/* ข้อมูลนัดเดิม: แผ่นกระจก 4 ช่อง */
.ap-edit-facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ap-edit-facts__item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(6px);
}

.ap-edit-facts__icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.16);
  color: #ccfbf1;
}

.ap-edit-facts__text {
  display: grid;
  min-width: 0;
  line-height: 1.3;
}

.ap-edit-facts__text small {
  color: #a7f3d0;
  font-size: 0.68rem;
  font-weight: 600;
}

.ap-edit-facts__text b {
  overflow: hidden;
  color: #fff;
  font-size: 0.86rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-edit-facts__text b.ap-mono {
  font-size: 0.84rem;
}

.ap-edit-page .ap-edit-banner {
  margin-top: 0;
}

.ap-edit-banner__reset {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  padding: 5px 12px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease;
}

.ap-edit-banner__reset:hover {
  background: rgba(255, 255, 255, 0.26);
}

.ap-edit-banner__reset:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

.ap-edit-banner__reset:disabled {
  opacity: 0.5;
  cursor: default;
}

/* ----- การ์ด ----- */
.ap-edit-page .ap-create__card {
  border-color: #e3eaee;
  border-radius: 20px;
}

@media (hover: hover) {
  .ap-edit-page .ap-create__card:hover {
    box-shadow:
      0 1px 2px rgba(15, 23, 42, 0.04),
      0 14px 32px -16px rgba(15, 23, 42, 0.2);
  }
}

.ap-edit-page .ap-card-head__num {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: linear-gradient(135deg, #ccfbf1, #99f6e4);
  color: #0f5e57;
  box-shadow: inset 0 -2px 0 rgba(15, 118, 110, 0.12);
}

.ap-edit-page .ap-card-head__title {
  flex-wrap: wrap;
  font-size: 1.02rem;
}

/* ป้าย "แก้แล้ว" ที่หัวการ์ด */
.ap-edit-card--changed .ap-card-head__title::after {
  padding: 1px 9px;
  border-radius: 999px;
  background: #fff1dc;
  color: #b45309;
  content: "แก้แล้ว";
  font-size: 0.7rem;
  font-weight: 700;
}

.ap-edit-page .ap-edit-card--changed .ap-card-head__num {
  background: linear-gradient(135deg, #fff1dc, #fed7aa);
  color: #9a3412;
}

/* ----- ข้อมูลผู้ป่วย ----- */
.ap-edit-page .ap-patient {
  padding: 14px 16px;
  border-radius: 16px;
}

.ap-edit-page .ap-edit-locked__item {
  border-style: solid;
  border-color: #e8eef1;
  background: #f8fbfb;
}

/* ----- ปุ่มลัด ----- */
.ap-edit-page .ap-quick__chip {
  border-radius: 999px;
  padding: 4px 14px;
}

/* ----- เดิม → ใหม่ (วันนัด) ----- */
.ap-edit-compare {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: stretch;
  gap: 10px;
}

.ap-edit-compare__box {
  display: grid;
  gap: 2px;
  min-width: 0;
  padding: 10px 14px;
  border-radius: 14px;
  line-height: 1.35;
}

.ap-edit-compare__box small {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.ap-edit-compare__box b {
  font-size: 0.98rem;
  overflow-wrap: anywhere;
}

.ap-edit-compare__box span {
  font-size: 0.76rem;
}

.ap-edit-compare__box--old {
  border: 1px dashed #cbd5e1;
  background: #f8fafc;
  color: var(--ap-text-muted, #7c8798);
}

.ap-edit-compare__box--old b {
  color: var(--ap-text-strong, #475569);
  text-decoration: line-through;
  text-decoration-color: rgba(100, 116, 139, 0.5);
}

.ap-edit-compare__box--new {
  border: 1px solid #fcd9a8;
  background: linear-gradient(135deg, #fff7ea, #fff1dc);
  color: #9a3412;
}

.ap-edit-compare__box--new b {
  color: #7c2d12;
}

.ap-edit-compare__arrow {
  display: grid;
  place-items: center;
  align-self: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #fff1dc;
  color: #c2410c;
}

/* ----- เลือกสถานะ ----- */
.ap-edit-page .ap-edit-status {
  grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
  gap: 10px;
}

.ap-edit-page .ap-edit-status__btn {
  min-height: 52px;
  padding: 8px 12px 8px 8px;
  border-radius: 14px;
}

.ap-edit-status__ico {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--tone-bg);
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.ap-edit-status__text {
  min-width: 0;
  line-height: 1.3;
}

.ap-edit-page .ap-edit-status__btn--on {
  box-shadow: 0 8px 20px -12px var(--tone);
}

.ap-edit-status__btn--on .ap-edit-status__ico {
  background: var(--tone);
}

.ap-edit-page .ap-edit-status__btn--on .ap-edit-status__ico .q-icon {
  color: #fff;
}

/* ----- สรุปติดข้าง ----- */
.ap-edit-page .ap-summary {
  position: relative;
  border-radius: 22px;
  border-color: #dcebe8;
}

.ap-edit-page .ap-summary::before {
  position: absolute;
  inset: 0 0 auto;
  height: 4px;
  background: linear-gradient(90deg, #0f766e, #14a196, #5eead4);
  content: "";
}

.ap-edit-page .ap-summary__date {
  border-radius: 18px;
  box-shadow: 0 12px 24px -14px rgba(15, 118, 110, 0.8);
}

.ap-edit-page .ap-summary__save {
  background: linear-gradient(135deg, #0f766e, #14a196) !important;
}

.ap-edit-page .ap-btn-primary.q-btn--disabled,
.ap-edit-page .ap-btn-primary[disabled] {
  box-shadow: none;
  opacity: 0.55 !important;
}

/* ----- transition ----- */
.ap-fade-enter-active,
.ap-fade-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.ap-fade-enter-from,
.ap-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* ----- แท็บเล็ต ----- */
@container ap-page (max-width: 999px) {
  .ap-edit-facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ap-edit-page .ap-create__actions {
    border-top-color: #e3eaee;
  }

  .ap-edit-page .ap-create__actions .ap-btn-primary {
    background: linear-gradient(135deg, #0f766e, #14a196) !important;
  }
}

/* ----- มือถือ ----- */
@container ap-page (max-width: 599px) {
  .ap-edit-page .ap-create {
    padding-bottom: 0;
  }

  .ap-edit-page .ap-hero {
    gap: 14px;
    padding: 16px;
  }

  .ap-edit-hero {
    gap: 12px;
  }

  .ap-edit-hero__avatar {
    width: 46px;
    height: 46px;
    font-size: 1.2rem;
  }

  .ap-edit-page .ap-hero__sub {
    display: none;
  }

  .ap-edit-facts {
    gap: 8px;
  }

  .ap-edit-facts__item {
    gap: 8px;
    padding: 8px 10px;
    border-radius: 12px;
  }

  .ap-edit-facts__icon {
    display: none;
  }

  .ap-edit-banner__reset {
    margin-left: 0;
  }

  .ap-edit-page .ap-create__card {
    border-radius: 18px;
  }

  .ap-edit-page .ap-create__main {
    gap: 14px;
  }

  .ap-edit-page .ap-card-head__num {
    width: 32px;
    height: 32px;
  }
}

/* การ์ดแคบ: เดิม → ใหม่ ซ้อนกันแนวตั้ง · สถานะ 2 คอลัมน์ */
@container ap-card (max-width: 460px) {
  .ap-edit-compare {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }

  .ap-edit-compare__arrow {
    justify-self: center;
    width: 28px;
    height: 28px;
    transform: rotate(90deg);
  }

  .ap-edit-page .ap-edit-status {
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .ap-edit-page .ap-edit-status__btn {
    min-height: 48px;
    gap: 6px;
    padding: 6px 8px 6px 6px;
    font-size: 0.8rem;
  }

  .ap-edit-status__ico {
    width: 28px;
    height: 28px;
  }

  .ap-edit-status__was {
    display: none;
  }
}

/* จอสัมผัส: เป้ากดอย่างน้อย 44px */
@media (pointer: coarse) {
  .ap-edit-banner__reset {
    min-height: 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ap-edit-page .ap-create,
  .ap-fade-enter-active,
  .ap-fade-leave-active,
  .ap-edit-status__ico {
    animation: none;
    transition: none;
  }
}

/* =====================================================================
        * โหมดดูอย่างเดียว
        * ===================================================================== */
.ap-edit-ro-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
}

.ap-edit-banner--readonly {
  border-color: rgba(255, 255, 255, 0.28);
  background: rgba(15, 23, 42, 0.18);
  color: #fff;
}

/* ฟิลด์ล็อก: พื้นเทาอ่อน ไม่มีเส้นขอบเข้ม */
.ap-edit-page--readonly .q-field--readonly .q-field__control {
  background: #f8fafc;
}

.ap-edit-page--readonly .q-field--readonly .q-field__control::before {
  border-style: dashed;
  border-color: #dbe2ea;
}

.ap-edit-page--readonly .q-field--readonly .q-field__append,
.ap-edit-page--readonly .q-field--readonly .q-select__dropdown-icon {
  display: none;
}

/* ปุ่มสถานะ: แสดงเฉพาะสถานะปัจจุบันชัด ๆ ที่เหลือจาง */
.ap-edit-page--readonly .ap-edit-status__btn {
  cursor: default;
}

.ap-edit-page--readonly .ap-edit-status__btn:disabled {
  opacity: 0.4;
}

.ap-edit-page--readonly
  .ap-edit-status__btn:hover:not(.ap-edit-status__btn--on) {
  border-color: var(--ap-border, #e2e8f0);
  background: var(--ap-surface, #fff);
}

.ap-edit-page--readonly .ap-create__card:focus-within {
  border-color: #e3eaee;
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 8px 24px -12px rgba(15, 23, 42, 0.12);
}

.ap-edit-page--readonly .ap-create__card:focus-within::before {
  background: var(--ap-border, #e2e8f0);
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

/* ----- หน้าแก้ไขนัด ----- */
.ap-edit-page {
  background: var(--ap-bg);
}

.ap-edit-page .ap-hero {
  border-radius: 24px;
  background: linear-gradient(
    180deg,
    var(--ap-lobule) 0%,
    var(--ap-lobule-2) 100%
  );
  box-shadow: none;
}

/* ไอคอนใหญ่มุมขวาซ้ำกับป้ายด้านซ้าย → ซ่อน */
.ap-edit-page .ap-create__hero-icon {
  display: none;
}

.ap-create__back {
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: transparent;
  color: rgba(255, 255, 255, 0.86);
  font-size: 0.8125rem;
}

.ap-create__back:hover {
  background: rgba(255, 255, 255, 0.1);
}

.ap-edit-hero__avatar {
  border: 2px solid rgba(255, 255, 255, 0.24);
  background: var(--ap-accent-soft);
  color: var(--ap-lobule);
  font-family: var(--ap-display);
  font-weight: 700;
  box-shadow: none;
}

.ap-edit-hero__avatar--1 {
  background: #e3effa;
  color: #0b5f93;
}

.ap-edit-hero__avatar--2 {
  background: #f9e6ee;
  color: #a3245a;
}

.ap-edit-hero__eyebrow {
  align-items: center;
  margin: 0 0 4px;
  letter-spacing: normal;
}

.ap-edit-id {
  border-color: rgba(255, 255, 255, 0.2);
  background: transparent;
  font-family: var(--ap-font);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: rgba(255, 255, 255, 0.86);
}

.ap-edit-hero__eyebrow .ap-edit-id {
  font-size: 0.75rem;
}

.ap-edit-ro-chip {
  font-size: 0.75rem;
}

.ap-edit-page .ap-hero__title {
  font-size: clamp(1.45rem, 1.1rem + 1.3vw, 2rem);
}

/* ข้อมูลนัดเดิม */
.ap-edit-facts__item {
  border-color: rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.05);
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}

.ap-edit-facts__icon {
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  color: var(--ap-jade-light);
}

.ap-edit-facts__text small {
  font-size: 0.75rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.66);
}

.ap-edit-facts__text b {
  font-family: var(--ap-display);
  font-size: 0.9375rem;
  font-weight: 600;
}

.ap-edit-facts__text b.ap-mono {
  font-family: var(--ap-font);
  font-size: 0.9375rem;
}

/* ทางลัดไปแต่ละส่วน · แก้แล้ว = เหลืองอมส้ม */
.ap-steps__link {
  border-color: rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.9);
  font-size: 0.8125rem;
}

.ap-steps__link:hover {
  background: rgba(255, 255, 255, 0.1);
}

.ap-steps__dot {
  background: rgba(255, 255, 255, 0.1);
  color: var(--ap-jade-light);
}

.ap-steps__item--changed .ap-steps__link {
  border-color: rgba(242, 193, 78, 0.6);
  background: rgba(242, 193, 78, 0.1);
}

.ap-steps__item--changed .ap-steps__dot {
  background: var(--ap-ochre-glow);
  color: var(--ap-lobule);
}

.ap-edit-banner {
  border-color: rgba(255, 255, 255, 0.1);
  background: rgba(0, 20, 17, 0.28);
  color: rgba(255, 255, 255, 0.82);
  font-size: 0.875rem;
}

.ap-edit-banner > span {
  flex: 1 1 200px;
  min-width: 0;
}

.ap-edit-banner > .q-icon {
  color: var(--ap-jade-light);
}

.ap-edit-banner--dirty {
  border-color: rgba(242, 193, 78, 0.5);
  background: rgba(242, 193, 78, 0.1);
  color: #fff;
}

.ap-edit-banner--dirty > .q-icon,
.ap-edit-banner--dirty b {
  color: var(--ap-ochre-glow);
}

.ap-edit-banner__reset {
  border-color: rgba(255, 255, 255, 0.24);
  background: transparent;
  font-size: 0.8125rem;
}

.ap-edit-banner__reset:hover {
  background: rgba(255, 255, 255, 0.1);
}

/* ----- การ์ดฟอร์ม: สงบ ไม่มีเงา ----- */
.ap-edit-page .ap-create__card {
  border-color: var(--ap-border);
  border-radius: 18px;
  box-shadow: none;
}

@media (hover: hover) {
  .ap-edit-page .ap-create__card:hover {
    box-shadow: none;
  }
}

.ap-create__card::before {
  display: none;
}

.ap-create__card:focus-within {
  border-color: var(--ap-accent-border);
  box-shadow: none;
}

.ap-edit-page .ap-card-head__num {
  border-radius: 50%;
  background: var(--ap-accent-soft);
  color: var(--ap-lobule);
  font-family: var(--ap-display);
  font-size: 1rem;
  font-weight: 700;
  box-shadow: none;
}

.ap-edit-page .ap-card-head__title {
  font-family: var(--ap-display);
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--ap-text);
}

.ap-card-head__title .q-icon {
  color: var(--ap-accent);
}

.ap-card-head__sub {
  font-size: 0.8125rem;
}

/* ส่วนที่ล็อก: พื้นเรียบ (เลิกลายเส้นเฉียง) */
.ap-edit-card--locked {
  background: var(--ap-surface);
}

.ap-edit-page .ap-edit-card--locked .ap-card-head__num {
  background: var(--ap-surface-alt);
  color: var(--ap-text-muted);
  box-shadow: inset 0 0 0 1px var(--ap-border);
}

.ap-edit-page .ap-patient {
  border-color: var(--ap-border);
  background: var(--ap-surface-alt);
}

.ap-patient__avatar {
  background: var(--ap-lobule);
}

.ap-edit-page .ap-edit-locked__item {
  border-color: var(--ap-border);
  background: var(--ap-surface-alt);
}

.ap-edit-locked__item dt {
  font-size: 0.8125rem;
}

.ap-edit-locked__item dd {
  font-size: 0.9375rem;
}

/* แก้แล้ว: ขอบ + เลขหัวการ์ด + ป้าย เป็นเหลืองอมส้ม */
.ap-edit-card--changed,
.ap-edit-page .ap-edit-card--changed {
  border-color: #ecd39a;
  box-shadow: inset 3px 0 0 #c8870a;
}

.ap-edit-page .ap-edit-card--changed .ap-card-head__num {
  background: #fbf0d8;
  color: #8a5a00;
}

.ap-edit-card--changed .ap-card-head__title::after {
  background: #fbf0d8;
  color: #8a5a00;
  font-family: var(--ap-font);
  font-size: 0.75rem;
}

.ap-edit-undo {
  color: #8a5a00;
}

.ap-quick__chip,
.ap-edit-page .ap-quick__chip {
  font-size: 0.8125rem;
}

.ap-edit-compare__box b {
  font-family: var(--ap-display);
  font-weight: 700;
}

.ap-edit-compare__box--new {
  border-color: #ecd39a;
  background: #fbf0d8;
}

.ap-edit-compare__box--new b {
  color: #6b4600;
}

/* ปุ่มสถานะ: เลือกอยู่ = ขอบ + พื้นสีของสถานะ ไม่มีเงา */
.ap-edit-page .ap-edit-status__btn {
  border-width: 1px;
}

.ap-edit-page .ap-edit-status__btn--on {
  box-shadow: inset 0 0 0 1px var(--tone);
}

.ap-edit-status__was {
  font-size: 0.75rem;
}

.ap-edit-note {
  font-size: 0.8125rem;
}

/* ----- สรุปการแก้ไข ----- */
.ap-edit-page .ap-summary {
  border-color: var(--ap-border);
  border-radius: 20px;
  box-shadow: none;
}

.ap-edit-page .ap-summary::before {
  display: none;
}

.ap-summary__eyebrow {
  font-family: var(--ap-display);
  font-size: 0.9375rem;
  font-weight: 600;
  letter-spacing: normal;
  color: var(--ap-text);
}

.ap-summary__progress {
  background: var(--ap-surface-alt);
  color: var(--ap-text-muted);
  font-size: 0.75rem;
  font-weight: 600;
}

.ap-summary__progress.ap-edit-count--dirty {
  background: #fbf0d8;
  color: #8a5a00;
}

.ap-edit-page .ap-summary__date {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border-radius: 16px;
  background: var(--ap-lobule);
  box-shadow: none;
}

.ap-edit-page .ap-summary__date::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='59' viewBox='0 0 24.25 42'%3E%3Cpath d='M12.12 0 24.25 7v14l-12.13 7L0 21V7zM12.12 28v14' fill='none' stroke='%23ffffff' stroke-opacity='.08' stroke-width='.8'/%3E%3C/svg%3E")
    0 0 / 34px 59px;
  -webkit-mask-image: linear-gradient(105deg, transparent 30%, #000 100%);
  mask-image: linear-gradient(105deg, transparent 30%, #000 100%);
  content: "";
}

.ap-edit-page .ap-summary__date--empty {
  background: var(--ap-surface-alt);
}

.ap-edit-page .ap-summary__date--empty::before {
  display: none;
}

.ap-summary__cal {
  box-shadow: none;
}

.ap-summary__cal-month {
  background: var(--ap-ochre-glow);
  color: var(--ap-lobule);
  font-size: 0.75rem;
}

.ap-summary__cal-day {
  font-family: var(--ap-display);
  font-weight: 700;
  color: var(--ap-lobule);
}

.ap-summary__date-text b {
  font-family: var(--ap-display);
  font-weight: 600;
}

.ap-summary__date-text span {
  color: rgba(255, 255, 255, 0.76);
}

.ap-summary__date--empty .ap-summary__date-text span {
  color: var(--ap-text-muted);
}

.ap-summary__icon {
  border-radius: 50%;
  background: var(--ap-accent-soft);
  color: var(--ap-lobule);
}

.ap-summary__label {
  font-size: 0.8125rem;
}

.ap-summary__value {
  font-size: 0.9375rem;
}

.ap-edit-page .ap-summary__save,
.ap-edit-page .ap-create__actions .ap-btn-primary {
  background: var(--ap-lobule) !important;
}

.ap-nowrap {
  white-space: nowrap;
}

/* ยังไม่แก้: ปุ่มบันทึกเป็นปุ่มเทาเรียบ ไม่ใช่เขียวจาง */
.ap-edit-page .ap-btn-primary.q-btn--disabled,
.ap-edit-page .ap-btn-primary[disabled] {
  background: var(--ap-surface-alt) !important;
  color: var(--ap-text-faint) !important;
  box-shadow: inset 0 0 0 1px var(--ap-border);
  opacity: 1 !important;
}

.ap-summary__hint {
  font-size: 0.75rem;
}

.ap-edit-diff__label {
  font-size: 0.8125rem;
}

.ap-edit-diff__new {
  color: #6b4600;
}

/* แถบปุ่มติดล่าง (จอแคบ) */
.ap-create__actions-info b {
  font-family: var(--ap-display);
  font-weight: 600;
}

.ap-create__actions-info span {
  font-size: 0.8125rem;
}

.ap-confirm__icon--warning {
  background: #fbf0d8;
  color: #8a5a00;
}

@container ap-page (max-width: 599px) {
  .ap-edit-page .ap-hero {
    border-radius: 20px;
  }

  .ap-edit-page .ap-hero__title {
    font-size: 1.4rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ap-edit-page .ap-create {
    animation: none;
  }
}
</style>

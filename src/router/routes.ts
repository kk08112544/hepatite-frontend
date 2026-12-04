import type { RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  { path: "/", redirect: "/dashboard" },

  // หน้า login (MainLayout)
  {
    path: "/login",
    component: () => import("@/layouts/MainLayout.vue"),
    children: [
      {
        path: "",
        name: "login",
        component: () => import("@/pages/IndexPage.vue")
      }
    ]
  },

  // หน้าระบบ (UserLayout)
  {
    path: "/",
    component: () => import("@/layouts/UserLayout.vue"),
    children: [
      {
        path: "dashboard",
        name: "dashboard",
        component: () => import("@/pages/DashboardPage.vue")
      },
      {
        path: "second",
        name: "second",
        component: () => import("@/pages/SecondPage.vue")
      },
      // { path: "visit", name: "visit", component: () => import("@/pages/VisitTestPage.vue") },
      {
        path: "lab-order",
        name: "lab-order",
        component: () => import("@/pages/LabOrderPage.vue")
      },
      {
        path: "fifo-apri",
        name: "fifo-apri",
        component: () => import("@/pages/FifoapriPage.vue")
      },
      // { path: "follow-up", name: "follow-up", component: () => import("@/pages/FollowUpPage.vue") },
      {
        path: "appointment",
        name: "appointment",
        component: () => import("@/pages/AppointmentPage.vue")
      },
      {
        path: "/appointment/edit/:oapp_id",
        component: () => import("@/pages/AppointmentEditPage.vue")
      },
      {
        path: "patient",
        name: "patient",
        component: () => import("@/pages/PatientPage.vue")
      },
      {
        path: "patient/:hn",
        name: "patient-detail",
        component: () => import("@/pages/PatientDetailPage.vue"),
        props: true
      }
    ]
  },

  {
    path: "/:catchAll(.*)*",
    name: "not-found",
    component: () => import("@/pages/ErrorNotFound.vue")
  }
];

export default routes;

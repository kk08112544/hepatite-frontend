// import { defineRouter } from "#q-app";
import { defineRouter } from "#q-app";
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory
} from "vue-router";
import routes from "./routes";

export default defineRouter(() => {
  const createHistory = import.meta.env.QUASAR_SERVER
    ? createMemoryHistory
    : import.meta.env.QUASAR_VUE_ROUTER_MODE === "history"
      ? createWebHistory
      : createWebHashHistory;

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE)
  });

  // Router.beforeEach((to, from) => {
  //   const local = localStorage.getItem("accessToken");
  //   const session = sessionStorage.getItem("accessToken");
  //   const token = local ?? session;
  //   const isLogin = to.path === "/";

  //   console.log("[guard]", from.fullPath, "→", to.fullPath, {
  //     local: !!local,
  //     session: !!session,
  //   });

  //   if (!token && !isLogin) {
  //     console.log("[guard] ไม่มี token → ไปหน้า login");
  //     return { path: "/" };
  //   }
  //   if (token && isLogin) {
  //     console.log("[guard] มี token → ไป second");
  //     return { path: "/second" };
  //   }
  //   return true;
  // });

  Router.beforeEach(to => {
    const raw =
      localStorage.getItem("accessToken") ??
      sessionStorage.getItem("accessToken");
    const token = raw && raw !== "undefined" && raw !== "null" ? raw : null;
    const isLogin = to.path === "/login";

    if (!token && !isLogin) return { path: "/login" };
    if (token && isLogin) return { path: "/second" };
    return true;
  });
  return Router;
});

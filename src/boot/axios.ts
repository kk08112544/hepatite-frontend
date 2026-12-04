// src/boot/axios.ts
import { defineBoot } from "#q-app";
import axios from "axios";
import type {
  AxiosInstance,
  AxiosError,
  InternalAxiosRequestConfig
} from "axios";

declare module "vue" {
  interface ComponentCustomProperties {
    $axios: AxiosInstance;
    $api: AxiosInstance;
  }
}

const DEFAULT_API_URL = "/api/v1";

/**
 * URL ของ API
 *   - ค่า relative (เช่น "/api/v1")  → ใช้ได้เลย วิ่งผ่าน devServer.proxy / nginx ไป backend พอร์ต 2000
 *   - ค่า absolute (เช่น "http://...:2000/api/v1")
 *       → ใช้เฉพาะเมื่อ host:port ตรงกับหน้าเว็บที่เปิดอยู่
 *       → ถ้าไม่ตรง (เช่นเปิดจากภายนอกแล้ว .env ยังชี้พอร์ต 2000) จะไม่ใช้ แต่ใช้ "/api/v1" แทน
 *   - ไม่ได้ตั้ง → "/api/v1"
 */
function getApiBaseURL(): string {
  const raw = import.meta.env.QCLI_API_URL;
  const url = typeof raw === "string" ? raw.trim() : "";

  if (url === "") return DEFAULT_API_URL;
  if (url.startsWith("/")) return url;

  try {
    const u = new URL(url);
    if (typeof window !== "undefined" && u.host === window.location.host) {
      return url;
    }
  } catch {
    /* URL ไม่ถูกต้อง → ใช้ค่า default */
  }
  return DEFAULT_API_URL;
}

const baseURL = getApiBaseURL();
console.info(
  "[api] baseURL =",
  baseURL,
  "| QCLI_API_URL =",
  import.meta.env.QCLI_API_URL
);

/**
 * กันพลาด: ถ้ามีหน้าไหนใส่ URL เต็มที่มีพอร์ต 2000 มาเอง
 * (เช่น "http://kk.palianhospital.go.th:2000/api/v1/...") ให้ตัดเหลือ "/api/v1/..." เพื่อให้วิ่งผ่าน proxy
 */
const PORT_2000 = /^https?:\/\/[^/]+:2000(?=\/)/i;

function stripPort2000(
  config: InternalAxiosRequestConfig
): InternalAxiosRequestConfig {
  if (config.url && PORT_2000.test(config.url)) {
    // url เต็ม → ตัด host ออก และไม่ต่อ baseURL ซ้ำ
    config.url = config.url.replace(PORT_2000, "");
    config.baseURL = "";
  } else if (config.baseURL && PORT_2000.test(config.baseURL)) {
    config.baseURL = config.baseURL.replace(PORT_2000, "");
  }
  return config;
}

// ① instance หลักที่มี interceptor
const api = axios.create({ baseURL });

// ② instance แยกสำหรับ refresh โดยเฉพาะ — ไม่มี interceptor auth
//    ไม่แนบ access token ที่หมดอายุ และไม่วนกลับเข้า interceptor 401
const refreshClient = axios.create({ baseURL });

// ใช้ตัวกันพลาดกับทุกตัว (รวม axios ตรงๆ เผื่อหน้าไหน import axios เอง)
api.interceptors.request.use(stripPort2000);
refreshClient.interceptors.request.use(stripPort2000);
axios.interceptors.request.use(stripPort2000);

function getAccessToken(): string | null {
  return (
    localStorage.getItem("accessToken") ?? sessionStorage.getItem("accessToken")
  );
}

function getRefreshToken(): string | null {
  return (
    localStorage.getItem("refreshToken") ??
    sessionStorage.getItem("refreshToken")
  );
}

function persistRefreshedTokens(
  accessToken: string,
  refreshToken: string
): void {
  const usesLocal = localStorage.getItem("refreshToken") !== null;
  const storage = usesLocal ? localStorage : sessionStorage;
  storage.setItem("accessToken", accessToken);
  storage.setItem("refreshToken", refreshToken);
}

function clearAllAuthStorage(): void {
  for (const s of [localStorage, sessionStorage]) {
    s.removeItem("accessToken");
    s.removeItem("refreshToken");
    s.removeItem("user");
  }
}

// endpoint ที่ไม่ควรพยายาม refresh เมื่อได้ 401 (เช่น login ใส่รหัสผิด)
const AUTH_URLS = ["auth/login", "auth/refresh"];
const isAuthUrl = (url?: string) =>
  !!url && AUTH_URLS.some(u => url.includes(u));

api.interceptors.request.use(config => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach(p =>
    error || !token ? p.reject(error) : p.resolve(token)
  );
  failedQueue = [];
};

// ③ รองรับทั้ง { token: { accessToken, refreshToken } } และ { accessToken, refreshToken }
interface TokenPair {
  accessToken: string;
  refreshToken: string;
}
type RefreshTokenResponse = { token: TokenPair } | TokenPair;

function extractTokens(data: RefreshTokenResponse): TokenPair {
  const pair = "token" in data ? data.token : data;
  if (!pair?.accessToken || !pair?.refreshToken) {
    throw new Error("Invalid refresh response shape");
  }
  return pair;
}

api.interceptors.response.use(
  response => response,
  async (error: unknown) => {
    const axiosError = error as AxiosError;
    const originalRequest = axiosError.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (
      !originalRequest ||
      axiosError.response?.status !== 401 ||
      originalRequest._retry ||
      isAuthUrl(originalRequest.url)
    ) {
      return Promise.reject(axiosError);
    }

    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then(token => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshToken = getRefreshToken();
      if (!refreshToken) throw new Error("No refresh token");

      const response = await refreshClient.post<RefreshTokenResponse>(
        "auth/refresh",
        { refreshToken }
      );
      const { accessToken, refreshToken: newRefresh } = extractTokens(
        response.data
      );

      persistRefreshedTokens(accessToken, newRefresh);
      processQueue(null, accessToken);

      originalRequest.headers.Authorization = `Bearer ${accessToken}`;
      return api(originalRequest);
    } catch (err: unknown) {
      processQueue(err, null);

      // ④ ล้าง token เฉพาะเมื่อ server ปฏิเสธจริง หรือไม่มี refresh token
      //    ถ้าเป็น network error / server ล่ม ให้เก็บ token ไว้ ลองใหม่ทีหลังได้
      const status = (err as AxiosError).response?.status;
      const rejectedByServer = status === 401 || status === 403;
      const noRefreshToken =
        err instanceof Error && err.message === "No refresh token";

      if (rejectedByServer || noRefreshToken) {
        clearAllAuthStorage();
        window.location.href = "/";
      }

      return Promise.reject(
        err instanceof Error ? err : new Error(String(err))
      );
    } finally {
      isRefreshing = false;
    }
  }
);

export default defineBoot(({ app }) => {
  app.config.globalProperties.$axios = axios;
  app.config.globalProperties.$api = api;
});

export { api };

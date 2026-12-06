/**
 * Bearer Token 认证拦截器
 * 处理 token 验证、刷新逻辑、白名单检查
 */
import {
  AxiosHeaders,
  type AxiosInstance,
  type InternalAxiosRequestConfig
} from "axios";
import type { PureHttpRequestConfig } from "../types.d";
import type { createPendingQueue } from "../pending-queue";
import { getToken, formatToken } from "@/utils/auth";
import {
  createTokenRefreshCoordinator,
  logoutViaUserStore
} from "../token-refresh-coordinator";

async function refreshAccessToken(refreshToken: string): Promise<string> {
  const store = (await import("@/store/modules/user")).useUserStoreHook();
  const res = await store.handRefreshToken({ refreshToken });
  return res.data.accessToken;
}

/** 请求白名单：不需要 token 的接口 */
export const authWhiteList = [
  "/api/v1/auth/login",
  "/api/v1/auth/refresh-token"
];

export interface AuthInterceptorOptions {
  pendingQueue: ReturnType<typeof createPendingQueue>;
  onLogout?: () => void;
}

export interface AuthInterceptorState {
  isRefreshing: boolean;
}

/**
 * 创建 Bearer Token 认证请求拦截器
 */
export const createAuthInterceptor = (options: AuthInterceptorOptions) => {
  let pendingRefreshToken = "";
  let refreshedToken = "";

  const coordinator = createTokenRefreshCoordinator({
    pendingQueue: options.pendingQueue,
    onLogout: options.onLogout,
    refresh: async () => {
      refreshedToken = await refreshAccessToken(pendingRefreshToken);
    },
    onSuccess: config => {
      config.headers = AxiosHeaders.from(config.headers as never);
      config.headers["Authorization"] = formatToken(refreshedToken);
      return config;
    }
  });

  const requestInterceptor = async (
    config: InternalAxiosRequestConfig & PureHttpRequestConfig
  ): Promise<InternalAxiosRequestConfig & PureHttpRequestConfig> => {
    // 跳过鉴权（登录/刷新等接口）
    if (config.skipAuth) return config;
    if (authWhiteList.includes(config.url ?? "")) return config;

    config.headers = AxiosHeaders.from(config.headers);

    const data = getToken();
    if (!data?.accessToken) return config;

    const expires = Number(data.expires);
    const expired = !Number.isFinite(expires) || expires <= Date.now();

    if (!expired) {
      config.headers["Authorization"] = formatToken(data.accessToken);
      return config;
    }

    // accessToken 已过期，但 refreshToken 不存在：直接登出并快速失败
    if (!data.refreshToken) {
      (options.onLogout ?? logoutViaUserStore)();
      return Promise.reject(new Error("登录已过期，请重新登录"));
    }

    // AUDIT LR-11: single-flight refresh + queued replay handled by coordinator.
    pendingRefreshToken = data.refreshToken;
    void coordinator.refreshOnce().catch(() => undefined);

    return options.pendingQueue.enqueue(config) as Promise<
      InternalAxiosRequestConfig & PureHttpRequestConfig
    >;
  };

  return {
    requestInterceptor,
    state: coordinator.state
  };
};

/**
 * 注册 Bearer Token 认证拦截器到 axios 实例
 */
export const registerAuthInterceptor = (
  instance: AxiosInstance,
  options: AuthInterceptorOptions
) => {
  const { requestInterceptor } = createAuthInterceptor(options);

  return instance.interceptors.request.use(requestInterceptor, error =>
    Promise.reject(error)
  );
};

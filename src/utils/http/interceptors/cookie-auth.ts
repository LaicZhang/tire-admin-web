/**
 * HttpOnly Cookie 认证拦截器
 * 处理 HttpOnly 模式下 401 自动 refresh 并重试
 */
import type { AxiosInstance } from "axios";
import type {
  PureHttpError,
  PureHttpRequestConfig,
  InternalPureHttpRequestConfig
} from "../types.d";
import type { createPendingQueue } from "../pending-queue";
import { authWhiteList } from "./auth";
import { createTokenRefreshCoordinator } from "../token-refresh-coordinator";

type CookieAuthConfig = InternalPureHttpRequestConfig & {
  __cookieAuthRetry?: boolean;
};

export interface CookieAuthInterceptorOptions {
  pendingQueue: ReturnType<typeof createPendingQueue>;
  refreshUrl?: string;
  onLogout?: () => void;
}

export interface CookieAuthInterceptorState {
  isRefreshing: boolean;
}

/**
 * 创建 Cookie 认证响应拦截器
 */
export const createCookieAuthInterceptor = (
  options: CookieAuthInterceptorOptions
) => {
  const {
    pendingQueue,
    refreshUrl = "/api/v1/auth/refresh-token",
    onLogout
  } = options;
  let httpInstance: AxiosInstance | undefined;

  const coordinator = createTokenRefreshCoordinator({
    pendingQueue,
    onLogout,
    refresh: async () => {
      await httpInstance!.request({
        method: "post",
        url: refreshUrl,
        skipAuth: true
      } as PureHttpRequestConfig);
    }
  });

  const responseErrorInterceptor = async (
    error: PureHttpError,
    instance: AxiosInstance
  ): Promise<unknown> => {
    const originalConfig = error.config as CookieAuthConfig | undefined;
    const status = error.response?.status;

    if (
      status !== 401 ||
      !originalConfig ||
      originalConfig.skipAuth ||
      authWhiteList.includes(originalConfig.url ?? "") ||
      originalConfig.__cookieAuthRetry
    ) {
      return Promise.reject(error);
    }

    originalConfig.__cookieAuthRetry = true;
    httpInstance = instance;

    if (coordinator.state.isRefreshing) {
      return pendingQueue
        .enqueue(originalConfig as PureHttpRequestConfig)
        .then(config => instance.request(config as CookieAuthConfig));
    }

    await coordinator.refreshOnce();
    return instance.request(originalConfig);
  };

  return {
    responseErrorInterceptor,
    state: coordinator.state
  };
};

/**
 * 注册 Cookie 认证拦截器到 axios 实例
 */
export const registerCookieAuthInterceptor = (
  instance: AxiosInstance,
  options: CookieAuthInterceptorOptions
) => {
  const { responseErrorInterceptor } = createCookieAuthInterceptor(options);

  return instance.interceptors.response.use(
    response => response,
    error => responseErrorInterceptor(error, instance)
  );
};

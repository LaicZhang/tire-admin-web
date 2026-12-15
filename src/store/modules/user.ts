import { defineStore } from "pinia";
import type { userType } from "./types";
import { clearMenuSearchLocal } from "@/layout/components/search/utils/menu-search-storage";
import {
  store,
  router,
  resetRouter,
  routerArrays,
  storageLocal,
  toMultiTypeArray
} from "../utils";
import {
  type UserResult,
  type RefreshTokenResult,
  type LoginDto,
  type RefreshTokenDto,
  getLogin,
  refreshTokenApi,
  logoutApi,
  verifyPasskeyLogin,
  wxQrCallbackApi,
  type PasskeyLoginPayload
} from "@/api";
import { useMultiTagsStoreHook } from "./multiTags";
import {
  type DataInfo,
  ensureSessionValidated,
  getCsrfToken,
  removeToken,
  setToken,
  useHttpOnlyCookie,
  userKey,
  DEFAULT_IS_REMEMBER
} from "@/utils/auth";
import { safeNavigate } from "@/router/utils";

async function assertHttpOnlyCookieAuthReady(options: {
  onLogout: () => void;
}): Promise<void> {
  const csrfToken = getCsrfToken();
  if (!csrfToken) {
    options.onLogout();
    throw new Error(
      "已启用 HttpOnly Cookie 模式，但未检测到后端下发的 `_csrf` Cookie。请确认后端已设置 `AUTH_COOKIE_ENABLED=true`，或关闭前端 `VITE_USE_HTTPONLY_COOKIE`。"
    );
  }

  const ok = await ensureSessionValidated();
  if (!ok) {
    options.onLogout();
    throw new Error(
      "已启用 HttpOnly Cookie 模式，但 Cookie 会话校验失败。请确认后端 `AUTH_COOKIE_ENABLED=true` 且浏览器已携带认证 Cookie（withCredentials/同域配置）。"
    );
  }
}

export const useUserStore = defineStore("pure-user", {
  state: (): userType => {
    // 一次性读取 localStorage 并解构，避免重复调用
    const stored = storageLocal().getItem<DataInfo<number>>(userKey);
    return {
      // 头像
      avatar: stored?.avatar ?? "",
      // 用户名
      username: stored?.username ?? "",
      // 昵称
      nickname: stored?.nickname ?? "",
      // 用户id
      uid: stored?.uid ?? "",
      // 页面级别权限
      roles: stored?.roles ?? [],
      // 按钮级别权限
      permissions: stored?.permissions ?? [],
      // 是否勾选了登录页的免登录
      isRemember: DEFAULT_IS_REMEMBER,
      captchaCode: "",
      currentPage: 0,
      // 登录页的免登录存储几天，默认7天
      loginDay: 7
    };
  },
  actions: {
    /** 存储头像 */
    setAvatar(avatar: string) {
      this.avatar = avatar;
    },
    /** 存储用户名 */
    setUsername(username: string) {
      this.username = username;
    },
    /** 存储昵称 */
    setNickname(nickname: string) {
      this.nickname = nickname;
    },
    /** 存储角色 */
    setRoles(roles: Array<string>) {
      this.roles = roles;
    },
    /** 存储按钮级别权限 */
    setPerms(permissions: Array<string>) {
      this.permissions = permissions;
    },
    /** 存储用户id */
    setUid(uid: string) {
      this.uid = uid;
    },
    /** 存储是否勾选了登录页的免登录 */
    setIsRemembered(bool: boolean) {
      this.isRemember = bool;
    },
    /** 存储验证码 */
    setCaptchaCode(value: string) {
      this.captchaCode = value;
    },
    /** 存储当前页码 */
    setCurrentPage(value: number) {
      this.currentPage = value;
    },
    /** 设置登录页的免登录存储几天 */
    setLoginDay(value: number) {
      this.loginDay = Number(value);
    },
    /**
     * LA-09: 所有登录入口共用的 token 落盘 + HttpOnly Cookie 校验流程。
     * 密码、短信、Passkey、扫码登录都通过这里完成登录结果落地。
     */
    async applyLoginResult(result: UserResult): Promise<UserResult> {
      if (result?.data) {
        setToken(result.data);
        if (useHttpOnlyCookie) {
          await assertHttpOnlyCookieAuthReady({
            onLogout: () => this.logOut()
          });
        }
      }
      return result;
    },
    /**
     * 用户登录
     * @param data - 登录凭据
     * @returns 登录结果（包含用户信息和 token）
     */
    async loginByUsername(data: LoginDto): Promise<UserResult> {
      const result = await getLogin(data);
      return await this.applyLoginResult(result);
    },
    /**
     * 指纹/安全密钥登录。验签成功后使用与密码登录完全相同的 token 落盘和
     * HttpOnly Cookie 校验流程，后续由 completeLogin() 统一初始化上下文。
     */
    async loginByPasskey(data: PasskeyLoginPayload): Promise<UserResult> {
      const result = await verifyPasskeyLogin(data);
      return await this.applyLoginResult(result);
    },
    /**
     * 微信扫码登录回调。与密码/Passkey 共用同一登录结果落盘与 Cookie 校验，
     * 避免扫码入口绕过 HttpOnly Cookie 模式的会话校验（LA-09）。
     */
    async loginByQrCallback(params: {
      code: string;
      state: string;
      isRemember?: boolean;
      rememberDays?: number;
    }): Promise<UserResult> {
      const result = await wxQrCallbackApi(params);
      return await this.applyLoginResult(result);
    },
    /** 前端登出（不调用接口） */
    logOut() {
      // 使用 $reset() 清理所有用户状态
      this.$reset();
      // SEARCH-025: clear menu search history on shared devices
      clearMenuSearchLocal();
      removeToken();
      useMultiTagsStoreHook().handleTags(
        "equal",
        toMultiTypeArray([...routerArrays])
      );
      resetRouter();
      void safeNavigate(
        router,
        { path: "/login" },
        {
          replace: true,
          silent: true
        }
      );
    },
    /**
     * 用户退出登录（调用后端接口清理会话/HttpOnly Cookie）
     * 注意：无论后端请求是否成功，都会清理本地登录态
     */
    async logout(): Promise<void> {
      try {
        await logoutApi();
      } finally {
        this.logOut();
      }
    },
    /**
     * 刷新 Token
     * @param data - 包含 refreshToken 的对象
     * @returns 新的 token 信息
     */
    async handRefreshToken(data: RefreshTokenDto): Promise<RefreshTokenResult> {
      const result = await refreshTokenApi(data);
      if (result?.data) {
        // LA-10: token refresh must not rebuild dynamic routes; route init
        // belongs to login/company switch only.
        setToken(result.data);
      }
      return result;
    }
  }
});

export function useUserStoreHook() {
  return useUserStore(store);
}

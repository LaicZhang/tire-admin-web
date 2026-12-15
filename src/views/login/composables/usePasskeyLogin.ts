import { ref } from "vue";
import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication
} from "@simplewebauthn/browser";
import { getPasskeyCapabilities, getPasskeyLoginOptions } from "@/api";
import { useUserStoreHook } from "@/store/modules/user";
import { completeLogin } from "@/services";
import { message } from "@/utils/message";

/**
 * LA-09: passkey entry logic extracted from views/login/index.vue.
 * Capability probe is side-effect-free (LA-08); login/options is requested
 * only when the user actually clicks the passkey button.
 */
export function usePasskeyLogin(options: {
  isRemember: () => boolean;
  getRememberDays?: () => number;
}) {
  const passkeyEnabled = ref(false);
  const passkeyLoading = ref(false);

  const probe = async () => {
    passkeyEnabled.value = false;
    try {
      if (!browserSupportsWebAuthn()) return;
      if (!(await platformAuthenticatorIsAvailable())) return;
      const capability = await getPasskeyCapabilities();
      if (capability?.data?.enabled === true) {
        passkeyEnabled.value = true;
      }
    } catch {
      passkeyEnabled.value = false;
    }
  };

  const login = async () => {
    if (passkeyLoading.value) return;
    passkeyLoading.value = true;
    try {
      const envelope = await getPasskeyLoginOptions();
      const challenge = envelope?.data;
      if (!challenge) throw new Error("无法发起指纹登录");
      const response = await startAuthentication({
        optionsJSON: challenge.options
      });
      const isRemember = options.isRemember();
      const res = await useUserStoreHook().loginByPasskey({
        challengeId: challenge.challengeId,
        response,
        isRemember,
        ...(isRemember ? { rememberDays: options.getRememberDays?.() } : {})
      });
      if (res?.code === 200) {
        const companies = res.data?.companies;
        if (companies && companies.length > 0) {
          await completeLogin(undefined, { companies });
        } else {
          await completeLogin();
        }
        message("登录成功", { type: "success" });
      } else {
        message(res?.msg ?? "指纹登录失败", { type: "error" });
      }
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : "";
      // 用户在系统弹窗点「取消」属于正常操作，不弹错误提示。
      if (name !== "NotAllowedError" && name !== "AbortError") {
        message(err instanceof Error ? err.message : "指纹登录失败", {
          type: "error"
        });
      }
    } finally {
      passkeyLoading.value = false;
    }
  };

  return { passkeyEnabled, passkeyLoading, probe, login };
}

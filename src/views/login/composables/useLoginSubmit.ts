import { ref } from "vue";
import type { FormInstance } from "element-plus";
import { message } from "@/utils/message";
import { completeLogin } from "@/services";

export interface LoginSubmitResult {
  code: number;
  msg?: string;
  data?: {
    companies?: Array<{ uid: string; name: string }>;
  };
}

export interface LoginSubmitOptions {
  formEl?: FormInstance;
  action: () => Promise<LoginSubmitResult>;
  /** Called in finally; used to rotate one-shot captcha and reset loading flags. */
  onFinally?: () => void;
  successMessage?: string;
}

/**
 * LA-09: one submit pipeline for password / SMS / QR / passkey entry points:
 * validate -> call API -> apply token (store action) -> completeLogin with
 * preloaded companies (LA-06) -> success toast -> always rotate captcha.
 */
export function useLoginSubmit() {
  const loading = ref(false);

  const submit = async (options: LoginSubmitOptions): Promise<boolean> => {
    if (loading.value) return false;
    loading.value = true;
    try {
      if (options.formEl) {
        const valid = await options.formEl.validate();
        if (!valid) return false;
      }
      const res = await options.action();
      if (res?.code === 200) {
        const companies = res.data?.companies;
        if (companies && companies.length > 0) {
          await completeLogin(undefined, { companies });
        } else {
          await completeLogin();
        }
        message(options.successMessage ?? "登录成功", { type: "success" });
        return true;
      }
      message(res?.msg || "登录失败", { type: "error" });
      return false;
    } catch (err: unknown) {
      if (err instanceof Error && err.message) {
        message(err.message, { type: "error" });
      }
      return false;
    } finally {
      loading.value = false;
      options.onFinally?.();
    }
  };

  return { loading, submit };
}

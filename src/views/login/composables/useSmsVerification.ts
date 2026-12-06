import { ref } from "vue";
import type { FormInstance } from "element-plus";
import { getVerifyCodeApi } from "@/api";
import { VerifyTypeEnum } from "@/api/verify";
import type { VerifyType } from "@/api/verify";
import { message } from "@/utils/message";
import { useCaptcha } from "./useLoginForm";
import { useCaptchaCode } from "../utils/captchaCode";

/**
 * AUDIT LR-12: one place for "graphic captcha -> countdown -> /verify/code ->
 * rotate one-shot captcha". Used by both phone login and forgot-password.
 */
export function useSmsVerification() {
  const { captchaUrl, refreshCaptcha } = useCaptcha();
  const countdown = useCaptchaCode();
  const { isDisabled, text } = countdown;
  const sending = ref(false);

  const send = async (
    formEl: FormInstance | undefined,
    phone: string,
    graphicCaptcha: string,
    type: VerifyType = VerifyTypeEnum.LOGIN
  ): Promise<boolean> => {
    if (!phone?.trim()) {
      message("请先输入手机号", { type: "warning" });
      return false;
    }
    if (!graphicCaptcha?.trim()) {
      message("请先输入图形验证码", { type: "warning" });
      return false;
    }

    await countdown.start(formEl, "phone");
    sending.value = true;
    try {
      // LOGIN-P1-06: CreateVerifyDto.code is the graphic captcha.
      const res = await getVerifyCodeApi({ phone, type, code: graphicCaptcha });
      if (res.code === 200) {
        message("验证码发送成功", { type: "success" });
        return true;
      }
      message(res.msg || "发送失败", { type: "error" });
      return false;
    } catch {
      message("发送失败", { type: "error" });
      return false;
    } finally {
      sending.value = false;
      // Graphic captcha is one-shot; always rotate (FSW-003).
      refreshCaptcha();
    }
  };

  const stop = () => countdown.end();

  return {
    captchaUrl,
    refreshCaptcha,
    isDisabled,
    text,
    sending,
    send,
    stop
  };
}

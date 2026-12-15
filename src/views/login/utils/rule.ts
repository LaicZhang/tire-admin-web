import { reactive } from "vue";
import { isPhone } from "@pureadmin/utils";
import type { FormRules } from "element-plus";

/** 6位数字验证码正则 */
export const REGEXP_SIX = /^\d{6}$/;

/** 登录密码长度正则（与 be-core LoginDto @Length(6, 18) 对齐） */
export const REGEXP_LOGIN_PWD = /^.{6,18}$/;

/** 新密码强密码校验（与 be-core @IsStrongPassword 默认规则对齐：8-32 位、大小写+数字+特殊字符） */
export function isStrongPassword(value: string): boolean {
  return (
    value.length >= 8 &&
    value.length <= 32 &&
    /[a-z]/.test(value) &&
    /[A-Z]/.test(value) &&
    /\d/.test(value) &&
    /[!@#$%^&*(),.?":{}|<>_+=\[\]\\/`~;'-]/.test(value)
  );
}

export enum ERROR_TIPS {
  passwordReg = "密码不能为空",
  passwordRuleReg = "密码长度应为6-18位",
  strongPasswordRuleReg = "密码需为8-32位且包含大小写字母、数字和特殊字符",
  captchaCodeReg = "验证码不能为空",
  captchaCodeCorrectReg = "验证码不正确",
  captchaCodeSixReg = "请输入6位数字验证码",
  phoneReg = "手机号码不能为空",
  phoneCorrectReg = "手机号码格式不正确"
}

/** 创建登录密码验证器（仅长度，与后端登录契约一致） */
const createLoginPasswordValidator = () => ({
  validator: (
    _rule: unknown,
    value: string,
    callback: (error?: Error) => void
  ) => {
    if (value === "") {
      callback(new Error(ERROR_TIPS.passwordReg));
    } else if (!REGEXP_LOGIN_PWD.test(value)) {
      callback(new Error(ERROR_TIPS.passwordRuleReg));
    } else {
      callback();
    }
  },
  trigger: "blur"
});

/** 创建强密码验证器（忘记密码/重置密码） */
const createStrongPasswordValidator = () => ({
  validator: (
    _rule: unknown,
    value: string,
    callback: (error?: Error) => void
  ) => {
    if (value === "") {
      callback(new Error(ERROR_TIPS.passwordReg));
    } else if (!isStrongPassword(value)) {
      callback(new Error(ERROR_TIPS.strongPasswordRuleReg));
    } else {
      callback();
    }
  },
  trigger: "blur"
});

/** 创建手机号验证器 */
const createPhoneValidator = () => ({
  validator: (
    _rule: unknown,
    value: string,
    callback: (error?: Error) => void
  ) => {
    if (value === "") {
      callback(new Error(ERROR_TIPS.phoneReg));
    } else if (!isPhone(value)) {
      callback(new Error(ERROR_TIPS.phoneCorrectReg));
    } else {
      callback();
    }
  },
  trigger: "blur"
});

/** 创建6位数字验证码校验器工厂函数 */
const createSixDigitCaptchaValidator = (errorMsg: string) => ({
  validator: (
    _rule: unknown,
    value: string,
    callback: (error?: Error) => void
  ) => {
    if (!value) {
      callback(new Error(ERROR_TIPS.captchaCodeReg));
    } else if (!REGEXP_SIX.test(value)) {
      callback(new Error(errorMsg));
    } else {
      callback();
    }
  },
  trigger: "blur"
});

/** 登录校验 */
const loginRules = reactive<FormRules>({
  password: [createLoginPasswordValidator()],
  captchaCode: [
    {
      /**
       * 验证码校验完全由后端处理，
       * 客户端仅进行非空校验以提升用户体验
       */
      validator: (
        _rule: unknown,
        value: string,
        callback: (error?: Error) => void
      ) => {
        if (value === "") {
          callback(new Error(ERROR_TIPS.captchaCodeReg));
        } else if (value.length < 4) {
          callback(new Error("请输入完整的验证码"));
        } else {
          callback();
        }
      },
      trigger: "blur"
    }
  ]
});

/** 手机登录校验 */
const phoneRules = reactive<FormRules>({
  phone: [createPhoneValidator()],
  captchaCode: [
    createSixDigitCaptchaValidator(ERROR_TIPS.captchaCodeCorrectReg)
  ]
});

/** 忘记密码校验 */
const updateRules = reactive<FormRules>({
  phone: [createPhoneValidator()],
  captchaCode: [createSixDigitCaptchaValidator(ERROR_TIPS.captchaCodeSixReg)],
  password: [createStrongPasswordValidator()]
});

export { loginRules, phoneRules, updateRules };

<script setup lang="ts">
import Motion from "./utils/motion";
import { message } from "@/utils/message";
import { loginRules } from "./utils/rule";
import { useNav } from "@/layout/hooks/useNav";
import type { FormInstance } from "element-plus";
import { useLayout } from "@/layout/hooks/useLayout";
import { useUserStoreHook } from "@/store/modules/user";
import { bgPng, bgWebp, avatar, illustration } from "./utils/static";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { ref, toRaw, onMounted, computed } from "vue";
import { useEventListener } from "@vueuse/core";
import { useDataThemeChange } from "@/layout/hooks/useDataThemeChange";
import { completeLogin } from "@/services";
import { getPasskeyLoginOptions } from "@/api";
import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication
} from "@simplewebauthn/browser";
import {
  useCaptcha,
  useRememberLogin,
  useLoginForm
} from "./composables/useLoginForm";

import dayIcon from "@/assets/svg/day.svg?component";
import darkIcon from "@/assets/svg/dark.svg?component";
import Lock from "~icons/ri/lock-fill";
import User from "~icons/ri/user-3-fill";
import Info from "~icons/ri/information-line";
import phone from "./components/phone.vue";
import qrCode from "./components/qrCode.vue";
import forget from "./components/update.vue";
import { operates } from "./utils/enums";

defineOptions({
  name: "Login"
});

const ruleFormRef = ref<FormInstance>();

// 使用 composables
const { captchaUrl, refreshCaptcha } = useCaptcha();
const { checked, loginDay } = useRememberLogin();
const { loading, disabled, ruleForm } = useLoginForm();

// 指纹登录入口：仅在浏览器支持平台认证器且后端开启 WebAuthn 时显示。
const passkeyEnabled = ref(false);
const passkeyLoading = ref(false);

const { initStorage } = useLayout();
initStorage();

const { dataTheme, dataThemeChange } = useDataThemeChange();
dataThemeChange();
const { title } = useNav();

const currentPage = computed(() => {
  return useUserStoreHook().currentPage;
});
const onLogin = async (formEl: FormInstance | undefined) => {
  if (!formEl) return;
  loading.value = true;

  try {
    // 登录前同步最新的“记住我”选项到请求参数
    ruleForm.isRemember = checked.value;
    const valid = await formEl.validate();
    if (!valid) {
      loading.value = false;
      return;
    }

    const res = await useUserStoreHook().loginByUsername(ruleForm);
    const { code, msg } = res;
    if (code === 200) {
      await completeLogin();
      message("登录成功", { type: "success" });
    } else {
      message(msg, { type: "error" });
      // FSW-003: captcha is one-shot; always refresh after failed login
      ruleForm.captchaCode = "";
      refreshCaptcha();
    }
  } catch (err: unknown) {
    if (err instanceof Error) {
      message(err.message, { type: "error" });
    }
    ruleForm.captchaCode = "";
    refreshCaptcha();
  } finally {
    disabled.value = false;
    loading.value = false;
  }
};

/**
 * 指纹登录：第三方登录方式的一个入口。不做用户名输入（后端使用
 * discoverable credential），验签成功后走与密码登录相同的 completeLogin。
 */
const onPasskeyLogin = async () => {
  passkeyLoading.value = true;
  try {
    const envelope = await getPasskeyLoginOptions();
    const challenge = envelope?.data;
    if (!challenge) throw new Error("无法发起指纹登录");
    const response = await startAuthentication({
      optionsJSON: challenge.options
    });
    const res = await useUserStoreHook().loginByPasskey({
      challengeId: challenge.challengeId,
      response,
      isRemember: checked.value
    });
    if (res?.code === 200) {
      await completeLogin();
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

function onkeydown({ code }: KeyboardEvent) {
  if (code === "Enter") {
    onLogin(ruleFormRef.value);
  }
}

// 使用 VueUse 的 useEventListener 自动处理事件清理
useEventListener(document, "keydown", onkeydown, { passive: true });

onMounted(async () => {
  // 初始化加载后端验证码
  refreshCaptcha();
  // 后端未启用 / 浏览器不支持 / 平台无生物识别时静默隐藏入口。
  try {
    if (!browserSupportsWebAuthn()) return;
    if (!(await platformAuthenticatorIsAvailable())) return;
    await getPasskeyLoginOptions();
    passkeyEnabled.value = true;
  } catch {
    passkeyEnabled.value = false;
  }
});
</script>

<template>
  <div class="select-none">
    <picture>
      <source :srcset="bgWebp" type="image/webp" />
      <img loading="lazy" :src="bgPng" class="wave" />
    </picture>
    <div class="flex-c absolute right-5 top-3">
      <!-- 主题 -->
      <el-switch
        v-model="dataTheme"
        inline-prompt
        :active-icon="dayIcon"
        :inactive-icon="darkIcon"
        @change="() => dataThemeChange()"
      />
    </div>
    <div class="login-container">
      <div class="img">
        <component :is="toRaw(illustration)" />
      </div>
      <div class="login-box">
        <div class="login-form">
          <avatar class="avatar" />
          <Motion>
            <h2 class="outline-none">{{ title }}</h2>
          </Motion>

          <el-form
            v-if="currentPage === 0"
            ref="ruleFormRef"
            :model="ruleForm"
            :rules="loginRules"
            size="large"
          >
            <Motion :delay="100">
              <el-form-item
                :rules="[
                  {
                    required: true,
                    message: '请输入账号',
                    trigger: 'blur'
                  }
                ]"
                prop="username"
              >
                <el-input
                  v-model="ruleForm.username"
                  clearable
                  placeholder="用户名/手机号/账号"
                  :prefix-icon="useRenderIcon(User)"
                />
              </el-form-item>
            </Motion>

            <Motion :delay="150">
              <el-form-item prop="password">
                <el-input
                  v-model="ruleForm.password"
                  clearable
                  show-password
                  placeholder="密码"
                  :prefix-icon="useRenderIcon(Lock)"
                />
              </el-form-item>
            </Motion>

            <Motion :delay="200">
              <el-form-item prop="captchaCode">
                <el-input
                  v-model="ruleForm.captchaCode"
                  clearable
                  placeholder="验证码"
                  :prefix-icon="useRenderIcon('ri:shield-keyhole-line')"
                >
                  <template v-slot:append>
                    <img
                      :src="captchaUrl"
                      alt="点击刷新"
                      class="cursor-pointer h-[32px]"
                      @click="refreshCaptcha"
                    />
                  </template>
                </el-input>
              </el-form-item>
            </Motion>

            <Motion :delay="250">
              <el-form-item>
                <div class="w-full h-[20px] flex justify-between items-center">
                  <el-checkbox v-model="checked">
                    <span class="flex">
                      <select
                        v-model="loginDay"
                        :style="{
                          width: loginDay < 10 ? '10px' : '16px',
                          outline: 'none',
                          background: 'none',
                          appearance: 'none'
                        }"
                      >
                        <option value="1">1</option>
                        <option value="7">7</option>
                        <option value="30">30</option>
                      </select>
                      天内免登录
                      <el-tooltip
                        effect="dark"
                        placement="top"
                        content="共享设备请勿勾选。勾选后在规定天数内可免登录，关闭浏览器后仍可能保持登录态"
                      >
                        <IconifyIconOffline :icon="Info" class="ml-1" />
                      </el-tooltip>
                    </span>
                  </el-checkbox>
                  <el-button
                    link
                    type="primary"
                    @click="useUserStoreHook().setCurrentPage(3)"
                  >
                    忘记密码？
                  </el-button>
                </div>
                <el-button
                  class="w-full mt-4"
                  size="default"
                  type="primary"
                  :loading="loading"
                  :disabled="disabled"
                  @click="onLogin(ruleFormRef)"
                >
                  登录
                </el-button>
                <el-button
                  v-if="passkeyEnabled"
                  class="w-full mt-2"
                  size="default"
                  :loading="passkeyLoading"
                  @click="onPasskeyLogin"
                >
                  指纹登录
                </el-button>
              </el-form-item>
            </Motion>
          </el-form>
          <Motion v-if="currentPage === 0" :delay="350">
            <el-form-item>
              <div class="w-full h-[20px] flex justify-between items-center">
                <el-button
                  v-for="(item, idx) in operates"
                  :key="item.title"
                  class="w-full mt-4"
                  size="default"
                  @click="useUserStoreHook().setCurrentPage(idx + 1)"
                >
                  {{ item.title }}
                </el-button>
              </div>
            </el-form-item>
          </Motion>
          <!-- 手机号登录 -->
          <phone v-if="currentPage === 1" />
          <!-- 二维码登录 -->
          <qrCode v-if="currentPage === 2" />
          <!-- 忘记密码 -->
          <forget v-if="currentPage === 3" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import url("@/style/login.css");
</style>

<style lang="scss" scoped>
:deep(.el-input-group__append, .el-input-group__prepend) {
  padding: 0;
}
</style>

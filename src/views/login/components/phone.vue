<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import Motion from "../utils/motion";
import { phoneRules } from "../utils/rule";
import type { FormInstance } from "element-plus";
import { useSmsVerification } from "../composables/useSmsVerification";
import { useLoginSubmit } from "../composables/useLoginSubmit";
import { useUserStoreHook } from "@/store/modules/user";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Iphone from "~icons/ep/iphone";

const ruleForm = reactive({
  phone: "",
  /** 图形验证码（发送短信前必填） */
  graphicCaptcha: "",
  /** 短信验证码（登录） */
  captchaCode: ""
});
const ruleFormRef = ref<FormInstance>();
const { captchaUrl, refreshCaptcha, isDisabled, text, send, stop } =
  useSmsVerification();
const { loading, submit } = useLoginSubmit();

onMounted(() => {
  refreshCaptcha();
});

const onLogin = async (formEl: FormInstance | undefined) => {
  if (!formEl) return;
  await submit({
    formEl,
    // P1-5: OTP login also requires one-shot graphic captcha (same as password path)
    action: () => {
      const store = useUserStoreHook();
      return store.loginByUsername({
        username: ruleForm.phone,
        isRemember: store.isRemember,
        code: ruleForm.captchaCode,
        captchaCode: ruleForm.graphicCaptcha,
        ...(store.isRemember ? { rememberDays: Number(store.loginDay) } : {})
      });
    },
    onFinally: () => {
      isDisabled.value = false;
      // Login consumes graphic captcha (P1-5); always refresh for next attempt.
      ruleForm.graphicCaptcha = "";
      refreshCaptcha();
    }
  });
};

const sendSmsCode = async () => {
  const ok = await send(
    ruleFormRef.value,
    ruleForm.phone,
    ruleForm.graphicCaptcha
  );
  if (ok) ruleForm.graphicCaptcha = "";
};

function onBack() {
  stop();
  useUserStoreHook().setCurrentPage(0);
}
</script>

<template>
  <el-form ref="ruleFormRef" :model="ruleForm" :rules="phoneRules" size="large">
    <Motion>
      <el-form-item prop="phone">
        <el-input
          v-model="ruleForm.phone"
          clearable
          placeholder="手机号码"
          :prefix-icon="useRenderIcon(Iphone)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="50">
      <el-form-item prop="graphicCaptcha">
        <div class="w-full flex justify-between items-center gap-2">
          <el-input
            v-model="ruleForm.graphicCaptcha"
            clearable
            placeholder="图形验证码"
            :prefix-icon="useRenderIcon('ri:shield-keyhole-line')"
          />
          <img
            class="h-10 cursor-pointer rounded border"
            :src="captchaUrl"
            alt="点击刷新"
            @click="refreshCaptcha"
          />
        </div>
      </el-form-item>
    </Motion>

    <Motion :delay="100">
      <el-form-item prop="captchaCode">
        <div class="w-full flex justify-between">
          <el-input
            v-model="ruleForm.captchaCode"
            clearable
            placeholder="短信验证码"
            :prefix-icon="useRenderIcon('ri:shield-keyhole-line')"
          />
          <el-button :disabled="isDisabled" class="ml-2" @click="sendSmsCode()">
            {{ text.length > 0 ? text + "秒后重新发送" : "发送验证码" }}
          </el-button>
        </div>
      </el-form-item>
    </Motion>

    <Motion :delay="150">
      <el-form-item>
        <el-button
          class="w-full"
          size="default"
          type="primary"
          :loading="loading"
          @click="onLogin(ruleFormRef)"
        >
          登录
        </el-button>
      </el-form-item>
    </Motion>

    <Motion :delay="200">
      <el-form-item>
        <el-button class="w-full" size="default" @click="onBack">
          返回
        </el-button>
      </el-form-item>
    </Motion>
  </el-form>
</template>

<template>
  <div>
    <el-card class="m-1">
      <el-descriptions
        class="margin-top"
        title="个人基础信息"
        :column="2"
        :size="size"
        border
      >
        <template #extra>
          <div class="flex gap-2">
            <el-button @click="openResetPasswordDialog">修改密码</el-button>
            <el-button type="primary" @click="openEditDialog">更新</el-button>
          </div>
        </template>
        <el-descriptions-item :span="2">
          <template #label>
            <div class="cell-item">头像</div>
          </template>
          <div class="flex items-center gap-4">
            <el-avatar :size="64" :src="avatarDisplayUrl || undefined">
              <el-icon><User /></el-icon>
            </el-avatar>
            <el-upload
              :show-file-list="false"
              accept="image/png,image/jpeg,image/webp,image/gif"
              :disabled="avatarUploading"
              :http-request="handleAvatarUpload"
            >
              <el-button size="small" :loading="avatarUploading">
                更换头像
              </el-button>
            </el-upload>
            <span class="text-xs text-gray-400"
              >支持 png/jpg/webp，最大 5MB</span
            >
          </div>
        </el-descriptions-item>
        <el-descriptions-item>
          <template #label>
            <div class="cell-item">用户名</div>
          </template>
          {{ userInfo.username }}
        </el-descriptions-item>
        <el-descriptions-item>
          <template #label>
            <div class="cell-item">昵称</div>
          </template>
          {{ userInfo.info?.nickname }}
        </el-descriptions-item>
        <el-descriptions-item>
          <template #label>
            <div class="cell-item">手机号</div>
          </template>
          {{ maskPhoneDisplay(userInfo.phone) }}
        </el-descriptions-item>
        <el-descriptions-item>
          <template #label>
            <div class="cell-item">邮箱</div>
          </template>
          {{ maskEmailDisplay(userInfo.email) }}
        </el-descriptions-item>
        <el-descriptions-item>
          <template #label>
            <div class="cell-item">性别</div>
          </template>
          <el-tag size="small">{{
            formatGenderLabel(userInfo.info?.gender)
          }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item>
          <template #label>
            <div class="cell-item">实名状态</div>
          </template>
          <el-tag size="small">{{
            userInfo.info.isRealName === true ? "已实名" : "未实名"
          }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item>
          <template #label>
            <div class="cell-item">生日</div>
          </template>
          {{ formattedBirthday }}
        </el-descriptions-item>
      </el-descriptions>
    </el-card>

    <!-- 微信绑定卡片 -->
    <el-card class="m-1 mt-4">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="font-medium">微信账号绑定</span>
          <el-button
            v-if="!wxBindStatus.isBound"
            type="primary"
            size="small"
            :loading="wxLoading"
            @click="handleBindWx"
          >
            绑定微信
          </el-button>
          <el-button
            v-else
            type="danger"
            size="small"
            :loading="wxLoading"
            @click="handleUnbindWx"
          >
            解除绑定
          </el-button>
        </div>
      </template>

      <div v-if="wxBindStatus.isBound" class="flex items-center gap-4">
        <el-avatar :size="48" :src="wxBindStatus.avatar">
          <el-icon><User /></el-icon>
        </el-avatar>
        <div>
          <div class="font-medium">
            {{ wxBindStatus.nickname || "微信用户" }}
          </div>
          <div class="text-sm text-gray-400">
            绑定时间: {{ wxBindStatus.bindTime || "未知" }}
          </div>
        </div>
        <el-tag type="success" size="small">已绑定</el-tag>
      </div>

      <div v-else class="text-center py-6">
        <el-icon class="text-4xl text-gray-300 mb-2"><Connection /></el-icon>
        <p class="text-gray-400">暂未绑定微信账号</p>
        <p class="text-xs text-gray-300 mt-1">绑定后可使用微信扫码登录</p>
      </div>
    </el-card>

    <el-card v-if="passkeySupported" class="m-1">
      <template #header>
        <div class="flex items-center justify-between">
          <span>安全密钥 / 指纹</span>
          <el-button
            size="small"
            type="primary"
            :loading="passkeyBusy"
            @click="onAddPasskey"
          >
            添加指纹
          </el-button>
        </div>
      </template>
      <p class="text-xs text-gray-400 mb-2">
        使用本机指纹、人脸或设备 PIN 免密登录。共享电脑请勿注册。
      </p>
      <div v-if="passkeys.length === 0" class="text-gray-400 text-sm py-2">
        暂无已注册的安全密钥
      </div>
      <div
        v-for="item in passkeys"
        :key="item.id"
        class="flex items-center justify-between py-2 border-b"
      >
        <div>
          <div class="font-medium">{{ item.name }}</div>
          <div class="text-xs text-gray-400">
            {{ item.deviceType === "multiDevice" ? "跨设备同步" : "仅本机" }}
            ·
            {{
              item.lastUsedAt
                ? `最近使用 ${new Date(item.lastUsedAt).toLocaleString("zh-CN")}`
                : "尚未使用"
            }}
          </div>
        </div>
        <el-button link type="danger" @click="onRevokePasskey(item)">
          吊销
        </el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
function formatGenderLabel(gender: number | null | undefined) {
  if (gender === 1) return "男";
  if (gender === 0) return "女";
  return "未设置";
}

import { computed, h, onMounted, ref } from "vue";
import { ElMessageBox } from "element-plus";
import {
  getUserInfoApi,
  getPasskeyRegisterOptions,
  listPasskeys,
  revokePasskey,
  verifyPasskeyRegister,
  type PasskeyCredential
} from "@/api";
import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startRegistration
} from "@simplewebauthn/browser";
import {
  getWxBindStatusApi,
  getWxQrLoginUrlApi,
  wxQrBindApi,
  wxUnbindApi
} from "@/api/auth";
import { updateAvatarApi } from "@/api/static";
import { uploadStaticImage } from "@/utils/staticImageUpload";
import { message } from "@/utils/message";
import { maskEmailDisplay, maskPhoneDisplay } from "@/utils/presentationMask";
import type { ComponentSize, UploadRequestOptions } from "element-plus";
import { userInfoTemplate, type UserInfoType } from "./info";
import { User, Connection } from "@element-plus/icons-vue";
import { useConfirmDialog } from "@/composables/useConfirmDialog";
import { addDialog, closeAllDialog } from "@/composables/useDialogService";
import { useUserStoreHook } from "@/store/modules/user";
import { BaseImagePath, StaticImageTypeEnum } from "@/utils/const";
import WxBindForm from "./WxBindForm.vue";
import ProfileEditForm from "./ProfileEditForm.vue";
import ResetPasswordForm from "./ResetPasswordForm.vue";

defineOptions({
  name: "profile"
});

const size = ref<ComponentSize>("default");
const userInfo = ref<UserInfoType>(userInfoTemplate);
const wxLoading = ref(false);
const avatarUploading = ref(false);
const avatarPreviewUrl = ref("");
const userStore = useUserStoreHook();
const { confirm } = useConfirmDialog();

const passkeys = ref<PasskeyCredential[]>([]);
const passkeySupported = ref(false);
const passkeyBusy = ref(false);

/** 后端未启用 WebAuthn 时静默隐藏整块 UI。 */
async function loadPasskeys() {
  try {
    const res = await listPasskeys();
    passkeys.value = res?.data ?? [];
    passkeySupported.value = true;
  } catch {
    passkeySupported.value = false;
  }
}

async function onAddPasskey() {
  if (
    !browserSupportsWebAuthn() ||
    !(await platformAuthenticatorIsAvailable())
  ) {
    message("当前浏览器或设备不支持指纹/安全密钥", { type: "warning" });
    return;
  }
  let name: string;
  try {
    const { value } = await ElMessageBox.prompt(
      "给这个设备起个容易辨认的名字，例如「前台 Windows」",
      "添加安全密钥",
      { inputPattern: /\S{1,64}/, inputErrorMessage: "请输入 1-64 个字符" }
    );
    name = value.trim();
  } catch {
    return;
  }

  passkeyBusy.value = true;
  try {
    const envelope = await getPasskeyRegisterOptions();
    const challenge = envelope?.data;
    if (!challenge) throw new Error("无法发起注册");
    const response = await startRegistration({
      optionsJSON: challenge.options
    });
    const result = await verifyPasskeyRegister({
      challengeId: challenge.challengeId,
      response,
      name
    });
    if (result?.code !== 200) throw new Error(result?.msg ?? "注册失败");
    message("安全密钥已添加", { type: "success" });
    await loadPasskeys();
  } catch (err: unknown) {
    const errName = err instanceof Error ? err.name : "";
    if (errName !== "NotAllowedError" && errName !== "AbortError") {
      message(err instanceof Error ? err.message : "添加失败", {
        type: "error"
      });
    }
  } finally {
    passkeyBusy.value = false;
  }
}

async function onRevokePasskey(item: PasskeyCredential) {
  try {
    await ElMessageBox.confirm(`确定吊销「${item.name}」吗？`, "吊销安全密钥", {
      type: "warning"
    });
  } catch {
    return;
  }

  let currentPassword: string | undefined;
  if (passkeys.value.length === 1) {
    try {
      const { value } = await ElMessageBox.prompt(
        "这是最后一个凭据，请输入当前密码确认吊销",
        "二次确认",
        { inputType: "password" }
      );
      currentPassword = value;
    } catch {
      return;
    }
  }
  try {
    const result = await revokePasskey(item.id, currentPassword);
    if (result?.code !== 200) throw new Error(result?.msg ?? "吊销失败");
    message("已吊销", { type: "success" });
    await loadPasskeys();
  } catch (err: unknown) {
    message(err instanceof Error ? err.message : "吊销失败", {
      type: "error"
    });
  }
}

/** Prefer freshly uploaded preview; fall back to store avatar or known base path + avatarId. */
const avatarDisplayUrl = computed(() => {
  if (avatarPreviewUrl.value) return avatarPreviewUrl.value;
  if (userStore.avatar) return userStore.avatar;
  const avatarId = userInfo.value.info?.avatarId;
  if (avatarId) return `${BaseImagePath}${avatarId}`;
  return "";
});

const handleAvatarUpload = async (options: UploadRequestOptions) => {
  const file = options.file as File;
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    message("头像不能超过 5MB", { type: "warning" });
    return;
  }
  if (!file.type.startsWith("image/")) {
    message("请上传图片文件", { type: "warning" });
    return;
  }

  const userUid = userStore.uid;
  if (!userUid) {
    message("未获取到用户身份，请重新登录", { type: "error" });
    return;
  }

  avatarUploading.value = true;
  try {
    // 秒传 + 上传都在 uploadStaticImage 内完成（按 type 命中，不会串用其他用途的图片）
    const uploaded = await uploadStaticImage(file, {
      type: StaticImageTypeEnum.AVATAR
    });
    const staticUid = uploaded.uid;

    const bindRes = await updateAvatarApi(userUid, staticUid);
    if (bindRes.code !== 200) {
      message(bindRes.msg || "头像绑定失败", { type: "error" });
      return;
    }

    avatarPreviewUrl.value = URL.createObjectURL(file);
    userInfo.value = {
      ...userInfo.value,
      info: {
        ...userInfo.value.info,
        avatarId: staticUid
      }
    };
    userStore.setAvatar(avatarPreviewUrl.value);
    message("头像更新成功", { type: "success" });
    options.onSuccess?.({ code: 200, data: { uid: staticUid } } as never);
  } catch {
    message("头像更新失败", { type: "error" });
    options.onError?.(new Error("avatar upload failed") as never);
  } finally {
    avatarUploading.value = false;
  }
};

const wxBindStatus = ref({
  isBound: false,
  nickname: "",
  avatar: "",
  bindTime: ""
});

const formattedBirthday = computed(() => {
  const birthday = userInfo.value.info?.birthday;
  if (!birthday) return "";
  try {
    const date = new Date(birthday as string | Date);
    if (isNaN(date.getTime())) return "";
    return date.toISOString().substring(0, 10);
  } catch {
    return "";
  }
});

const getUserInfo = async () => {
  const { data, code, msg } = await getUserInfoApi();
  if (code === 200 && data) {
    userInfo.value = data as UserInfoType;
  } else {
    message(msg, { type: "error" });
  }
};

const getWxBindStatus = async () => {
  try {
    const { data, code } = await getWxBindStatusApi();
    if (code === 200 && data) {
      const bindData = data as {
        isBound?: boolean;
        nickname?: string;
        avatar?: string;
        bindTime?: string;
      };
      wxBindStatus.value = {
        isBound: bindData.isBound || false,
        nickname: bindData.nickname || "",
        avatar: bindData.avatar || "",
        bindTime: bindData.bindTime || ""
      };
    }
  } catch {
    // 获取微信绑定状态失败不影响页面
  }
};

const checkBindStatus = async () => {
  await getWxBindStatus();
  if (wxBindStatus.value.isBound) {
    message("绑定成功", { type: "success" });
    closeAllDialog();
  } else {
    message("未检测到绑定，请确认已完成扫码", { type: "warning" });
  }
};

const promptCurrentPassword = async (title: string, messageText: string) => {
  try {
    type PromptResult = { value: string } | string;
    const result = (await ElMessageBox.prompt(messageText, title, {
      confirmButtonText: "确认",
      cancelButtonText: "取消",
      inputType: "password",
      inputPlaceholder: "请输入当前密码",
      inputValidator: value =>
        typeof value === "string" && value.trim().length >= 6
          ? true
          : "请输入至少 6 位当前密码",
      closeOnClickModal: false
    })) as PromptResult;
    const value = typeof result === "string" ? result : result.value;
    return value.trim();
  } catch {
    return null;
  }
};

/**
 * PPE-003: PC 绑定不能走登录 QR 后直接声称绑定成功。
 * 流程：当前密码 → getWxQrLoginUrlApi（签发 WX_QR_LOGIN_STATE + authUrl）
 * → 展示授权二维码 → 可选粘贴 OAuth code 调用 wxQrBindApi({code,state,currentPassword})。
 * 小程序 jsCode 绑定应使用 issueWxBindStateApi + wxBindApi（本页 PC 不走该路径）。
 */
const handleBindWx = async () => {
  const currentPassword = await promptCurrentPassword(
    "绑定微信",
    "绑定微信账号需要验证当前密码"
  );
  if (!currentPassword) return;

  wxLoading.value = true;
  try {
    const { data, code, msg } = await getWxQrLoginUrlApi();
    const qrData = data as {
      authUrl?: string;
      state?: string;
      url?: string;
      expiresIn?: number;
    };
    const authUrl = qrData.authUrl || qrData.url || "";
    const state = qrData.state || "";

    if (code === 200 && authUrl && state) {
      addDialog({
        title: "绑定微信",
        width: "420px",
        draggable: true,
        closeOnClickModal: false,
        hideFooter: true,
        contentRenderer: () =>
          h(WxBindForm, {
            authUrl,
            state,
            currentPassword,
            onCheck: checkBindStatus,
            onClose: () => closeAllDialog(),
            onComplete: async payload => {
              try {
                const res = await wxQrBindApi(payload);
                if (res.code === 200) {
                  message("绑定成功", { type: "success" });
                  closeAllDialog();
                  await getWxBindStatus();
                } else {
                  message(res.msg || "绑定失败", { type: "error" });
                }
              } catch {
                message("绑定失败", { type: "error" });
              }
            }
          })
      });
    } else {
      message(msg || "获取二维码失败", { type: "error" });
    }
  } catch {
    message("获取二维码失败", { type: "error" });
  } finally {
    wxLoading.value = false;
  }
};

const handleUnbindWx = async () => {
  try {
    const ok = await confirm(
      "确定要解除微信绑定吗？解绑后将无法使用微信扫码登录。",
      "确认解绑",
      {
        confirmButtonText: "确认解绑",
        cancelButtonText: "取消",
        type: "warning"
      }
    );
    if (!ok) return;

    const currentPassword = await promptCurrentPassword(
      "验证身份",
      "解除微信绑定需要输入当前密码"
    );
    if (!currentPassword) return;

    wxLoading.value = true;
    const { code, msg } = await wxUnbindApi({ currentPassword });
    if (code === 200) {
      message("解绑成功", { type: "success" });
      wxBindStatus.value = {
        isBound: false,
        nickname: "",
        avatar: "",
        bindTime: ""
      };
    } else {
      message(msg || "解绑失败", { type: "error" });
    }
  } catch {
    // 用户取消或解绑失败
  } finally {
    wxLoading.value = false;
  }
};

const openEditDialog = () => {
  addDialog({
    title: "编辑个人信息",
    width: "500px",
    draggable: true,
    closeOnClickModal: false,
    hideFooter: true,
    contentRenderer: () =>
      h(ProfileEditForm, {
        initialData: {
          nickname: userInfo.value.info?.nickname || "",
          phone: userInfo.value.phone || "",
          email: userInfo.value.email || "",
          gender: userInfo.value.info?.gender ?? 1,
          birthday: formattedBirthday.value || ""
        },
        onSuccess: async () => {
          closeAllDialog();
          await getUserInfo();
        },
        onClose: () => closeAllDialog()
      })
  });
};

const openResetPasswordDialog = () => {
  addDialog({
    title: "修改密码",
    width: "460px",
    draggable: true,
    closeOnClickModal: false,
    hideFooter: true,
    contentRenderer: () =>
      h(ResetPasswordForm, {
        onSuccess: () => closeAllDialog(),
        onClose: () => closeAllDialog()
      })
  });
};

onMounted(async () => {
  // Independent of the legacy profile queries: a failing /auth/info must not
  // hide the security-key card.
  void loadPasskeys();
  await Promise.all([getUserInfo(), getWxBindStatus()]);
});
</script>

<style scoped>
.el-descriptions {
  margin-top: 20px;
}

.cell-item {
  display: flex;
  align-items: center;
}

.margin-top {
  margin-top: 20px;
}
</style>

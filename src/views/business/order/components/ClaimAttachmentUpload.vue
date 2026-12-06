<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { UploadRequestOptions, UploadUserFile } from "element-plus";
import { ElMessageBox } from "element-plus";
import {
  resolveSensitiveAttachmentUrl,
  uploadStaticImage
} from "@/utils/staticImageUpload";
import {
  DEFAULT_MAX_UPLOAD_BYTES,
  validateFile,
  type FileTypeConfig
} from "@/composables/useFileValidation";
import { StaticImageTypeEnum, message } from "@/utils";
import { toUploadProgressEvent } from "@/utils/uploadProgress";

const props = withDefaults(
  defineProps<{
    modelValue?: string[];
    limit?: number;
    disabled?: boolean;
  }>(),
  {
    modelValue: () => [],
    limit: 6,
    disabled: false
  }
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string[]): void;
}>();

const fileList = ref<UploadUserFile[]>([]);

const imageConfig: FileTypeConfig = {
  mimeTypes: [
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/gif",
    "image/webp",
    "image/bmp"
  ],
  extensions: /\.(png|jpg|jpeg|gif|webp|bmp)$/i,
  maxSize: DEFAULT_MAX_UPLOAD_BYTES,
  errorMessages: {
    invalidType: "仅支持 png、jpg、jpeg、gif、webp、bmp 格式图片",
    tooLarge: "单张图片大小不能超过 10MB"
  }
};

/**
 * 附件值契约：新值存 StaticImage UID（UUID），后端 FILE-001 校验要求私有类型 + UID。
 * 存量 `hash.ext` 仍能展示（见 resolveSensitiveAttachmentUrl），但不再产生新值。
 */
function toAttachmentValue(input: { uid: string }) {
  return input.uid;
}

async function syncFileList(next: string[]) {
  const urls = await Promise.all(
    next.map(value => resolveSensitiveAttachmentUrl(value))
  );
  fileList.value = next.map((value, index) => ({
    uid: index + 1,
    name: value,
    status: "success",
    url: urls[index] || ""
  }));
}

watch(
  () => props.modelValue,
  next => {
    void syncFileList(Array.isArray(next) ? next : []);
  },
  { immediate: true }
);

const canUploadMore = computed(
  () => !props.disabled && (props.modelValue?.length ?? 0) < props.limit
);

function handleBeforeUpload(file: File) {
  const result = validateFile(file, imageConfig, true);
  return result.valid;
}

function emitNext(values: string[]) {
  emit("update:modelValue", values);
}

async function handlePreview(file: UploadUserFile) {
  if (!file.url) return;
  // FILE-005: never inject URL into HTML; open image URL as plain text / new tab
  const url = String(file.url);
  try {
    window.open(url, "_blank", "noopener,noreferrer");
  } catch {
    await ElMessageBox.alert(url, "附件预览", {
      confirmButtonText: "关闭"
    });
  }
}

function handleRemove(file: UploadUserFile) {
  const key = String(file.name || "");
  emitNext((props.modelValue ?? []).filter(item => item !== key));
}

const handleUploadRequest = async (options: UploadRequestOptions) => {
  const toUploadAjaxError = (err: unknown) => {
    const base = err instanceof Error ? err : new Error(String(err));
    const e = base as Error & {
      status: number;
      method: string;
      url: string;
      name: string;
    };
    e.name = "UploadAjaxError";
    e.status = 0;
    e.method = options.method;
    e.url = options.action;
    return e;
  };

  const file = options.file as File;
  try {
    const data = await uploadStaticImage(file, {
      type: StaticImageTypeEnum.CLAIM,
      onProgress: progress => {
        options.onProgress?.(toUploadProgressEvent(progress));
      }
    });
    options.onSuccess?.({ code: 200, data });
  } catch (error) {
    options.onError?.(toUploadAjaxError(error));
  }
};

async function handleUploadSuccess(
  response: {
    code: number;
    msg?: string;
    data?: {
      uid: string;
      hash: string;
      ext: string;
      url?: string | null;
    };
  },
  uploadFile: UploadUserFile
) {
  if (response.code !== 200 || !response.data) {
    message(response.msg || "上传失败", { type: "error" });
    return;
  }
  const value = toAttachmentValue(response.data);
  uploadFile.name = value;
  // CLAIM 为敏感图，url 恒为 null，必须换签名链接。
  uploadFile.url = await resolveSensitiveAttachmentUrl(value);
  const current = props.modelValue ?? [];
  if (!current.includes(value)) {
    emitNext([...current, value]);
  }
}
</script>

<template>
  <el-upload
    v-model:file-list="fileList"
    :http-request="handleUploadRequest"
    :before-upload="handleBeforeUpload"
    :on-success="handleUploadSuccess"
    :on-remove="handleRemove"
    :on-preview="handlePreview"
    list-type="picture-card"
    accept=".jpg,.jpeg,.png,.gif,.webp,.bmp"
    :limit="limit"
    :disabled="disabled"
  >
    <el-icon v-if="canUploadMore"><component :is="'ep-plus'" /></el-icon>
  </el-upload>
</template>

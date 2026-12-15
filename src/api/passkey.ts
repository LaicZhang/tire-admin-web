import { http } from "@/utils/http";
import { baseUrlApi } from "./utils";
import type { CommonResult, UserResult } from "./type";
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON
} from "@simplewebauthn/browser";

export interface PasskeyChallengeOptions {
  challengeId: string;
  options: PublicKeyCredentialCreationOptionsJSON;
}

export interface PasskeyLoginChallenge {
  challengeId: string;
  options: PublicKeyCredentialRequestOptionsJSON;
}

export interface PasskeyCredential {
  id: number;
  name: string;
  deviceType: string;
  aaguid?: string | null;
  backupEligible: boolean;
  backupStatus: boolean;
  createdAt?: string | null;
  lastUsedAt?: string | null;
}

export interface PasskeyRegisterPayload {
  challengeId: string;
  response: RegistrationResponseJSON;
  name: string;
}

export interface PasskeyLoginPayload {
  challengeId: string;
  response: AuthenticationResponseJSON;
  isRemember?: boolean;
  rememberDays?: number;
}

/** LA-08: side-effect-free public probe (does not create challenge / consume login throttle). */
export const getPasskeyCapabilities = () =>
  http.request<CommonResult<{ enabled: boolean }>>(
    "get",
    baseUrlApi("/auth/passkey/capabilities"),
    undefined,
    { skipAuth: true }
  );

/** Start a login ceremony; call only after user clicks passkey login. */
export const getPasskeyLoginOptions = () =>
  http.request<CommonResult<PasskeyLoginChallenge>>(
    "post",
    baseUrlApi("/auth/passkey/login/options"),
    {},
    { skipAuth: true }
  );

export const verifyPasskeyLogin = (data: PasskeyLoginPayload) =>
  http.request<UserResult>(
    "post",
    baseUrlApi("/auth/passkey/login/verify"),
    { data },
    { skipAuth: true }
  );

export const getPasskeyRegisterOptions = () =>
  http.request<CommonResult<PasskeyChallengeOptions>>(
    "post",
    baseUrlApi("/auth/passkey/register/options"),
    {}
  );

export const verifyPasskeyRegister = (data: PasskeyRegisterPayload) =>
  http.request<CommonResult<{ id: number; name: string }>>(
    "post",
    baseUrlApi("/auth/passkey/register/verify"),
    { data }
  );

export const listPasskeys = () =>
  http.request<CommonResult<PasskeyCredential[]>>(
    "get",
    baseUrlApi("/auth/passkey")
  );

export const revokePasskey = (id: number, currentPassword?: string) =>
  http.request<CommonResult<number>>(
    "delete",
    baseUrlApi(`/auth/passkey/${id}`),
    { data: { currentPassword } }
  );

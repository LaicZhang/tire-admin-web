import { describe, expect, it } from "vitest";
import { VerifyTypeEnum } from "../verify";

/** Keep in sync with be-core domains/business/verify/verify.enum.ts (LA-16). */
describe("VerifyTypeEnum contract", () => {
  it("matches backend verify.enum.ts values", () => {
    expect(VerifyTypeEnum).toEqual({
      LOGIN: 1,
      REGISTER: 2,
      RESET_PASSWORD: 3,
      BIND: 4
    });
  });
});

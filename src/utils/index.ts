// 统一公共 API：仅导出无导入副作用的稳定模块。
// 通过根兼容层重导出（而非领域实现），保证 vi.mock("@/utils/xxx") 仍能拦截。
// 副作用模块（如 globalPolyfills）不在此导出，由入口显式引入。
export * from "./message";
export * from "./time";
export * from "./auth";
export * from "./const";
export * from "./localforage";
export * from "./security";
export * from "./file";
export * from "./mock";
export * from "./error";
export * from "./download";
export * from "./logger";
export * from "./params";
export * from "./presentationMask";
export * from "./viewport";

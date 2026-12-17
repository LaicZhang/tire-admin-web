// 统一公共 API：导出全部无导入副作用的稳定模块。
// 通过根兼容层重导出（而非领域实现），保证 vi.mock("@/utils/xxx") 仍能拦截。
// 例外：
//   - globalPolyfills 是副作用模块，由入口显式导入，不在此导出。
//   - auth-config 的 4 个符号已由 auth 兼容层 re-export（见 auth/auth.ts），
//     在此重复导出会产生歧义，故只保留 auth。
//   - print / propTypes 的 default 导出不会被 `export *` 带出，按需从领域路径导入。
//
// 新增稳定模块时：先在领域目录实现、加根兼容层，再按领域分组补到此处。

// 认证与会话
export * from "./auth";
export * from "./security";
export * from "./sso";

// 错误契约与提示
export * from "./error";
export * from "./apiErrorContract";
export * from "./apiResponse";
export * from "./runtimeError";

// 格式化与金额
export * from "./time";
export * from "./format";
export * from "./presentationMask";
export * from "./serialNumber";
export * from "./formatMoney";
export * from "./moneyAmount";

// 表格
export * from "./columnFactories";
export * from "./tablePresentation";
export * from "./pagination";

// 输入输出
export * from "./file";
export * from "./download";
export * from "./staticImageUpload";
export * from "./uploadProgress";

// 交互与展示
export * from "./message";
export * from "./viewport";
export * from "./responsive";
export * from "./frame";
export * from "./lazyComponent";
export * from "./print";
export * from "./echarts";
export * from "./logger";
export * from "./mitt";
export * from "./propTypes";

// 数据结构
export * from "./mock";
export * from "./params";
export * from "./tree";
export * from "./type-guards";
export * from "./uid";

// 常量与业务配置
export * from "./const";
export * from "./constants";
export * from "./companyPlan";
export * from "./companyOptionCache";
export * from "./analysisRole";
export * from "./settingsPresence";

// 本地存储
export * from "./localforage";

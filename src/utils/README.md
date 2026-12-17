# Utils 工具函数目录

通用工具函数，按领域分层组织。每个领域目录存放**实现**，根目录同名文件是**兼容层**
（`export *` 重导出），保证历史导入路径 `@/utils/xxx` 继续可用。新代码优先从领域目录
或统一 barrel `@/utils` 导入。

## 目录结构

```
utils/
├── index.ts            # 统一导出：全部 42 个稳定模块（副作用模块除外）
├── __tests__/          # 跨模块测试与守卫测试（36 个）
│
├── auth/               # 认证与会话：token、SSO、CSRF、安全
│   ├── auth.ts         认证状态、UserInfo、token 读写（兼容层 auth.ts）
│   ├── authConfig.ts   HttpOnly Cookie / CSRF / 记住我配置（兼容层 auth-config.ts）
│   ├── sso.ts          URL SSO 载荷解析
│   ├── security.ts     安全相关工具（文件 SHA-256 等）
│   └── sha256.ts       纯 JS SHA-256 实现，供 security 使用（无根兼容层）
├── error/              # 错误契约与提示：信封解析、统一错误、运行时错误
│   ├── apiErrorContract.ts  后端错误码契约解析（纯函数）
│   ├── apiResponse.ts       assertApiSuccess / ApiResponseError
│   ├── error.ts             API 错误信息提取与处理
│   └── runtimeError.ts      启动/路由/渲染错误上报
├── money/              # 金额：分↔元转换、BigInt 金额归一
│   ├── formatMoney.ts       formatMoney / fenToYuan / yuanToFen 等
│   └── moneyAmount.ts       字符串金额数值化、单据金额归一、收款可见性
├── format/             # 格式化：时间、文件大小、掩码、序列号
│   ├── format.ts        formatFileSize
│   ├── time.ts          formatDate / formatDateTime
│   ├── presentationMask.ts  手机号/邮箱/银行卡脱敏
│   └── serialNumber.ts  序列号文本解析与格式化
├── table/              # 表格：列工厂、列展示、分页状态
│   ├── columnFactories.ts    列定义与增删改排
│   ├── tablePresentation.ts  CSV 导出 / 打印 / 公式中和
│   └── pagination.ts         分页状态重置与切换
├── io/                 # 输入输出：文件、下载、图片上传、上传进度
│   ├── file.ts          图片压缩、Base64 转换
│   ├── download.ts      Blob 下载、文件名清洗
│   ├── staticImageUpload.ts 静态图 URL 解析与上传
│   └── uploadProgress.ts 上传进度事件归一化
├── ui/                 # 交互与展示：消息、视口、打印、日志等
│   ├── message.ts       Element Plus 消息/确认框封装
│   ├── viewport.ts      视口断点判定、移动端列隐藏
│   ├── responsive.ts    响应式存储注入
│   ├── frame.ts         iframe 可信源与沙箱
│   ├── lazyComponent.ts 路由懒加载与预取
│   ├── print.ts         打印封装（默认导出）
│   ├── echarts.ts       ECharts 按需加载
│   ├── logger.ts        分级日志
│   ├── mitt.ts          全局事件总线
│   └── propTypes.ts     vue-types 扩展（默认导出）
├── data/               # 数据结构：树、类型守卫、参数、uid、mock
│   ├── tree.ts          buildHierarchyTree / handleTree 等
│   ├── typeGuards.ts    isXxx / extractXxx / safeCast（兼容层 type-guards.ts）
│   ├── params.ts        空参数过滤
│   ├── uid.ts           createUid
│   └── mock.ts          随机数据
├── config/             # 常量与业务配置：订单类型、分页、订阅计划
│   ├── const.ts         业务枚举：ORDER_TYPE、StaticImageTypeEnum、getOrderTypeList
│   ├── constants.ts     分页大小常量（与 const.ts 职责不同，勿混淆）
│   ├── companyPlan.ts   订阅计划展示与兑换失败分类
│   ├── companyOptionCache.ts 公司维度的选项缓存 key
│   ├── analysisRole.ts  分析页角色可见性
│   ├── settingsPresence.ts 设置项完整性分析
│   └── globalPolyfills.ts 全局 polyfill（副作用模块，需显式导入）
│
├── http/               # Axios 封装：拦截器、重试、幂等、token 刷新
├── validation/         # 表单校验规则与约束常量
├── localforage/        # 本地存储封装
└── progress/           # NProgress 封装
```

每个领域目录（含 http / localforage / progress）都提供 `index.ts` 领域 barrel，
可直接 `import { ... } from "@/utils/<领域>"`；副作用模块不计入 barrel。

## 测试布局

测试分两类目录，刻意并存：

- `utils/__tests__/`（36 个）：跨模块测试与源码级守卫测试，如金额裸乘除扫描、
  错误码契约与后端注册表一致性校验。
- `utils/http/__tests__/`、`utils/http/interceptors/__tests__/`、
  `utils/validation/__tests__/`（共 13 个）：与实现同目录的领域行为测试，就近维护。

新增纯领域行为测试可跟随实现；涉及跨模块约束或源码扫描的放根 `__tests__/`。

## 使用方式

```typescript
// 推荐：统一 barrel（覆盖全部稳定模块）
import { message, formatDate, getToken, fenToYuan, handleTree } from "@/utils";

// 领域导入（更明确，推荐用于需要缩小依赖面的场景）
import { fenToYuan } from "@/utils/money";
import { isApiEnvelope } from "@/utils/error";
import { http } from "@/utils/http";

// 历史路径仍可用（兼容层，逐步迁移）
import { fenToYuan } from "@/utils/formatMoney";
```

## 约定

1. **新增实现放领域目录**，加根兼容层后同步补到根 `index.ts`（barrel 已覆盖全部稳定模块）。
2. **兼容层不写业务逻辑**，只做 `export *` 重导出；重命名/迁移时保留旧路径。
3. 副作用模块（如 `globalPolyfills`）不放进 barrel，由入口显式导入。
4. 测试按上一节分类放置，命名 `*.test.ts` 或 `*.spec.ts`。
5. 公共函数保留 JSDoc；纯函数与副作用模块分离。
6. barrel **不导出 `auth-config`**：其 4 个符号已由 `auth` 兼容层 re-export（打破循环依赖），
   重复导出会造成 TS 歧义。`print` / `propTypes` 的 default 导出也不经 barrel 透传。
7. 新增领域模块时同步补进该领域的 `index.ts`；领域 barrel 只做 re-export，不写逻辑。

## 守卫测试（改动前必读）

- `apiErrorRegistry.contract.test.ts` 读取 `error/apiErrorContract.ts` 源码做正则校验，
  并断言 `http/errorHandler.ts` 从 `@/utils/apiErrorContract` 导入解析函数。
- `moneyConversionGuard.test.ts` 扫描全仓 `src/`，禁止金额路径出现裸 `*100 /100`；
  白名单指向 `money/formatMoney.ts`。移动/重命名这些文件需同步更新守卫测试。
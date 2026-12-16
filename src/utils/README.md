# Utils 工具函数目录

通用工具函数，按领域分层组织。每个领域目录存放**实现**，根目录同名文件是**兼容层**
（`export *` 重导出），保证历史导入路径 `@/utils/xxx` 继续可用。新代码优先从领域目录
或统一 barrel `@/utils` 导入。

## 目录结构

```
utils/
├── index.ts            # 统一导出（稳定公共 API）
├── __tests__/          # 全部单元测试（与实现同目录的测试也归此）
│
├── auth/               # 认证与会话：token、SSO、CSRF、安全
│   ├── auth.ts         认证状态、UserInfo、token 读写（兼容层 auth.ts）
│   ├── authConfig.ts   HttpOnly Cookie / CSRF / 记住我配置（兼容层 auth-config.ts）
│   ├── sso.ts          URL SSO 载荷解析
│   └── security.ts     安全相关工具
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
│   ├── const.ts         ORDER_TYPE、StaticImageTypeEnum、getOrderTypeList
│   ├── constants.ts     分页大小常量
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

## 使用方式

```typescript
// 推荐：统一 barrel（稳定 API）
import { message, formatDate, getToken } from "@/utils";

// 领域导入（更明确，推荐用于业务代码）
import { fenToYuan } from "@/utils/money/formatMoney";
import { isApiEnvelope } from "@/utils/error/apiErrorContract";
import { http } from "@/utils/http";

// 历史路径仍可用（兼容层，逐步迁移）
import { fenToYuan } from "@/utils/formatMoney";
```

## 约定

1. **新增实现放领域目录**，并在根 `index.ts` 中按需导出稳定 API。
2. **兼容层不写业务逻辑**，只做 `export *` 重导出；重命名/迁移时保留旧路径。
3. 副作用模块（如 `globalPolyfills`）不放进 barrel，由入口显式导入。
4. 测试统一放 `__tests__/`，命名 `*.test.ts` 或 `*.spec.ts`。
5. 公共函数保留 JSDoc；纯函数与副作用模块分离。

## 守卫测试（改动前必读）

- `apiErrorRegistry.contract.test.ts` 读取 `error/apiErrorContract.ts` 源码做正则校验，
  并断言 `http/errorHandler.ts` 从 `@/utils/apiErrorContract` 导入解析函数。
- `moneyConversionGuard.test.ts` 扫描全仓 `src/`，禁止金额路径出现裸 `*100 /100`；
  白名单指向 `money/formatMoney.ts`。移动/重命名这些文件需同步更新守卫测试。
import { getPluginsList } from "./build/plugins";
import { include, exclude } from "./build/optimize";
import { type UserConfigExport, type ConfigEnv, loadEnv } from "vite";
import {
  root,
  alias,
  wrapperEnv,
  pathResolve,
  __APP_INFO__
} from "./build/utils";

export default ({ mode, command }: ConfigEnv): UserConfigExport => {
  const {
    VITE_CDN,
    VITE_PORT,
    VITE_COMPRESSION,
    VITE_PUBLIC_PATH,
    VITE_PROXY_TARGET,
    VITE_SERVER_URL
  } = wrapperEnv(loadEnv(mode, root));
  const proxyTarget =
    VITE_PROXY_TARGET || VITE_SERVER_URL || "http://localhost:3000";
  const isVitest = mode === "test" || process.env.VITEST === "true";
  const buildInput = {
    index: pathResolve("./index.html", import.meta.url)
  };
  const buildOutput = {
    chunkFileNames: "static/js/[name]-[hash].js",
    entryFileNames: "static/js/[name]-[hash].js",
    assetFileNames: "static/[ext]/[name]-[hash].[ext]"
  };
  return {
    base: VITE_PUBLIC_PATH,
    root,
    resolve: {
      alias
    },
    // 服务端渲染
    server: isVitest
      ? {}
      : {
          // 端口号
          port: VITE_PORT,
          // BUILD-017: 0.0.0.0 for trusted LAN only; do not expose as production.
          host: "0.0.0.0",
          // 本地跨域代理 https://cn.vitejs.dev/config/server-options.html#server-proxy
          proxy: {
            "/api/v1": {
              target: proxyTarget,
              changeOrigin: true
            },
            // 图片上传响应里的 url 是 /uploads/... 相对路径，开发环境同样转发到后端
            "/uploads": {
              target: proxyTarget,
              changeOrigin: true
            }
          },
          // 预热文件以提前转换和缓存结果，降低启动期间的初始页面加载时长并防止转换瀑布
          warmup: {
            clientFiles: ["./index.html", "./src/{views,components}/*"]
          }
        },
    plugins: getPluginsList(VITE_CDN, VITE_COMPRESSION, command, mode),
    // https://cn.vitejs.dev/config/dep-optimization-options.html#dep-optimization-options
    optimizeDeps: {
      include,
      exclude
    },
    build: {
      // https://cn.vitejs.dev/guide/build.html#browser-compatibility
      target: "es2020",
      sourcemap: false,
      // 降低阈值以便早期发现异常大 chunk
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        input: buildInput,
        // 静态资源分类打包
        output: buildOutput
      },
      rolldownOptions: {
        input: buildInput,
        output: buildOutput
      }
    },
    define: {
      __INTLIFY_PROD_DEVTOOLS__: false,
      __APP_INFO__: JSON.stringify(__APP_INFO__)
    }
  };
};

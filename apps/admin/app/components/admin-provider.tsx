"use client";

import { App, ConfigProvider } from "antd";
import zhCN from "antd/locale/zh_CN";
import type { ReactNode } from "react";

export function AdminProvider({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          borderRadius: 6,
          colorPrimary: "#0f766e",
          colorInfo: "#0f766e",
          colorLink: "#0f766e",
          colorText: "#1f2937",
          colorTextSecondary: "#667085",
          colorBgLayout: "#f4f6f8",
          fontFamily:
            'Inter, "PingFang SC", "Microsoft YaHei", Arial, sans-serif',
        },
        components: {
          Layout: {
            bodyBg: "#f4f6f8",
            siderBg: "#ffffff",
            headerBg: "#ffffff",
          },
          Menu: {
            itemBorderRadius: 6,
            itemSelectedBg: "#e5f4f1",
            itemSelectedColor: "#0f766e",
          },
        },
      }}
    >
      <App>{children}</App>
    </ConfigProvider>
  );
}

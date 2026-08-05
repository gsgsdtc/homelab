"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Avatar,
  Breadcrumb,
  Button,
  Dropdown,
  Flex,
  Layout,
  Menu,
  Spin,
  Typography,
  type MenuProps,
} from "antd";
import {
  adminNavigation,
  getNavigationItem,
  type AdminNavigationItem,
} from "./admin-navigation";
import { api } from "../lib/api";

const { Content, Header, Sider } = Layout;

function toMenuItems(
  items: readonly AdminNavigationItem[],
): NonNullable<MenuProps["items"]> {
  return items.map((item) =>
    item.children
      ? {
          key: item.key,
          label: item.label,
          children: toMenuItems(item.children),
        }
      : { key: item.key, label: item.label },
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [status, setStatus] = useState<"checking" | "ready" | "denied">(
    "checking",
  );

  useEffect(() => {
    if (!api.getToken()) {
      setStatus("denied");
      router.replace("/login");
      return;
    }

    api
      .me()
      .then(() => setStatus("ready"))
      .catch(() => {
        setStatus("denied");
        router.replace("/login");
      });
  }, [router]);

  if (status === "checking") {
    return (
      <main className="center-state">
        <Spin size="large" tip="正在校验登录态..." />
      </main>
    );
  }

  if (status === "denied") {
    return (
      <main className="center-state">
        <Typography.Text type="secondary">正在跳转至登录页...</Typography.Text>
      </main>
    );
  }

  const current = getNavigationItem(pathname);

  return (
    <Layout className="admin-shell">
      <Sider
        breakpoint="lg"
        className="admin-sider"
        collapsible
        collapsedWidth={64}
        width={248}
      >
        <Flex className="admin-brand" vertical>
          <Typography.Text className="admin-brand-kicker">
            HOMELAB
          </Typography.Text>
          <Typography.Title level={4}>管理后台</Typography.Title>
        </Flex>
        <Menu
          defaultOpenKeys={["system-management"]}
          items={toMenuItems(adminNavigation)}
          mode="inline"
          onClick={({ key }) => router.push(key)}
          selectedKeys={[pathname]}
        />
      </Sider>
      <Layout>
        <Header className="admin-header">
          <Breadcrumb
            items={[
              { title: current?.section.label ?? "系统管理" },
              { title: current?.item.label ?? "管理后台" },
            ]}
          />
          <Dropdown
            menu={{
              items: [
                {
                  key: "logout",
                  label: "退出登录",
                  onClick: () => {
                    api.logout();
                    router.replace("/login");
                  },
                },
              ],
            }}
            trigger={["click"]}
          >
            <Button className="account-menu" type="text">
              <Avatar size="small">H</Avatar>
              管理员
            </Button>
          </Dropdown>
        </Header>
        <Content className="admin-content">{children}</Content>
      </Layout>
    </Layout>
  );
}

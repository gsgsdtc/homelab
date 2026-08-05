"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Avatar,
  Breadcrumb,
  Button,
  Drawer,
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
  const [navigationOpen, setNavigationOpen] = useState(false);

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
  const menuItems = toMenuItems(adminNavigation);

  function navigate(key: string) {
    setNavigationOpen(false);
    router.push(key);
  }

  return (
    <Layout className="admin-shell">
      <Sider className="admin-sider" width={248}>
        <Flex className="admin-brand" vertical>
          <Typography.Text className="admin-brand-kicker">
            HOMELAB
          </Typography.Text>
          <Typography.Title level={4}>管理后台</Typography.Title>
        </Flex>
        <Menu
          defaultOpenKeys={["system-management"]}
          items={menuItems}
          mode="inline"
          onClick={({ key }) => navigate(String(key))}
          selectedKeys={[pathname]}
        />
      </Sider>
      <Layout>
        <Header className="admin-header">
          <Button
            aria-controls="admin-navigation-drawer"
            aria-expanded={navigationOpen}
            aria-label={navigationOpen ? "关闭系统管理菜单" : "打开系统管理菜单"}
            className="navigation-toggle"
            onClick={() => setNavigationOpen(true)}
            type="text"
          >
            菜单
          </Button>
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
      <Drawer
        className="navigation-drawer"
        onClose={() => setNavigationOpen(false)}
        open={navigationOpen}
        placement="left"
        title="系统管理"
        size={280}
      >
        <nav aria-label="系统管理导航" id="admin-navigation-drawer">
          <Menu
            defaultOpenKeys={["system-management"]}
            items={menuItems}
            mode="inline"
            onClick={({ key }) => navigate(String(key))}
            selectedKeys={[pathname]}
          />
        </nav>
      </Drawer>
    </Layout>
  );
}

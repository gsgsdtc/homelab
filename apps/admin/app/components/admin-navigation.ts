export type AdminNavigationItem = {
  key: string;
  label: string;
  children?: readonly AdminNavigationItem[];
};

export const adminNavigation = [
  {
    key: "system-management",
    label: "系统管理",
    children: [
      { key: "/users", label: "用户管理" },
      { key: "/agents", label: "Agent 管理" },
      { key: "/app-keys", label: "AppKey 管理" },
      { key: "/model-providers", label: "模型提供方" },
    ],
  },
] as const satisfies readonly AdminNavigationItem[];

export function getNavigationItem(pathname: string) {
  for (const section of adminNavigation) {
    const match = section.children?.find((item) => item.key === pathname);
    if (match) {
      return { section, item: match };
    }
  }

  return null;
}

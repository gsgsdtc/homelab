import { describe, expect, it } from "vitest";
import { adminNavigation, getNavigationItem } from "./admin-navigation";

describe("adminNavigation", () => {
  it("places every retained admin route under System Management", () => {
    expect(adminNavigation).toEqual([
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
    ]);
  });

  it("does not expose the removed Agent chat route", () => {
    expect(getNavigationItem("/agents/agent-a/chat")).toBeNull();
  });
});

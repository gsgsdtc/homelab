import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthShell } from "./auth-shell";

const mocks = vi.hoisted(() => ({
  getToken: vi.fn(),
  logout: vi.fn(),
  me: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/users",
  useRouter: () => ({
    push: mocks.push,
    replace: mocks.replace,
  }),
}));

vi.mock("../lib/api", () => ({
  api: {
    getToken: mocks.getToken,
    logout: mocks.logout,
    me: mocks.me,
  },
}));

describe("AuthShell", () => {
  beforeEach(() => {
    mocks.getToken.mockReset();
    mocks.logout.mockReset();
    mocks.me.mockReset();
    mocks.push.mockReset();
    mocks.replace.mockReset();
    mocks.getToken.mockReturnValue("admin-token");
    mocks.me.mockResolvedValue({
      id: "admin-1",
      username: "admin",
      role: "ADMIN",
      isActive: true,
    });
  });

  it("opens an accessible drawer navigation and closes it after navigation", async () => {
    const user = userEvent.setup();

    render(
      <AuthShell>
        <div>用户页面</div>
      </AuthShell>,
    );

    await screen.findByText("用户页面");

    const menuButton = screen.getByRole("button", {
      name: "打开系统管理菜单",
    });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
    expect(menuButton).toHaveAttribute(
      "aria-controls",
      "admin-navigation-drawer",
    );

    await user.click(menuButton);

    const drawer = await screen.findByRole("dialog");
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    expect(
      within(drawer).getByRole("navigation", { name: "系统管理导航" }),
    ).toBeInTheDocument();

    await user.click(within(drawer).getByText("AppKey 管理"));

    expect(mocks.push).toHaveBeenCalledWith("/app-keys");
    await waitFor(() =>
      expect(menuButton).toHaveAttribute("aria-expanded", "false"),
    );
  });

  it("redirects visitors without an admin session to login", async () => {
    mocks.getToken.mockReturnValue(null);

    render(
      <AuthShell>
        <div>用户页面</div>
      </AuthShell>,
    );

    expect(await screen.findByText("正在跳转至登录页...")).toBeInTheDocument();
    expect(mocks.replace).toHaveBeenCalledWith("/login");
  });
});

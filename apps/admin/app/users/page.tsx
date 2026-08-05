"use client";

import type { PublicUser, UserRole } from "@homelab/views";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Pagination,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  type TableColumnsType,
} from "antd";
import { AuthShell } from "../components/auth-shell";
import { PageHeading } from "../components/page-heading";
import { api } from "../lib/api";

const pageSize = 10;

type UserPayload = {
  username: string;
  password?: string;
  role: UserRole;
  isActive: boolean;
};

export default function UsersPage() {
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<PublicUser | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  async function load(nextPage = page, q = query) {
    setLoading(true);
    setError("");
    try {
      const result = await api.listUsers({ q, page: nextPage, pageSize });
      setUsers(result.items);
      setTotal(result.total);
      setPage(result.page);
    } catch {
      setError("用户列表加载失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(1, "");
  }, []);

  async function runAction(action: () => Promise<unknown>) {
    setError("");
    try {
      await action();
      await load();
    } catch {
      setError("操作失败，请稍后重试");
    }
  }

  const emptyText = useMemo(
    () => (query ? "没有匹配的用户" : "暂无用户"),
    [query],
  );

  const columns: TableColumnsType<PublicUser> = [
    { dataIndex: "username", key: "username", title: "用户名" },
    { dataIndex: "role", key: "role", title: "角色", width: 108 },
    {
      dataIndex: "isActive",
      key: "isActive",
      title: "状态",
      width: 100,
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "default"}>
          {isActive ? "启用" : "禁用"}
        </Tag>
      ),
    },
    {
      dataIndex: "createdAt",
      key: "createdAt",
      title: "创建时间",
      width: 176,
      render: formatDate,
    },
    {
      key: "actions",
      title: "操作",
      width: 256,
      render: (_, user) => (
        <Space className="table-actions" size={0} wrap>
          <Button onClick={() => setEditing(user)} type="link">
            编辑
          </Button>
          <Button
            onClick={() =>
              void runAction(() =>
                api.updateUser(user.id, { isActive: !user.isActive }),
              )
            }
            type="link"
          >
            {user.isActive ? "禁用" : "启用"}
          </Button>
          <Button
            onClick={() => {
              const password = window.prompt("输入新密码，至少 8 位");
              if (password) {
                void runAction(() => api.resetPassword(user.id, password));
              }
            }}
            type="link"
          >
            重置密码
          </Button>
          <Button
            danger
            onClick={() => {
              Modal.confirm({
                cancelText: "取消",
                content: `删除用户 ${user.username} 后无法恢复。`,
                okText: "删除",
                okType: "danger",
                title: "确认删除用户",
                onOk: () => runAction(() => api.deleteUser(user.id)),
              });
            }}
            type="link"
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <AuthShell>
      <PageHeading
        description="维护后台登录账号、角色与账号状态。"
        extra={
          <Button onClick={() => setCreateOpen(true)} type="primary">
            新增用户
          </Button>
        }
        title="用户管理"
      />

      <Form
        className="page-actions"
        layout="inline"
        onFinish={() => void load(1, query)}
      >
        <Form.Item label="用户名">
          <Input
            allowClear
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索用户名"
            value={query}
          />
        </Form.Item>
        <Form.Item>
          <Button htmlType="submit">查询</Button>
        </Form.Item>
      </Form>

      {error ? (
        <Alert className="page-actions" title={error} showIcon type="error" />
      ) : null}

      {loading || users.length > 0 ? (
        <Table
          className="admin-table"
          columns={columns}
          dataSource={users}
          loading={loading}
          pagination={false}
          rowKey="id"
          scroll={{ x: 900 }}
        />
      ) : (
        <Empty description={emptyText} />
      )}

      <Pagination
        className="page-actions"
        current={page}
        hideOnSinglePage
        onChange={(nextPage) => void load(nextPage)}
        pageSize={pageSize}
        showSizeChanger={false}
        style={{ marginTop: 16 }}
        total={total}
      />

      <UserDialog
        key={editing?.id ?? "create"}
        onClose={() => {
          setCreateOpen(false);
          setEditing(null);
        }}
        onSubmit={async (payload) => {
          if (editing) {
            await api.updateUser(editing.id, {
              username: payload.username,
              role: payload.role,
              isActive: payload.isActive,
            });
          } else {
            await api.createUser({
              ...payload,
              password: payload.password ?? "",
            });
          }
          setCreateOpen(false);
          setEditing(null);
          await load(1);
        }}
        open={createOpen || Boolean(editing)}
        user={editing ?? undefined}
      />
    </AuthShell>
  );
}

function UserDialog({
  open,
  user,
  onClose,
  onSubmit,
}: {
  open: boolean;
  user?: PublicUser;
  onClose: () => void;
  onSubmit: (payload: UserPayload) => Promise<void>;
}) {
  const [username, setUsername] = useState(user?.username ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>(user?.role ?? "USER");
  const [isActive, setIsActive] = useState(user?.isActive ?? true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    setError("");
    if (username.trim().length < 3) {
      setError("用户名至少 3 位");
      return;
    }
    if (!user && password.length < 8) {
      setError("初始密码至少 8 位");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({ username: username.trim(), password, role, isActive });
    } catch {
      setError("保存失败，请重试");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      cancelText="取消"
      confirmLoading={saving}
      okText="保存"
      onCancel={onClose}
      onOk={() => void submit()}
      open={open}
      title={user ? "编辑用户" : "新增用户"}
    >
      <Form layout="vertical" requiredMark={false}>
        <Form.Item label="用户名">
          <Input
            aria-label="用户名"
            onChange={(event) => setUsername(event.target.value)}
            value={username}
          />
        </Form.Item>
        {!user ? (
          <Form.Item label="初始密码">
            <Input.Password
              aria-label="初始密码"
              onChange={(event) => setPassword(event.target.value)}
              value={password}
            />
          </Form.Item>
        ) : null}
        <Form.Item label="角色">
          <Select
            aria-label="角色"
            onChange={(value: UserRole) => setRole(value)}
            options={[
              { label: "USER", value: "USER" },
              { label: "ADMIN", value: "ADMIN" },
            ]}
            value={role}
          />
        </Form.Item>
        <Form.Item label="账号状态">
          <Switch
            aria-label="账号状态"
            checked={isActive}
            checkedChildren="启用"
            onChange={setIsActive}
            unCheckedChildren="禁用"
          />
        </Form.Item>
      </Form>
      {error ? <Alert title={error} showIcon type="error" /> : null}
    </Modal>
  );
}

function formatDate(value?: string) {
  return value ? new Date(value).toLocaleString("zh-CN") : "-";
}

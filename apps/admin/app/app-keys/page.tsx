"use client";

import type { AppKey } from "@homelab/views";
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Space,
  Table,
  Tag,
  Typography,
  type TableColumnsType,
} from "antd";
import { AuthShell } from "../components/auth-shell";
import { PageHeading } from "../components/page-heading";
import { api } from "../lib/api";

type AppKeyPayload = {
  name: string;
  agentName?: string;
  scopes?: string[];
  expiresAt?: string;
};

export default function AppKeysPage() {
  const [items, setItems] = useState<AppKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newKey, setNewKey] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setItems(await api.listAppKeys());
    } catch {
      setError("AppKey 列表加载失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const columns: TableColumnsType<AppKey> = [
    { dataIndex: "name", key: "name", title: "名称" },
    {
      dataIndex: "agentName",
      key: "agentName",
      title: "Agent",
      render: (agentName: string | null) => agentName || "-",
    },
    {
      dataIndex: "scopes",
      key: "scopes",
      title: "范围",
      render: (scopes: string[]) =>
        scopes.length
          ? scopes.map((scope) => <Tag key={scope}>{scope}</Tag>)
          : "未限制",
    },
    {
      dataIndex: "isActive",
      key: "isActive",
      title: "状态",
      width: 100,
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "default"}>
          {isActive ? "启用" : "已吊销"}
        </Tag>
      ),
    },
    {
      dataIndex: "expiresAt",
      key: "expiresAt",
      title: "过期时间",
      width: 170,
      render: formatDate,
    },
    {
      dataIndex: "lastUsedAt",
      key: "lastUsedAt",
      title: "最后使用",
      width: 170,
      render: formatDate,
    },
    {
      key: "actions",
      title: "操作",
      width: 96,
      render: (_, item) => (
        <Button
          danger
          disabled={!item.isActive}
          onClick={() => {
            Modal.confirm({
              cancelText: "取消",
              content: `吊销 ${item.name} 后将立即失效。`,
              okText: "吊销",
              okType: "danger",
              title: "确认吊销 AppKey",
              onOk: async () => {
                try {
                  await api.revokeAppKey(item.id);
                  await load();
                } catch {
                  setError("吊销失败，请稍后重试");
                }
              },
            });
          }}
          type="link"
        >
          吊销
        </Button>
      ),
    },
  ];

  return (
    <AuthShell>
      <PageHeading
        description="创建、查看和吊销服务访问凭据。"
        extra={
          <Button onClick={() => setCreateOpen(true)} type="primary">
            创建 AppKey
          </Button>
        }
        title="AppKey 管理"
      />

      <Alert
        className="page-actions"
        title="创建时写入权限范围；编辑权限范围与重新启用需要后端补充接口。"
        showIcon
        type="info"
      />
      {newKey ? (
        <Alert
          className="page-actions"
          description={
            <Typography.Text className="copyable-secret" code copyable>
              {newKey}
            </Typography.Text>
          }
          title="新 AppKey 仅显示一次"
          showIcon
          type="warning"
        />
      ) : null}
      {error ? (
        <Alert className="page-actions" title={error} showIcon type="error" />
      ) : null}

      {loading || items.length > 0 ? (
        <Table
          className="admin-table"
          columns={columns}
          dataSource={items}
          loading={loading}
          pagination={false}
          rowKey="id"
          scroll={{ x: 1050 }}
        />
      ) : (
        <Empty description="暂无 AppKey" />
      )}

      <AppKeyDialog
        onClose={() => setCreateOpen(false)}
        onSubmit={async (payload) => {
          try {
            const result = await api.createAppKey(payload);
            setNewKey(result.key);
            setCreateOpen(false);
            await load();
          } catch {
            setError("创建失败，请稍后重试");
            throw new Error("create failed");
          }
        }}
        open={createOpen}
      />
    </AuthShell>
  );
}

function AppKeyDialog({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: AppKeyPayload) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [agentName, setAgentName] = useState("");
  const [scopes, setScopes] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    setError("");
    if (name.trim().length < 2) {
      setError("名称至少 2 位");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        agentName: agentName.trim() || undefined,
        scopes: scopes
          .split(",")
          .map((scope) => scope.trim())
          .filter(Boolean),
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });
    } catch {
      setError("创建失败，请重试");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      cancelText="取消"
      confirmLoading={saving}
      okText="创建"
      onCancel={onClose}
      onOk={() => void submit()}
      open={open}
      title="创建 AppKey"
    >
      <Form layout="vertical" requiredMark={false}>
        <Form.Item label="名称">
          <Input
            aria-label="名称"
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
        </Form.Item>
        <Form.Item label="Agent 名称">
          <Input
            aria-label="Agent 名称"
            onChange={(event) => setAgentName(event.target.value)}
            value={agentName}
          />
        </Form.Item>
        <Form.Item label="权限范围">
          <Input
            aria-label="权限范围"
            onChange={(event) => setScopes(event.target.value)}
            placeholder="逗号分隔，例如 agents:read, agents:write"
            value={scopes}
          />
        </Form.Item>
        <Form.Item label="过期时间">
          <Input
            aria-label="过期时间"
            onChange={(event) => setExpiresAt(event.target.value)}
            type="datetime-local"
            value={expiresAt}
          />
        </Form.Item>
      </Form>
      {error ? <Alert title={error} showIcon type="error" /> : null}
    </Modal>
  );
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString("zh-CN") : "-";
}

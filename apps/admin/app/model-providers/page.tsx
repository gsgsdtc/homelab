"use client";

import type { ModelProvider, ModelProviderPayload } from "@homelab/views";
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Space,
  Switch,
  Table,
  Tag,
  type TableColumnsType,
} from "antd";
import { AuthShell } from "../components/auth-shell";
import { PageHeading } from "../components/page-heading";
import { api } from "../lib/api";

const providerTypeLabel = "OpenAI-compatible";

type DialogPayload = ModelProviderPayload & { apiKey?: string };

export default function ModelProvidersPage() {
  const [items, setItems] = useState<ModelProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<ModelProvider | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setItems(await api.listModelProviders());
    } catch {
      setError("模型提供方列表加载失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function runRowAction(
    provider: ModelProvider,
    action: () => Promise<unknown>,
  ) {
    setBusyId(provider.id);
    setError("");
    try {
      await action();
      await load();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "操作失败，请稍后重试",
      );
    } finally {
      setBusyId("");
    }
  }

  const columns: TableColumnsType<ModelProvider> = [
    { dataIndex: "name", key: "name", title: "名称" },
    {
      dataIndex: "type",
      key: "type",
      title: "类型",
      width: 150,
      render: formatProviderType,
    },
    { dataIndex: "baseUrl", key: "baseUrl", title: "Base URL", width: 240 },
    {
      dataIndex: "defaultModel",
      key: "defaultModel",
      title: "默认模型",
      width: 160,
    },
    {
      dataIndex: "hasApiKey",
      key: "hasApiKey",
      title: "API Key",
      width: 140,
      render: (hasApiKey: boolean) => (hasApiKey ? "已配置" : "未配置"),
    },
    {
      dataIndex: "isActive",
      key: "isActive",
      title: "状态",
      width: 90,
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "default"}>
          {isActive ? "启用" : "禁用"}
        </Tag>
      ),
    },
    {
      dataIndex: "isDefault",
      key: "isDefault",
      title: "默认",
      width: 86,
      render: (isDefault: boolean) => (
        <Tag color={isDefault ? "cyan" : "default"}>
          {isDefault ? "是" : "否"}
        </Tag>
      ),
    },
    {
      key: "actions",
      title: "操作",
      width: 252,
      render: (_, provider) => (
        <Space className="table-actions" size={0} wrap>
          <Button onClick={() => setEditing(provider)} type="link">
            编辑
          </Button>
          <Button
            disabled={
              !provider.isActive || provider.isDefault || busyId === provider.id
            }
            onClick={() =>
              void runRowAction(provider, () =>
                api.setDefaultModelProvider(provider.id),
              )
            }
            type="link"
          >
            设为默认
          </Button>
          <Button
            disabled={provider.isDefault || busyId === provider.id}
            onClick={() =>
              void runRowAction(provider, () =>
                provider.isActive
                  ? api.disableModelProvider(provider.id)
                  : api.enableModelProvider(provider.id),
              )
            }
            type="link"
          >
            {provider.isActive ? "禁用" : "启用"}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <AuthShell>
      <PageHeading
        description="维护模型服务连接、默认模型和启用状态。"
        extra={
          <Button onClick={() => setCreateOpen(true)} type="primary">
            新增 Provider
          </Button>
        }
        title="模型提供方"
      />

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
          scroll={{ x: 1250 }}
        />
      ) : (
        <Empty
          description="暂无模型提供方"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        >
          <Button onClick={() => setCreateOpen(true)} type="primary">
            新增 Provider
          </Button>
        </Empty>
      )}

      <ProviderDialog
        key={editing?.id ?? "create"}
        onClose={() => {
          setCreateOpen(false);
          setEditing(null);
        }}
        onSubmit={async (payload) => {
          if (editing) {
            const updatePayload: Partial<ModelProviderPayload> = {
              name: payload.name,
              type: payload.type,
              baseUrl: payload.baseUrl,
              defaultModel: payload.defaultModel,
              isActive: payload.isActive,
            };
            if (payload.apiKey?.trim()) {
              updatePayload.apiKey = payload.apiKey.trim();
            }
            await api.updateModelProvider(editing.id, updatePayload);
          } else {
            await api.createModelProvider({
              ...payload,
              apiKey: payload.apiKey ?? "",
            });
          }
          setCreateOpen(false);
          setEditing(null);
          await load();
        }}
        open={createOpen || Boolean(editing)}
        provider={editing ?? undefined}
      />
    </AuthShell>
  );
}

function ProviderDialog({
  open,
  title = "新增 Provider",
  provider,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title?: string;
  provider?: ModelProvider;
  onClose: () => void;
  onSubmit: (payload: DialogPayload) => Promise<void>;
}) {
  const [name, setName] = useState(provider?.name ?? "");
  const [baseUrl, setBaseUrl] = useState(provider?.baseUrl ?? "");
  const [apiKey, setApiKey] = useState("");
  const [defaultModel, setDefaultModel] = useState(
    provider?.defaultModel ?? "",
  );
  const [isActive, setIsActive] = useState(provider?.isActive ?? true);
  const [error, setError] = useState("");
  const [testStatus, setTestStatus] = useState("未测试");
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  const canUseSavedKey = Boolean(
    provider?.id && provider.hasApiKey && !apiKey.trim(),
  );

  async function submit() {
    setError("");
    const validationError = validateForm({
      name,
      baseUrl,
      apiKey,
      defaultModel,
      editing: Boolean(provider),
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        type: "OPENAI_COMPATIBLE",
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim() || undefined,
        defaultModel: defaultModel.trim(),
        isActive,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存失败，请重试");
    } finally {
      setSaving(false);
    }
  }

  async function testConnection() {
    setError("");
    const validationError = validateConnection({
      baseUrl,
      apiKey,
      defaultModel,
      canUseSavedKey,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setTesting(true);
    setTestStatus("测试中...");
    try {
      const result = await api.testModelProviderConnection(
        canUseSavedKey
          ? { providerId: provider?.id ?? "" }
          : {
              baseUrl: baseUrl.trim(),
              apiKey: apiKey.trim(),
              defaultModel: defaultModel.trim(),
            },
      );
      setTestStatus(
        result.ok ? "测试成功" : `测试失败：${result.error ?? "请检查配置"}`,
      );
    } catch (caught) {
      setTestStatus(
        caught instanceof Error
          ? `测试失败：${caught.message}`
          : "测试连接失败，请稍后重试",
      );
    } finally {
      setTesting(false);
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
      title={provider ? "编辑 Provider" : title}
      width={560}
    >
      <Form layout="vertical" requiredMark={false}>
        <Form.Item label="名称">
          <Input
            aria-label="名称"
            onChange={(event) => setName(event.target.value)}
            value={name}
          />
        </Form.Item>
        <Form.Item label="类型">
          <Input aria-label="类型" disabled value={providerTypeLabel} />
        </Form.Item>
        <Form.Item label="Base URL">
          <Input
            aria-label="Base URL"
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://api.example.com/v1"
            value={baseUrl}
          />
        </Form.Item>
        <Form.Item label="API Key">
          <Input.Password
            aria-label="API Key"
            autoComplete="new-password"
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={
              provider?.hasApiKey ? "已配置，输入新 Key 后替换" : "输入 API Key"
            }
            value={apiKey}
          />
        </Form.Item>
        <Form.Item label="默认模型">
          <Input
            aria-label="默认模型"
            onChange={(event) => setDefaultModel(event.target.value)}
            placeholder="gpt-4.1-mini"
            value={defaultModel}
          />
        </Form.Item>
        <Form.Item label="Provider 状态">
          <Switch
            aria-label="Provider 状态"
            checked={isActive}
            checkedChildren="启用"
            onChange={setIsActive}
            unCheckedChildren="禁用"
          />
        </Form.Item>
        <Space align="center" wrap>
          <Button loading={testing} onClick={() => void testConnection()}>
            测试连接
          </Button>
          <Tag
            color={
              testStatus.startsWith("测试失败")
                ? "red"
                : testStatus === "测试成功"
                  ? "green"
                  : "default"
            }
          >
            {testStatus}
          </Tag>
        </Space>
      </Form>
      {error ? (
        <Alert style={{ marginTop: 16 }} title={error} showIcon type="error" />
      ) : null}
    </Modal>
  );
}

function validateForm({
  name,
  baseUrl,
  apiKey,
  defaultModel,
  editing,
}: {
  name: string;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  editing: boolean;
}) {
  if (!name.trim()) {
    return "名称必填";
  }
  const urlError = validateHttpUrl(baseUrl);
  if (urlError) {
    return urlError;
  }
  if (!editing && !apiKey.trim()) {
    return "API Key 必填";
  }
  if (!defaultModel.trim()) {
    return "默认模型必填";
  }
  return "";
}

function validateConnection({
  baseUrl,
  apiKey,
  defaultModel,
  canUseSavedKey,
}: {
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  canUseSavedKey: boolean;
}) {
  const urlError = validateHttpUrl(baseUrl);
  if (urlError) {
    return urlError;
  }
  if (!canUseSavedKey && !apiKey.trim()) {
    return "请先填写 API Key";
  }
  if (!defaultModel.trim()) {
    return "请先填写默认模型";
  }
  return "";
}

function validateHttpUrl(value: string) {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? ""
      : "请输入合法的 HTTP/HTTPS Base URL";
  } catch {
    return "请输入合法的 HTTP/HTTPS Base URL";
  }
}

function formatProviderType(type: ModelProvider["type"]) {
  return type === "OPENAI_COMPATIBLE" ? providerTypeLabel : type;
}

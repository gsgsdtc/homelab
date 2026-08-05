"use client";

import {
  getAgentSoulNotice,
  isAgentSoulSaveDisabled,
  validateAgentSoulDraft,
  type Agent,
  type AgentGitStatus,
  type AgentSoulFileStatus,
  type AgentStatus,
  type PublicUser,
} from "@homelab/views";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Descriptions,
  Divider,
  Empty,
  Form,
  Input,
  Modal,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  type TableColumnsType,
} from "antd";
import { AuthShell } from "../components/auth-shell";
import { PageHeading } from "../components/page-heading";
import { api } from "../lib/api";

const { TextArea } = Input;

const statusText: Record<AgentStatus, string> = {
  initializing: "初始化中",
  ready: "可用",
  init_failed: "初始化失败",
};

const gitStatusText: Record<AgentGitStatus, string> = {
  available: "可用",
  unavailable: "不可用",
  dirty: "有未提交变更",
  clean: "无未提交变更",
};

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<Agent | null>(null);
  const [soulDraft, setSoulDraft] = useState("");
  const [savedSoul, setSavedSoul] = useState("");
  const [soulMessage, setSoulMessage] = useState("");
  const [soulError, setSoulError] = useState("");
  const [savingSoul, setSavingSoul] = useState(false);
  const detailRequestRef = useRef(0);

  const selected = useMemo(
    () =>
      selectedDetail?.id === selectedId
        ? selectedDetail
        : (agents.find((agent) => agent.id === selectedId) ??
          agents[0] ??
          null),
    [agents, selectedDetail, selectedId],
  );
  const canEditSoul = currentUser?.role === "ADMIN";

  async function load(nextSelectedId = selectedId) {
    setLoading(true);
    setError("");
    try {
      const nextAgents = await api.listAgents();
      setAgents(nextAgents);
      if (nextAgents.length === 0) {
        setSelectedId("");
      } else if (
        nextSelectedId &&
        nextAgents.some((agent) => agent.id === nextSelectedId)
      ) {
        setSelectedId(nextSelectedId);
      } else {
        setSelectedId(nextAgents[0].id);
      }
    } catch {
      setError("Agent 列表加载失败");
    } finally {
      setLoading(false);
    }
  }

  async function retryInitialization(agent: Agent) {
    setBusyId(agent.id);
    setError("");
    try {
      const retried = await api.retryAgentInitialization(agent.id);
      setAgents((current) =>
        current.map((item) => (item.id === retried.id ? retried : item)),
      );
      setSelectedDetail((current) =>
        current?.id === retried.id ? { ...current, ...retried } : current,
      );
      setSelectedId(retried.id);
    } catch {
      setError("重试初始化失败");
    } finally {
      setBusyId("");
    }
  }

  async function loadAgentDetail(agentId: string) {
    const requestId = detailRequestRef.current + 1;
    detailRequestRef.current = requestId;
    if (!agentId) {
      setSelectedDetail(null);
      setSavedSoul("");
      setSoulDraft("");
      return;
    }
    const fallbackAgent = agents.find((agent) => agent.id === agentId) ?? null;
    setDetailLoading(true);
    setSelectedDetail(null);
    setSavedSoul("");
    setSoulDraft("");
    setSoulError("");
    setSoulMessage("");
    try {
      const detail = await api.getAgent(agentId);
      if (detailRequestRef.current !== requestId) {
        return;
      }
      setSelectedDetail(detail);
      const soul = detail.soul ?? "";
      setSavedSoul(soul);
      setSoulDraft(detail.soulFileStatus === "error" ? "" : soul);
    } catch {
      if (detailRequestRef.current !== requestId) {
        return;
      }
      if (fallbackAgent) {
        setSelectedDetail({
          ...fallbackAgent,
          soul: null,
          soulFileStatus: "error",
          soulFileError: "Agent 详情加载失败",
        });
      }
      setSavedSoul("");
      setSoulDraft("");
      setSoulError("Agent 详情加载失败");
    } finally {
      if (detailRequestRef.current === requestId) {
        setDetailLoading(false);
      }
    }
  }

  async function saveSoul(agent: Agent) {
    setSoulError("");
    setSoulMessage("");
    const validationError = validateAgentSoulDraft(soulDraft);
    if (validationError) {
      setSoulError(validationError);
      return;
    }
    setSavingSoul(true);
    try {
      const updated = await api.saveAgentSoul(agent.id, soulDraft);
      setSelectedDetail(updated);
      setAgents((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      const nextSoul = updated.soul ?? soulDraft;
      setSavedSoul(nextSoul);
      setSoulDraft(nextSoul);
      setSoulMessage("保存成功");
    } catch {
      setSoulError("保存失败，请稍后重试");
    } finally {
      setSavingSoul(false);
    }
  }

  useEffect(() => {
    void load("");
  }, []);

  useEffect(() => {
    api
      .me()
      .then((user) => setCurrentUser(user))
      .catch(() => setCurrentUser(null));
  }, []);

  useEffect(() => {
    void loadAgentDetail(selectedId);
  }, [selectedId]);

  const columns: TableColumnsType<Agent> = [
    { dataIndex: "name", key: "name", title: "名称" },
    {
      dataIndex: "status",
      key: "status",
      title: "状态",
      width: 120,
      render: (status: AgentStatus) => <StatusBadge status={status} />,
    },
    {
      dataIndex: "workspaceName",
      key: "workspaceName",
      title: "Workspace",
      render: (workspaceName: string | null) => (
        <Typography.Text className="agent-workspace" code>
          {workspaceName || "-"}
        </Typography.Text>
      ),
    },
    {
      dataIndex: "gitStatus",
      key: "gitStatus",
      title: "Git",
      width: 150,
      render: formatGitStatus,
    },
    {
      key: "actions",
      title: "操作",
      width: 168,
      render: (_, agent) => (
        <Space className="table-actions" size={0} wrap>
          <Button onClick={() => setSelectedId(agent.id)} type="link">
            详情
          </Button>
          <Button disabled type="link">
            运行
          </Button>
          {agent.status === "init_failed" ? (
            <Button
              disabled={busyId === agent.id}
              loading={busyId === agent.id}
              onClick={() => void retryInitialization(agent)}
              type="link"
            >
              重试初始化
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <AuthShell>
      <PageHeading
        description="查看 Agent 的工作区、初始化状态和系统提示词。"
        extra={
          <Button onClick={() => setCreateOpen(true)} type="primary">
            新增 Agent
          </Button>
        }
        title="Agent 管理"
      />

      {error ? (
        <Alert className="page-actions" title={error} showIcon type="error" />
      ) : null}

      {loading || agents.length > 0 ? (
        <div className="agents-workspace">
          <Table
            className="admin-table"
            columns={columns}
            dataSource={agents}
            loading={loading}
            onRow={(agent) => ({
              onClick: () => setSelectedId(agent.id),
              style: { cursor: "pointer" },
            })}
            pagination={false}
            rowClassName={(agent) =>
              agent.id === selectedId ? "ant-table-row-selected" : ""
            }
            rowKey="id"
            scroll={{ x: 760 }}
          />

          {selected ? (
            <aside aria-label="Agent 详情" className="agent-detail">
              <Space
                align="start"
                orientation="vertical"
                size={16}
                style={{ width: "100%" }}
              >
                <Space
                  align="start"
                  style={{ justifyContent: "space-between", width: "100%" }}
                >
                  <div>
                    <Typography.Text type="secondary">
                      AGENT DETAIL
                    </Typography.Text>
                    <Typography.Title level={4}>
                      {selected.name}
                    </Typography.Title>
                  </div>
                  <StatusBadge status={selected.status} />
                </Space>
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="ID">
                    {selected.id}
                  </Descriptions.Item>
                  <Descriptions.Item label="状态">
                    {formatStatus(selected.status)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Workspace 名称">
                    {selected.workspaceName || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Workspace 路径">
                    {selected.workspacePath || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Git 状态">
                    {formatGitStatus(selected.gitStatus)}
                  </Descriptions.Item>
                  <Descriptions.Item label="失败原因">
                    {selected.initError?.message || "-"}
                  </Descriptions.Item>
                </Descriptions>
                <Space wrap>
                  <Button disabled type="primary">
                    运行
                  </Button>
                  {selected.status === "init_failed" ? (
                    <Button
                      disabled={busyId === selected.id}
                      loading={busyId === selected.id}
                      onClick={() => void retryInitialization(selected)}
                    >
                      重试初始化
                    </Button>
                  ) : null}
                </Space>
                <Divider style={{ margin: 0 }} />
                <AgentSoulPanel
                  agent={selected}
                  canEdit={canEditSoul}
                  detailLoading={detailLoading}
                  draft={soulDraft}
                  error={soulError}
                  message={soulMessage}
                  onCancel={() => {
                    setSoulDraft(savedSoul);
                    setSoulError("");
                    setSoulMessage("");
                  }}
                  onChange={setSoulDraft}
                  onRetry={() => void loadAgentDetail(selected.id)}
                  onSave={() => void saveSoul(selected)}
                  saved={savedSoul}
                  saving={savingSoul}
                />
              </Space>
            </aside>
          ) : null}
        </div>
      ) : (
        <Empty description="暂无 Agent" />
      )}

      <AgentDialog
        onClose={() => setCreateOpen(false)}
        onSubmit={async (payload) => {
          const created = await api.createAgent(payload);
          setCreateOpen(false);
          await load(created.id);
        }}
        open={createOpen}
      />
    </AuthShell>
  );
}

function AgentSoulPanel({
  agent,
  canEdit,
  detailLoading,
  draft,
  error,
  message,
  onCancel,
  onChange,
  onRetry,
  onSave,
  saved,
  saving,
}: {
  agent: Agent;
  canEdit: boolean;
  detailLoading: boolean;
  draft: string;
  error: string;
  message: string;
  onCancel: () => void;
  onChange: (value: string) => void;
  onRetry: () => void;
  onSave: () => void;
  saved: string;
  saving: boolean;
}) {
  const fileStatus: AgentSoulFileStatus = agent.soulFileStatus ?? "loaded";
  const notice = getAgentSoulNotice({
    canEdit,
    fileStatus,
    fileError: agent.soulFileError,
  });
  const saveDisabled = isAgentSoulSaveDisabled({
    canEdit,
    busy: saving || detailLoading,
    fileStatus,
    draft,
    saved,
  });
  const cancelDisabled = saving || detailLoading || draft === saved;
  const editorDisabled =
    !canEdit || saving || detailLoading || fileStatus === "error";
  const draftValidationError =
    canEdit && !detailLoading && !saving && fileStatus !== "error"
      ? validateAgentSoulDraft(draft)
      : null;

  return (
    <section aria-label="Soul 系统提示词" style={{ width: "100%" }}>
      <Space
        align="start"
        style={{ justifyContent: "space-between", width: "100%" }}
      >
        <div>
          <Typography.Text type="secondary">SOUL</Typography.Text>
          <Typography.Title level={5}>系统提示词</Typography.Title>
        </div>
        <Tag color={soulStatusColor(fileStatus)}>
          {formatSoulStatus(fileStatus, detailLoading, saving)}
        </Tag>
      </Space>
      <Typography.Paragraph type="secondary">
        文件名 <Typography.Text code>soul.md</Typography.Text>
      </Typography.Paragraph>
      {notice ? (
        <Alert
          className="page-actions"
          title={notice}
          showIcon
          type={fileStatus === "error" ? "error" : "info"}
        />
      ) : null}
      {error ? (
        <Alert className="page-actions" title={error} showIcon type="error" />
      ) : null}
      {draftValidationError ? (
        <Alert
          className="page-actions"
          title={draftValidationError}
          showIcon
          type="error"
        />
      ) : null}
      {message ? (
        <Alert
          className="page-actions"
          title={message}
          showIcon
          type="success"
        />
      ) : null}
      <Form layout="vertical" requiredMark={false}>
        <Form.Item label="内容">
          <TextArea
            aria-label="Soul 内容"
            className="soul-textarea"
            disabled={editorDisabled}
            onChange={(event) => onChange(event.target.value)}
            placeholder={fileStatus === "error" ? "读取失败后请重试" : ""}
            rows={10}
            value={draft}
          />
        </Form.Item>
      </Form>
      <Space wrap>
        {fileStatus === "error" ? (
          <Button
            disabled={detailLoading}
            loading={detailLoading}
            onClick={onRetry}
          >
            重试读取
          </Button>
        ) : null}
        <Button disabled={cancelDisabled} onClick={onCancel}>
          取消修改
        </Button>
        <Button
          disabled={saveDisabled}
          loading={saving}
          onClick={onSave}
          type="primary"
        >
          保存
        </Button>
      </Space>
    </section>
  );
}

function StatusBadge({ status }: { status: AgentStatus }) {
  return (
    <Tag
      color={
        status === "ready"
          ? "green"
          : status === "init_failed"
            ? "red"
            : "default"
      }
    >
      {formatStatus(status)}
    </Tag>
  );
}

function AgentDialog({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    slug?: string;
    modelProvider?: string;
    modelSecretRef?: string;
    soul?: string;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [modelProvider, setModelProvider] = useState("");
  const [modelSecretRef, setModelSecretRef] = useState("");
  const [soul, setSoul] = useState("");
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
        slug: slug.trim() || undefined,
        modelProvider: modelProvider.trim() || undefined,
        modelSecretRef: modelSecretRef.trim() || undefined,
        soul: soul.trim() || undefined,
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
      title="新增 Agent"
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
        <Form.Item label="标识">
          <Input
            aria-label="标识"
            onChange={(event) => setSlug(event.target.value)}
            placeholder="可选"
            value={slug}
          />
        </Form.Item>
        <Form.Item label="模型提供方">
          <Input
            aria-label="模型提供方"
            onChange={(event) => setModelProvider(event.target.value)}
            value={modelProvider}
          />
        </Form.Item>
        <Form.Item label="Secret 引用">
          <Input
            aria-label="Secret 引用"
            onChange={(event) => setModelSecretRef(event.target.value)}
            value={modelSecretRef}
          />
        </Form.Item>
        <Form.Item label="Soul">
          <TextArea
            aria-label="Soul"
            onChange={(event) => setSoul(event.target.value)}
            rows={6}
            value={soul}
          />
        </Form.Item>
      </Form>
      {error ? <Alert title={error} showIcon type="error" /> : null}
    </Modal>
  );
}

function formatStatus(status: AgentStatus) {
  return statusText[status] ?? status;
}

function formatGitStatus(status: AgentGitStatus) {
  return gitStatusText[status] ?? status;
}

function formatSoulStatus(
  status: AgentSoulFileStatus,
  loading: boolean,
  saving: boolean,
) {
  if (saving) {
    return "保存中";
  }
  if (loading) {
    return "加载中";
  }
  if (status === "missing") {
    return "缺失";
  }
  if (status === "error") {
    return "错误";
  }
  return "已加载";
}

function soulStatusColor(status: AgentSoulFileStatus) {
  if (status === "error") {
    return "red";
  }
  if (status === "missing") {
    return "default";
  }
  return "green";
}

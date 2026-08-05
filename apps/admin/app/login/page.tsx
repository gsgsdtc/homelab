"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Form, Input, Typography } from "antd";
import { api } from "../lib/api";

type LoginValues = {
  username: string;
  password: string;
};

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(values: LoginValues) {
    setError("");
    setLoading(true);
    try {
      await api.login(values.username.trim(), values.password);
      router.replace("/users");
    } catch {
      setError("用户名或密码错误，请重试");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section aria-labelledby="login-title" className="login-panel">
        <div className="login-brand">
          <Typography.Text>HOMELAB ADMIN</Typography.Text>
          <Typography.Title id="login-title" level={2}>
            登录管理后台
          </Typography.Title>
        </div>
        <Form<LoginValues>
          autoComplete="on"
          layout="vertical"
          onFinish={(values) => void submit(values)}
          requiredMark={false}
        >
          <Form.Item
            label="用户名"
            name="username"
            rules={[{ required: true, message: "请输入用户名" }]}
          >
            <Input
              autoComplete="username"
              placeholder="请输入用户名"
              size="large"
            />
          </Form.Item>
          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: "请输入密码" }]}
          >
            <Input.Password
              autoComplete="current-password"
              placeholder="请输入密码"
              size="large"
            />
          </Form.Item>
          {error ? (
            <Alert
              className="page-actions"
              title={error}
              showIcon
              type="error"
            />
          ) : null}
          <Button
            block
            htmlType="submit"
            loading={loading}
            size="large"
            type="primary"
          >
            登录
          </Button>
        </Form>
      </section>
    </main>
  );
}

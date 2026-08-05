import { Flex, Typography } from "antd";
import type { ReactNode } from "react";

export function PageHeading({
  title,
  description,
  extra,
}: {
  title: string;
  description: string;
  extra?: ReactNode;
}) {
  return (
    <Flex className="page-heading" gap={16} justify="space-between" wrap>
      <div>
        <Typography.Title level={2}>{title}</Typography.Title>
        <Typography.Text type="secondary">{description}</Typography.Text>
      </div>
      {extra ? (
        <Flex align="center" gap={8}>
          {extra}
        </Flex>
      ) : null}
    </Flex>
  );
}

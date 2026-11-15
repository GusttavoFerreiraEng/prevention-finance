
"use client";

import dynamic from "next/dynamic";

const SwaggerUI = dynamic(
  () => import("swagger-ui-react"),
  { ssr: false }
);

export default function SwaggerClient() {
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#ffffff",
        color: "#222222",
        padding: "24px",
      }}
    >
      <SwaggerUI
        url="/openapi-finance.yaml"
        docExpansion="list"
        defaultModelsExpandDepth={-1}
      />
    </main>
  );
}

"use client";

import dynamic from "next/dynamic";

const AppShell = dynamic(
  () => import("./AppShell").then((m) => m.AppShell),
  {
    ssr: false,
    loading: () => (
      <div
        style={{
          position: "fixed",
          inset: 0,
          background: "#0b0b0c",
          display: "grid",
          placeItems: "center",
        }}
        aria-hidden="true"
      />
    ),
  }
);

export function ClientApp() {
  return <AppShell />;
}


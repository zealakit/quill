import type { ReactNode } from "react";
import "./styles.css";

export const metadata = {
  title: "Zealakit Quill — Next.js",
  description: "SSR-safe Zealakit Quill App Router example",
};

export default function RootLayout({
  children,
}: {
  readonly children: ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

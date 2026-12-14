import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kathmandu Dash — The Endless Runner",
  description:
    "Sprint through golden-hour Kathmandu past Swayambhunath Stupa and Newari courtyards in this custom 60-FPS 2D endless runner.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0F172A",
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="min-h-dvh bg-[#0F172A] text-white antialiased selection:bg-[#E86A33] selection:text-white">
        {children}
      </body>
    </html>
  );
}

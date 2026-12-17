import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: '鹭政企智办 · Xiamen GovTech Pro | 厦门惠企与科技补贴智能工作台',
  description:
    '面向厦门市及翔安区企业与政务窗口的 Agentic RAG 政策智办、原文段落溯源、多模态材料预审与财税统交叉勾稽平台。',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className="antialiased">
      <body className="min-h-screen bg-gov-canvas text-gov-ink selection:bg-gov-brandSoft selection:text-gov-brandDeep">
        {children}
      </body>
    </html>
  );
}

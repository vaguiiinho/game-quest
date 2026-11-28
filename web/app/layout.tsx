import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { MotionRoot } from '@/features/motion/MotionRoot';
import './globals.css';

export const metadata: Metadata = {
  title: 'Game Quest',
  description: 'Gincana educacional RPG por temporadas',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh font-sans">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-amber-400 focus:px-3 focus:py-2 focus:text-slate-950"
        >
          Pular para o conteúdo
        </a>
        <MotionRoot>{children}</MotionRoot>
      </body>
    </html>
  );
}

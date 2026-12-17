import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Operations overview · Relay',
  description: 'Daily traffic, errors, and reporting across your services.',
};

export const viewport: Viewport = { colorScheme: 'light', themeColor: '#241646' };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

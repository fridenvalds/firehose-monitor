import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Firehose Monitor — Car Rental Intel',
  description: 'Real-time content monitor for DiscoverCars and RentalCars',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

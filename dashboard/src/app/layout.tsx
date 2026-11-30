import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Okoa Jamii | Incident Response",
  description: "Community incident reporting and response coordination.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}

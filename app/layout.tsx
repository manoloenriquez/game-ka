import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/ui/Providers";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:4400"),
  title: { default: "Game ka? Plans that push through", template: "%s | Game ka?" },
  description: "Send one link to the group chat. Everyone answers privately, and you get a plan that works for the barkada.",
  applicationName: "Game ka?",
};
export const viewport: Viewport = { themeColor: "#fff4df", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-PH">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

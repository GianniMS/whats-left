import type { Metadata } from "next";
import { BBH_Hegarty } from "next/font/google";
import "./globals.css";

// The typeface of the logo, used for headings. Body text uses the system font
// (SF Pro on Apple devices), which is defined in globals.css.
const display = BBH_Hegarty({ variable: "--font-display", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "What's Left",
  description: "Drop a case, get the requirements and deadlines. Drop your work, see what's left.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} h-full antialiased`}>
      <body className="h-full font-sans" suppressHydrationWarning>{children}</body>
    </html>
  );
}

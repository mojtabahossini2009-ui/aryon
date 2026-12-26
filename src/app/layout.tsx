import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Aryon | مدیریت زندگی",
  description: "فضای خصوصی مدیریت مالی، مطالعه و برنامه‌ریزی Aryon"
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}

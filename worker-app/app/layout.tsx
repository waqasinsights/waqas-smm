import "./globals.css";

export const metadata = {
  title: "WAQAS WORKER | Worker Portal",
  description: "A workspace for legitimate digital marketing and creative tasks."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
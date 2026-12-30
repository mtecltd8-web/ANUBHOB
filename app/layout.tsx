import "./globals.css";
export const metadata = { title: "ANUBHOB", description: "Technology that understands everyone" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="bn"><body><main>{children}</main></body></html>;
}

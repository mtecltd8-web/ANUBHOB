import "./globals.css";
export const metadata = { title: "অনুভব | ANUBHOB", description: "প্রতিটি ইশারায় কথা, প্রতিটি সম্পর্কে অনুভব।" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="bn">
    <head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Bangla:wght@600;700;800&family=Hind+Siliguri:wght@400;500;600;700&display=swap" /></head>
    <body>{children}</body>
  </html>);
}

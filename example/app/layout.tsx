import "@conceptnothin/passless/styles.css";
import "./page.css";
export const metadata = {
  title: "Passless · Private work. No passwords.",
  description: "Try passwordless access for your portfolio.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

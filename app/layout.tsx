import type { Metadata } from "next";
import "../src/styles.css";
import ConvexClientProvider from "../components/ConvexClientProvider";

export const metadata: Metadata = {
  title: "Rock Paper Scissors Spacetime",
  description: "Multiplayer Rock Paper Scissors Spacetime",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}

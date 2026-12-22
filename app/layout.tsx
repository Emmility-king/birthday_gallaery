import type { Metadata } from "next";
import { Bodoni_Moda, Poppins } from "next/font/google";
import Navbar from "@/components/Navbar";
import SmoothScroll from "@/components/SmoothScroll";
import SpotifyPlayer from "@/components/SpotifyPlayer";
import { getSupabaseReadConfig } from "@/lib/supabase-wishes";
import "./globals.css";

const bodoni = Bodoni_Moda({ subsets: ["latin"], variable: "--font-bodoni" });
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "Micheal Favour Adekunle Oragbade-Olafisoye · Spatial Memory Corridor",
  description: "A walkthrough gallery of memories. Scroll to fly through.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const readConfig = getSupabaseReadConfig();
  const uploadConfig = readConfig
    ? {
        url: readConfig.url,
        publishableKey: readConfig.anonKey,
        bucket: readConfig.defaultBucket,
      }
    : null;

  return (
    <html lang="en" className={`${bodoni.variable} ${poppins.variable}`}>
      <body>
        <SmoothScroll>
          <Navbar uploadConfig={uploadConfig} />
          {children}
        </SmoothScroll>
        <SpotifyPlayer />
      </body>
    </html>
  );
}

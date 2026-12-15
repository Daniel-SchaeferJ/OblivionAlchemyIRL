import type { Metadata } from "next";
import { Cinzel, Spectral } from "next/font/google";
import "./globals.css";

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const spectral = Spectral({
  variable: "--font-spectral",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Oblivion Alchemy IRL — Every Oblivion plant, matched to its real-world twin",
  description:
    "Flip through every flora alchemy ingredient from The Elder Scrolls IV: Oblivion and meet the real-world plant or fungus that shares its looks and qualities. Sign in to save favorites to your grimoire.",
  keywords: [
    "Oblivion",
    "alchemy",
    "Elder Scrolls",
    "ingredients",
    "botany",
    "real plants",
    "field guide",
  ],
  openGraph: {
    title: "Oblivion Alchemy IRL",
    description:
      "Every flora ingredient in Oblivion, paired with its real-world botanical twin. Flip the cards, keep your favorites.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  let supabaseOrigin: string | undefined;
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin;
    }
  } catch {
    supabaseOrigin = undefined;
  }

  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${spectral.variable} h-full antialiased`}
    >
      <head>
        {supabaseOrigin && (
          <>
            <link rel="preconnect" href={supabaseOrigin} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={supabaseOrigin} />
          </>
        )}
      </head>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "EstateHub Elite | Luxury Homes, Commercial Real Estate & India's Leading Developers",
    template: "%s | EstateHub Elite",
  },
  description:
    "Discover verified apartments, villas, commercial properties, and India's leading real estate developers including DLF Limited, Lodha Developers, Godrej Properties, Prestige Estates Projects, and Oberoi Realty.",
  keywords: [
    "real estate India",
    "buy property India",
    "rent apartments",
    "DLF Limited",
    "Lodha Developers",
    "Godrej Properties",
    "Prestige Estates Projects",
    "Oberoi Realty",
    "RERA verified properties",
    "commercial real estate India",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: "EstateHub Elite",
    title: "EstateHub Elite | Exceptional Properties & India's Leading Developers",
    description:
      "Explore verified residential and commercial real estate listings and company-reported profiles of India's top developers.",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "EstateHub Elite | Real Estate Marketplace",
    description: "Discover verified homes, commercial spaces, and India's leading real estate developers.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "EstateHub Elite",
    url: siteUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}

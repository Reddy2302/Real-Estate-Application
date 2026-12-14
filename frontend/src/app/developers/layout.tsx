import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "India's Leading Real Estate Developers",
  description:
    "Explore verified profiles, headquarters, operating cities, residential & commercial segments, and company-reported FY26 sales bookings of India's top real estate developers.",
  alternates: {
    canonical: "/developers",
  },
  openGraph: {
    title: "India's Leading Real Estate Developers | EstateHub Elite",
    description:
      "Compare verified institutional developers including DLF Limited, Lodha Developers, Godrej Properties, Prestige Estates Projects, and Oberoi Realty.",
    url: "/developers",
  },
};

export default function DevelopersLayout({ children }: { children: React.ReactNode }) {
  return children;
}

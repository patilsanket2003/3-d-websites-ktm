import "@/styles/globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <title>KTM Bikeville — 3D Interactive Motorcycle Showroom</title>
        <meta
          name="description"
          content="A one-page 3D scroll-driven KTM motorcycle showroom: walk in through the night showroom, inspect five bikes, configure finishes and lighting, walk the 80m riders gallery, and book a test ride."
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Saira:wdth,wght@50..125,400..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}

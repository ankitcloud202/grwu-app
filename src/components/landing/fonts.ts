import { Newsreader } from "next/font/google";

/* The landing page's display face. Loaded here, not in the root layout, so the app never downloads it. */
export const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
});

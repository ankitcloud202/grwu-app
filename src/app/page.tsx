import { Descent } from "@/components/landing/Descent";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { Pricing } from "@/components/landing/Pricing";
import { Privacy } from "@/components/landing/Privacy";
import { Questions } from "@/components/landing/Questions";
import { Surface } from "@/components/landing/Surface";
import { Toughness } from "@/components/landing/Toughness";
import { newsreader } from "@/components/landing/fonts";
import theme from "@/components/landing/theme.module.css";
import { SmoothScroll } from "@/components/motion/SmoothScroll";

/*
  The landing page: the night before the meeting. The camera goes into the laptop on the boardroom
  table, the product plays inside it, and the page comes back out into the same room in the morning.
*/
export default function Home() {
  return (
    <div className={`${newsreader.variable} ${theme.page}`}>
      <SmoothScroll />
      <LandingNav />
      <main id="top">
        <Descent />
        <Toughness />
        <Privacy />
        <Pricing />
        <Questions />
        <Surface />
      </main>
      <LandingFooter />
    </div>
  );
}

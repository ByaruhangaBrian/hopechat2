import { Archivo } from "next/font/google";

// Landing-page display face. Archivo has a width axis: body copy runs at
// normal width, headlines condense (see .hc-display in globals.css). Loaded
// here rather than in the root layout so the app never downloads it.
export const archivo = Archivo({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

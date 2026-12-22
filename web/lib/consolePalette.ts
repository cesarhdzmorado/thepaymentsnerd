/**
 * Console v2 colours for images. Satori cannot read CSS variables, so the
 * values from app/globals.css are repeated here, and only here. A test keeps
 * the two in step. Web components use the variables, never this module.
 */
export interface ConsolePalette {
  bg: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  borderStrong: string;
  borderInput: string;
  textStrong: string;
  text: string;
  textSoft: string;
  muted: string;
  accent: string;
}

export const CONSOLE_PALETTE: Record<"dark" | "light", ConsolePalette> = {
  dark: {
    bg: "#0A0F0D",
    surface: "#101915",
    surfaceRaised: "#16221C",
    border: "#1E2C25",
    borderStrong: "#2C4237",
    borderInput: "#5B776A",
    textStrong: "#F1F8F4",
    text: "#D6E3DB",
    textSoft: "#B3C4BA",
    muted: "#7C968A",
    accent: "#3DF28F",
  },
  light: {
    bg: "#F4F7F5",
    surface: "#FFFFFF",
    surfaceRaised: "#EAF0EC",
    border: "#DCE5E0",
    borderStrong: "#AFC0B6",
    borderInput: "#6C8176",
    textStrong: "#0A0F0D",
    text: "#1A2620",
    textSoft: "#3A4A42",
    muted: "#55695F",
    accent: "#0A7A47",
  },
};

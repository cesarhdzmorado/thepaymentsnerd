import { describe, expect, it } from "vitest";
import manifest from "./manifest";

describe("web app manifest", () => {
  it("returns the installed-app fields and the published icons", () => {
    expect(manifest()).toEqual({
      name: "The Payments Nerd",
      short_name: "Payments Nerd",
      start_url: "/",
      display: "standalone",
      theme_color: "#0A0F0D",
      background_color: "#0A0F0D",
      icons: [
        {
          src: "/web-app-manifest-192x192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: "/web-app-manifest-512x512.png",
          sizes: "512x512",
          type: "image/png",
        },
        {
          src: "/web-app-manifest-512x512-maskable.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    });
  });
});

import { describe, expect, it } from "vitest";
import { attributedSource } from "./attribution";

const source = (query: string, fallback = "issue") => attributedSource(new URLSearchParams(query), fallback);

describe("attributedSource", () => {
  it("credits a share card on X", () => {
    expect(source("utm_source=x&utm_medium=social&utm_campaign=share_story")).toBe("x:share_story");
    expect(source("utm_source=X&utm_campaign=Share_Trend", "trend:bnpl-embedded-credit")).toBe("x:share_trend");
    expect(source("utm_source=x")).toBe("x");
  });

  it("names any other source and campaign", () => {
    expect(source("utm_source=linkedin&utm_campaign=q1-launch")).toBe("utm:linkedin:q1-launch");
    expect(source("utm_source=partner")).toBe("utm:partner");
  });

  it("keeps the form's source when there is no usable utm_source", () => {
    for (const fallback of ["homepage", "issue", "trend:bnpl-embedded-credit"]) {
      for (const query of ["", "ref=abc", "utm_campaign=share_story", "utm_source=", "utm_source=%20%21%3F", "utm_source=%F0%9F%9A%80"]) {
        expect(source(query, fallback)).toBe(fallback);
      }
    }
  });

  it("allows only a-z, 0-9, colon, underscore and hyphen, and no colon from outside", () => {
    expect(source("utm_source=News%20Letter%3Cscript%3E&utm_campaign=a:b/c")).toBe("utm:news-letter-script:a-b-c");
    expect(source("utm_source=trend:bnpl")).toBe("utm:trend-bnpl");
    expect(source("utm_source=caf%C3%A9&utm_campaign=%27%3B--")).toMatch(/^[a-z0-9:_-]+$/);
  });

  it("fits the 64 characters that are stored, without a dangling separator", () => {
    expect(source(`utm_source=x&utm_campaign=${"a".repeat(200)}`)).toBe(`x:${"a".repeat(62)}`);
    expect(source(`utm_source=${"b".repeat(59)}&utm_campaign=c`)).toBe(`utm:${"b".repeat(59)}`);
  });
});

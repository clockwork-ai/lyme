import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pages = [
  {
    file: "public/services/drain-unblocking/index.html",
    url: "https://lymeplumbing.co.uk/services/drain-unblocking/",
    title: "Drain unblocking in High Lane and Stockport | Lyme",
    description:
      "Blocked sink, toilet or household drain in High Lane or Stockport? Call or text Callum on 07846 729203. Free written quote for bigger jobs.",
    h1: "Drain unblocking in High Lane and Stockport",
    cta: ">send the details and a photo</a>",
  },
  {
    file: "public/services/cctv-drain-survey/index.html",
    url: "https://lymeplumbing.co.uk/services/cctv-drain-survey/",
    title: "CCTV drain camera checks in Stockport | Lyme",
    description:
      "Drain keeps blocking and nobody knows why? I look inside it with a camera and find the spot with a locator. Call or text Callum on 07846 729203.",
    h1: "CCTV drain camera checks in Stockport",
    cta: ">send the details</a>",
  },
  {
    file: "public/services/commercial-kitchen-drains/index.html",
    url: "https://lymeplumbing.co.uk/services/commercial-kitchen-drains/",
    title: "Restaurant and commercial kitchen blocked drains | Lyme",
    description:
      "Kitchen drain slowing down or backing up? I clear blocked kitchen drains and check them with a camera. Call or text Callum on 07846 729203.",
    h1: "Restaurant and commercial kitchen blocked drains",
    cta: ">send the details and a photo</a>",
  },
];

const areas = ["high-lane", "stockport", "cheadle", "hazel-grove", "marple", "poynton", "bramhall"];
const areaNames: Record<string, string> = {
  "high-lane": "High Lane",
  stockport: "Stockport",
  cheadle: "Cheadle",
  "hazel-grove": "Hazel Grove",
  marple: "Marple",
  poynton: "Poynton",
  bramhall: "Bramhall",
};

test("drain preview pages keep the approved wording, stay noindex, and stay out of the sitemap", () => {
  const sitemap = readFileSync("public/sitemap.xml", "utf8");
  assert.equal(sitemap.match(/<loc>/g)?.length, 49);
  for (const page of pages) {
    const html = readFileSync(page.file, "utf8");
    assert.match(html, /<meta name="robots" content="noindex, follow">/);
    assert.equal(sitemap.includes(page.url), false);
    assert.equal(html.match(/<title>([^<]*)<\/title>/)?.[1], page.title);
    assert.equal(html.match(/<meta name="description" content="([^"]*)"/)?.[1], page.description);
    assert.match(html, new RegExp(`<h1 class="h1">${page.h1}</h1>`));
    assert.match(html, /The bloke who quotes it is the bloke who fixes it\./);
    assert.match(html, /Read our reviews on Google/);
    assert.match(html, /Leave a review/);
    assert.match(html, /https:\/\/www\.google\.com\/maps\?cid=18273910283615300956/);
    assert.match(html, /https:\/\/g\.page\/r\/CVxtP2iV-Jn9EBM\/review/);
    assert.equal(html.includes(page.cta), true, page.file);
    assert.match(html, /"@type": "FAQPage"/);
    assert.match(html, /<!-- measure:start -->[\s\S]*<!-- measure:end -->/);
    assert.equal(html.includes("07985"), false);
    assert.equal(/[\u2013\u2014]/.test(html), false);
    assert.doesNotMatch(html, /Gas Safe|accredited|certified|approved installer|\binsured\b|plus VAT|\bVAT\b|\bMCS\b|\bBUS\b|\bgrants?\b/i);
  }
  const services = readFileSync("public/services/index.html", "utf8");
  for (const page of pages) {
    assert.match(services, new RegExp(`href="\\.\\./services/${page.url.split("/").at(-2)}/"`));
  }
  for (const slug of areas) {
    const html = readFileSync(`public/areas/${slug}/index.html`, "utf8");
    const name = areaNames[slug];
    assert.match(
      html,
      new RegExp(
        `Blocked sink, toilet or household drain in ${name}\\? I can clear many household blockages with a sectional drain machine, and use a camera to find where a drain problem is\\. I don&#x27;t do high-pressure jetting or empty grease traps yet\\. Call or text <a href="tel:\\+447846729203">07846 729203</a>, or see <a href="\\.\\./\\.\\./services/drain-unblocking/">drain unblocking</a>\\.`,
      ),
    );
  }
  const disley = readFileSync("public/areas/disley/index.html", "utf8");
  assert.equal(disley.includes("sectional drain machine"), false);
});

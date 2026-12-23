import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { areaName } from "@/lib/shared/catalog";
import { clockRange, peso, planDay } from "@/lib/shared/time";
import type { getPublicSummary } from "./hangouts";

type Summary = Awaited<ReturnType<typeof getPublicSummary>>;
const file = (...p: string[]) => readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), ...p));

async function assets(cover: string) {
  const [bagel, figtree, ext, peso, art] = await Promise.all([
    file("assets", "bagel.woff"), file("assets", "figtree.woff"), file("assets", "figtree-ext.woff"), file("assets", "peso.woff"), file("public", "covers", `${cover}.svg`),
  ]);
  return {
    fonts: [{ name: "Bagel", data: bagel }, { name: "Figtree", data: figtree }, { name: "FigtreeExt", data: ext }, { name: "Peso", data: peso }],
    art: `data:image/svg+xml;base64,${art.toString("base64")}`,
  };
}
const TEXT = "Figtree, FigtreeExt, Peso";
const DISPLAY = "Bagel, Figtree, FigtreeExt, Peso";
/** The image fonts have no emoji or CJK, and missing glyphs would trigger a download from the internet. */
const printable = (s: string) =>
  s.normalize("NFC")
    .replace(/[\u2010-\u2012\u2015]/g, "-")
    // Letters the fonts lack fall back to their plain form.
    .replace(/[\u0114\u0115\u0128\u0129\u012C\u012D\u014E\u014F\u0162\u0163\u0168\u0169]/g, (c) => c.normalize("NFD")[0]!)
    .replace(/[^\u0020-\u007E\u00A0-\u00AC\u00AE-\u0137\u0139-\u013E\u0141-\u0148\u014A-\u0165\u016A-\u017E\u2013\u2014\u2018-\u201A\u201C-\u201E\u2022\u2026\u20B1]/g, "")
    .replace(/\s+/g, " ").trim();
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Built from the public summary, so no private answer can end up in a shared picture. */
export async function linkPreview(s: Summary) {
  const { fonts, art } = await assets(s.cover);
  const title = clip(printable(s.title), 60) || "Hangout";
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#FFF4DF", color: "#2B0F3A", fontFamily: TEXT }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 620, padding: 56 }}>
          <div style={{ display: "flex", alignSelf: "flex-start", background: "#FF6B2C", padding: "12px 24px", borderRadius: 20, fontFamily: DISPLAY, fontSize: 44, transform: "rotate(-2deg)" }}>{s.final ? "Tuloy na!" : "Game ka?"}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontFamily: DISPLAY, fontSize: title.length > 26 ? 66 : 86, lineHeight: 1 }}>{title}</div>
            <div style={{ display: "flex", marginTop: 24, fontSize: 32 }}>{s.final ? `${planDay(s.final, "short")}, ${clockRange(s.final.start, s.final.end)}` : `${printable(s.hostName) || "Your friend"} wants to know when you're free`}</div>
          </div>
        </div>
        <img src={art} alt="" width={580} height={630} style={{ objectFit: "cover" }} />
      </div>
    ),
    { width: 1200, height: 630, fonts },
  );
}

export async function eventCard(s: Summary & { final: NonNullable<Summary["final"]> }) {
  const { fonts, art } = await assets(s.cover);
  const f = s.final;
  const name = clip(printable(f.name), 48) || "Hangout";
  const place = clip(printable([f.venue, areaName(f.area)].filter(Boolean).join(", ")), 70);
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#C8F031", color: "#2B0F3A", fontFamily: TEXT }}>
        <img src={art} alt="" width={1080} height={640} style={{ objectFit: "cover" }} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between", padding: "0 72px 64px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignSelf: "flex-start", marginTop: -44, background: "#2B0F3A", color: "#C8F031", padding: "18px 34px", borderRadius: 26, fontFamily: DISPLAY, fontSize: 56, transform: "rotate(-2deg)" }}>Tuloy na tuloy!</div>
            <div style={{ display: "flex", marginTop: 34, fontFamily: DISPLAY, fontSize: name.length > 22 ? 84 : 112, lineHeight: 1 }}>{name}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 42, lineHeight: 1.35 }}>
            <div style={{ display: "flex" }}>{`${planDay(f)}, ${clockRange(f.start, f.end)}`}</div>
            <div style={{ display: "flex" }}>{place}</div>
            <div style={{ display: "flex" }}>{f.cost ? `About ${peso(f.cost)} each` : "Free"}{f.going.length ? `, ${f.going.length} going` : ""}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1350, fonts },
  );
}

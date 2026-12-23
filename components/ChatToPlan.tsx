"use client";
import { motion } from "motion/react";
import { Avatar } from "./ui/Avatar";
import { Bunting } from "./ui/Bunting";
import type { Avatar as A } from "@/lib/shared/schemas";

const LINES: { who: string; avatar: A; text: string }[] = [
  { who: "Migs", avatar: { id: "kalabaw", color: "lime" }, text: "San tayo Friday?" },
  { who: "Bea", avatar: { id: "mangga", color: "purple" }, text: "Kahit saan" },
  { who: "Carlo", avatar: { id: "siopao", color: "orange" }, text: "Kayo bahala" },
  { who: "Trisha", avatar: { id: "halohalo", color: "pink" }, text: "Depende kung magkano" },
];

/** The problem and the answer: a stalled group chat, then the plan that comes out of it. Plays once. */
export function ChatToPlan() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <ul className="space-y-2.5">
        {LINES.map((l, i) => (
          <motion.li key={l.who} initial={{ opacity: 0, scale: 0.9, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", duration: 0.45, bounce: 0.3, delay: 0.15 + i * 0.28 }}
            className={`flex origin-bottom-left items-end gap-2 ${i % 2 ? "ml-8" : ""}`}>
            <Avatar value={l.avatar} size={36} />
            <span className="rounded-3xl rounded-bl-md bg-paper px-4 py-2.5 text-[17px]"><span className="sr-only">{l.who}: </span>{l.text}</span>
          </motion.li>
        ))}
      </ul>
      <motion.div initial={{ opacity: 0, y: 40, rotate: 0 }} animate={{ opacity: 1, y: 0, rotate: -2 }}
        transition={{ type: "spring", duration: 0.7, bounce: 0.3, delay: 1.45 }}
        className="mt-5 overflow-hidden rounded-card bg-purple text-cream">
        <div className="bg-lime px-6 pt-4 pb-1"><Bunting total={8} filled={8} label="Everyone replied" className="w-full" /></div>
        <div className="p-6">
          <p className="font-display text-4xl leading-none">Karaoke in Makati</p>
          <p className="mt-3 text-lg font-semibold">Friday, 6 to 9 PM, about ₱750 each</p>
          <p className="mt-1 text-lg">7 to 8 of 8 can make it. Tuloy na!</p>
        </div>
      </motion.div>
    </div>
  );
}

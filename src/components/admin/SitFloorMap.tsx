"use client";

import Image from "next/image";
import { ArrowUpRight, Layers, MapPin, Plus } from "lucide-react";
import type { AdminBoothDTO } from "@/types/api";
import {
  SIT_FLOORS,
  SIT_MAP_HOTSPOTS,
  SIT_MAP_LANDMARKS,
  getUnmappedBooths,
  matchBoothsToHotspot,
  type HotspotColor,
  type SitFloorId,
  type SitMapHotspot,
} from "@/lib/sit-map";

const COLOR_STYLES: Record<
  HotspotColor,
  { base: string; selected: string; badge: string }
> = {
  amber: {
    base: "border-amber-500/90 bg-amber-50/92 text-amber-950 hover:bg-amber-100/95",
    selected: "border-amber-700 bg-amber-100 ring-4 ring-amber-400/55 shadow-lg",
    badge: "bg-amber-500 text-white",
  },
  blue: {
    base: "border-sky-500/90 bg-sky-50/92 text-sky-950 hover:bg-sky-100/95",
    selected: "border-sky-700 bg-sky-100 ring-4 ring-sky-400/55 shadow-lg",
    badge: "bg-sky-600 text-white",
  },
  rose: {
    base: "border-rose-500/90 bg-rose-50/92 text-rose-950 hover:bg-rose-100/95",
    selected: "border-rose-700 bg-rose-100 ring-4 ring-rose-400/55 shadow-lg",
    badge: "bg-rose-600 text-white",
  },
  cyan: {
    base: "border-cyan-600/90 bg-cyan-50/92 text-cyan-950 hover:bg-cyan-100/95",
    selected: "border-cyan-800 bg-cyan-100 ring-4 ring-cyan-400/55 shadow-lg",
    badge: "bg-cyan-700 text-white",
  },
  purple: {
    base: "border-violet-500/90 bg-violet-50/92 text-violet-950 hover:bg-violet-100/95",
    selected: "border-violet-700 bg-violet-100 ring-4 ring-violet-400/55 shadow-lg",
    badge: "bg-violet-600 text-white",
  },
  emerald: {
    base: "border-emerald-600/90 bg-emerald-50/92 text-emerald-950 hover:bg-emerald-100/95",
    selected: "border-emerald-800 bg-emerald-100 ring-4 ring-emerald-400/55 shadow-lg",
    badge: "bg-emerald-700 text-white",
  },
};

function getHotspotStatus(matchedBooths: AdminBoothDTO[]) {
  if (matchedBooths.length === 0) {
    return {
      state: "unprovisioned" as const,
      activeQs: 0,
      totalQs: 0,
      activeBoothCount: 0,
    };
  }
  const activeBooths = matchedBooths.filter((b) => b.isActive);
  const activeQs = matchedBooths.reduce((sum, b) => sum + b.activeQuestionCount, 0);
  const totalQs = matchedBooths.reduce((sum, b) => sum + b.questionCount, 0);

  if (activeBooths.length === 0) {
    return {
      state: "hidden" as const,
      activeQs,
      totalQs,
      activeBoothCount: 0,
    };
  }
  if (activeQs === 0) {
    return {
      state: "empty" as const,
      activeQs,
      totalQs,
      activeBoothCount: activeBooths.length,
    };
  }
  return {
    state: "active" as const,
    activeQs,
    totalQs,
    activeBoothCount: activeBooths.length,
  };
}

interface SitFloorMapProps {
  booths: AdminBoothDTO[];
  activeFloorId: SitFloorId;
  selectedHotspotId: string | null;
  selectedBoothId: string | null;
  onChangeFloor: (floorId: SitFloorId) => void;
  onSelectHotspot: (hotspot: SitMapHotspot) => void;
  onSelectUnmappedBooth: (booth: AdminBoothDTO) => void;
}

export function SitFloorMap({
  booths,
  activeFloorId,
  selectedHotspotId,
  selectedBoothId,
  onChangeFloor,
  onSelectHotspot,
  onSelectUnmappedBooth,
}: SitFloorMapProps) {
  const floor = SIT_FLOORS.find((f) => f.id === activeFloorId) ?? SIT_FLOORS[0];
  const hotspots = SIT_MAP_HOTSPOTS.filter((h) => h.floorId === floor.id);
  const landmarks = SIT_MAP_LANDMARKS.filter((l) => l.floorId === floor.id);
  const unmappedBooths = getUnmappedBooths(booths);

  const floorStats = SIT_FLOORS.map((f) => {
    const fHotspots = SIT_MAP_HOTSPOTS.filter((h) => h.floorId === f.id);
    const uniqueBooths = new Map<string, AdminBoothDTO>();
    for (const h of fHotspots) {
      for (const b of matchBoothsToHotspot(h, booths)) {
        uniqueBooths.set(b.id, b);
      }
    }
    const list = Array.from(uniqueBooths.values());
    return {
      id: f.id,
      boothCount: list.length,
      activeBoothCount: list.filter((b) => b.isActive).length,
      activeQuestionCount: list.reduce((sum, b) => sum + b.activeQuestionCount, 0),
    };
  });
  const statsByFloor = new Map(floorStats.map((s) => [s.id, s]));

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="SIT Open House floor maps"
        className="flex flex-wrap gap-2"
      >
        {SIT_FLOORS.map((f) => {
          const isCurrent = f.id === floor.id;
          const st = statsByFloor.get(f.id);
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => onChangeFloor(f.id)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-sm font-bold transition ${
                isCurrent
                  ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span>{f.shortLabel}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isCurrent
                    ? "bg-white/20 text-white"
                    : st && st.activeQuestionCount > 0
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-600"
                }`}
              >
                {st?.boothCount ?? 0} booths · {st?.activeQuestionCount ?? 0} Qs
              </span>
            </button>
          );
        })}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">{floor.label}</h2>
            <p className="text-xs text-slate-600">{floor.subtitle}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            <MapPin className="h-3 w-3" aria-hidden="true" />
            Click any booth zone to inspect &amp; edit
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-100">
          <div
            className="relative min-w-[640px] select-none @container"
            style={{ aspectRatio: `${floor.width} / ${floor.height}` }}
          >
            <Image
              src={floor.imageSrc}
              alt={floor.imageAlt}
              width={floor.width}
              height={floor.height}
              unoptimized
              priority
              className="block h-full w-full object-fill"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-slate-950/10"
            />

            {landmarks.map((lm) => {
              const style = {
                left: `${lm.left}%`,
                top: `${lm.top}%`,
                width: `${lm.width}%`,
              };
              if (lm.jumpToFloor) {
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => onChangeFloor(lm.jumpToFloor!)}
                    style={style}
                    className="absolute inline-flex min-h-10 flex-col items-center justify-center rounded-xl border-2 border-slate-800/80 bg-slate-900/90 px-2 py-1 text-center text-white shadow-md transition hover:scale-[1.02] hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold leading-tight">
                      {lm.label}
                      <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </span>
                    {lm.subLabel ? (
                      <span className="text-[10px] font-medium text-slate-200 leading-tight">
                        {lm.subLabel}
                      </span>
                    ) : null}
                  </button>
                );
              }
              return (
                <div
                  key={lm.id}
                  style={style}
                  className="pointer-events-none absolute flex flex-col items-center justify-center rounded-lg border border-slate-400/80 bg-white/90 px-1.5 py-1 text-center shadow-xs backdrop-blur-[1px]"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-800 leading-tight">
                    {lm.label}
                  </span>
                  {lm.subLabel ? (
                    <span className="text-[9px] font-medium text-slate-600 leading-tight">
                      {lm.subLabel}
                    </span>
                  ) : null}
                </div>
              );
            })}

            {hotspots.map((hotspot) => {
              const matched = matchBoothsToHotspot(hotspot, booths);
              const status = getHotspotStatus(matched);
              const isSelected = selectedHotspotId === hotspot.id;
              const tone = COLOR_STYLES[hotspot.color];

              const stateSurface =
                status.state === "unprovisioned"
                  ? "border-dashed border-slate-500/80 bg-white/82 text-slate-800 hover:bg-white/95"
                  : status.state === "hidden"
                    ? "border-slate-400 bg-slate-200/90 text-slate-700 hover:bg-slate-200"
                    : tone.base;

              const selectedSurface =
                status.state === "unprovisioned"
                  ? "border-2 border-slate-900 bg-white ring-4 ring-slate-400/50 shadow-lg"
                  : status.state === "hidden"
                    ? "border-2 border-slate-700 bg-slate-200 ring-4 ring-slate-400/50 shadow-lg"
                    : tone.selected;

              return hotspot.rects.map((rect, rectIdx) => {
                const isCompact = rect.height < 18;
                return (
                  <button
                    key={`${hotspot.id}-${rectIdx}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectHotspot(hotspot)}
                    style={{
                      left: `${rect.left}%`,
                      top: `${rect.top}%`,
                      width: `${rect.width}%`,
                      height: `${rect.height}%`,
                    }}
                    className={`group absolute flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border-2 text-center shadow-sm backdrop-blur-[2px] transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/70 ${
                      isCompact ? "px-1.5 py-1" : "px-2 py-1.5"
                    } ${isSelected ? selectedSurface : stateSurface}`}
                  >
                    <div className="flex max-w-full shrink-0 flex-wrap items-center justify-center gap-1">
                      <span
                        className={`whitespace-nowrap rounded-md px-1.5 py-0.5 font-mono text-[length:clamp(0.5625rem,1.25cqi,0.625rem)] font-bold leading-none ${
                          status.state === "unprovisioned"
                            ? "bg-slate-200 text-slate-700"
                            : status.state === "hidden"
                              ? "bg-slate-500 text-white"
                              : tone.badge
                        }`}
                      >
                        {hotspot.badge}
                      </span>
                      {status.state === "active" ? (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-600 px-1.5 py-0.5 text-[length:clamp(0.5625rem,1.25cqi,0.625rem)] font-bold leading-none text-white">
                          {status.activeQs} Q{status.activeQs === 1 ? "" : "s"}
                        </span>
                      ) : status.state === "empty" ? (
                        <span className="whitespace-nowrap rounded-full bg-amber-500 px-1.5 py-0.5 text-[length:clamp(0.5625rem,1.25cqi,0.625rem)] font-bold leading-none text-white">
                          0 Qs
                        </span>
                      ) : status.state === "hidden" ? (
                        <span className="whitespace-nowrap rounded-full bg-slate-600 px-1.5 py-0.5 text-[length:clamp(0.5625rem,1.25cqi,0.625rem)] font-bold leading-none text-white">
                          Hidden
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border border-slate-400 bg-white px-1.5 py-0.5 text-[length:clamp(0.5625rem,1.25cqi,0.625rem)] font-semibold leading-none text-slate-700">
                          <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                          Not in pool
                        </span>
                      )}
                    </div>

                    <p className="w-full shrink-0 text-balance text-[length:clamp(0.625rem,1.5cqi,0.75rem)] font-extrabold leading-[1.2] tracking-[-0.01em]">
                      {hotspot.name}
                      {rect.subLabel ? ` (${rect.subLabel})` : ""}
                    </p>
                    {!isCompact ? (
                      <p className="w-full shrink-0 text-pretty text-[length:clamp(0.5625rem,1.3cqi,0.65625rem)] font-medium leading-[1.2] opacity-85">
                        {hotspot.subtitle}
                      </p>
                    ) : null}
                  </button>
                );
              });
            })}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
            Active with questions
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />
            Active, 0 questions
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500" aria-hidden="true" />
            Hidden (not dealt)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full border border-dashed border-slate-500 bg-white"
              aria-hidden="true"
            />
            Not in pool yet (click to add)
          </span>
        </div>
      </section>

      {unmappedBooths.length > 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Layers className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Other / Custom Booths ({unmappedBooths.length})
            </h3>
            <span className="text-xs text-slate-500">Not pinned to a Block L zone</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unmappedBooths.map((booth) => {
              const isSelected = selectedHotspotId === null && selectedBoothId === booth.id;
              return (
                <button
                  key={booth.id}
                  type="button"
                  onClick={() => onSelectUnmappedBooth(booth)}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-bold transition ${
                    isSelected
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <span className="font-mono">{booth.courseCode}</span>
                  <span>{booth.title}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : booth.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {booth.isActive ? `${booth.activeQuestionCount} Qs` : "Hidden"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}

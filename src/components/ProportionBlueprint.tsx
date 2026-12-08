import React, { useMemo } from 'react';
import type { DiamondItem } from '../types';
import { computeProportionProfile } from '../utils/diamondLogic';

interface ProportionBlueprintProps {
  diamond: DiamondItem;
}

export const ProportionBlueprint: React.FC<ProportionBlueprintProps> = ({ diamond }) => {
  const profile = useMemo(
    () => computeProportionProfile(diamond.tablePct, diamond.depthPct),
    [diamond.tablePct, diamond.depthPct]
  );

  const g = profile.geometry;
  const crownMidY = Math.round((g.tableY + g.girdleTopY) / 2);
  const innerFacetLeftX = Math.round(g.cx - (g.tableRightX - g.tableLeftX) * 0.28);
  const innerFacetRightX = Math.round(g.cx + (g.tableRightX - g.tableLeftX) * 0.28);
  const rayBounceLeftX = Math.round(g.cx - (g.girdleRightX - g.girdleLeftX) * 0.24);
  const rayBounceRightX = Math.round(g.cx + (g.girdleRightX - g.girdleLeftX) * 0.24);
  const rayBounceY = Math.round(g.girdleBottomY + (g.culetY - g.girdleBottomY) * 0.52);

  return (
    <div
      data-testid="proportion-blueprint"
      className="bg-[#0E0E10] text-[#F9F8F5] border border-[#2A2A32] p-6 flex flex-col justify-between gap-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#C5A059]">
            {diamond.certLab} Optical Blueprint
          </p>
          <h3 className="font-serif text-xl font-normal text-[#F9F8F5] mt-1">
            Side-Profile Proportion Diagram
          </h3>
        </div>
        <span className="font-mono text-[11px] text-[#DFC797] tabular-nums shrink-0 pt-0.5">
          {profile.opticalLabel}
        </span>
      </div>

      {/* Architectural GIA/HRD-Style Side Profile Schematic */}
      <div className="bg-[#141418] border border-[#24242C] p-4">
        <svg
          viewBox="0 0 320 215"
          role="img"
          aria-label={`Architectural diamond proportion diagram: Table ${profile.tablePct} percent, Depth ${profile.depthPct} percent`}
          className="w-full h-auto"
        >
          {/* Subtle Architectural Grid Hairlines */}
          <line
            x1="28"
            y1={g.girdleTopY}
            x2="262"
            y2={g.girdleTopY}
            stroke="#272730"
            strokeWidth="0.75"
            strokeDasharray="2 3"
          />
          <line
            x1={g.cx}
            y1="38"
            x2={g.cx}
            y2={g.culetY + 8}
            stroke="#272730"
            strokeWidth="0.75"
            strokeDasharray="2 3"
          />

          {/* Table Dimension Callout (Top) */}
          <line x1={g.tableLeftX} y1="24" x2={g.tableRightX} y2="24" stroke="#C5A059" strokeWidth="1" />
          <line x1={g.tableLeftX} y1="20" x2={g.tableLeftX} y2={g.tableY - 4} stroke="#C5A059" strokeWidth="0.75" strokeOpacity="0.6" />
          <line x1={g.tableRightX} y1="20" x2={g.tableRightX} y2={g.tableY - 4} stroke="#C5A059" strokeWidth="0.75" strokeOpacity="0.6" />
          <text
            x={g.cx}
            y="16"
            textAnchor="middle"
            fill="#DFC797"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            TABLE {profile.tablePct}%
          </text>

          {/* Depth Dimension Callout (Right) */}
          <line x1="274" y1={g.tableY} x2="274" y2={g.culetY} stroke="#C5A059" strokeWidth="1" />
          <line x1={g.tableRightX + 8} y1={g.tableY} x2="279" y2={g.tableY} stroke="#C5A059" strokeWidth="0.75" strokeOpacity="0.55" />
          <line x1={g.cx + 8} y1={g.culetY} x2="279" y2={g.culetY} stroke="#C5A059" strokeWidth="0.75" strokeOpacity="0.55" />
          <text
            x="283"
            y={Math.round((g.tableY + g.culetY) / 2) - 4}
            fill="#DFC797"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            DEPTH
          </text>
          <text
            x="283"
            y={Math.round((g.tableY + g.culetY) / 2) + 9}
            fill="#F9F8F5"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {profile.depthPct}%
          </text>

          {/* Crown Height Label (Left) */}
          <text
            x="16"
            y={crownMidY + 3}
            fill="#9E988E"
            fontSize="8.5"
            fontFamily="JetBrains Mono, monospace"
          >
            {profile.crownPct}%
          </text>
          <text
            x="16"
            y={Math.round((g.girdleBottomY + g.culetY) / 2) + 3}
            fill="#9E988E"
            fontSize="8.5"
            fontFamily="JetBrains Mono, monospace"
          >
            {profile.pavilionPct}%
          </text>

          {/* Diamond Body Silhouette */}
          {/* Crown */}
          <polygon
            points={`${g.tableLeftX},${g.tableY} ${g.tableRightX},${g.tableY} ${g.girdleRightX},${g.girdleTopY} ${g.girdleLeftX},${g.girdleTopY}`}
            fill="#F9F8F5"
            fillOpacity="0.06"
            stroke="#F9F8F5"
            strokeWidth="1.2"
          />
          {/* Girdle Band */}
          <rect
            x={g.girdleLeftX}
            y={g.girdleTopY}
            width={g.girdleRightX - g.girdleLeftX}
            height={g.girdleBottomY - g.girdleTopY}
            fill="#C5A059"
            fillOpacity="0.18"
            stroke="#F9F8F5"
            strokeWidth="1"
          />
          {/* Pavilion */}
          <polygon
            points={`${g.girdleLeftX},${g.girdleBottomY} ${g.girdleRightX},${g.girdleBottomY} ${g.cx},${g.culetY}`}
            fill="#F9F8F5"
            fillOpacity="0.04"
            stroke="#F9F8F5"
            strokeWidth="1.2"
          />

          {/* Internal Architectural Facet Lines */}
          <line x1={g.tableLeftX} y1={g.tableY} x2={innerFacetLeftX} y2={g.girdleTopY} stroke="#F9F8F5" strokeOpacity="0.32" strokeWidth="0.8" />
          <line x1={g.tableRightX} y1={g.tableY} x2={innerFacetRightX} y2={g.girdleTopY} stroke="#F9F8F5" strokeOpacity="0.32" strokeWidth="0.8" />
          <line x1={innerFacetLeftX} y1={g.girdleBottomY} x2={g.cx} y2={g.culetY} stroke="#F9F8F5" strokeOpacity="0.28" strokeWidth="0.8" />
          <line x1={innerFacetRightX} y1={g.girdleBottomY} x2={g.cx} y2={g.culetY} stroke="#F9F8F5" strokeOpacity="0.28" strokeWidth="0.8" />

          {/* Champagne Optical Light-Return Ray Path */}
          <polyline
            points={`${innerFacetLeftX - 8},36 ${innerFacetLeftX - 8},${g.tableY} ${rayBounceLeftX},${rayBounceY} ${rayBounceRightX},${rayBounceY} ${innerFacetRightX + 8},${g.tableY} ${innerFacetRightX + 8},36`}
            fill="none"
            stroke="#C5A059"
            strokeWidth="1.2"
            strokeDasharray="3 2"
            strokeOpacity="0.85"
          />
          {/* Light Return Arrowhead */}
          <polygon
            points={`${innerFacetRightX + 8},32 ${innerFacetRightX + 5},38 ${innerFacetRightX + 11},38`}
            fill="#C5A059"
          />

          {/* Girdle & Culet Footnote */}
          <text
            x={g.cx}
            y="211"
            textAnchor="middle"
            fill="#9E988E"
            fontSize="9"
            fontFamily="JetBrains Mono, monospace"
          >
            {diamond.measurements || 'Verified Proportion Profile'} · CULET: NONE
          </text>
        </svg>
      </div>

      {/* Unboxed Tabular Finish & Proportion Readout */}
      <div className="grid grid-cols-3 gap-3 pt-1 border-t border-[#24242C] text-xs tabular-nums">
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#9E988E]">Polish</p>
          <p className="text-[#F9F8F5] font-medium mt-0.5">{diamond.polish}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#9E988E]">Symmetry</p>
          <p className="text-[#F9F8F5] font-medium mt-0.5">{diamond.symmetry}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#9E988E]">Fluorescence</p>
          <p className="text-[#F9F8F5] font-medium mt-0.5">{diamond.fluorescence}</p>
        </div>
      </div>
    </div>
  );
};

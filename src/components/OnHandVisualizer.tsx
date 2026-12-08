import React, { useState } from 'react';
import {
  BESPOKE_METALS,
  RING_SIZE_TABLE,
  computeOnHandScale,
} from '../utils/diamondLogic';

const SKIN_TONES = [
  { id: 'porcelain', label: 'Porcelain', base: '#F1D9C8', shadow: '#DFBCA6', nail: '#F7E7DC' },
  { id: 'warm-ivory', label: 'Warm Ivory', base: '#E4C1A8', shadow: '#CFA487', nail: '#F0D7C6' },
  { id: 'olive', label: 'Golden Olive', base: '#CFA17E', shadow: '#B5835F', nail: '#DFBC9F' },
  { id: 'amber', label: 'Warm Amber', base: '#A97452', shadow: '#8C593A', nail: '#C19273' },
  { id: 'espresso', label: 'Deep Espresso', base: '#744832', shadow: '#593321', nail: '#8F644E' },
] as const;

const COMPARE_CARATS = [0.5, 1.0, 1.5, 2.0, 3.0] as const;

interface OnHandVisualizerProps {
  shape: string;
  carat: number;
  measurements?: string;
  initialRingSize?: number;
  ringSize?: number;
  onRingSizeChange?: (size: number) => void;
  metalName?: string;
  onMetalChange?: (metal: string) => void;
  settingId?: string;
  compact?: boolean;
}

function renderDiamondSilhouette(
  shape: string,
  cx: number,
  cy: number,
  wPx: number,
  hPx: number,
  settingId?: string,
  metalHex = '#D8B772'
) {
  const rx = wPx / 2;
  const ry = hPx / 2;
  const normalized = shape.toLowerCase();

  // Optional bezel rim or side baguettes for Bespoke Ring Builder preview
  const isBezel = settingId === 'bezel-architectural';
  const isThreeStone = settingId === 'three-stone-tapered';
  const isHiddenHalo = settingId === 'hidden-halo-pave';

  let mainShape: React.ReactNode;
  let innerFacet: React.ReactNode;

  if (normalized === 'oval') {
    mainShape = (
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="url(#valenDiamondGrad)"
        stroke="#FFFFFF"
        strokeWidth="1"
      />
    );
    innerFacet = (
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx * 0.62}
        ry={ry * 0.62}
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="0.7"
        strokeOpacity="0.85"
      />
    );
  } else if (normalized === 'emerald' || normalized === 'radiant' || normalized === 'asscher') {
    const ch = Math.min(rx, ry) * 0.34;
    const pts = [
      `${cx - rx + ch},${cy - ry}`,
      `${cx + rx - ch},${cy - ry}`,
      `${cx + rx},${cy - ry + ch}`,
      `${cx + rx},${cy + ry - ch}`,
      `${cx + rx - ch},${cy + ry}`,
      `${cx - rx + ch},${cy + ry}`,
      `${cx - rx},${cy + ry - ch}`,
      `${cx - rx},${cy - ry + ch}`,
    ].join(' ');
    const iRx = rx * 0.6;
    const iRy = ry * 0.6;
    const iCh = ch * 0.55;
    const iPts = [
      `${cx - iRx + iCh},${cy - iRy}`,
      `${cx + iRx - iCh},${cy - iRy}`,
      `${cx + iRx},${cy - iRy + iCh}`,
      `${cx + iRx},${cy + iRy - iCh}`,
      `${cx + iRx - iCh},${cy + iRy}`,
      `${cx - iRx + iCh},${cy + iRy}`,
      `${cx - iRx},${cy + iRy - iCh}`,
      `${cx - iRx},${cy - iRy + iCh}`,
    ].join(' ');
    mainShape = (
      <polygon
        points={pts}
        fill="url(#valenDiamondGrad)"
        stroke="#FFFFFF"
        strokeWidth="1"
      />
    );
    innerFacet = (
      <polygon
        points={iPts}
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="0.7"
        strokeOpacity="0.85"
      />
    );
  } else if (normalized === 'princess') {
    mainShape = (
      <rect
        x={cx - rx}
        y={cy - ry}
        width={wPx}
        height={hPx}
        fill="url(#valenDiamondGrad)"
        stroke="#FFFFFF"
        strokeWidth="1"
      />
    );
    innerFacet = (
      <polygon
        points={`${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`}
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="0.7"
        strokeOpacity="0.85"
      />
    );
  } else if (normalized === 'cushion') {
    mainShape = (
      <rect
        x={cx - rx}
        y={cy - ry}
        width={wPx}
        height={hPx}
        rx={Math.min(rx, ry) * 0.42}
        ry={Math.min(rx, ry) * 0.42}
        fill="url(#valenDiamondGrad)"
        stroke="#FFFFFF"
        strokeWidth="1"
      />
    );
    innerFacet = (
      <rect
        x={cx - rx * 0.62}
        y={cy - ry * 0.62}
        width={wPx * 0.62}
        height={hPx * 0.62}
        rx={Math.min(rx, ry) * 0.22}
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="0.7"
        strokeOpacity="0.85"
      />
    );
  } else if (normalized === 'pear') {
    const d = `M ${cx} ${cy - ry} C ${cx + rx * 0.95} ${cy - ry * 0.1}, ${cx + rx} ${cy + ry * 0.85}, ${cx} ${cy + ry} C ${cx - rx} ${cy + ry * 0.85}, ${cx - rx * 0.95} ${cy - ry * 0.1}, ${cx} ${cy - ry} Z`;
    mainShape = <path d={d} fill="url(#valenDiamondGrad)" stroke="#FFFFFF" strokeWidth="1" />;
    innerFacet = (
      <ellipse
        cx={cx}
        cy={cy + ry * 0.18}
        rx={rx * 0.52}
        ry={ry * 0.48}
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="0.7"
        strokeOpacity="0.85"
      />
    );
  } else if (normalized === 'marquise') {
    const d = `M ${cx} ${cy - ry} Q ${cx + rx * 1.15} ${cy}, ${cx} ${cy + ry} Q ${cx - rx * 1.15} ${cy}, ${cx} ${cy - ry} Z`;
    mainShape = <path d={d} fill="url(#valenDiamondGrad)" stroke="#FFFFFF" strokeWidth="1" />;
    innerFacet = (
      <path
        d={`M ${cx} ${cy - ry * 0.65} Q ${cx + rx * 0.65} ${cy}, ${cx} ${cy + ry * 0.65} Q ${cx - rx * 0.65} ${cy}, ${cx} ${cy - ry * 0.65} Z`}
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="0.7"
        strokeOpacity="0.85"
      />
    );
  } else if (normalized === 'heart') {
    const d = `M ${cx} ${cy + ry} C ${cx - rx * 1.2} ${cy + ry * 0.2}, ${cx - rx} ${cy - ry * 0.95}, ${cx} ${cy - ry * 0.32} C ${cx + rx} ${cy - ry * 0.95}, ${cx + rx * 1.2} ${cy + ry * 0.2}, ${cx} ${cy + ry} Z`;
    mainShape = <path d={d} fill="url(#valenDiamondGrad)" stroke="#FFFFFF" strokeWidth="1" />;
    innerFacet = (
      <circle
        cx={cx}
        cy={cy}
        r={Math.min(rx, ry) * 0.45}
        fill="none"
        stroke="#CBD5E1"
        strokeWidth="0.65"
        strokeOpacity="0.8"
      />
    );
  } else {
    // Round Brilliant default
    const r = Math.min(rx, ry);
    mainShape = (
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="url(#valenDiamondGrad)"
        stroke="#FFFFFF"
        strokeWidth="1"
      />
    );
    innerFacet = (
      <g stroke="#CBD5E1" strokeWidth="0.65" strokeOpacity="0.85" fill="none">
        <polygon
          points={Array.from({ length: 8 })
            .map((_, idx) => {
              const a = (idx * Math.PI) / 4;
              return `${cx + Math.cos(a) * r * 0.58},${cy + Math.sin(a) * r * 0.58}`;
            })
            .join(' ')}
        />
        <line x1={cx - r * 0.85} y1={cy} x2={cx + r * 0.85} y2={cy} strokeOpacity="0.45" />
        <line x1={cx} y1={cy - r * 0.85} x2={cx} y2={cy + r * 0.85} strokeOpacity="0.45" />
      </g>
    );
  }

  return (
    <g filter="url(#valenStoneShadow)">
      {/* Side baguettes for Three-Stone */}
      {isThreeStone && (
        <g>
          <polygon
            points={`${cx - rx - 2},${cy - 4.5} ${cx - rx - 11},${cy - 2.6} ${cx - rx - 11},${cy + 2.6} ${cx - rx - 2},${cy + 4.5}`}
            fill="url(#valenDiamondGrad)"
            stroke={metalHex}
            strokeWidth="0.9"
          />
          <polygon
            points={`${cx + rx + 2},${cy - 4.5} ${cx + rx + 11},${cy - 2.6} ${cx + rx + 11},${cy + 2.6} ${cx + rx + 2},${cy + 4.5}`}
            fill="url(#valenDiamondGrad)"
            stroke={metalHex}
            strokeWidth="0.9"
          />
        </g>
      )}

      {/* Full Bezel Rim */}
      {isBezel && (
        <ellipse
          cx={cx}
          cy={cy}
          rx={rx + 2.6}
          ry={ry + 2.6}
          fill="none"
          stroke={metalHex}
          strokeWidth="3.2"
        />
      )}

      {/* Subtle Hidden Halo Collar Glimmer */}
      {isHiddenHalo && (
        <ellipse
          cx={cx}
          cy={cy}
          rx={rx + 1.8}
          ry={ry + 1.8}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeDasharray="2 2"
          strokeOpacity="0.85"
        />
      )}

      {/* 4 Whisper Prongs when not Bezel */}
      {!isBezel && (
        <g fill={metalHex} stroke="#0E0E10" strokeWidth="0.35" strokeOpacity="0.3">
          <circle cx={cx - rx * 0.68} cy={cy - ry * 0.68} r="1.9" />
          <circle cx={cx + rx * 0.68} cy={cy - ry * 0.68} r="1.9" />
          <circle cx={cx - rx * 0.68} cy={cy + ry * 0.68} r="1.9" />
          <circle cx={cx + rx * 0.68} cy={cy + ry * 0.68} r="1.9" />
        </g>
      )}

      {mainShape}
      {innerFacet}

      {/* Crisp Specular Highlight */}
      <circle cx={cx - rx * 0.25} cy={cy - ry * 0.25} r={Math.max(1.4, rx * 0.14)} fill="#FFFFFF" fillOpacity="0.9" />
    </g>
  );
}

export const OnHandVisualizer: React.FC<OnHandVisualizerProps> = ({
  shape,
  carat,
  measurements,
  initialRingSize = 6,
  ringSize: controlledRingSize,
  onRingSizeChange,
  metalName: controlledMetal,
  onMetalChange,
  settingId,
  compact = false,
}) => {
  const [internalRingSize, setInternalRingSize] = useState(initialRingSize);
  const [skinToneIdx, setSkinToneIdx] = useState(1);
  const [internalMetal, setInternalMetal] = useState<string>('Platinum 950');
  const [previewCarat, setPreviewCarat] = useState<number | null>(null);

  const usRingSize = controlledRingSize ?? internalRingSize;
  const setRingSize = (size: number) => {
    if (onRingSizeChange) onRingSizeChange(size);
    else setInternalRingSize(size);
  };

  const activeMetalName = controlledMetal ?? internalMetal;
  const setActiveMetal = (m: string) => {
    if (onMetalChange) onMetalChange(m);
    else setInternalMetal(m);
  };

  const metalObj = BESPOKE_METALS.find((m) => m.name === activeMetalName) ?? BESPOKE_METALS[3];
  const skin = SKIN_TONES[skinToneIdx] ?? SKIN_TONES[1];
  const effectiveCarat = previewCarat ?? carat;

  const scale = computeOnHandScale({
    shape,
    carat: effectiveCarat,
    measurements: previewCarat === null ? measurements : undefined,
    usRingSize,
    useExactMeasurements: previewCarat === null,
  });

  // Scale constant: 1 mm = 4.6 SVG units (centered in 320 x 260 viewport)
  const pxPerMm = 4.6;
  const fingerWidthPx = scale.fingerWidthMm * pxPerMm;
  const stoneWidthPx = scale.widthMm * pxPerMm;
  const stoneLengthPx = scale.lengthMm * pxPerMm;
  const cx = 160;
  const ringY = 174;
  const bandHeightPx = (settingId === 'bezel-architectural' ? 2.2 : 1.9) * pxPerMm;

  return (
    <div
      data-testid="on-hand-visualizer"
      className="w-full h-full flex flex-col justify-between bg-[#F4F1EA] text-[#141416] select-none"
    >
      {/* Top Scale Telemetry Strip */}
      <div className="px-4 py-3 border-b border-[#E4DFD5] bg-white/80 flex items-center justify-between gap-3 text-xs tabular-nums">
        <div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#A6823F] block">
            True-to-Scale Hand Preview
          </span>
          <span className="font-medium text-[#0E0E10]">
            {effectiveCarat.toFixed(2)} ct {shape} · {scale.lengthMm.toFixed(2)} × {scale.widthMm.toFixed(2)} mm
          </span>
        </div>
        <div className="text-right">
          <span className="text-[11px] uppercase tracking-[0.12em] text-[#5C5852] block">
            Finger Coverage
          </span>
          <span className="font-mono font-medium text-[#0E0E10]">
            {scale.widthCoveragePct}% · US {usRingSize} (EU {scale.euRingSize})
          </span>
        </div>
      </div>

      {/* Anatomical SVG Hand & Scaled Diamond */}
      <div className="flex-1 flex items-center justify-center px-4 py-3 min-h-[210px]">
        <svg
          viewBox="0 0 320 260"
          className="w-full max-w-[330px] h-auto"
          role="img"
          aria-label={`True-to-scale preview of ${effectiveCarat.toFixed(2)} carat ${shape} diamond on a US ring size ${usRingSize} finger, covering ${scale.widthCoveragePct}% of finger width`}
        >
          <defs>
            <linearGradient id="valenSkinGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={skin.shadow} />
              <stop offset="28%" stopColor={skin.base} />
              <stop offset="68%" stopColor={skin.base} />
              <stop offset="100%" stopColor={skin.shadow} />
            </linearGradient>
            <linearGradient id="valenMetalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6D6A65" />
              <stop offset="25%" stopColor={metalObj.swatchHex} />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.92" />
              <stop offset="75%" stopColor={metalObj.swatchHex} />
              <stop offset="100%" stopColor="#6D6A65" />
            </linearGradient>
            <linearGradient id="valenDiamondGrad" x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="35%" stopColor="#F1F5F9" />
              <stop offset="65%" stopColor="#DCE4EE" />
              <stop offset="100%" stopColor="#FFFFFF" />
            </linearGradient>
            <filter id="valenStoneShadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0E0E10" floodOpacity="0.28" />
            </filter>
          </defs>

          {/* Subtle architectural backdrop rule */}
          <line x1="20" y1={ringY} x2="300" y2={ringY} stroke="#DFD9CE" strokeWidth="1" strokeDasharray="3 3" />

          {/* Adjacent Subtle Neighboring Fingers (soft depth cues) */}
          <path
            d={`M ${cx - fingerWidthPx * 1.48} 260 L ${cx - fingerWidthPx * 1.4} 78 Q ${cx - fingerWidthPx * 1.02} 52, ${cx - fingerWidthPx * 0.62} 78 L ${cx - fingerWidthPx * 0.56} 260 Z`}
            fill={skin.shadow}
            fillOpacity="0.38"
          />
          <path
            d={`M ${cx + fingerWidthPx * 0.56} 260 L ${cx + fingerWidthPx * 0.62} 92 Q ${cx + fingerWidthPx * 0.98} 68, ${cx + fingerWidthPx * 1.32} 92 L ${cx + fingerWidthPx * 1.42} 260 Z`}
            fill={skin.shadow}
            fillOpacity="0.34"
          />

          {/* Primary Ring Finger — Exact Proportional Width to Ring Size */}
          <path
            d={`M ${cx - fingerWidthPx / 2 - 4} 260
                L ${cx - fingerWidthPx / 2} 84
                C ${cx - fingerWidthPx / 2} 34, ${cx + fingerWidthPx / 2} 34, ${cx + fingerWidthPx / 2} 84
                L ${cx + fingerWidthPx / 2 + 4} 260 Z`}
            fill="url(#valenSkinGrad)"
          />

          {/* Natural Almond Fingernail */}
          <path
            d={`M ${cx - fingerWidthPx * 0.31} 76
                C ${cx - fingerWidthPx * 0.31} 46, ${cx + fingerWidthPx * 0.31} 46, ${cx + fingerWidthPx * 0.31} 76
                C ${cx + fingerWidthPx * 0.22} 84, ${cx - fingerWidthPx * 0.22} 84, ${cx - fingerWidthPx * 0.31} 76 Z`}
            fill={skin.nail}
            fillOpacity="0.88"
            stroke={skin.shadow}
            strokeWidth="0.6"
            strokeOpacity="0.35"
          />

          {/* Subtle Knuckle Crease */}
          <path
            d={`M ${cx - fingerWidthPx * 0.28} 128 Q ${cx} 131, ${cx + fingerWidthPx * 0.28} 128`}
            fill="none"
            stroke={skin.shadow}
            strokeWidth="1"
            strokeOpacity="0.45"
          />

          {/* Solitaire Band Wrap */}
          <rect
            x={cx - fingerWidthPx / 2 - 1}
            y={ringY - bandHeightPx / 2}
            width={fingerWidthPx + 2}
            height={bandHeightPx}
            rx={2.5}
            fill="url(#valenMetalGrad)"
            stroke="#0E0E10"
            strokeOpacity="0.14"
            strokeWidth="0.6"
          />

          {/* Pavé micro-accent dots along band for Hidden Halo */}
          {settingId === 'hidden-halo-pave' && (
            <g fill="#FFFFFF" fillOpacity="0.9">
              {[-0.36, -0.26, 0.26, 0.36].map((offset) => (
                <circle
                  key={offset}
                  cx={cx + fingerWidthPx * offset}
                  cy={ringY}
                  r="1.3"
                />
              ))}
            </g>
          )}

          {/* Scaled Faceted Diamond Centerpiece */}
          {renderDiamondSilhouette(
            shape,
            cx,
            ringY,
            stoneWidthPx,
            stoneLengthPx,
            settingId,
            metalObj.swatchHex
          )}

          {/* Millimeter Dimension Callout Line */}
          <g className="text-[9px] fill-[#5C5852]" fontFamily="JetBrains Mono, monospace">
            <line
              x1={cx - stoneWidthPx / 2}
              y1={ringY + stoneLengthPx / 2 + 12}
              x2={cx + stoneWidthPx / 2}
              y2={ringY + stoneLengthPx / 2 + 12}
              stroke="#A6823F"
              strokeWidth="1"
            />
            <text
              x={cx}
              y={ringY + stoneLengthPx / 2 + 24}
              textAnchor="middle"
              fontSize="9.5"
              fill="#3A3733"
            >
              {scale.widthMm.toFixed(1)} mm width
            </text>
          </g>
        </svg>
      </div>

      {/* Interactive Controls */}
      <div className="px-4 py-3.5 border-t border-[#E4DFD5] bg-white space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          {/* Ring Size Slider */}
          <div>
            <div className="flex justify-between text-[11px] uppercase tracking-[0.1em] text-[#5C5852] mb-1">
              <label htmlFor="on-hand-ring-size">Ring Size</label>
              <span className="font-mono text-[#0E0E10]">
                US {usRingSize} / EU {scale.euRingSize}
              </span>
            </div>
            <input
              id="on-hand-ring-size"
              type="range"
              min={4}
              max={10}
              step={0.5}
              value={usRingSize}
              onChange={(e) => setRingSize(Number(e.target.value))}
              aria-label="Select US ring size for hand scale preview"
              className="w-full accent-[#C5A059]"
            />
            <div className="flex justify-between text-[10px] text-[#7D776E] font-mono">
              <span>4</span>
              <span>6</span>
              <span>8</span>
              <span>10</span>
            </div>
          </div>

          {/* Skin Tone & Band Metal */}
          <div className="flex items-center justify-between sm:justify-end gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.1em] text-[#5C5852] mb-1.5">
                Skin Tone
              </p>
              <div className="flex items-center gap-1.5">
                {SKIN_TONES.map((tone, i) => (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => setSkinToneIdx(i)}
                    aria-label={`Select ${tone.label} skin tone`}
                    aria-pressed={skinToneIdx === i}
                    style={{ backgroundColor: tone.base }}
                    className={`w-5 h-5 rounded-full border transition-transform ${
                      skinToneIdx === i
                        ? 'border-[#0E0E10] ring-2 ring-[#C5A059] scale-110'
                        : 'border-[#CFC8BC]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {!compact && (
              <div>
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#5C5852] mb-1.5">
                  Band
                </p>
                <div className="flex items-center gap-1.5">
                  {BESPOKE_METALS.map((m) => (
                    <button
                      key={m.name}
                      type="button"
                      onClick={() => setActiveMetal(m.name)}
                      aria-label={`Preview ${m.name} band`}
                      aria-pressed={activeMetalName === m.name}
                      style={{ backgroundColor: m.swatchHex }}
                      className={`w-5 h-5 rounded-full border transition-transform ${
                        activeMetalName === m.name
                          ? 'border-[#0E0E10] ring-2 ring-[#C5A059] scale-110'
                          : 'border-[#CFC8BC]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Carat Comparison Row (full PDP mode) */}
        {!compact && (
          <div className="pt-2 border-t border-[#EFECE6] flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] uppercase tracking-[0.1em] text-[#5C5852] mr-1">
              Scale Ref:
            </span>
            <button
              type="button"
              onClick={() => setPreviewCarat(null)}
              aria-pressed={previewCarat === null}
              className={`px-2 py-1 text-[11px] border tabular-nums transition-colors ${
                previewCarat === null
                  ? 'bg-[#0E0E10] text-[#F9F8F5] border-[#0E0E10]'
                  : 'bg-[#F9F8F5] text-[#141416] border-[#E4DFD5] hover:border-[#C5A059]'
              }`}
            >
              This Stone ({carat.toFixed(2)} ct)
            </button>
            {COMPARE_CARATS.map((ct) => (
              <button
                key={ct}
                type="button"
                onClick={() => setPreviewCarat(ct)}
                aria-pressed={previewCarat === ct}
                className={`px-2 py-1 text-[11px] border tabular-nums transition-colors ${
                  previewCarat === ct
                    ? 'bg-[#0E0E10] text-[#F9F8F5] border-[#0E0E10]'
                    : 'bg-white text-[#5C5852] border-[#E4DFD5] hover:border-[#C5A059]'
                }`}
              >
                {ct.toFixed(2)} ct
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Re-export RING_SIZE_TABLE usage check for clarity
export { RING_SIZE_TABLE };

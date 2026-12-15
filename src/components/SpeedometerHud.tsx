import React from 'react';

interface SpeedometerHudProps {
  speedKmh: number;
  rpmRatio: number;
  gear: string;
  nitro: number;
  nitroActive: boolean;
  fuel: number;
  isRefueling?: boolean;
  compact?: boolean;
}

export const SpeedometerHud: React.FC<SpeedometerHudProps> = ({
  speedKmh,
  rpmRatio,
  gear,
  nitro,
  nitroActive,
  fuel,
  isRefueling = false,
  compact = false,
}) => {
  const clampedRpm = Math.min(1, Math.max(0, rpmRatio));
  const clampedFuel = Math.min(100, Math.max(0, Math.round(fuel)));
  const fuelLow = clampedFuel < 20;

  if (compact) {
    const barColor = nitroActive
      ? 'bg-cyan-400'
      : clampedRpm > 0.82
        ? 'bg-red-500'
        : 'bg-amber-400';

    return (
      <div
        className="rounded-xl border border-white/15 px-3 py-2 shadow-2xl w-[206px]"
        style={{ backgroundColor: 'rgba(10, 14, 24, 0.9)' }}
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-display text-2xl font-bold leading-none tabular-nums ${
                nitroActive ? 'text-cyan-300' : 'text-white'
              }`}
            >
              {speedKmh}
            </span>
            <span className="text-[10px] font-semibold tracking-wider text-slate-400">
              KM/H
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded bg-slate-900/90 px-2 py-0.5 border border-white/10">
            <span className="text-[9px] font-semibold text-slate-400">G</span>
            <span className="font-display text-base font-bold text-amber-400 tabular-nums leading-none">
              {gear}
            </span>
          </div>
        </div>

        <div className="mt-1.5 space-y-1">
          <div className="w-full h-1.5 rounded-sm bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-75 ${barColor}`}
              style={{ width: `${Math.round(clampedRpm * 100)}%` }}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-semibold text-cyan-300 w-7">N2O</span>
            <div className="flex-1 h-1.5 rounded-sm bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-[width] duration-75 ${
                  nitroActive ? 'bg-cyan-300' : 'bg-cyan-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, nitro))}%` }}
              />
            </div>
            <span className="font-mono-num text-[10px] text-cyan-400 w-7 text-right">
              {nitro}%
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`text-[9px] font-semibold w-7 ${
                isRefueling
                  ? 'text-emerald-400'
                  : fuelLow
                    ? 'text-red-400'
                    : 'text-amber-300'
              }`}
            >
              FUEL
            </span>
            <div className="flex-1 h-1.5 rounded-sm bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-[width] duration-150 ${
                  isRefueling
                    ? 'bg-emerald-400'
                    : fuelLow
                      ? 'bg-red-500'
                      : 'bg-amber-400'
                }`}
                style={{ width: `${clampedFuel}%` }}
              />
            </div>
            <span
              className={`font-mono-num text-[10px] w-7 text-right ${
                isRefueling
                  ? 'text-emerald-300'
                  : fuelLow
                    ? 'text-red-400'
                    : 'text-slate-300'
              }`}
            >
              {clampedFuel}%
            </span>
          </div>
        </div>
      </div>
    );
  }

  // SVG Arc math for 220-degree tachometer sweep
  const radius = 58;
  const cx = 74;
  const cy = 74;
  const startAngle = 140; // degrees
  const sweepTotal = 260;

  const polar = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeArc = (startDeg: number, endDeg: number, r: number) => {
    const start = polar(startDeg, r);
    const end = polar(endDeg, r);
    const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  };

  const activeEndDeg = startAngle + sweepTotal * Math.max(0.02, clampedRpm);
  const redlineStartDeg = startAngle + sweepTotal * 0.8;

  const activeStrokeColor = nitroActive
    ? '#22D3EE'
    : clampedRpm > 0.82
      ? '#EF4444'
      : '#F59E0B';

  return (
    <div
      className="rounded-xl border border-white/15 px-4 py-3 shadow-2xl w-[278px]"
      style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
    >
      <div className="flex items-center justify-between gap-3">
        {/* Left: SVG Tachometer & Speed Readout */}
        <div className="relative w-[144px] h-[132px] shrink-0">
          <svg
            viewBox="0 0 148 138"
            className="w-full h-full overflow-visible"
            aria-label="Speedometer and Tachometer"
          >
            <path
              d={describeArc(startAngle, startAngle + sweepTotal, radius)}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d={describeArc(redlineStartDeg, startAngle + sweepTotal, radius)}
              fill="none"
              stroke="rgba(239, 68, 68, 0.35)"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d={describeArc(startAngle, activeEndDeg, radius)}
              fill="none"
              stroke={activeStrokeColor}
              strokeWidth="9"
              strokeLinecap="round"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
            <span
              className={`font-display text-4xl font-bold leading-none tabular-nums tracking-tight ${
                nitroActive ? 'text-cyan-300' : 'text-white'
              }`}
            >
              {speedKmh}
            </span>
            <span className="text-[11px] font-semibold tracking-widest text-slate-400 mt-1">
              KM/H
            </span>
          </div>
        </div>

        {/* Right: Gear Indicator, Nitro & Fuel Gauge */}
        <div className="flex-1 flex flex-col justify-between h-[126px] py-0.5">
          <div className="flex items-baseline justify-between border-b border-white/10 pb-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-slate-400">
              GEAR
            </span>
            <span className="font-display text-2xl font-bold text-amber-400 tabular-nums leading-none">
              {gear}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className={nitroActive ? 'text-cyan-300' : 'text-slate-300'}>
                NITRO
              </span>
              <span className="font-mono-num text-cyan-400">{nitro}%</span>
            </div>
            <div className="w-full h-2 rounded-sm bg-slate-800 overflow-hidden border border-white/10">
              <div
                className={`h-full transition-[width] duration-75 ${
                  nitroActive ? 'bg-cyan-300' : 'bg-cyan-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, nitro))}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span
                className={
                  isRefueling
                    ? 'text-emerald-400'
                    : fuelLow
                      ? 'text-red-400'
                      : 'text-slate-300'
                }
              >
                {isRefueling ? 'REFUELING' : 'FUEL'}
              </span>
              <span
                className={`font-mono-num ${
                  isRefueling
                    ? 'text-emerald-300'
                    : fuelLow
                      ? 'text-red-400'
                      : 'text-amber-400'
                }`}
              >
                {clampedFuel}%
              </span>
            </div>
            <div className="w-full h-2 rounded-sm bg-slate-800 overflow-hidden border border-white/10">
              <div
                className={`h-full transition-[width] duration-150 ${
                  isRefueling
                    ? 'bg-emerald-400'
                    : fuelLow
                      ? 'bg-red-500'
                      : 'bg-amber-400'
                }`}
                style={{ width: `${clampedFuel}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

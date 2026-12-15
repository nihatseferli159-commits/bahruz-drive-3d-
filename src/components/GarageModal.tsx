import React from 'react';
import { ArrowLeft, Check, Gauge, MoveHorizontal, Play } from 'lucide-react';
import {
  CAR_CATALOG,
  CAR_PAINTS,
  CarModelId,
  CarPaintId,
  CarSpec,
} from '../game/types';

interface GarageModalProps {
  selectedCarId: CarModelId;
  selectedPaintId: CarPaintId;
  bestTopSpeedKmh: number;
  totalDistanceKm: number;
  parkingDone: number;
  parkingTotal: number;
  compact: boolean;
  onSelectCar: (id: CarModelId) => void;
  onSelectPaint: (id: CarPaintId) => void;
  onDrive: () => void;
  onBack: () => void;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  selectedCarId,
  selectedPaintId,
  bestTopSpeedKmh,
  totalDistanceKm,
  parkingDone,
  parkingTotal,
  compact,
  onSelectCar,
  onSelectPaint,
  onDrive,
  onBack,
}) => {
  const activeCar: CarSpec =
    CAR_CATALOG.find((c) => c.id === selectedCarId) ?? CAR_CATALOG[0];

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 md:p-6">
      {/* Top Showroom Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(10, 15, 26, 0.9)' }}
          >
            <ArrowLeft className="w-4 h-4 text-amber-400" />
            <span>Back</span>
          </button>

          <div
            className="rounded-lg border border-white/15 px-3.5 py-2"
            style={{ backgroundColor: 'rgba(10, 15, 26, 0.9)' }}
          >
            <div className="font-display text-sm md:text-base font-bold text-white tracking-wide">
              BAHRUZ 3D SHOWROOM
            </div>
            {!compact && (
              <div className="text-[11px] text-slate-400">
                Career {totalDistanceKm.toFixed(1)} km · Best {bestTopSpeedKmh} km/h · Parking {parkingDone}/{parkingTotal}
              </div>
            )}
          </div>
        </div>

        <div
          className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-[11px] text-slate-300"
          style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
        >
          <MoveHorizontal className="w-3.5 h-3.5 text-cyan-400" />
          <span>Drag turntable to inspect 360°</span>
        </div>
      </div>

      {/* Middle Left Specs Card (leaves center 3D car totally clear!) */}
      <div className="flex items-end justify-between gap-3 my-auto">
        <div
          className={`pointer-events-auto rounded-xl border border-white/15 shadow-2xl ${
            compact ? 'w-[240px] p-3 space-y-2' : 'w-[300px] p-4 space-y-3'
          }`}
          style={{ backgroundColor: 'rgba(10, 15, 26, 0.9)' }}
        >
          <div className="border-b border-white/10 pb-2">
            <div className="text-[10px] font-semibold tracking-widest text-amber-400 uppercase">
              {activeCar.brand} · {activeCar.drivetrain}
            </div>
            <div className="font-display text-lg md:text-xl font-bold text-white leading-tight">
              {activeCar.model}
            </div>
            <div className="text-[11px] text-slate-400">
              {activeCar.trim} · {activeCar.engineLabel}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg bg-slate-900/90 border border-white/10 px-1.5 py-1.5">
              <div className="text-[9px] text-slate-400 uppercase">Power</div>
              <div className="font-mono-num text-xs md:text-sm font-bold text-white">
                {activeCar.horsepower} hp
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/90 border border-white/10 px-1.5 py-1.5">
              <div className="text-[9px] text-slate-400 uppercase">0–100</div>
              <div className="font-mono-num text-xs md:text-sm font-bold text-amber-400">
                {activeCar.zeroToHundredSec.toFixed(1)}s
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/90 border border-white/10 px-1.5 py-1.5">
              <div className="text-[9px] text-slate-400 uppercase">Nitro Top</div>
              <div className="font-mono-num text-xs md:text-sm font-bold text-cyan-400">
                {activeCar.nitroTopSpeedKmh}
              </div>
            </div>
          </div>

          {!compact && (
            <div className="space-y-1.5 text-[11px]">
              <div>
                <div className="flex justify-between text-slate-300 mb-0.5">
                  <span>Top Speed</span>
                  <span className="font-mono-num">{activeCar.topSpeedKmh} km/h</span>
                </div>
                <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${Math.min(100, (activeCar.nitroTopSpeedKmh / 350) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-0.5">
                  <span>Handling &amp; Grip</span>
                  <span className="font-mono-num">{Math.round(activeCar.handling * 85)}%</span>
                </div>
                <div className="h-1.5 rounded bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400"
                    style={{ width: `${Math.min(100, activeCar.handling * 85)}%` }}
                  />
                </div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 pt-0.5">
                <span>Curb Weight: {activeCar.weightKg} kg</span>
                <span>Fuel Eco: {Math.round(activeCar.fuelEfficiency * 100)}%</span>
              </div>
            </div>
          )}

          {/* Paint Swatches */}
          <div className="pt-0.5">
            <div className="text-[10px] font-semibold text-slate-300 mb-1.5">
              Metallic Paint: {CAR_PAINTS.find((p) => p.id === selectedPaintId)?.label}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {CAR_PAINTS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPaint(p.id)}
                  title={p.label}
                  aria-label={p.label}
                  className={`${
                    compact ? 'w-5 h-5' : 'w-6 h-6'
                  } rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                    selectedPaintId === p.id
                      ? 'border-white scale-110'
                      : 'border-white/30 hover:scale-105'
                  }`}
                  style={{ backgroundColor: p.swatch }}
                >
                  {selectedPaintId === p.id && (
                    <Check
                      className={`w-3 h-3 ${
                        p.id === 'pearl' ? 'text-slate-900' : 'text-white'
                      }`}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Primary Drive Button */}
        <div className="pointer-events-auto">
          <button
            type="button"
            onClick={onDrive}
            className={`flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold tracking-wide shadow-2xl transition-colors cursor-pointer whitespace-nowrap ${
              compact ? 'px-4 py-2.5 text-sm' : 'px-6 py-3.5 text-base'
            }`}
          >
            <Play className="w-4 h-4 fill-current" />
            <span>DRIVE THIS CAR</span>
          </button>
        </div>
      </div>

      {/* Bottom 6-Vehicle Selector Rail */}
      <div className="pointer-events-auto flex items-center gap-2 overflow-x-auto pb-0.5">
        {CAR_CATALOG.map((car) => {
          const active = car.id === selectedCarId;
          return (
            <button
              key={car.id}
              type="button"
              onClick={() => onSelectCar(car.id)}
              className={`shrink-0 rounded-xl border text-left transition-colors cursor-pointer ${
                compact ? 'px-3 py-1.5 min-w-[146px]' : 'px-3.5 py-2.5 min-w-[178px]'
              } ${
                active
                  ? 'border-amber-400 text-white'
                  : 'border-white/15 text-slate-300 hover:border-white/35'
              }`}
              style={{
                backgroundColor: active
                  ? 'rgba(30, 41, 59, 0.94)'
                  : 'rgba(10, 15, 26, 0.88)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  {car.brand}
                </span>
                <span className="flex items-center gap-0.5 text-[10px] font-mono-num text-cyan-300">
                  <Gauge className="w-3 h-3" />
                  {car.horsepower}
                </span>
              </div>
              <div className="font-display text-xs md:text-sm font-bold truncate mt-0.5">
                {car.model}
              </div>
              {!compact && (
                <div className="text-[10px] text-slate-400 truncate">
                  {car.trim} · {car.drivetrain}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

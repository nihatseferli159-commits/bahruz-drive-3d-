import React, { useEffect, useRef, useState } from 'react';
import { GpsDestination, WorldMapData } from '../game/types';

interface MinimapProps {
  mapData: WorldMapData | null;
  carX: number;
  carZ: number;
  carHeading: number;
  npcX: number;
  npcZ: number;
  maleGroups?: { x: number; z: number }[];
  policeStation?: { x: number; z: number };
  trafficDots?: { x: number; z: number }[];
  pursuitCars?: { x: number; z: number; heading: number }[];
  gpsTarget?: GpsDestination | null;
  gpsDistanceM?: number;
  districtName?: string;
  compact?: boolean;
}

export const Minimap: React.FC<MinimapProps> = ({
  mapData,
  carX,
  carZ,
  carHeading,
  npcX,
  npcZ,
  maleGroups = [],
  policeStation,
  trafficDots = [],
  pursuitCars = [],
  gpsTarget = null,
  gpsDistanceM = 0,
  districtName = 'Baku Central Plaza',
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [radarMode, setRadarMode] = useState<'follow' | 'city'>('follow');
  const size = compact ? 104 : 158;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mapData) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size / 2;
    const zoomSpan = radarMode === 'follow' ? 360 : mapData.worldHalfSize * 1.9;
    const scale = size / zoomSpan;
    const originX = radarMode === 'follow' ? carX : 0;
    const originZ = radarMode === 'follow' ? carZ : 0;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(10, 15, 26, 0.92)';
    ctx.fillRect(0, 0, size, size);

    const toMapX = (wx: number) => half + (wx - originX) * scale;
    const toMapY = (wz: number) => half + (wz - originZ) * scale;

    // Caspian Canal river strip
    const canalY = toMapY(mapData.canalZ);
    const canalH = Math.max(4, 34 * scale);
    ctx.fillStyle = 'rgba(14, 116, 144, 0.65)';
    ctx.fillRect(0, canalY - canalH / 2, size, canalH);

    // Roads
    ctx.fillStyle = '#334155';
    for (const r of mapData.roads) {
      const mx = toMapX(r.x);
      const my = toMapY(r.z);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(-(r.rotY ?? 0));
      const rw = r.width * scale;
      const rl = r.length * scale;
      ctx.fillRect(-rw / 2, -rl / 2, rw, rl);
      ctx.restore();
    }

    // Roundabouts
    ctx.fillStyle = '#475569';
    for (const rb of mapData.roundabouts) {
      ctx.beginPath();
      ctx.arc(toMapX(rb.x), toMapY(rb.z), Math.max(3, rb.radius * scale), 0, Math.PI * 2);
      ctx.fill();
    }

    // Buildings
    ctx.fillStyle = '#64748b';
    for (const b of mapData.buildings) {
      const bx = toMapX(b.x);
      const by = toMapY(b.z);
      if (bx < -20 || bx > size + 20 || by < -20 || by > size + 20) continue;
      const bw = Math.max(1.5, b.w * scale);
      const bd = Math.max(1.5, b.d * scale);
      ctx.fillRect(bx - bw / 2, by - bd / 2, bw, bd);
    }

    // GPS route line
    if (gpsTarget) {
      const gx = toMapX(gpsTarget.x);
      const gy = toMapY(gpsTarget.z);
      const px = toMapX(carX);
      const py = toMapY(carZ);
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = compact ? 1.5 : 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#22d3ee';
      ctx.fillStyle = '#083344';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(gx, gy, compact ? 4 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Gas stations ("F")
    for (const gs of mapData.gasStations) {
      const sx = toMapX(gs.x);
      const sy = toMapY(gs.z);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(sx, sy, compact ? 3.2 : 4.2, 0, Math.PI * 2);
      ctx.fill();
      if (!compact) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 6px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('F', sx, sy + 0.4);
      }
    }

    // Parking zones ("P")
    for (const pz of mapData.parkingZones) {
      const px = toMapX(pz.x);
      const py = toMapY(pz.z);
      ctx.fillStyle = pz.completed ? '#10b981' : '#eab308';
      ctx.beginPath();
      ctx.arc(px, py, compact ? 3 : 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Speed cameras
    ctx.fillStyle = '#ef4444';
    for (const sc of mapData.speedCameras) {
      ctx.fillRect(toMapX(sc.x) - 1.5, toMapY(sc.z) - 1.5, 3, 3);
    }

    // Police Station marker
    if (policeStation) {
      const psx = toMapX(policeStation.x);
      const psy = toMapY(policeStation.z);
      ctx.fillStyle = '#2563eb';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(psx, psy, compact ? 4 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = compact ? '700 6.5px sans-serif' : '700 7.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P', psx, psy + 0.4);
    }

    // Female NPC + Male NPC groups
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(toMapX(npcX), toMapY(npcZ), compact ? 2.4 : 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#34d399';
    for (const mg of maleGroups) {
      ctx.beginPath();
      ctx.arc(toMapX(mg.x), toMapY(mg.z), compact ? 2.2 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // AI traffic dots
    ctx.fillStyle = '#94a3b8';
    for (const td of trafficDots) {
      ctx.fillRect(toMapX(td.x) - 1.2, toMapY(td.z) - 1.2, 2.4, 2.4);
    }

    // Active police pursuit cruisers
    for (const pc of pursuitCars) {
      const pcx = toMapX(pc.x);
      const pcy = toMapY(pc.z);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(pcx - 1.5, pcy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(pcx + 1.5, pcy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player directional arrow
    const px = toMapX(carX);
    const py = toMapY(carZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-carHeading);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    const arrowScale = compact ? 0.78 : 0.95;
    ctx.moveTo(0, -6.5 * arrowScale);
    ctx.lineTo(4.8 * arrowScale, 5.2 * arrowScale);
    ctx.lineTo(0, 2.5 * arrowScale);
    ctx.lineTo(-4.8 * arrowScale, 5.2 * arrowScale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [
    mapData,
    carX,
    carZ,
    carHeading,
    npcX,
    npcZ,
    maleGroups,
    policeStation,
    trafficDots,
    pursuitCars,
    gpsTarget,
    radarMode,
    compact,
    size,
  ]);

  return (
    <div
      className="pointer-events-auto rounded-lg border border-white/15 overflow-hidden shadow-lg"
      style={{ backgroundColor: 'rgba(10, 15, 26, 0.9)' }}
    >
      <div className="px-2 py-1 border-b border-white/10 flex items-center justify-between gap-1.5 text-[10px] font-medium text-slate-300">
        <span className="truncate max-w-[96px] uppercase tracking-wider">
          {gpsTarget ? `${Math.round(gpsDistanceM)}m` : districtName}
        </span>
        <button
          type="button"
          onClick={() => setRadarMode((m) => (m === 'follow' ? 'city' : 'follow'))}
          className="text-[9px] font-bold text-cyan-300 hover:text-cyan-200 uppercase cursor-pointer"
          title="Toggle radar zoom"
        >
          {radarMode === 'follow' ? 'Radar' : 'City'}
        </button>
      </div>
      <canvas ref={canvasRef} width={size} height={size} className="block" />
    </div>
  );
};

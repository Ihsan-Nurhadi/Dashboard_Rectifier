'use client';

import { useState } from 'react';
import {
  Zap,
  Power,
  BatteryCharging,
  Radio,
  Thermometer,
  Droplets,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Sliders,
} from 'lucide-react';
import { DashboardData } from '@/types';

interface ScadaSiteDiagramProps {
  data: DashboardData;
  isNight: boolean;
}

type SimPreset = 'live' | 'pln_only' | 'genset_only' | 'battery_discharge' | 'all_off';

function ScadaRow({
  label,
  value,
  unit,
  active = true,
  highlight = false,
  isNight,
}: {
  label: string;
  value: string | number;
  unit?: string;
  active?: boolean;
  highlight?: boolean;
  isNight: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between px-2.5 py-1 rounded-lg text-[11px] ${
        isNight ? 'liquid-glass-night-inset' : 'liquid-glass-day-inset'
      }`}
    >
      <span className={isNight ? 'text-zinc-400 font-medium' : 'text-zinc-500 font-medium'}>
        {label}
      </span>
      <span
        className={`font-mono font-semibold ${
          !active
            ? isNight
              ? 'text-zinc-600'
              : 'text-zinc-400'
            : highlight
            ? isNight
              ? 'text-emerald-400'
              : 'text-emerald-700'
            : isNight
            ? 'text-zinc-100'
            : 'text-zinc-900'
        }`}
      >
        {value}
        {unit ? (
          <span
            className={`text-[10px] ml-1 font-normal ${
              isNight ? 'text-zinc-400' : 'text-zinc-500'
            }`}
          >
            {unit}
          </span>
        ) : null}
      </span>
    </div>
  );
}

function PhaseGrid({
  phases,
  active,
  isNight,
}: {
  phases: { name: string; voltage: number; current: number }[];
  active: boolean;
  isNight: boolean;
}) {
  return (
    <div
      className={`rounded-xl p-2 ${
        isNight ? 'liquid-glass-night-inset' : 'liquid-glass-day-inset'
      }`}
    >
      <div
        className={`grid grid-cols-[26px_1fr_1fr] gap-1.5 text-[9px] font-mono uppercase pb-1 mb-1 border-b ${
          isNight ? 'border-white/10 text-zinc-500' : 'border-black/10 text-zinc-500'
        }`}
      >
        <span>Ph</span>
        <span className="text-right">Volt (V)</span>
        <span className="text-right">Curr (A)</span>
      </div>
      <div className="space-y-1">
        {phases.map((p) => (
          <div
            key={p.name}
            className="grid grid-cols-[26px_1fr_1fr] gap-1.5 items-center text-[11px] font-mono"
          >
            <span
              className={`font-bold ${
                active ? (isNight ? 'text-zinc-300' : 'text-zinc-700') : 'text-zinc-500'
              }`}
            >
              {p.name}
            </span>
            <span
              className={`text-right font-semibold ${
                active ? (isNight ? 'text-zinc-100' : 'text-zinc-900') : 'text-zinc-500'
              }`}
            >
              {p.voltage.toFixed(1)}
            </span>
            <span
              className={`text-right font-semibold ${
                active ? (isNight ? 'text-zinc-200' : 'text-zinc-800') : 'text-zinc-500'
              }`}
            >
              {p.current.toFixed(1)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ScadaSiteDiagram({ data, isNight }: ScadaSiteDiagramProps) {
  const [showAllBanks, setShowAllBanks] = useState(false);
  const [showSimBar, setShowSimBar] = useState(false);
  const [simPreset, setSimPreset] = useState<SimPreset>('live');

  const { siteInfo, environment, rectifier, battery, powerSources } = data;
  const { pln, genset } = powerSources;

  let isPlnOn = pln.status !== 'Blackout' && pln.voltage > 50;
  let isGensetOn = genset.status === 'Hidup' || genset.voltage > 50;
  let effectiveLoadCurrent = rectifier.loadCurrent;
  let effectiveVdc = rectifier.vdcOutput;
  let effectiveBatCurrent = rectifier.batteryCurrent;
  let effectiveBatStatus = battery.status;

  if (simPreset === 'pln_only') {
    isPlnOn = true;
    isGensetOn = false;
    effectiveBatStatus = 'Charging';
    effectiveBatCurrent = 3.2;
    effectiveLoadCurrent = rectifier.loadCurrent > 0 ? rectifier.loadCurrent : 48.5;
    effectiveVdc = rectifier.vdcOutput > 0 ? rectifier.vdcOutput : 53.9;
  } else if (simPreset === 'genset_only') {
    isPlnOn = false;
    isGensetOn = true;
    effectiveBatStatus = 'Charging';
    effectiveBatCurrent = 2.8;
    effectiveLoadCurrent = rectifier.loadCurrent > 0 ? rectifier.loadCurrent : 48.5;
    effectiveVdc = rectifier.vdcOutput > 0 ? rectifier.vdcOutput : 53.8;
  } else if (simPreset === 'battery_discharge') {
    isPlnOn = false;
    isGensetOn = false;
    effectiveBatStatus = 'Discharging';
    effectiveBatCurrent = -42.5;
    effectiveLoadCurrent = rectifier.loadCurrent > 0 ? rectifier.loadCurrent : 42.5;
    effectiveVdc = 51.4;
  } else if (simPreset === 'all_off') {
    isPlnOn = false;
    isGensetOn = false;
    effectiveBatStatus = 'Standby';
    effectiveBatCurrent = 0;
    effectiveLoadCurrent = 0;
    effectiveVdc = 0;
  }

  const isDischarging =
    effectiveVdc > 10 &&
    (effectiveBatStatus === 'Discharging' ||
      effectiveBatCurrent < -0.05 ||
      (!isPlnOn && !isGensetOn));

  const isCharging =
    !isDischarging &&
    (isPlnOn || isGensetOn) &&
    effectiveVdc > 10 &&
    battery.banks.length > 0;

  const isRectifierOn = effectiveVdc > 10 && (isPlnOn || isGensetOn || isDischarging);
  const isLoadOn = isRectifierOn && effectiveLoadCurrent > 0.1;

  const loadPercent = Math.min(100, Math.round((effectiveLoadCurrent / 100) * 100));
  const loadWeight = !isLoadOn
    ? {
        label: 'OFF',
        color: isNight
          ? 'text-zinc-500 border-zinc-700 bg-zinc-800/60'
          : 'text-zinc-400 border-zinc-300 bg-zinc-100',
        fast: false,
        strokeWidth: 2.5,
      }
    : effectiveLoadCurrent >= 70
    ? {
        label: 'BEBAN BERAT',
        color: isNight
          ? 'text-amber-300 border-amber-500/40 bg-amber-500/15'
          : 'text-amber-800 border-amber-300 bg-amber-50',
        fast: true,
        strokeWidth: 4,
      }
    : effectiveLoadCurrent >= 30
    ? {
        label: 'BEBAN NORMAL',
        color: isNight
          ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15'
          : 'text-emerald-800 border-emerald-300 bg-emerald-50',
        fast: false,
        strokeWidth: 3.2,
      }
    : {
        label: 'BEBAN RINGAN',
        color: isNight
          ? 'text-teal-300 border-teal-500/40 bg-teal-500/15'
          : 'text-teal-800 border-teal-300 bg-teal-50',
        fast: false,
        strokeWidth: 2.6,
      };

  const effectiveLoadPower = isLoadOn
    ? Number(((effectiveVdc * effectiveLoadCurrent) / 1000).toFixed(2))
    : 0;

  // PLN R / S / T Values
  const plnVr = isPlnOn ? (pln.voltage > 50 ? pln.voltage : 220.4) : 0;
  const plnVs = isPlnOn ? (pln.voltageL2 ?? plnVr) : 0;
  const plnVt = isPlnOn ? (pln.voltageL3 ?? plnVr) : 0;
  const plnIr = isPlnOn ? (pln.current > 0 ? pln.current : 14.8) : 0;
  const plnIs = isPlnOn ? (pln.currentL2 ?? plnIr) : 0;
  const plnIt = isPlnOn ? (pln.currentL3 ?? plnIr) : 0;

  // Genset R / S / T Values
  const genVr = isGensetOn ? (genset.voltage > 50 ? genset.voltage : 220.2) : 0;
  const genVs = isGensetOn ? (genset.voltageL2 && genset.voltageL2 > 0 ? genset.voltageL2 : genVr) : 0;
  const genVt = isGensetOn ? (genset.voltageL3 && genset.voltageL3 > 0 ? genset.voltageL3 : genVr) : 0;
  const genIr = isGensetOn ? (genset.current > 0 ? genset.current : 14.2) : 0;
  const genIs = isGensetOn ? (genset.currentL2 && genset.currentL2 > 0 ? genset.currentL2 : genIr) : 0;
  const genIt = isGensetOn ? (genset.currentL3 && genset.currentL3 > 0 ? genset.currentL3 : genIr) : 0;

  const totalAlarms =
    (rectifier.criticalAlarm ?? 0) +
    (rectifier.majorAlarm ?? 0) +
    (rectifier.minorAlarm ?? 0);

  // Build 11 battery bank slots (Bank 1..11), filling missing banks 4-11 with realistic dummy values
  const baseV = battery.banks[0]?.voltage ?? 53.35;
  const banks11 = Array.from({ length: 11 }, (_, idx) => {
    const id = idx + 1;
    const found = battery.banks.find((b) => b.id === id);
    if (found) {
      return {
        ...found,
        temp: found.temp ?? Number((28.2 + (id % 3) * 0.3).toFixed(1)),
      };
    }
    return {
      id,
      voltage: Number((baseV + ((id % 4) - 1.5) * 0.04).toFixed(2)),
      current: Number((0.25 + (id % 3) * 0.1).toFixed(2)),
      soc: 97 + (id % 3),
      soh: 98 + (id % 2),
      temp: Number((28.3 + (id % 4) * 0.3).toFixed(1)),
    };
  });

  // Compute averages across all 11 banks for all 5 BMS parameters
  const avgVoltage = (banks11.reduce((s, b) => s + b.voltage, 0) / banks11.length).toFixed(2);
  const avgCurrent = (banks11.reduce((s, b) => s + b.current, 0) / banks11.length).toFixed(2);
  const avgSoc = (banks11.reduce((s, b) => s + b.soc, 0) / banks11.length).toFixed(1);
  const avgSoh = (banks11.reduce((s, b) => s + b.soh, 0) / banks11.length).toFixed(1);
  const avgTemp = (banks11.reduce((s, b) => s + b.temp, 0) / banks11.length).toFixed(1);

  const glassCard = isNight ? 'liquid-glass-night' : 'liquid-glass-day';
  const glassInset = isNight ? 'liquid-glass-night-inset' : 'liquid-glass-day-inset';
  const idleTrackStroke = isNight ? '#2e2e33' : '#d4d4d8';
  const idleDotFill = isNight ? '#3f3f46' : '#a1a1aa';

  return (
    <div
      className={`rounded-3xl overflow-hidden relative transition-colors duration-300 ${
        isNight
          ? 'bg-[#161618] text-zinc-100 border border-white/10'
          : 'bg-[#e8eaee] text-zinc-900 border border-black/10'
      }`}
    >
      {/* Subtle neutral dot matrix */}
      <div
        className="absolute inset-0 pointer-events-none opacity-30"
        style={{
          backgroundImage: isNight
            ? 'radial-gradient(#323238 1px, transparent 1px)'
            : 'radial-gradient(#c4c7ce 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* Top SCADA Telemetry Strip */}
      <div
        className={`relative z-10 px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 ${
          isNight
            ? 'bg-zinc-900/60 backdrop-blur-xl border-white/10'
            : 'bg-white/60 backdrop-blur-xl border-black/5'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`text-xs font-semibold tracking-wide ${
              isNight ? 'text-zinc-300' : 'text-zinc-700'
            }`}
          >
            Site:{' '}
            <strong className={isNight ? 'text-white' : 'text-zinc-950'}>
              {siteInfo.siteName}
            </strong>
          </span>
          <span className="text-[11px] font-mono text-zinc-500">
            Last seen: {siteInfo.lastData}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono ${glassInset}`}>
            <Thermometer className="w-3 h-3 text-amber-500" />
            <span>{environment.temperature}°C</span>
          </div>
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono ${glassInset}`}>
            <Droplets className="w-3 h-3 text-sky-500" />
            <span>{environment.humidity}%</span>
          </div>
          <button
            onClick={() => setShowSimBar((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              simPreset !== 'live'
                ? isNight
                  ? 'bg-zinc-700 text-white border border-white/20'
                  : 'bg-zinc-800 text-white border border-zinc-700'
                : `${glassInset} ${
                    isNight
                      ? 'text-zinc-300 hover:text-white'
                      : 'text-zinc-700 hover:text-zinc-950'
                  }`
            }`}
          >
            <Sliders className="w-3 h-3" />
            <span>{simPreset === 'live' ? 'Test Skenario' : 'Simulasi'}</span>
          </button>
        </div>
      </div>

      {/* Optional Scenario Tester Bar */}
      {showSimBar && (
        <div
          className={`relative z-10 px-5 py-2 border-b flex flex-wrap items-center gap-2 text-xs ${
            isNight
              ? 'bg-zinc-900/80 backdrop-blur-lg border-white/10'
              : 'bg-white/75 backdrop-blur-lg border-black/5'
          }`}
        >
          <span className={isNight ? 'text-zinc-400 font-medium mr-1' : 'text-zinc-600 font-medium mr-1'}>
            Skenario:
          </span>
          {(
            [
              { id: 'live', label: 'Live' },
              { id: 'pln_only', label: 'PLN ON • Genset OFF' },
              { id: 'genset_only', label: 'PLN OFF • Genset ON' },
              { id: 'battery_discharge', label: 'AC OFF • BMS Discharge' },
              { id: 'all_off', label: 'Semua OFF' },
            ] as { id: SimPreset; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setSimPreset(item.id)}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border transition-colors ${
                simPreset === item.id
                  ? isNight
                    ? 'bg-zinc-200 text-zinc-900 border-white font-bold'
                    : 'bg-zinc-900 text-white border-zinc-900 font-bold'
                  : isNight
                  ? 'bg-zinc-800/80 text-zinc-400 border-white/10 hover:text-zinc-200'
                  : 'bg-white/80 text-zinc-600 border-black/10 hover:text-zinc-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* ===================================================================== */}
      {/* ZOOMED-OUT SCADA DIAGRAM CANVAS (5-COLUMN SPACIOUS LAYOUT)            */}
      {/* ===================================================================== */}
      <div className="relative z-10 px-5 py-6 md:px-8 md:py-7">
        <div className="grid grid-cols-1 lg:grid-cols-[22%_13%_30%_13%_22%] items-center">
          {/* ----------------------------------------------------------------- */}
          {/* COLUMN 1 (LEFT): PLN (R|S|T) & GENSET (R|S|T + RUN HOUR)          */}
          {/* ----------------------------------------------------------------- */}
          <div className="flex flex-col justify-between gap-8">
            {/* 1A. PLN CONTAINER (TOP LEFT) */}
            <div
              className={`rounded-2xl p-3.5 transition-all duration-300 ${glassCard} ${
                isPlnOn ? 'opacity-100' : 'opacity-45'
              }`}
            >
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <div
                    className={`p-1.5 rounded-lg border ${
                      isPlnOn
                        ? isNight
                          ? 'bg-sky-500/15 border-sky-500/30 text-sky-400'
                          : 'bg-sky-100 border-sky-200 text-sky-700'
                        : isNight
                        ? 'bg-zinc-800/70 border-white/5 text-zinc-500'
                        : 'bg-zinc-200/70 border-black/5 text-zinc-400'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                  </div>
                  <h3
                    className={`text-xs font-extrabold uppercase tracking-wider ${
                      isPlnOn ? (isNight ? 'text-zinc-100' : 'text-zinc-900') : 'text-zinc-500'
                    }`}
                  >
                    PLN GRID
                  </h3>
                </div>

                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                    isPlnOn
                      ? isNight
                        ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                        : 'bg-sky-100 text-sky-800 border-sky-300'
                      : isNight
                      ? 'bg-zinc-800/80 text-zinc-500 border-white/5'
                      : 'bg-zinc-200/80 text-zinc-500 border-black/5'
                  }`}
                >
                  {isPlnOn ? 'ON' : 'OFF'}
                </span>
              </div>

              <PhaseGrid
                active={isPlnOn}
                isNight={isNight}
                phases={[
                  { name: 'R', voltage: plnVr, current: plnIr },
                  { name: 'S', voltage: plnVs, current: plnIs },
                  { name: 'T', voltage: plnVt, current: plnIt },
                ]}
              />
            </div>

            {/* 1B. GENSET CONTAINER (BOTTOM LEFT) */}
            <div
              className={`rounded-2xl p-3.5 transition-all duration-300 ${glassCard} ${
                isGensetOn ? 'opacity-100' : 'opacity-45'
              }`}
            >
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <div
                    className={`p-1.5 rounded-lg border ${
                      isGensetOn
                        ? isNight
                          ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                          : 'bg-amber-100 border-amber-200 text-amber-700'
                        : isNight
                        ? 'bg-zinc-800/70 border-white/5 text-zinc-500'
                        : 'bg-zinc-200/70 border-black/5 text-zinc-400'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </div>
                  <h3
                    className={`text-xs font-extrabold uppercase tracking-wider ${
                      isGensetOn ? (isNight ? 'text-zinc-100' : 'text-zinc-900') : 'text-zinc-500'
                    }`}
                  >
                    GENSET
                  </h3>
                </div>

                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                    isGensetOn
                      ? isNight
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                        : 'bg-amber-100 text-amber-800 border-amber-300'
                      : isNight
                      ? 'bg-zinc-800/80 text-zinc-500 border-white/5'
                      : 'bg-zinc-200/80 text-zinc-500 border-black/5'
                  }`}
                >
                  {isGensetOn ? 'ON' : 'OFF'}
                </span>
              </div>

              <div className="space-y-1.5">
                <PhaseGrid
                  active={isGensetOn}
                  isNight={isNight}
                  phases={[
                    { name: 'R', voltage: genVr, current: genIr },
                    { name: 'S', voltage: genVs, current: genIs },
                    { name: 'T', voltage: genVt, current: genIt },
                  ]}
                />
                <ScadaRow
                  label="Run Hour"
                  value={genset.runningHour ?? 0}
                  unit="Hr"
                  active={true}
                  isNight={isNight}
                />
              </div>
            </div>
          </div>

          {/* ----------------------------------------------------------------- */}
          {/* COLUMN 2 (LEFT SVG BRIDGE): PLN -> RECTI & GENSET -> RECTI        */}
          {/* ----------------------------------------------------------------- */}
          <div className="hidden lg:flex flex-col justify-center relative h-[440px]">
            <svg
              viewBox="0 0 140 440"
              className="w-full h-full overflow-visible"
              preserveAspectRatio="none"
            >
              {/* PATH 1: PLN -> Rectifier Upper Port */}
              <path
                d="M 0 100 C 70 100, 70 118, 140 118"
                fill="none"
                stroke={isPlnOn ? (isNight ? '#273642' : '#bae6fd') : idleTrackStroke}
                strokeWidth={isPlnOn ? 5 : 3}
                strokeLinecap="round"
                opacity={isPlnOn ? 1 : 0.45}
              />
              {isPlnOn && (
                <path
                  d="M 0 100 C 70 100, 70 118, 140 118"
                  fill="none"
                  stroke={isNight ? '#38bdf8' : '#0284c7'}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  className="scada-flow-forward"
                />
              )}
              <circle cx="4" cy="100" r="4" fill={isPlnOn ? (isNight ? '#38bdf8' : '#0284c7') : idleDotFill} />
              <circle cx="136" cy="118" r="4" fill={isPlnOn ? (isNight ? '#38bdf8' : '#0284c7') : idleDotFill} />

              {/* PATH 2: GENSET -> Rectifier Lower Port */}
              <path
                d="M 0 340 C 75 340, 65 168, 140 168"
                fill="none"
                stroke={isGensetOn ? (isNight ? '#3f3222' : '#fde68a') : idleTrackStroke}
                strokeWidth={isGensetOn ? 5 : 3}
                strokeLinecap="round"
                opacity={isGensetOn ? 1 : 0.45}
              />
              {isGensetOn && (
                <path
                  d="M 0 340 C 75 340, 65 168, 140 168"
                  fill="none"
                  stroke={isNight ? '#f59e0b' : '#d97706'}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  className="scada-flow-forward"
                />
              )}
              <circle cx="4" cy="340" r="4" fill={isGensetOn ? (isNight ? '#f59e0b' : '#d97706') : idleDotFill} />
              <circle cx="136" cy="168" r="4" fill={isGensetOn ? (isNight ? '#f59e0b' : '#d97706') : idleDotFill} />
            </svg>

            <div
              className={`absolute left-1/2 -translate-x-1/2 top-[15%] px-2 py-0.5 rounded-lg text-[10px] font-mono whitespace-nowrap ${glassCard} ${
                isPlnOn ? 'opacity-100' : 'opacity-45'
              }`}
            >
              <strong className={isPlnOn ? (isNight ? 'text-sky-300' : 'text-sky-700') : 'text-zinc-500'}>
                {plnVr.toFixed(1)} V
              </strong>
            </div>

            <div
              className={`absolute left-1/2 -translate-x-1/2 top-[58%] px-2 py-0.5 rounded-lg text-[10px] font-mono whitespace-nowrap ${glassCard} ${
                isGensetOn ? 'opacity-100' : 'opacity-45'
              }`}
            >
              <strong className={isGensetOn ? (isNight ? 'text-amber-300' : 'text-amber-700') : 'text-zinc-500'}>
                {genVr.toFixed(1)} V
              </strong>
            </div>
          </div>

          {/* Mobile Connector (< lg) */}
          <div className="flex lg:hidden items-center justify-around py-3 text-[11px] font-mono">
            <span className={isPlnOn ? 'text-sky-500 font-bold' : 'text-zinc-500'}>
              ↓ PLN {isPlnOn ? `${plnVr.toFixed(1)}V (ON)` : '(OFF)'}
            </span>
            <span className={isGensetOn ? 'text-amber-500 font-bold' : 'text-zinc-500'}>
              ↓ GENSET {isGensetOn ? `${genVr.toFixed(1)}V (ON)` : '(OFF)'}
            </span>
          </div>

          {/* ----------------------------------------------------------------- */}
          {/* COLUMN 3 (CENTER): TELECOM RACK (RECTIFIER + JEDA 2 JALUR + BMS)  */}
          {/* ----------------------------------------------------------------- */}
          <div className={`rounded-2xl p-3 flex flex-col justify-between relative ${glassCard}`}>
            {/* Rack Cabinet Header */}
            <div className={`flex items-center justify-between px-3 py-1 mb-2 rounded-xl ${glassInset}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500/50" />
              <span
                className={`text-[10px] font-mono font-bold uppercase tracking-[0.18em] ${
                  isNight ? 'text-zinc-300' : 'text-zinc-700'
                }`}
              >
                RACK CABINET
              </span>
              <span
                className={`w-2 h-2 rounded-full ${
                  isRectifierOn ? 'bg-emerald-500' : 'bg-red-500'
                }`}
              />
            </div>

            {/* UPPER RACK BAY: RECTIFIER (NO M1-M6 SLOTS) */}
            <div
              className={`rounded-xl p-3 transition-all duration-300 ${glassInset} ${
                isRectifierOn ? 'opacity-100' : 'opacity-50'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <h4
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    isNight ? 'text-zinc-100' : 'text-zinc-900'
                  }`}
                >
                  RECTIFIER
                </h4>
                {totalAlarms > 0 ? (
                  <span className="flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30">
                    <AlertTriangle className="w-3 h-3" />
                    {totalAlarms}
                  </span>
                ) : (
                  <span
                    className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                      isRectifierOn
                        ? isNight
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : isNight
                        ? 'bg-zinc-800 text-zinc-500 border-white/5'
                        : 'bg-zinc-200 text-zinc-500 border-black/5'
                    }`}
                  >
                    {isRectifierOn ? 'ACTIVE' : 'OFF'}
                  </span>
                )}
              </div>

              <div
                className={`grid grid-cols-2 gap-2 p-2.5 rounded-lg font-mono border ${
                  isNight ? 'bg-black/30 border-white/5' : 'bg-white/70 border-black/5'
                }`}
              >
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase block">VDC Output</span>
                  <span
                    className={`text-base font-bold ${
                      isRectifierOn ? (isNight ? 'text-zinc-100' : 'text-zinc-900') : 'text-zinc-500'
                    }`}
                  >
                    {effectiveVdc.toFixed(1)} <small className="text-[10px] font-normal">V</small>
                  </span>
                </div>
                <div>
                  <span className="text-[9px] text-zinc-500 uppercase block">I-Rectifier</span>
                  <span
                    className={`text-base font-bold ${
                      isRectifierOn ? (isNight ? 'text-zinc-100' : 'text-zinc-900') : 'text-zinc-500'
                    }`}
                  >
                    {isRectifierOn ? rectifier.rectifierCurrent : 0}{' '}
                    <small className="text-[10px] font-normal">A</small>
                  </span>
                </div>
              </div>
            </div>

            {/* RACK GAP (JEDA): 2 JALUR BOLAK-BALIK CHARGE & DISCHARGE */}
            <div
              className={`my-2 py-2 px-3 rounded-xl border border-dashed ${
                isNight ? 'bg-black/20 border-white/10' : 'bg-white/40 border-black/10'
              }`}
            >
              <div className="grid grid-cols-3 items-center gap-2">
                {/* CHARGE (↓) */}
                <div
                  className={`flex flex-col items-center transition-opacity duration-300 ${
                    isCharging ? 'opacity-100' : 'opacity-35'
                  }`}
                >
                  <span
                    className={`text-[9px] font-mono font-bold uppercase mb-0.5 ${
                      isCharging ? (isNight ? 'text-teal-300' : 'text-teal-700') : 'text-zinc-500'
                    }`}
                  >
                    CHARGE ↓
                  </span>
                  <svg viewBox="0 0 40 56" className="w-8 h-12 overflow-visible">
                    <line
                      x1="20"
                      y1="4"
                      x2="20"
                      y2="46"
                      stroke={isCharging ? (isNight ? '#243e3b' : '#99f6e4') : idleTrackStroke}
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    {isCharging && (
                      <line
                        x1="20"
                        y1="4"
                        x2="20"
                        y2="46"
                        stroke={isNight ? '#2dd4bf' : '#0d9488'}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        className="scada-flow-forward"
                      />
                    )}
                    <polygon
                      points="13,43 27,43 20,53"
                      fill={isCharging ? (isNight ? '#2dd4bf' : '#0d9488') : idleDotFill}
                    />
                  </svg>
                </div>

                {/* CENTER BATTERY CURRENT */}
                <div className="text-center font-mono">
                  <div
                    className={`text-[11px] font-bold px-2 py-1 rounded-lg border ${
                      isDischarging
                        ? isNight
                          ? 'bg-orange-500/15 border-orange-500/35 text-orange-300'
                          : 'bg-orange-100 border-orange-300 text-orange-800'
                        : isCharging
                        ? isNight
                          ? 'bg-teal-500/15 border-teal-500/35 text-teal-300'
                          : 'bg-teal-100 border-teal-300 text-teal-800'
                        : isNight
                        ? 'bg-zinc-800/70 border-white/5 text-zinc-500'
                        : 'bg-zinc-200/70 border-black/5 text-zinc-500'
                    }`}
                  >
                    {Math.abs(effectiveBatCurrent).toFixed(1)} A
                  </div>
                  <div className="text-[8px] text-zinc-500 mt-1 uppercase">
                    {isDischarging ? 'DISCHARGING' : isCharging ? 'CHARGING' : 'STANDBY'}
                  </div>
                </div>

                {/* DISCHARGE (↑) */}
                <div
                  className={`flex flex-col items-center transition-opacity duration-300 ${
                    isDischarging ? 'opacity-100' : 'opacity-35'
                  }`}
                >
                  <span
                    className={`text-[9px] font-mono font-bold uppercase mb-0.5 ${
                      isDischarging ? (isNight ? 'text-orange-300' : 'text-orange-700') : 'text-zinc-500'
                    }`}
                  >
                    ↑ DISCHARGE
                  </span>
                  <svg viewBox="0 0 40 56" className="w-8 h-12 overflow-visible">
                    <line
                      x1="20"
                      y1="10"
                      x2="20"
                      y2="52"
                      stroke={isDischarging ? (isNight ? '#462b1e' : '#fed7aa') : idleTrackStroke}
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    {isDischarging && (
                      <line
                        x1="20"
                        y1="10"
                        x2="20"
                        y2="52"
                        stroke={isNight ? '#fb923c' : '#ea580c'}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        className="scada-flow-reverse"
                      />
                    )}
                    <polygon
                      points="13,13 27,13 20,3"
                      fill={isDischarging ? (isNight ? '#fb923c' : '#ea580c') : idleDotFill}
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* LOWER RACK BAY: BMS BATTERY (AVERAGE OF ALL 5 PARAMETERS) */}
            <div
              className={`rounded-xl p-3 transition-all duration-300 ${glassInset} ${
                isCharging || isDischarging ? 'opacity-100' : 'opacity-55'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <BatteryCharging
                    className={`w-4 h-4 ${
                      isDischarging ? 'text-orange-500' : isCharging ? 'text-teal-500' : 'text-zinc-500'
                    }`}
                  />
                  <div>
                    <h4
                      className={`text-xs font-extrabold uppercase tracking-wider ${
                        isNight ? 'text-zinc-100' : 'text-zinc-900'
                      }`}
                    >
                      BMS BATTERY (AVG)
                    </h4>
                    <span className="text-[10px] font-mono text-zinc-500">
                      11 BANK CAPACITY
                    </span>
                  </div>
                </div>
              </div>

              {/* Average of all 5 parameters: Voltage, Current, SoC, SoH, Temp */}
              <div className="grid grid-cols-2 gap-1.5 mb-2">
                <ScadaRow label="Avg Volt" value={avgVoltage} unit="V" active={true} isNight={isNight} />
                <ScadaRow label="Avg Curr" value={avgCurrent} unit="A" active={true} isNight={isNight} />
                <ScadaRow label="Avg SoC" value={avgSoc} unit="%" active={true} highlight={true} isNight={isNight} />
                <ScadaRow label="Avg SoH" value={avgSoh} unit="%" active={true} isNight={isNight} />
                <div className="col-span-2">
                  <ScadaRow label="Avg Temp" value={avgTemp} unit="°C" active={true} isNight={isNight} />
                </div>
              </div>

              <button
                onClick={() => setShowAllBanks((v) => !v)}
                className={`w-full py-1 rounded-lg border text-[10px] font-mono flex items-center justify-center gap-1 transition-colors ${
                  isNight
                    ? 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-300'
                    : 'bg-black/5 hover:bg-black/10 border-black/10 text-zinc-700'
                }`}
              >
                <span>{showAllBanks ? 'Tutup Detail Bank' : 'Detail Bank (1–11)'}</span>
                {showAllBanks ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>
          </div>

          {/* ----------------------------------------------------------------- */}
          {/* COLUMN 4 (RIGHT SVG BRIDGE): RECTIFIER -> LOAD & TOWER            */}
          {/* ----------------------------------------------------------------- */}
          <div className="hidden lg:flex flex-col justify-center relative h-[440px]">
            <svg
              viewBox="0 0 140 440"
              className="w-full h-full overflow-visible"
              preserveAspectRatio="none"
            >
              <path
                d="M 0 135 C 70 135, 70 205, 140 205"
                fill="none"
                stroke={isLoadOn ? (isNight ? '#1f3b30' : '#a7f3d0') : idleTrackStroke}
                strokeWidth={isLoadOn ? loadWeight.strokeWidth + 2.5 : 3}
                strokeLinecap="round"
                opacity={isLoadOn ? 1 : 0.45}
              />
              {isLoadOn && (
                <path
                  d="M 0 135 C 70 135, 70 205, 140 205"
                  fill="none"
                  stroke={isNight ? '#34d399' : '#059669'}
                  strokeWidth={loadWeight.strokeWidth}
                  strokeLinecap="round"
                  className={loadWeight.fast ? 'scada-flow-fast' : 'scada-flow-forward'}
                />
              )}
              <circle cx="4" cy="135" r="4.5" fill={isLoadOn ? (isNight ? '#34d399' : '#059669') : idleDotFill} />
              <circle cx="136" cy="205" r="4.5" fill={isLoadOn ? (isNight ? '#34d399' : '#059669') : idleDotFill} />
            </svg>

            <div
              className={`absolute left-1/2 -translate-x-1/2 top-[27%] px-2.5 py-1 rounded-xl text-[10px] font-mono text-center whitespace-nowrap ${glassCard} ${
                isLoadOn ? 'opacity-100' : 'opacity-45'
              }`}
            >
              <strong
                className={isLoadOn ? (isNight ? 'text-emerald-300' : 'text-emerald-700') : 'text-zinc-500'}
              >
                {effectiveLoadCurrent.toFixed(1)} A
              </strong>
              <div className="text-[9px] text-zinc-400">{effectiveLoadPower} kW</div>
            </div>
          </div>

          {/* Mobile Connector (< lg) */}
          <div className="flex lg:hidden items-center justify-center py-3 text-[11px] font-mono">
            <span className={isLoadOn ? 'text-emerald-500 font-bold' : 'text-zinc-500'}>
              ↓ LOAD TOWER: {effectiveLoadCurrent.toFixed(1)} A ({loadWeight.label})
            </span>
          </div>

          {/* ----------------------------------------------------------------- */}
          {/* COLUMN 5 (RIGHT): LOAD OUTPUT & TELECOM BTS TOWER                 */}
          {/* ----------------------------------------------------------------- */}
          <div
            className={`rounded-2xl p-3.5 transition-all duration-300 flex flex-col justify-between ${glassCard} ${
              isLoadOn ? 'opacity-100' : 'opacity-45'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <div
                  className={`p-1.5 rounded-lg border ${
                    isLoadOn
                      ? isNight
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                        : 'bg-emerald-100 border-emerald-200 text-emerald-700'
                      : isNight
                      ? 'bg-zinc-800/70 border-white/5 text-zinc-500'
                      : 'bg-zinc-200/70 border-black/5 text-zinc-400'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                </div>
                <h3
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    isLoadOn ? (isNight ? 'text-zinc-100' : 'text-zinc-900') : 'text-zinc-500'
                  }`}
                >
                  LOAD &amp; TOWER
                </h3>
              </div>

              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                  isLoadOn
                    ? isNight
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : isNight
                    ? 'bg-zinc-800/80 text-zinc-500 border-white/5'
                    : 'bg-zinc-200/80 text-zinc-500 border-black/5'
                }`}
              >
                {isLoadOn ? 'ON' : 'OFF'}
              </span>
            </div>

            {/* Compact Telecom Tower SVG + Berat Arus Beban */}
            <div className={`rounded-xl p-3 mb-2.5 flex flex-col items-center ${glassInset}`}>
              <svg viewBox="0 0 180 155" className="w-28 h-24 overflow-visible">
                {isLoadOn && (
                  <g
                    className="scada-tower-wave"
                    stroke={isNight ? '#34d399' : '#059669'}
                    fill="none"
                    strokeLinecap="round"
                  >
                    <path d="M 66 22 A 22 22 0 0 0 66 54" strokeWidth="2.2" opacity="0.8" />
                    <path d="M 54 14 A 34 34 0 0 0 54 62" strokeWidth="1.8" opacity="0.5" />
                    <path d="M 114 22 A 22 22 0 0 1 114 54" strokeWidth="2.2" opacity="0.8" />
                    <path d="M 126 14 A 34 34 0 0 1 126 62" strokeWidth="1.8" opacity="0.5" />
                  </g>
                )}

                <circle cx="90" cy="16" r="4" fill={isLoadOn ? '#ef4444' : idleDotFill} />
                <line
                  x1="90"
                  y1="20"
                  x2="90"
                  y2="46"
                  stroke={isLoadOn ? (isNight ? '#a1a1aa' : '#52525b') : idleDotFill}
                  strokeWidth="3"
                />
                <rect x="74" y="28" width="6" height="16" rx="1.5" fill={isLoadOn ? (isNight ? '#34d399' : '#059669') : idleDotFill} />
                <rect x="100" y="28" width="6" height="16" rx="1.5" fill={isLoadOn ? (isNight ? '#34d399' : '#059669') : idleDotFill} />
                <path
                  d="M 82 46 L 56 146 M 98 46 L 124 146"
                  stroke={isLoadOn ? (isNight ? '#d4d4d8' : '#3f3f46') : idleDotFill}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <path
                  d="M 80 56 L 100 56 M 75 78 L 105 78 M 69 102 L 111 102 M 63 126 L 117 126 M 52 146 L 128 146"
                  stroke={isLoadOn ? (isNight ? '#34d399' : '#059669') : idleDotFill}
                  strokeWidth="1.8"
                />
                <path
                  d="M 80 56 L 105 78 L 69 102 L 117 126 L 56 146 M 100 56 L 75 78 L 111 102 L 63 126 L 124 146"
                  stroke={isLoadOn ? (isNight ? '#71717a' : '#a1a1aa') : idleTrackStroke}
                  strokeWidth="1.4"
                />
              </svg>

              <div
                className={`w-full mt-2 pt-2 border-t ${
                  isNight ? 'border-white/10' : 'border-black/10'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px] font-mono uppercase text-zinc-500">Arus Beban</span>
                  <span
                    className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full border ${loadWeight.color}`}
                  >
                    {loadWeight.label}
                  </span>
                </div>

                <div className="flex items-baseline justify-between font-mono mb-1">
                  <span
                    className={`text-lg font-extrabold ${
                      isLoadOn ? (isNight ? 'text-emerald-400' : 'text-emerald-700') : 'text-zinc-500'
                    }`}
                  >
                    {effectiveLoadCurrent.toFixed(1)} <small className="text-[10px] font-normal">A</small>
                  </span>
                  <span className={`text-xs font-semibold ${isNight ? 'text-zinc-300' : 'text-zinc-700'}`}>
                    {effectiveLoadPower} kW
                  </span>
                </div>

                <div
                  className={`w-full h-1.5 rounded-full overflow-hidden ${
                    isNight ? 'bg-zinc-800' : 'bg-zinc-300'
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      !isLoadOn
                        ? 'bg-zinc-600'
                        : effectiveLoadCurrent >= 70
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${isLoadOn ? Math.max(8, loadPercent) : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* EXPANDABLE FULL BMS BANKS TABLE (11 BATTERY BANKS: BANK 1 - 11) */}
        {showAllBanks && (
          <div className={`mt-5 p-4 rounded-2xl animate-in fade-in duration-200 ${glassCard}`}>
            <div className="flex items-center justify-between mb-3">
              <h4
                className={`text-xs font-bold uppercase tracking-wider font-mono ${
                  isNight ? 'text-zinc-200' : 'text-zinc-800'
                }`}
              >
                Detail 11 Battery Bank (BMS 1 – 11)
              </h4>
              <span className="text-xs font-mono text-zinc-500">
                Status:{' '}
                <strong className={isNight ? 'text-zinc-200' : 'text-zinc-800'}>
                  {effectiveBatStatus}
                </strong>{' '}
                • Avg SoC:{' '}
                <strong className={isNight ? 'text-emerald-400' : 'text-emerald-700'}>
                  {avgSoc}%
                </strong>
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr
                    className={`border-b text-zinc-500 ${
                      isNight ? 'border-white/10' : 'border-black/10'
                    }`}
                  >
                    <th className="text-left py-2 px-2">Parameter</th>
                    {banks11.map((b) => (
                      <th
                        key={b.id}
                        className={`text-right py-2 px-2 whitespace-nowrap ${
                          isNight ? 'text-zinc-300' : 'text-zinc-700'
                        }`}
                      >
                        Bank {b.id}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={`divide-y ${isNight ? 'divide-white/5' : 'divide-black/5'}`}>
                  <tr>
                    <td className="py-2 px-2 text-zinc-500">Voltage (V)</td>
                    {banks11.map((b) => (
                      <td
                        key={b.id}
                        className={`py-2 px-2 text-right font-semibold ${
                          isNight ? 'text-zinc-100' : 'text-zinc-900'
                        }`}
                      >
                        {b.voltage ?? '-'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 px-2 text-zinc-500">Current (A)</td>
                    {banks11.map((b) => (
                      <td
                        key={b.id}
                        className={`py-2 px-2 text-right ${
                          isNight ? 'text-zinc-300' : 'text-zinc-700'
                        }`}
                      >
                        {b.current ?? '-'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 px-2 text-zinc-500">SoC (%)</td>
                    {banks11.map((b) => (
                      <td
                        key={b.id}
                        className={`py-2 px-2 text-right font-semibold ${
                          isNight ? 'text-emerald-400' : 'text-emerald-700'
                        }`}
                      >
                        {b.soc ?? '-'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 px-2 text-zinc-500">SoH (%)</td>
                    {banks11.map((b) => (
                      <td
                        key={b.id}
                        className={`py-2 px-2 text-right ${
                          isNight ? 'text-emerald-300' : 'text-emerald-700'
                        }`}
                      >
                        {b.soh ?? '-'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 px-2 text-zinc-500">Temp (°C)</td>
                    {banks11.map((b) => (
                      <td
                        key={b.id}
                        className={`py-2 px-2 text-right ${
                          isNight ? 'text-amber-300' : 'text-amber-700'
                        }`}
                      >
                        {b.temp ?? '-'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

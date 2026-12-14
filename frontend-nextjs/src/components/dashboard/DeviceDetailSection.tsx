'use client';

import { useState } from 'react';
import { ArrowLeft, Cpu, RefreshCw, Workflow, Table2 } from 'lucide-react';
import { ScadaSiteDiagram } from './ScadaSiteDiagram';
import { ComponentLogsSection } from './ComponentLogsSection';
import { ComponentLogTablePage } from './ComponentLogTablePage';
import { DashboardData } from '@/types';

interface DeviceDetailSectionProps {
  data: DashboardData;
  onBackToMap: () => void;
  onRefresh?: () => void;
  isNight?: boolean;
}

export function DeviceDetailSection({
  data,
  onBackToMap,
  onRefresh,
  isNight = true,
}: DeviceDetailSectionProps) {
  const [activePage, setActivePage] = useState<'scada' | 'log_table'>('scada');

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Detail Header & Navigation (Liquid Glass, Neutral Gray) */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl transition-colors ${
          isNight
            ? 'liquid-glass-night text-zinc-100'
            : 'liquid-glass-day text-zinc-900'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToMap}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              isNight
                ? 'liquid-glass-night-inset text-zinc-200 hover:bg-white/10'
                : 'liquid-glass-day-inset text-zinc-800 hover:bg-black/5'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Peta</span>
          </button>

          <div
            className={`h-4 w-px hidden sm:block ${isNight ? 'bg-white/10' : 'bg-black/10'}`}
          />

          <div className="flex items-center gap-2">
            <Cpu className={`w-4 h-4 ${isNight ? 'text-zinc-300' : 'text-zinc-700'}`} />
            <span className="text-sm font-bold">
              Site SCADA: {data.siteInfo.siteName}
            </span>
            <span className="text-xs font-mono text-zinc-500">
              ({data.siteInfo.projectId})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Page Switch: SCADA & Grafik | Log Tabel */}
          <div
            className={`inline-flex rounded-xl p-0.5 text-xs font-semibold ${
              isNight ? 'liquid-glass-night-inset' : 'liquid-glass-day-inset'
            }`}
          >
            <button
              onClick={() => setActivePage('scada')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors ${
                activePage === 'scada'
                  ? isNight
                    ? 'bg-zinc-200 text-zinc-900'
                    : 'bg-zinc-900 text-white'
                  : isNight
                  ? 'text-zinc-400 hover:text-zinc-200'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Workflow className="w-3.5 h-3.5" />
              <span>SCADA &amp; Grafik</span>
            </button>
            <button
              onClick={() => setActivePage('log_table')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors ${
                activePage === 'log_table'
                  ? isNight
                    ? 'bg-zinc-200 text-zinc-900'
                    : 'bg-zinc-900 text-white'
                  : isNight
                  ? 'text-zinc-400 hover:text-zinc-200'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Log Tabel</span>
            </button>
          </div>

          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-xl uppercase border ${
              data.siteInfo.statusRealtime === 'Normal'
                ? isNight
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                : isNight
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : 'bg-amber-100 text-amber-800 border-amber-300'
            }`}
          >
            {data.siteInfo.statusRealtime === 'Normal' ? 'Normal' : data.siteInfo.statusRealtime}
          </span>

          {onRefresh && (
            <button
              onClick={onRefresh}
              className={`p-1.5 rounded-xl transition-colors ${
                isNight
                  ? 'text-zinc-400 hover:text-white hover:bg-white/10'
                  : 'text-zinc-600 hover:text-zinc-900 hover:bg-black/5'
              }`}
              title="Perbarui Data Perangkat"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {activePage === 'scada' ? (
        <>
          <ScadaSiteDiagram data={data} isNight={isNight} />
          <ComponentLogsSection data={data} isNight={isNight} />
        </>
      ) : (
        <ComponentLogTablePage data={data} isNight={isNight} />
      )}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Activity } from 'lucide-react';
import { DashboardData, SiteLogPoint } from '@/types';
import { RectifierAPI } from '@/services/api';

interface ComponentLogsSectionProps {
  data: DashboardData;
  isNight: boolean;
}

type LogTab = 'pln' | 'rectifier' | 'genset' | 'bms' | 'load';

const TABS: { id: LogTab; label: string }[] = [
  { id: 'pln', label: 'PLN' },
  { id: 'rectifier', label: 'RECTI' },
  { id: 'genset', label: 'GENSET' },
  { id: 'bms', label: 'BMS' },
  { id: 'load', label: 'Load Tower' },
];

export function ComponentLogsSection({ data, isNight }: ComponentLogsSectionProps) {
  const [activeTab, setActiveTab] = useState<LogTab>('pln');
  const [logs, setLogs] = useState<SiteLogPoint[]>([]);

  useEffect(() => {
    let cancelled = false;
    RectifierAPI.getSiteLogs(data.siteInfo.siteName, data, 24).then((pts) => {
      if (!cancelled) setLogs(pts);
    });
    return () => {
      cancelled = true;
    };
  }, [data.siteInfo.siteName, data.siteInfo.lastData]);

  const gridStroke = isNight ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
  const axisStroke = isNight ? '#71717a' : '#71717a';
  const tooltipStyle = {
    backgroundColor: isNight ? '#1c1c1f' : '#ffffff',
    border: isNight ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(0,0,0,0.1)',
    borderRadius: '10px',
    fontSize: '11px',
    color: isNight ? '#f4f4f5' : '#18181b',
    boxShadow: 'none',
  };

  const renderChart = (
    title: string,
    lines: { key: keyof SiteLogPoint; name: string; color: string }[]
  ) => (
    <div
      className={`rounded-2xl p-4 ${
        isNight ? 'liquid-glass-night-inset' : 'liquid-glass-day-inset'
      }`}
    >
      <div
        className={`text-[11px] font-mono font-semibold uppercase tracking-wider mb-3 ${
          isNight ? 'text-zinc-300' : 'text-zinc-700'
        }`}
      >
        {title}
      </div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={logs} margin={{ top: 6, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis
              dataKey="time"
              stroke={axisStroke}
              tick={{ fontSize: 10 }}
              tickLine={false}
            />
            <YAxis stroke={axisStroke} tick={{ fontSize: 10 }} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            {lines.map((l) => (
              <Line
                key={String(l.key)}
                type="monotone"
                dataKey={l.key}
                name={l.name}
                stroke={l.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 3, strokeWidth: 0 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );

  return (
    <div
      className={`rounded-3xl p-5 transition-colors duration-300 ${
        isNight ? 'liquid-glass-night text-zinc-100' : 'liquid-glass-day text-zinc-900'
      }`}
    >
      {/* Header & Component Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Activity className={`w-4 h-4 ${isNight ? 'text-zinc-300' : 'text-zinc-700'}`} />
          <h3 className="text-xs font-extrabold uppercase tracking-wider">
            Component Telemetry Logs — {data.siteInfo.siteName}
          </h3>
        </div>

        <div
          className={`inline-flex flex-wrap gap-1 p-1 rounded-xl ${
            isNight ? 'liquid-glass-night-inset' : 'liquid-glass-day-inset'
          }`}
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? isNight
                      ? 'bg-zinc-200 text-zinc-900'
                      : 'bg-zinc-900 text-white'
                    : isNight
                    ? 'text-zinc-400 hover:text-zinc-200'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Charts Grid for Selected Component (Matte, No Glow) */}
      {activeTab === 'pln' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {renderChart('PLN Voltage R / S / T (V)', [
            { key: 'plnVr', name: 'Phase R (V)', color: '#38bdf8' },
            { key: 'plnVs', name: 'Phase S (V)', color: '#818cf8' },
            { key: 'plnVt', name: 'Phase T (V)', color: '#2dd4bf' },
          ])}
          {renderChart('PLN Current R / S / T (A)', [
            { key: 'plnIr', name: 'Phase R (A)', color: '#f59e0b' },
            { key: 'plnIs', name: 'Phase S (A)', color: '#fb923c' },
            { key: 'plnIt', name: 'Phase T (A)', color: '#a3e635' },
          ])}
        </div>
      )}

      {activeTab === 'rectifier' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {renderChart('Rectifier VDC Output (V)', [
            { key: 'vdcOutput', name: 'VDC Output (V)', color: '#2dd4bf' },
          ])}
          {renderChart('Rectifier Current (A)', [
            { key: 'rectifierCurrent', name: 'I-Rectifier (A)', color: '#60a5fa' },
          ])}
        </div>
      )}

      {activeTab === 'genset' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {renderChart('Genset Voltage R / S / T (V)', [
            { key: 'gensetVr', name: 'Phase R (V)', color: '#f59e0b' },
            { key: 'gensetVs', name: 'Phase S (V)', color: '#fbbf24' },
            { key: 'gensetVt', name: 'Phase T (V)', color: '#fb923c' },
          ])}
          {renderChart('Genset Current R / S / T (A)', [
            { key: 'gensetIr', name: 'Phase R (A)', color: '#34d399' },
            { key: 'gensetIs', name: 'Phase S (A)', color: '#38bdf8' },
            { key: 'gensetIt', name: 'Phase T (A)', color: '#a78bfa' },
          ])}
        </div>
      )}

      {activeTab === 'bms' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {renderChart('BMS Average Voltage (V) & Current (A)', [
            { key: 'bmsAvgVolt', name: 'Avg Voltage (V)', color: '#38bdf8' },
            { key: 'bmsAvgCurr', name: 'Avg Current (A)', color: '#fb923c' },
          ])}
          {renderChart('BMS Average SoC (%) & Temp (°C)', [
            { key: 'bmsAvgSoc', name: 'Avg SoC (%)', color: '#34d399' },
            { key: 'bmsAvgTemp', name: 'Avg Temp (°C)', color: '#f59e0b' },
          ])}
        </div>
      )}

      {activeTab === 'load' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {renderChart('Load Tower Current (A)', [
            { key: 'loadCurrent', name: 'Load Current (A)', color: '#10b981' },
          ])}
          {renderChart('Load Tower Power (kW)', [
            { key: 'loadPower', name: 'Load Power (kW)', color: '#38bdf8' },
          ])}
        </div>
      )}
    </div>
  );
}

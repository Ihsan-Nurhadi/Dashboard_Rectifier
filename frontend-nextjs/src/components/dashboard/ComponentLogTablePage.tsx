'use client';

import { useEffect, useMemo, useState } from 'react';
import { Table2, Download } from 'lucide-react';
import { DashboardData, SiteLogPoint } from '@/types';
import { RectifierAPI } from '@/services/api';

interface ComponentLogTablePageProps {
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

const LIMIT_OPTIONS = [24, 50, 100];

export function ComponentLogTablePage({ data, isNight }: ComponentLogTablePageProps) {
  const [activeTab, setActiveTab] = useState<LogTab>('pln');
  const [limit, setLimit] = useState<number>(24);
  const [logs, setLogs] = useState<SiteLogPoint[]>([]);

  useEffect(() => {
    let cancelled = false;
    RectifierAPI.getSiteLogs(data.siteInfo.siteName, data, limit).then((pts) => {
      if (!cancelled) setLogs(pts);
    });
    return () => {
      cancelled = true;
    };
  }, [data.siteInfo.siteName, data.siteInfo.lastData, limit]);

  // Display newest rows first
  const rows = useMemo(() => [...logs].reverse(), [logs]);

  const columns: { key: keyof SiteLogPoint; label: string; decimals?: number }[] = useMemo(() => {
    switch (activeTab) {
      case 'pln':
        return [
          { key: 'plnVr', label: 'V-R (V)', decimals: 1 },
          { key: 'plnVs', label: 'V-S (V)', decimals: 1 },
          { key: 'plnVt', label: 'V-T (V)', decimals: 1 },
          { key: 'plnIr', label: 'I-R (A)', decimals: 1 },
          { key: 'plnIs', label: 'I-S (A)', decimals: 1 },
          { key: 'plnIt', label: 'I-T (A)', decimals: 1 },
        ];
      case 'rectifier':
        return [
          { key: 'vdcOutput', label: 'VDC OUTPUT (V)', decimals: 2 },
          { key: 'rectifierCurrent', label: 'I-RECTIFIER (A)', decimals: 1 },
        ];
      case 'genset':
        return [
          { key: 'gensetVr', label: 'V-R (V)', decimals: 1 },
          { key: 'gensetVs', label: 'V-S (V)', decimals: 1 },
          { key: 'gensetVt', label: 'V-T (V)', decimals: 1 },
          { key: 'gensetIr', label: 'I-R (A)', decimals: 1 },
          { key: 'gensetIs', label: 'I-S (A)', decimals: 1 },
          { key: 'gensetIt', label: 'I-T (A)', decimals: 1 },
        ];
      case 'bms':
        return [
          { key: 'bmsAvgVolt', label: 'AVG VOLT (V)', decimals: 2 },
          { key: 'bmsAvgCurr', label: 'AVG CURR (A)', decimals: 2 },
          { key: 'bmsAvgSoc', label: 'AVG SOC (%)', decimals: 1 },
          { key: 'bmsAvgTemp', label: 'AVG TEMP (°C)', decimals: 1 },
        ];
      case 'load':
        return [
          { key: 'loadCurrent', label: 'LOAD CURRENT (A)', decimals: 1 },
          { key: 'loadPower', label: 'LOAD POWER (kW)', decimals: 2 },
        ];
    }
  }, [activeTab]);

  const handleExportCsv = () => {
    if (rows.length === 0) return;

    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const headers = ['WAKTU', ...columns.map((c) => c.label)];
    const csvLines = [headers.map(escapeCsv).join(',')];

    for (const row of rows) {
      const waktu = String(row.dateLabel ?? row.time ?? '');
      const vals = columns.map((col) => {
        const raw = row[col.key];
        const num = typeof raw === 'number' ? raw : Number(raw);
        return Number.isFinite(num) ? num.toFixed(col.decimals ?? 1) : '-';
      });
      csvLines.push([waktu, ...vals].map(escapeCsv).join(','));
    }

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    link.href = url;
    link.download = `logs_${data.siteInfo.siteName}_${activeTab}_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className={`rounded-3xl p-5 transition-colors duration-300 ${
        isNight ? 'liquid-glass-night text-zinc-100' : 'liquid-glass-day text-zinc-900'
      }`}
    >
      {/* Header Row matching reference ("Log Parameter Telemetri" + "Total Record: N") */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <Table2 className={`w-4 h-4 ${isNight ? 'text-zinc-300' : 'text-zinc-700'}`} />
          <div>
            <h2 className="text-sm font-bold tracking-tight">
              Log Parameter Telemetri
            </h2>
            <span className="text-[11px] font-mono text-zinc-500">
              Site: {data.siteInfo.siteName}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Component Tabs */}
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

          {/* Limit Selector */}
          <div
            className={`inline-flex items-center gap-1 p-1 rounded-xl text-[11px] font-mono ${
              isNight ? 'liquid-glass-night-inset' : 'liquid-glass-day-inset'
            }`}
          >
            {LIMIT_OPTIONS.map((opt) => (
              <button
                key={opt}
                onClick={() => setLimit(opt)}
                className={`px-2 py-0.5 rounded-md transition-colors ${
                  limit === opt
                    ? isNight
                      ? 'bg-zinc-700 text-white font-bold'
                      : 'bg-zinc-800 text-white font-bold'
                    : isNight
                    ? 'text-zinc-400 hover:text-zinc-200'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          {/* Total Record Indicator */}
          <span className="text-xs font-mono text-zinc-400">
            Total Record: <strong className={isNight ? 'text-zinc-200' : 'text-zinc-800'}>{rows.length}</strong>
          </span>

          {/* Export CSV Button */}
          <button
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-40 ${
              isNight
                ? 'bg-zinc-200 text-zinc-900 border-white hover:bg-white'
                : 'bg-zinc-900 text-white border-zinc-900 hover:bg-zinc-800'
            }`}
            title={`Export logs ${activeTab.toUpperCase()} ke CSV`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Numeric Telemetry Log Table */}
      <div
        className={`rounded-2xl overflow-hidden ${
          isNight ? 'liquid-glass-night-inset' : 'liquid-glass-day-inset'
        }`}
      >
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-xs font-mono border-collapse">
            <thead
              className={`sticky top-0 z-10 border-b ${
                isNight
                  ? 'bg-[#1a1a1e] border-white/10 text-zinc-400'
                  : 'bg-[#f1f2f5] border-black/10 text-zinc-600'
              }`}
            >
              <tr>
                <th className="text-left py-3 px-4 font-bold uppercase tracking-wider text-[11px]">
                  WAKTU
                </th>
                {columns.map((col) => (
                  <th
                    key={String(col.key)}
                    className="text-left py-3 px-4 font-bold uppercase tracking-wider text-[11px] whitespace-nowrap"
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={`divide-y ${isNight ? 'divide-white/5' : 'divide-black/5'}`}>
              {rows.map((row, idx) => (
                <tr
                  key={`${row.timestamp}-${idx}`}
                  className={`transition-colors ${
                    isNight ? 'hover:bg-white/[0.03]' : 'hover:bg-black/[0.03]'
                  }`}
                >
                  <td
                    className={`py-3 px-4 whitespace-nowrap ${
                      isNight ? 'text-zinc-300' : 'text-zinc-700'
                    }`}
                  >
                    {row.dateLabel ?? row.time}
                  </td>
                  {columns.map((col) => {
                    const raw = row[col.key];
                    const num = typeof raw === 'number' ? raw : Number(raw);
                    const formatted = Number.isFinite(num)
                      ? num.toFixed(col.decimals ?? 1)
                      : '-';
                    return (
                      <td
                        key={String(col.key)}
                        className={`py-3 px-4 whitespace-nowrap font-medium ${
                          isNight ? 'text-zinc-100' : 'text-zinc-900'
                        }`}
                      >
                        {formatted}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// API Service for connecting to Django backend
import { DashboardData, SiteOverview, SiteLogPoint } from '@/types';
import { getMockSites, getMockDashboardData } from './mockData';

// Dynamic API Base URL resolver that works both in local dev and on VPS
export const getApiBaseUrl = (): string => {
  if (typeof window !== 'undefined') {
    if (process.env.NEXT_PUBLIC_API_URL) {
      return process.env.NEXT_PUBLIC_API_URL;
    }
    // If running locally in development (Next.js typically on port 3000)
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      if (window.location.port === '3000') {
        return 'http://localhost:8000/api';
      }
    }
    // On production VPS (behind Nginx reverse proxy routing /api -> Django)
    return `${window.location.origin}/api`;
  }
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
};

export class RectifierAPI {
  static backendAvailable: boolean = true;

  /**
   * Fetch all monitored sites overview
   */
  static async getSites(): Promise<SiteOverview[]> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);

      const response = await fetch(`${getApiBaseUrl()}/rectifier/sites/`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.warn('Backend returned non-OK for sites list, using simulated data');
        this.backendAvailable = false;
        return getMockSites();
      }

      const sites = (await response.json()) as SiteOverview[];
      if (!sites || sites.length === 0) {
        return getMockSites();
      }

      this.backendAvailable = true;
      return sites;
    } catch (error) {
      console.warn('Backend unreachable (Django offline), falling back to realistic simulation mode');
      this.backendAvailable = false;
      return getMockSites();
    }
  }

  /**
   * Fetch latest dashboard data for a specific site or overall latest
   */
  static async getDashboardData(siteName?: string): Promise<DashboardData> {
    try {
      const baseUrl = getApiBaseUrl();
      const url = siteName
        ? `${baseUrl}/rectifier/dashboard/?site_name=${encodeURIComponent(siteName)}`
        : `${baseUrl}/rectifier/dashboard/`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        this.backendAvailable = false;
        return getMockDashboardData(siteName);
      }

      const data = await response.json();
      if (!data || !data.siteInfo) {
        return getMockDashboardData(siteName);
      }

      this.backendAvailable = true;
      return data as DashboardData;
    } catch (error) {
      this.backendAvailable = false;
      return getMockDashboardData(siteName);
    }
  }

  /**
   * Fetch latest single record
   */
  static async getLatest() {
    try {
      const response = await fetch(`${getApiBaseUrl()}/rectifier/latest/`, {
        cache: 'no-store',
      });

      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      return null;
    }
  }

  /**
   * Fetch historical component logs for a site (with realistic fallback if < 2 points)
   */
  static async getSiteLogs(
    siteName: string,
    fallback: DashboardData,
    limit: number = 24
  ): Promise<SiteLogPoint[]> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);
      const url = `${getApiBaseUrl()}/rectifier/chart_data/?site_name=${encodeURIComponent(siteName)}&limit=${limit}`;
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
      clearTimeout(timeoutId);

      if (response.ok) {
        const json = await response.json();
        if (Array.isArray(json?.points) && json.points.length >= 2) {
          return json.points as SiteLogPoint[];
        }
      }
    } catch {
      // Fallback below
    }

    // Generate deterministic 20-point time-series based on current site snapshot
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const now = Date.now();
    const { pln, genset } = fallback.powerSources;
    const { rectifier, battery } = fallback;
    const basePlnV = pln.status !== 'Blackout' && pln.voltage > 50 ? pln.voltage : 0;
    const basePlnI = basePlnV > 0 ? pln.current : 0;
    const baseGenV = genset.status === 'Hidup' || genset.voltage > 50 ? genset.voltage : 0;
    const baseGenI = baseGenV > 0 ? genset.current : 0;
    const baseBatV = battery.banks[0]?.voltage ?? 53.35;
    const baseBatT = battery.banks[0]?.temp ?? 28.5;

    return Array.from({ length: limit }, (_, i) => {
      const t = new Date(now - (limit - 1 - i) * 60_000);
      const wave = Math.sin(i * 0.6);
      const wave2 = Math.cos(i * 0.5);
      const hh = String(t.getHours()).padStart(2, '0');
      const mm = String(t.getMinutes()).padStart(2, '0');
      const dateLabel = `${t.getDate()} ${months[t.getMonth()]}, ${hh}.${mm}`;
      const vdc = Number((rectifier.vdcOutput + wave * 0.12).toFixed(2));
      const loadC = Number(Math.max(0, rectifier.loadCurrent + wave * 1.4).toFixed(1));
      return {
        time: `${hh}:${mm}`,
        dateLabel,
        timestamp: t.getTime(),
        plnVr: basePlnV > 0 ? Number((basePlnV + wave * 1.1).toFixed(1)) : 0,
        plnVs: basePlnV > 0 ? Number(((pln.voltageL2 ?? basePlnV) + wave2 * 1.0).toFixed(1)) : 0,
        plnVt: basePlnV > 0 ? Number(((pln.voltageL3 ?? basePlnV) - wave * 0.9).toFixed(1)) : 0,
        plnIr: basePlnI > 0 ? Number((basePlnI + wave * 0.5).toFixed(1)) : 0,
        plnIs: basePlnI > 0 ? Number(((pln.currentL2 ?? basePlnI) + wave2 * 0.4).toFixed(1)) : 0,
        plnIt: basePlnI > 0 ? Number(((pln.currentL3 ?? basePlnI) - wave * 0.4).toFixed(1)) : 0,
        vdcOutput: vdc,
        rectifierCurrent: Number(Math.max(0, rectifier.rectifierCurrent + wave * 1.3).toFixed(1)),
        gensetVr: baseGenV > 0 ? Number((baseGenV + wave * 0.8).toFixed(1)) : 0,
        gensetVs: baseGenV > 0 ? Number(((genset.voltageL2 ?? baseGenV) + wave2 * 0.7).toFixed(1)) : 0,
        gensetVt: baseGenV > 0 ? Number(((genset.voltageL3 ?? baseGenV) - wave * 0.7).toFixed(1)) : 0,
        gensetIr: baseGenI > 0 ? Number((baseGenI + wave * 0.4).toFixed(1)) : 0,
        gensetIs: baseGenI > 0 ? Number(((genset.currentL2 ?? baseGenI) + wave2 * 0.4).toFixed(1)) : 0,
        gensetIt: baseGenI > 0 ? Number(((genset.currentL3 ?? baseGenI) - wave * 0.3).toFixed(1)) : 0,
        bmsAvgVolt: Number((baseBatV + wave * 0.06).toFixed(2)),
        bmsAvgCurr: Number((Math.abs(rectifier.batteryCurrent) + Math.abs(wave2) * 0.2).toFixed(2)),
        bmsAvgSoc: Number(Math.min(100, Math.max(0, battery.socAvg + wave * 0.3)).toFixed(1)),
        bmsAvgTemp: Number((baseBatT + wave2 * 0.25).toFixed(1)),
        loadCurrent: loadC,
        loadPower: Number(((vdc * loadC) / 1000).toFixed(2)),
      };
    });
  }

  /**
   * Fetch statistics
   */
  static async getStats() {
    try {
      const response = await fetch(`${getApiBaseUrl()}/rectifier/stats/`, {
        cache: 'no-store',
      });

      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      return null;
    }
  }

  /**
   * Fetch chart data
   */
  static async getChartData(limit: number = 50) {
    try {
      const response = await fetch(
        `${getApiBaseUrl()}/rectifier/chart_data/?limit=${limit}`,
        {
          cache: 'no-store',
        }
      );

      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      return null;
    }
  }

  /**
   * Fetch all data with limit
   */
  static async getAllData(limit: number = 100) {
    try {
      const response = await fetch(
        `${getApiBaseUrl()}/rectifier/?limit=${limit}`,
        {
          cache: 'no-store',
        }
      );

      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      return null;
    }
  }
}

export default RectifierAPI;

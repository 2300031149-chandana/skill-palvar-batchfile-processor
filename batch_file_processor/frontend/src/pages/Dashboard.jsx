import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { FileText, Database, Activity, Clock, Loader2, Sliders, ArrowDown, RefreshCw } from 'lucide-react';
import {
    PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
    CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend
} from 'recharts';

export default function Dashboard() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const { user } = useAuth();

    const fetchStats = async (silent = false) => {
        if (!silent) setLoading(true);
        else setRefreshing(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('http://localhost:5000/api/dashboard/stats', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setStats(res.data);
        } catch {
            toast.error('Failed to load dashboard statistics');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchStats(refreshKey > 0); // silent refresh after first load
    }, [refreshKey]);

    // Auto-reload whenever user navigates back to this tab
    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === 'visible') {
                setRefreshKey(k => k + 1);
            }
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, []);

    const COLORS = ['#14b8a6', '#3b82f6', '#f59e0b', '#ef4444'];
    const tooltipStyle = { borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-fade-in relative z-10">

            {/* Header */}
            <div className="flex items-start justify-between">
                <div>
                    <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-gray-900 to-gray-500 dark:from-white dark:to-gray-400">
                        Dashboard Overview
                    </h1>
                    <p className="text-gray-500 dark:text-dark-muted mt-2">Metrics and analytics for processed files</p>
                </div>
                <button
                    onClick={() => setRefreshKey(k => k + 1)}
                    disabled={refreshing}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl border border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-border transition-colors text-sm font-medium disabled:opacity-60 shrink-0"
                    title="Refresh stats"
                >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                    {refreshing ? 'Refreshing…' : 'Refresh'}
                </button>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="card p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform duration-300">
                    <div className="p-4 bg-gradient-to-br from-primary-500 to-primary-600 dark:from-primary-600 dark:to-primary-800 text-white rounded-2xl shadow-lg shadow-primary-500/30">
                        <FileText className="w-7 h-7" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-dark-muted mb-1">Total Files</p>
                        <p className="text-3xl font-bold text-gray-900 dark:text-white">{stats?.totalFiles?.toLocaleString() || 0}</p>
                    </div>
                </div>

                <div className="card p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform duration-300">
                    <div className="p-4 bg-gradient-to-br from-blue-500 to-blue-600 dark:from-blue-600 dark:to-blue-800 text-white rounded-2xl shadow-lg shadow-blue-500/30">
                        <Database className="w-7 h-7" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-dark-muted mb-1">Records Processed</p>
                        <p className="text-3xl font-bold text-gray-900 dark:text-white">{stats?.totalRows?.toLocaleString() || 0}</p>
                    </div>
                </div>

                <div className="card p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform duration-300">
                    <div className="p-4 bg-gradient-to-br from-green-400 to-green-500 dark:from-green-500 dark:to-green-700 text-white rounded-2xl shadow-lg shadow-green-500/30">
                        <Activity className="w-7 h-7" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-dark-muted mb-1">System Status</p>
                        <p className="text-2xl font-bold text-green-500 dark:text-green-400">Active</p>
                    </div>
                </div>

                <div className="card p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform duration-300">
                    <div className="p-4 bg-gradient-to-br from-purple-500 to-purple-600 dark:from-purple-600 dark:to-purple-800 text-white rounded-2xl shadow-lg shadow-purple-500/30">
                        <Clock className="w-7 h-7" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-dark-muted mb-1">Last Activity</p>
                        <p className="text-xl font-bold text-gray-900 dark:text-white truncate">
                            {stats?.uploadTrends?.length > 0
                                ? stats.uploadTrends[stats.uploadTrends.length - 1].date
                                : 'Today'}
                        </p>
                    </div>
                </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Upload Activity Bar Chart */}
                <div className="card p-7 lg:col-span-2">
                    <div className="flex items-center justify-between mb-8">
                        <h3 className="text-xl font-bold text-gray-900 dark:text-white">Upload Activity</h3>
                        <span className="text-xs font-medium bg-gray-100 dark:bg-dark-border text-gray-600 dark:text-gray-300 px-3 py-1.5 rounded-full">Last 7 Days</span>
                    </div>
                    <div className="h-[320px] w-full">
                        {stats?.uploadTrends?.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={stats.uploadTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 13 }} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 13 }} />
                                    <RechartsTooltip cursor={{ fill: 'rgba(20,184,166,0.08)' }} contentStyle={tooltipStyle} />
                                    <Bar dataKey="uploads" name="Files Uploaded" fill="#14b8a6" radius={[6, 6, 0, 0]} barSize={48} />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-200 dark:border-dark-border rounded-2xl bg-gray-50/50 dark:bg-dark-card/50">
                                <Activity className="w-10 h-10 mb-3 text-gray-300 dark:text-gray-600" />
                                <p>No activity data in the last week</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* File Distribution Pie Chart */}
                <div className="card p-7 flex flex-col">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">File Distribution</h3>
                    <p className="text-sm text-gray-500 dark:text-dark-muted mb-6">Breakdown by file extension</p>
                    <div className="flex-1 min-h-[300px] w-full">
                        {stats?.fileTypeDistribution?.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={stats.fileTypeDistribution}
                                        cx="50%" cy="45%"
                                        innerRadius={75} outerRadius={105}
                                        paddingAngle={4} dataKey="value"
                                        stroke="none"
                                        animationDuration={1000} animationEasing="ease-out"
                                    >
                                        {stats.fileTypeDistribution.map((_, i) => (
                                            <Cell key={`c-${i}`} fill={COLORS[i % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <RechartsTooltip contentStyle={tooltipStyle} itemStyle={{ color: '#374151', fontWeight: 500 }} />
                                    <Legend verticalAlign="bottom" height={36} iconType="circle" iconSize={12}
                                        wrapperStyle={{ paddingTop: '30px', fontSize: '14px', fontWeight: 500 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-full flex items-center justify-center text-gray-400 border-2 border-dashed border-gray-200 dark:border-dark-border rounded-2xl bg-gray-50/50 dark:bg-dark-card/50 mt-4">
                                No distribution data
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ------------------------------------------------------------------ */}
            {/* Preprocessing Engine Stats                                          */}
            {/* ------------------------------------------------------------------ */}
            <div className="card p-7">
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-gradient-to-br from-orange-400 to-orange-500 rounded-xl text-white shadow-lg shadow-orange-400/30">
                        <Sliders className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-gray-900 dark:text-white">Preprocessing Engine Stats</h3>
                        <p className="text-sm text-gray-500 dark:text-dark-muted">Rows before and after preprocessing for each file</p>
                    </div>
                </div>

                {stats?.preprocessingStats?.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 dark:bg-dark-border/40 border-y border-gray-100 dark:border-dark-border text-sm font-semibold text-gray-600 dark:text-gray-300">
                                    <th className="py-3 px-4 rounded-tl-xl">File</th>
                                    <th className="py-3 px-4 text-center">Type</th>
                                    <th className="py-3 px-4 text-center">Rows Before</th>
                                    <th className="py-3 px-4 text-center">
                                        <span className="inline-flex items-center gap-1">
                                            <ArrowDown className="w-3.5 h-3.5 text-orange-500" />
                                            Rows After
                                        </span>
                                    </th>
                                    <th className="py-3 px-4 text-center">Removed</th>
                                    <th className="py-3 px-4 rounded-tr-xl">Cleaned %</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
                                {stats.preprocessingStats.map(file => {
                                    const before = file.rows_before;
                                    const after = file.rows_after;
                                    const removed = file.rows_removed;
                                    const pct = (before && before > 0)
                                        ? Math.round((removed / before) * 100)
                                        : null;

                                    return (
                                        <tr key={file.file_id} className="hover:bg-gray-50/60 dark:hover:bg-dark-border/20 transition-colors">
                                            <td className="py-3.5 px-4">
                                                <span
                                                    className="font-medium text-gray-800 dark:text-gray-200 truncate block max-w-[200px]"
                                                    title={file.file_name}
                                                >
                                                    {file.file_name}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-center">
                                                <span className="uppercase text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider bg-gray-100 dark:bg-dark-border px-2 py-1 rounded-md">
                                                    {file.file_type}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-center font-mono font-medium text-gray-600 dark:text-gray-300">
                                                {before != null
                                                    ? before.toLocaleString()
                                                    : <span className="text-gray-400">—</span>}
                                            </td>
                                            <td className="py-3.5 px-4 text-center font-mono font-bold text-green-600 dark:text-green-400">
                                                {after.toLocaleString()}
                                            </td>
                                            <td className="py-3.5 px-4 text-center font-mono text-red-500 dark:text-red-400">
                                                {removed != null
                                                    ? removed > 0 ? `-${removed.toLocaleString()}` : '0'
                                                    : <span className="text-gray-400">—</span>}
                                            </td>
                                            <td className="py-3.5 px-4">
                                                {pct != null ? (
                                                    <div className="flex items-center gap-2">
                                                        <div className="flex-1 h-2 bg-gray-100 dark:bg-dark-border rounded-full overflow-hidden min-w-[60px]">
                                                            <div
                                                                className="h-full rounded-full bg-gradient-to-r from-orange-400 to-red-500 transition-all duration-500"
                                                                style={{ width: `${Math.min(pct, 100)}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 w-9 text-right">
                                                            {pct}%
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-400 text-sm">—</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="p-12 text-center border-2 border-dashed border-gray-200 dark:border-dark-border rounded-2xl bg-gray-50/50 dark:bg-dark-card/50 text-gray-400">
                        <Sliders className="w-10 h-10 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
                        <p className="font-medium">No preprocessing data yet</p>
                        <p className="text-sm mt-1">Upload and process files to see stats here</p>
                    </div>
                )}
            </div>

        </div>
    );
}

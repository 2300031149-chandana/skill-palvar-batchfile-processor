import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { ArrowLeft, FileText, CheckCircle, Database, Hash, FileJson, Loader2, Download, BarChart as BarChartIcon, Activity, PieChart as PieChartIcon } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, Legend, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function FileDetails() {
    const { id } = useParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [downloadFormat, setDownloadFormat] = useState('csv');
    const [chartType, setChartType] = useState('bar');

    useEffect(() => {
        const fetchDetails = async () => {
            try {
                const token = localStorage.getItem('token');
                const res = await axios.get(`http://localhost:5000/api/files/${id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setData(res.data);
            } catch (error) {
                toast.error('Failed to load file details');
            } finally {
                setLoading(false);
            }
        };
        fetchDetails();
    }, [id]);

    if (loading) return (
        <div className="flex justify-center items-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
        </div>
    );

    const handleDownload = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(`http://localhost:5000/api/files/${id}/download?format=${downloadFormat}`, {
                headers: { Authorization: `Bearer ${token}` },
                responseType: 'blob'
            });

            const contentDisposition = res.headers['content-disposition'];
            let filename = `cleaned_${file?.file_name || 'output'}`;
            if (contentDisposition) {
                const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
                if (filenameMatch && filenameMatch.length === 2) filename = filenameMatch[1];
            }

            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            toast.success('File downloaded successfully!');
        } catch (error) {
            toast.error('Failed to download the file');
        }
    };

    if (!data || !data.file) return (
        <div className="text-center p-12">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">File not found</h2>
            <Link to="/files" className="text-primary-600 hover:underline mt-4 inline-block">Back to My Files</Link>
        </div>
    );

    const { file, results } = data;

    const renderCsvResults = () => {
        if (!results || !results.summary) return <p className="text-gray-500">No data available yet</p>;

        const chartData = Object.keys(results.summary).map(key => ({
            name: key,
            total: results.summary[key].total,
            average: Number(results.summary[key].average.toFixed(2))
        })).slice(0, 10);

        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="card p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform duration-300">
                        <div className="p-4 bg-gradient-to-br from-primary-500 to-primary-600 dark:from-primary-600 dark:to-primary-800 text-white rounded-2xl shadow-lg shadow-primary-500/30">
                            <Database className="w-7 h-7" />
                        </div>
                        <div>
                            <span className="text-gray-500 dark:text-dark-muted text-sm font-medium mb-1 block">Total Rows</span>
                            <span className="text-3xl font-bold text-gray-900 dark:text-white">{results.total_rows?.toLocaleString() || 0}</span>
                        </div>
                    </div>
                    <div className="card p-6 flex items-center gap-5 hover:-translate-y-1 transition-transform duration-300">
                        <div className="p-4 bg-gradient-to-br from-blue-500 to-blue-600 dark:from-blue-600 dark:to-blue-800 text-white rounded-2xl shadow-lg shadow-blue-500/30">
                            <Hash className="w-7 h-7" />
                        </div>
                        <div>
                            <span className="text-gray-500 dark:text-dark-muted text-sm font-medium mb-1 block">Columns Detected</span>
                            <span className="text-3xl font-bold text-gray-900 dark:text-white">{results.columns_count || results.headers?.length || 0}</span>
                        </div>
                    </div>
                </div>

                {chartData.length > 0 && (
                    <div className="card p-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Numeric Columns Averages</h3>
                            <div className="flex bg-gray-100 dark:bg-dark-bg p-1 rounded-lg">
                                <button
                                    onClick={() => setChartType('bar')}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${chartType === 'bar' ? 'bg-white dark:bg-dark-card text-primary-600 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                >
                                    <BarChartIcon className="w-4 h-4" /> Bar
                                </button>
                                <button
                                    onClick={() => setChartType('line')}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${chartType === 'line' ? 'bg-white dark:bg-dark-card text-primary-600 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                >
                                    <Activity className="w-4 h-4" /> Line
                                </button>
                                <button
                                    onClick={() => setChartType('pie')}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${chartType === 'pie' ? 'bg-white dark:bg-dark-card text-primary-600 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                                >
                                    <PieChartIcon className="w-4 h-4" /> Pie
                                </button>
                            </div>
                        </div>
                        <div className="h-80 w-full relative">
                            <ResponsiveContainer width="100%" height="100%">
                                {chartType === 'bar' && (
                                    <BarChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" className="dark:stroke-dark-border" />
                                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#6b7280' }} className="dark:text-dark-muted" />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6b7280' }} className="dark:text-dark-muted" />
                                        <RechartsTooltip cursor={{ fill: 'rgba(20, 184, 166, 0.1)' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', background: 'var(--tw-colors-white)', color: '#111827' }} />
                                        <Bar dataKey="average" fill="#14b8a6" radius={[4, 4, 0, 0]} barSize={40} />
                                    </BarChart>
                                )}
                                {chartType === 'line' && (
                                    <LineChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" className="dark:stroke-dark-border" />
                                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#6b7280' }} className="dark:text-dark-muted" />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6b7280' }} className="dark:text-dark-muted" />
                                        <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', background: 'var(--tw-colors-white)', color: '#111827' }} />
                                        <Line type="monotone" dataKey="average" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                                    </LineChart>
                                )}
                                {chartType === 'pie' && (
                                    <PieChart margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                                        <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', background: 'var(--tw-colors-white)', color: '#111827' }} />
                                        <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                                        <Pie data={chartData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="average">
                                            {chartData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={['#8b5cf6', '#14b8a6', '#f59e0b', '#ec4899', '#3b82f6'][index % 5]} />
                                            ))}
                                        </Pie>
                                    </PieChart>
                                )}
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    const renderTxtResults = () => {
        if (!results) return null;
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="card p-4 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center border border-blue-200 dark:border-blue-900/50">
                            <FileText className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-dark-muted">Total Words</p>
                            <p className="text-2xl font-bold text-gray-900 dark:text-white">{results.word_count?.toLocaleString() || 0}</p>
                        </div>
                    </div>
                    <div className="card p-4 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-purple-100 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center border border-purple-200 dark:border-purple-900/50">
                            <span className="text-xl font-bold">Aa</span>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-dark-muted">Characters</p>
                            <p className="text-2xl font-bold text-gray-900 dark:text-white">{results.character_count?.toLocaleString() || 0}</p>
                        </div>
                    </div>
                    <div className="card p-4 flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-pink-100 dark:bg-pink-900/30 text-pink-600 flex items-center justify-center border border-pink-200 dark:border-pink-900/50">
                            <Hash className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-dark-muted">Lines</p>
                            <p className="text-2xl font-bold text-gray-900 dark:text-white">{results.line_count?.toLocaleString() || 0}</p>
                        </div>
                    </div>
                </div>

                {results.frequent_words && results.frequent_words.length > 0 && (
                    <div className="card p-6">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">Most Frequent Words</h3>
                        <div className="flex flex-wrap gap-3">
                            {results.frequent_words.map((w, idx) => (
                                <div key={idx} className="bg-white dark:bg-dark-bg border border-gray-200 dark:border-dark-border px-4 py-2 rounded-lg flex items-center gap-3 shadow-sm hover:shadow transition-shadow">
                                    <span className="font-medium text-gray-800 dark:text-gray-200 text-sm">{w.word}</span>
                                    <span className="text-xs bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 font-bold px-2 py-1 rounded-full">{w.count}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        );
    };

    const renderJsonResults = () => {
        if (!results) return null;
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="card p-6 border-l-4 border-l-green-500 flex flex-col justify-center">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                                <CheckCircle className="w-5 h-5 text-green-500" />
                            </div>
                            <span className="font-bold text-gray-900 dark:text-white text-lg">Valid JSON</span>
                        </div>
                        <p className="text-sm text-gray-500 dark:text-dark-muted">Syntax parsed completely</p>
                    </div>
                    <div className="card p-6 flex flex-col justify-center hover:-translate-y-1 transition-transform duration-300">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="p-2 bg-primary-100 dark:bg-primary-900/40 rounded-lg">
                                <Database className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                            </div>
                            <span className="font-medium text-gray-500 dark:text-dark-muted text-sm">Total Objects</span>
                        </div>
                        <p className="text-4xl font-black text-gray-900 dark:text-white">{results.total_objects?.toLocaleString()}</p>
                    </div>
                    <div className="card p-6 flex flex-col justify-center hover:-translate-y-1 transition-transform duration-300">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="p-2 bg-indigo-100 dark:bg-indigo-900/40 rounded-lg">
                                <FileJson className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                            </div>
                            <span className="font-medium text-gray-500 dark:text-dark-muted text-sm">Nesting Depth</span>
                        </div>
                        <p className="text-4xl font-black text-gray-900 dark:text-white">{results.nested_levels}</p>
                    </div>
                </div>

                {results.extracted_keys && (
                    <div className="card p-6">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Extracted Keys (Sample)</h3>
                        <div className="flex flex-wrap gap-2 bg-gray-50 dark:bg-dark-bg p-4 rounded-lg border border-gray-100 dark:border-dark-border">
                            {results.extracted_keys.map((k, idx) => (
                                <span key={idx} className="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 font-mono text-xs px-2.5 py-1.5 rounded border border-indigo-100 dark:border-indigo-900/50 shadow-sm">
                                    {k}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-dark-border">
                <div className="flex items-center gap-4">
                    <Link to="/files" className="p-2 bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-lg shadow-sm hover:bg-gray-50 dark:hover:bg-dark-border transition-colors">
                        <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white truncate max-w-xl">{file.file_name}</h1>
                        <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-dark-muted mt-1.5">
                            <span className="uppercase font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-dark-border text-gray-700 dark:text-gray-300 text-xs tracking-wider">{file.file_type}</span>
                            <span>•</span>
                            <span>{new Date(file.upload_time).toLocaleString()}</span>
                            <span>•</span>
                            <span className="capitalize text-green-600 font-medium flex items-center gap-1">
                                {file.processed_status === 'done' && <CheckCircle className="w-4 h-4" />}
                                {file.processed_status}
                            </span>
                        </div>
                    </div>
                </div>

                {file.processed_status === 'done' && (
                    <div className="flex items-center gap-3">
                        <select
                            value={downloadFormat}
                            onChange={(e) => setDownloadFormat(e.target.value)}
                            className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 px-3 py-2.5 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500/50 outline-none cursor-pointer font-medium"
                        >
                            <option value="csv">CSV Format</option>
                            <option value="json">JSON Format</option>
                            <option value="txt">TXT Format</option>
                        </select>
                        <button
                            onClick={handleDownload}
                            className="bg-gradient-to-r flex items-center gap-2 from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 text-white px-5 py-2.5 rounded-xl shadow-lg shadow-primary-500/30 hover:-translate-y-1 transition-all duration-300"
                        >
                            <Download className="w-5 h-5" />
                            <span className="font-semibold text-sm tracking-wide">Download</span>
                        </button>
                    </div>
                )}
            </div>

            {file.processed_status === 'processing' && (
                <div className="card p-16 flex flex-col items-center justify-center text-center">
                    <Loader2 className="w-12 h-12 text-primary-500 animate-spin mb-4" />
                    <h3 className="text-xl font-medium text-gray-900 dark:text-white">Processing File...</h3>
                    <p className="text-gray-500 dark:text-dark-muted mt-2 max-w-md">Data is still being analyzed by the backend. Once complete, statistics and charts will appear here.</p>
                </div>
            )}

            {file.processed_status === 'done' && (
                <div className="pt-2">
                    {file.file_type === 'csv' && renderCsvResults()}
                    {file.file_type === 'txt' && renderTxtResults()}
                    {file.file_type === 'json' && renderJsonResults()}
                </div>
            )}

            {file.processed_status === 'error' && (
                <div className="card p-12 text-center border-red-200 bg-red-50 dark:bg-red-900/10 text-red-600">
                    <h3 className="text-lg font-bold mb-2">Processing Failed</h3>
                    <p>There was an error while trying to read and analyze this file. Ensure the file format matches its extension.</p>
                </div>
            )}
        </div>
    );
}

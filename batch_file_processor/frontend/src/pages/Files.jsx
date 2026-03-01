import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import {
    Search, Trash2, FileText, ChevronRight, Loader2,
    Filter, FileType, Download, X, AlertTriangle
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function Files() {
    const [files, setFiles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [isExporting, setIsExporting] = useState(false);
    const [downloadingId, setDownloadingId] = useState(null);

    // Delete confirmation modal state
    const [deleteModal, setDeleteModal] = useState({ open: false, fileId: null, fileName: '' });
    const [isDeleting, setIsDeleting] = useState(false);

    const { user } = useAuth();
    const autoRefreshRef = useRef(null);

    // -----------------------------------------------------------------------
    // Fetch files
    // -----------------------------------------------------------------------
    const fetchFiles = useCallback(async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const token = localStorage.getItem('token');
            const res = await axios.get(
                `http://localhost:5000/api/files?search=${search}&type=${typeFilter}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setFiles(res.data.files);
        } catch {
            if (!silent) toast.error('Failed to load files');
        } finally {
            if (!silent) setLoading(false);
        }
    }, [search, typeFilter]);

    // Debounced initial fetch
    useEffect(() => {
        const t = setTimeout(() => fetchFiles(), 500);
        return () => clearTimeout(t);
    }, [fetchFiles]);

    // Auto-refresh every 3 s while any file is still processing
    useEffect(() => {
        const hasProcessing = files.some(f => f.processed_status === 'processing');
        if (hasProcessing) {
            autoRefreshRef.current = setInterval(() => fetchFiles(true), 3000);
        } else {
            clearInterval(autoRefreshRef.current);
        }
        return () => clearInterval(autoRefreshRef.current);
    }, [files, fetchFiles]);

    // -----------------------------------------------------------------------
    // Delete (with modal)
    // -----------------------------------------------------------------------
    const openDeleteModal = (id, name, e) => {
        e.preventDefault();
        e.stopPropagation();
        setDeleteModal({ open: true, fileId: id, fileName: name });
    };

    const confirmDelete = async () => {
        setIsDeleting(true);
        try {
            const token = localStorage.getItem('token');
            await axios.delete(`http://localhost:5000/api/files/${deleteModal.fileId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('File deleted');
            setSelectedFiles(prev => prev.filter(id => id !== deleteModal.fileId));
            setDeleteModal({ open: false, fileId: null, fileName: '' });
            fetchFiles();
        } catch {
            toast.error('Failed to delete file');
        } finally {
            setIsDeleting(false);
        }
    };

    // -----------------------------------------------------------------------
    // Individual file download (cleaned)
    // -----------------------------------------------------------------------
    const handleDownloadSingle = async (fileId, fileName, e) => {
        e.preventDefault();
        e.stopPropagation();
        setDownloadingId(fileId);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get(
                `http://localhost:5000/api/files/${fileId}/download`,
                { headers: { Authorization: `Bearer ${token}` }, responseType: 'blob' }
            );
            const cd = res.headers['content-disposition'];
            let name = fileName.replace(/\.[^.]+$/, '') + '_cleaned.csv';
            if (cd) {
                const m = cd.match(/filename="?([^"]+)"?/);
                if (m) name = m[1];
            }
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const a = document.createElement('a');
            a.href = url;
            a.setAttribute('download', name);
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            toast.success('File downloaded!');
        } catch {
            toast.error('Failed to download file');
        } finally {
            setDownloadingId(null);
        }
    };

    // -----------------------------------------------------------------------
    // Multi-select helpers
    // -----------------------------------------------------------------------
    const toggleSelection = (id) =>
        setSelectedFiles(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

    const toggleAll = () =>
        setSelectedFiles(selectedFiles.length === files.length ? [] : files.map(f => f.file_id));

    // -----------------------------------------------------------------------
    // Merge & Export
    // -----------------------------------------------------------------------
    const handleExportFiles = async () => {
        if (selectedFiles.length === 0) return;
        try {
            setIsExporting(true);
            const token = localStorage.getItem('token');
            const res = await axios.post(
                'http://localhost:5000/api/files/export',
                { fileIds: selectedFiles, format: 'csv' },
                { headers: { Authorization: `Bearer ${token}` }, responseType: 'blob' }
            );
            const cd = res.headers['content-disposition'];
            let filename = 'merged_export.csv';
            if (cd) {
                const m = cd.match(/filename="?([^"]+)"?/);
                if (m && m.length === 2) filename = m[1];
            }
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const a = document.createElement('a');
            a.href = url;
            a.setAttribute('download', filename);
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            toast.success('Merged files downloaded!');
            setSelectedFiles([]);
        } catch (error) {
            let msg = 'Failed to merge and export files';
            if (error.response?.data instanceof Blob) {
                try {
                    const t = await error.response.data.text();
                    const j = JSON.parse(t);
                    if (j.error) msg = j.error;
                } catch { }
            } else if (error.response?.data?.error) {
                msg = error.response.data.error;
            }
            toast.error(msg);
        } finally {
            setIsExporting(false);
        }
    };

    // -----------------------------------------------------------------------
    // Status badge
    // -----------------------------------------------------------------------
    const getStatusBadge = (status) => {
        const styles = {
            done: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
            processing: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
            error: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
            pending: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
        };
        return (
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium capitalize ${styles[status] ?? styles.pending}`}>
                {status === 'processing' && <Loader2 className="w-3 h-3 animate-spin" />}
                {status}
            </span>
        );
    };

    // -----------------------------------------------------------------------
    // Render
    // -----------------------------------------------------------------------
    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                        {user?.role === 'admin' ? 'All Files' : 'My Files'}
                    </h1>
                    <p className="text-gray-500 dark:text-dark-muted mt-1">Manage and view your processed files</p>
                </div>
                <Link to="/upload" className="btn-primary shrink-0">Upload New</Link>
            </div>

            {/* Table card */}
            <div className="card shadow-sm p-1">
                {/* Filters */}
                <div className="p-4 border-b border-gray-100 dark:border-dark-border flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search files..."
                            className="input-field pl-10"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="relative">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <select
                            className="input-field pl-9 pr-8 appearance-none bg-white dark:bg-dark-bg cursor-pointer"
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                        >
                            <option value="all">All Types</option>
                            <option value="csv">CSV</option>
                            <option value="txt">TXT</option>
                            <option value="json">JSON</option>
                            <option value="excel">Excel</option>
                        </select>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto min-h-[400px]">
                    {loading ? (
                        <div className="p-20 flex justify-center text-primary-500">
                            <Loader2 className="w-8 h-8 animate-spin" />
                        </div>
                    ) : files.length === 0 ? (
                        <div className="p-20 text-center text-gray-500 dark:text-dark-muted border-2 border-dashed border-gray-200 dark:border-dark-border rounded-2xl m-4 bg-gray-50/50 dark:bg-dark-card/50">
                            <FileText className="w-14 h-14 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                            <p className="text-xl font-bold text-gray-900 dark:text-white mb-2">No files found</p>
                            <p>Upload a file to see it here</p>
                            <Link to="/upload" className="btn-primary mt-6 max-w-xs mx-auto">Upload File</Link>
                        </div>
                    ) : (
                        <div className="px-1">
                            <table className="w-full text-left border-collapse whitespace-nowrap">
                                <thead>
                                    <tr className="bg-gray-50 dark:bg-dark-border/40 border-y border-gray-100 dark:border-dark-border">
                                        <th className="py-4 px-5 w-12 rounded-tl-xl text-center">
                                            <input
                                                type="checkbox"
                                                checked={selectedFiles.length === files.length && files.length > 0}
                                                onChange={toggleAll}
                                                className="w-4 h-4 text-primary-600 rounded border-gray-300 focus:ring-primary-500 cursor-pointer"
                                            />
                                        </th>
                                        <th className="py-4 px-5 font-semibold text-sm text-gray-600 dark:text-gray-300">File Name</th>
                                        <th className="py-4 px-5 font-semibold text-sm text-gray-600 dark:text-gray-300">Type</th>
                                        <th className="py-4 px-5 font-semibold text-sm text-gray-600 dark:text-gray-300">Total Rows</th>
                                        <th className="py-4 px-5 font-semibold text-sm text-gray-600 dark:text-gray-300">Status</th>
                                        <th className="py-4 px-5 font-semibold text-sm text-gray-600 dark:text-gray-300">Date</th>
                                        <th className="py-4 px-5 text-right rounded-tr-xl">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
                                    {files.map(file => (
                                        <tr
                                            key={file.file_id}
                                            className={`hover:bg-primary-50/50 dark:hover:bg-primary-900/10 transition-colors group ${selectedFiles.includes(file.file_id) ? 'bg-primary-50/30 dark:bg-primary-900/5' : ''}`}
                                        >
                                            <td className="py-4 px-5 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedFiles.includes(file.file_id)}
                                                    onChange={() => toggleSelection(file.file_id)}
                                                    className="w-4 h-4 text-primary-600 rounded border-gray-300 focus:ring-primary-500 cursor-pointer"
                                                />
                                            </td>
                                            <td className="py-4 px-5 hover:cursor-pointer" onClick={() => toggleSelection(file.file_id)}>
                                                <div className="flex items-center gap-3 w-48 lg:w-auto">
                                                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-100 to-primary-50 dark:from-primary-900/40 dark:to-primary-900/10 text-primary-600 dark:text-primary-400 flex flex-shrink-0 items-center justify-center border border-primary-100 dark:border-primary-800/30 shadow-sm">
                                                        <FileType className="w-5 h-5" />
                                                    </div>
                                                    <span className="font-semibold text-gray-900 dark:text-white block truncate" title={file.file_name}>
                                                        {file.file_name}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="py-4 px-5">
                                                <span className="uppercase text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider bg-gray-100 dark:bg-dark-border px-2 py-1 rounded-md">
                                                    {file.file_type}
                                                </span>
                                            </td>
                                            <td className="py-4 px-5 text-gray-600 dark:text-gray-300 font-medium">
                                                {(file.total_rows ?? 0).toLocaleString()}
                                            </td>
                                            <td className="py-4 px-5">
                                                {getStatusBadge(file.processed_status)}
                                            </td>
                                            <td className="py-4 px-5 text-sm text-gray-500 dark:text-gray-400">
                                                {new Date(file.upload_time).toLocaleDateString()}
                                            </td>
                                            <td className="py-4 px-5 text-right">
                                                <div className="flex items-center justify-end gap-1 lg:opacity-0 group-hover:opacity-100 transition-opacity">
                                                    {/* View details */}
                                                    <Link
                                                        to={`/files/${file.file_id}`}
                                                        className="p-2 text-primary-600 hover:bg-primary-100 dark:hover:bg-primary-900/40 rounded-lg transition-colors"
                                                        title="View Details"
                                                    >
                                                        <ChevronRight className="w-5 h-5" />
                                                    </Link>

                                                    {/* Download single file */}
                                                    <button
                                                        onClick={(e) => handleDownloadSingle(file.file_id, file.file_name, e)}
                                                        disabled={downloadingId === file.file_id || file.processed_status !== 'done'}
                                                        className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/30 dark:hover:text-green-400 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                                        title="Download Cleaned File"
                                                    >
                                                        {downloadingId === file.file_id
                                                            ? <Loader2 className="w-5 h-5 animate-spin" />
                                                            : <Download className="w-5 h-5" />}
                                                    </button>

                                                    {/* Delete */}
                                                    <button
                                                        onClick={(e) => openDeleteModal(file.file_id, file.file_name, e)}
                                                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 dark:hover:text-red-400 rounded-lg transition-colors"
                                                        title="Delete File"
                                                    >
                                                        <Trash2 className="w-5 h-5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Sticky Merge & Export bar */}
            {selectedFiles.length > 0 && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] md:w-[600px] bg-white dark:bg-dark-card border border-primary-200 dark:border-primary-900/50 shadow-2xl rounded-2xl p-4 flex items-center justify-between z-50 animate-fade-in ring-1 ring-black/5 dark:ring-white/5">
                    <div className="flex items-center gap-3">
                        <div className="bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-400 font-bold w-10 h-10 flex items-center justify-center rounded-xl">
                            {selectedFiles.length}
                        </div>
                        <span className="text-gray-700 dark:text-gray-300 font-medium hidden sm:inline">Files Selected</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-dark-border px-3 py-1.5 rounded-lg">CSV</span>
                        <button
                            onClick={handleExportFiles}
                            disabled={isExporting}
                            className="bg-gradient-to-r flex items-center gap-2 from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 text-white px-5 py-2.5 rounded-xl shadow-lg shadow-primary-500/30 hover:-translate-y-0.5 transition-all duration-300 disabled:opacity-70 disabled:hover:translate-y-0 disabled:cursor-not-allowed"
                        >
                            {isExporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
                            <span className="font-semibold text-sm tracking-wide">Merge &amp; Export</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Delete confirmation modal */}
            {deleteModal.open && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white dark:bg-dark-card rounded-2xl shadow-2xl p-6 w-full max-w-md mx-4 ring-1 ring-black/10 dark:ring-white/10">
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0">
                                <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Delete File?</h3>
                                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                    Are you sure you want to delete{' '}
                                    <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">
                                        "{deleteModal.fileName}"
                                    </span>
                                    ? This action cannot be undone.
                                </p>
                            </div>
                            <button
                                onClick={() => setDeleteModal({ open: false, fileId: null, fileName: '' })}
                                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-border text-gray-400 transition-colors flex-shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="flex gap-3 mt-6 justify-end">
                            <button
                                onClick={() => setDeleteModal({ open: false, fileId: null, fileName: '' })}
                                disabled={isDeleting}
                                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-border transition-colors font-medium text-sm disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                disabled={isDeleting}
                                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm transition-colors flex items-center gap-2 disabled:opacity-70 shadow-lg shadow-red-500/30"
                            >
                                {isDeleting && <Loader2 className="w-4 h-4 animate-spin" />}
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

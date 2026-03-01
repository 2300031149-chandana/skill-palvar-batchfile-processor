import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { UploadCloud, FileType, FileSpreadsheet, X, Loader2 } from 'lucide-react';

export default function Upload() {
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const navigate = useNavigate();

    const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
        if (rejectedFiles.length > 0) {
            toast.error('Invalid file type or size too large');
            return;
        }
        if (acceptedFiles.length > 0) {
            setFile(acceptedFiles[0]);
        }
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'text/csv': ['.csv'],
            'application/json': ['.json'],
            'text/plain': ['.txt'],
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
            'application/vnd.ms-excel': ['.xls'],
        },
        maxSize: 50 * 1024 * 1024, // 50MB
        multiple: false
    });

    const handleUpload = async () => {
        if (!file) return;

        setUploading(true);
        setProgress(0);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const token = localStorage.getItem('token');
            await axios.post('http://localhost:5000/api/files/upload', formData, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                },
                onUploadProgress: (progressEvent) => {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    setProgress(percentCompleted);
                }
            });

            toast.success('File uploaded and is processing');
            // Briefly wait to let processing start before redirecting
            setTimeout(() => navigate('/files'), 1500);

        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to upload file');
            setUploading(false);
        }
    };

    const getFileSize = (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Upload File</h1>
                <p className="text-gray-500 dark:text-dark-muted mt-1">Upload CSV, JSON, or TXT files for processing</p>
            </div>

            <div className="card p-8 shadow-sm relative overflow-hidden group">
                {/* Decorative glow inside card */}
                <div className="absolute -inset-2 bg-gradient-to-r from-primary-500/0 via-primary-500/5 to-purple-500/0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none blur-xl"></div>

                <div className="relative z-10">
                    {!file ? (
                        <div
                            {...getRootProps()}
                            className={`
                  border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-300 relative overflow-hidden group/drop
                  ${isDragActive
                                    ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-900/20 scale-[1.02] shadow-glow'
                                    : 'border-gray-300 dark:border-dark-border hover:border-primary-400 hover:bg-gray-50/50 dark:hover:bg-dark-border/50'}
                `}
                        >
                            {/* Animated background element for dropzone */}
                            {isDragActive && (
                                <div className="absolute inset-0 bg-primary-100/20 dark:bg-primary-900/10 animate-pulse-subtle"></div>
                            )}

                            <input {...getInputProps()} />
                            <div className="relative z-10">
                                <div className={`mx-auto w-16 h-16 rounded-full bg-primary-50 dark:bg-primary-900/30 flex items-center justify-center mb-5 transition-transform duration-300 ${isDragActive ? 'scale-110 bg-primary-100 dark:bg-primary-900/50' : 'group-hover/drop:-translate-y-1'}`}>
                                    <UploadCloud className={`h-8 w-8 ${isDragActive ? 'text-primary-600 animate-bounce' : 'text-primary-500 dark:text-primary-400'}`} />
                                </div>
                                <p className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                                    {isDragActive ? 'Drop your file here' : 'Drag & drop a file here'}
                                </p>
                                <p className="text-sm text-gray-500 dark:text-dark-muted">
                                    or click to <span className="text-primary-600 dark:text-primary-400 font-medium">browse your files</span>
                                </p>
                                <div className="mt-8 flex justify-center items-center gap-5 text-xs font-medium text-gray-500 dark:text-dark-muted">
                                    <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.6)]"></div> CSV</span>
                                    <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div> TXT</span>
                                    <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.6)]"></div> JSON</span>
                                    <span className="relative flex items-center ml-2 pl-4 before:content-[''] before:absolute before:left-0 before:h-4 before:w-px before:bg-gray-300 dark:before:bg-dark-border">Max 50MB</span>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="border border-gray-200 dark:border-dark-border rounded-2xl p-6 bg-gray-50/50 dark:bg-dark-card transition-all relative overflow-hidden">
                            {uploading && (
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 dark:via-white/5 to-transparent -translate-x-full animate-[shimmer_2s_infinite] pointer-events-none z-0"></div>
                            )}

                            <div className="relative z-10">
                                <div className="flex items-start justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary-100 to-primary-50 dark:from-primary-900/40 dark:to-primary-900/10 border border-primary-200/50 dark:border-primary-800/50 flex items-center justify-center text-primary-600 dark:text-primary-400 shadow-sm">
                                            <FileType className="w-7 h-7" />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-gray-900 dark:text-white truncate max-w-xs sm:max-w-md text-lg" title={file.name}>{file.name}</h3>
                                            <p className="text-sm font-medium text-gray-500 dark:text-dark-muted mt-0.5">{getFileSize(file.size)}</p>
                                        </div>
                                    </div>

                                    {!uploading && (
                                        <button
                                            onClick={() => setFile(null)}
                                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                                        >
                                            <X className="w-5 h-5" />
                                        </button>
                                    )}
                                </div>

                                {uploading && (
                                    <div className="mt-8">
                                        <div className="flex justify-between text-sm mb-2.5">
                                            <span className="text-gray-700 dark:text-gray-300 font-medium flex items-center gap-2">
                                                <Loader2 className="w-4 h-4 animate-spin text-primary-500" /> Uploading & Processing...
                                            </span>
                                            <span className="text-primary-600 dark:text-primary-400 font-bold">{progress}%</span>
                                        </div>
                                        <div className="w-full bg-gray-200/80 dark:bg-dark-bg rounded-full h-2.5 overflow-hidden shadow-inner flex">
                                            <div
                                                className="bg-gradient-to-r from-primary-500 to-primary-400 h-full rounded-full transition-all duration-300 ease-out relative"
                                                style={{ width: `${progress}%` }}
                                            >
                                                <div className="absolute inset-0 bg-white/20 w-full h-full animate-[pulse_1s_infinite]"></div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="mt-8 flex justify-end gap-3 pt-5 border-t border-gray-200/60 dark:border-dark-border">
                                    <button
                                        className="btn-secondary"
                                        onClick={() => setFile(null)}
                                        disabled={uploading}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        className="btn-primary min-w-[140px]"
                                        onClick={handleUpload}
                                        disabled={uploading}
                                    >
                                        {uploading ? (
                                            <><Loader2 className="w-4 h-4 animate-spin text-white/70" /> Processing...</>
                                        ) : (
                                            <><UploadCloud className="w-4 h-4" /> Start Upload</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

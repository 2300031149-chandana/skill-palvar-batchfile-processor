import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'react-hot-toast';
import { LogIn } from 'lucide-react';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);

    const { login } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await login(email, password);
            toast.success('Logged in successfully!');
            navigate('/dashboard');
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to login');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-dark-bg p-4 transition-colors">
            <div className="max-w-md w-full card p-8">
                <div className="text-center mb-8">
                    <div className="w-12 h-12 rounded-lg bg-primary-600 flex items-center justify-center mx-auto mb-4 transform -rotate-6 shadow-lg shadow-primary-500/30">
                        <span className="text-white font-bold text-xl transform rotate-6">BP</span>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Welcome back</h2>
                    <p className="text-gray-500 dark:text-dark-muted mt-2">Sign in to your account</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="label">Email Address</label>
                        <input
                            type="email"
                            required
                            className="input-field"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                        />
                    </div>

                    <div>
                        <label className="label">Password</label>
                        <input
                            type="password"
                            required
                            className="input-field"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="btn-primary w-full mt-2"
                    >
                        {loading ? 'Signing in...' : (
                            <>
                                <LogIn className="w-4 h-4" />
                                Sign in
                            </>
                        )}
                    </button>
                </form>

                <p className="mt-6 text-center text-gray-600 dark:text-dark-muted text-sm">
                    Don't have an account?{' '}
                    <Link to="/register" className="text-primary-600 hover:text-primary-500 font-medium transition-colors">
                        Sign up
                    </Link>
                </p>
            </div>
        </div>
    );
}

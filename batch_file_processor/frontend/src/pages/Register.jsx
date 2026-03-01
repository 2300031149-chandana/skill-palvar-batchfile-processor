import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'react-hot-toast';
import { UserPlus } from 'lucide-react';

export default function Register() {
    const [formData, setFormData] = useState({ username: '', email: '', password: '', role: 'user' });
    const [loading, setLoading] = useState(false);

    const { register } = useAuth();
    const navigate = useNavigate();

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await register(formData.username, formData.email, formData.password, formData.role);
            toast.success('Registration successful!');
            navigate('/dashboard');
        } catch (error) {
            toast.error(error.response?.data?.error || 'Failed to register');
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
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Create an account</h2>
                    <p className="text-gray-500 dark:text-dark-muted mt-2">Start processing files today</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="label">Username</label>
                        <input
                            type="text"
                            name="username"
                            required
                            className="input-field"
                            value={formData.username}
                            onChange={handleChange}
                            placeholder="johndoe"
                        />
                    </div>

                    <div>
                        <label className="label">Email Address</label>
                        <input
                            type="email"
                            name="email"
                            required
                            className="input-field"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="you@example.com"
                        />
                    </div>

                    <div>
                        <label className="label">Password</label>
                        <input
                            type="password"
                            name="password"
                            required
                            className="input-field"
                            value={formData.password}
                            onChange={handleChange}
                            placeholder="••••••••"
                        />
                    </div>

                    <div>
                        <label className="label">Role</label>
                        <select
                            name="role"
                            className="input-field cursor-pointer"
                            value={formData.role}
                            onChange={handleChange}
                        >
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                        </select>
                        <p className="text-xs text-gray-500 mt-1">Select Admin to see all users' files</p>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="btn-primary w-full mt-4"
                    >
                        {loading ? 'Creating account...' : (
                            <>
                                <UserPlus className="w-4 h-4" />
                                Sign up
                            </>
                        )}
                    </button>
                </form>

                <p className="mt-6 text-center text-gray-600 dark:text-dark-muted text-sm">
                    Already have an account?{' '}
                    <Link to="/login" className="text-primary-600 hover:text-primary-500 font-medium transition-colors">
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
}

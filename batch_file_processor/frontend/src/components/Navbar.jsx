import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { Sun, Moon, LogOut, User, Menu } from 'lucide-react';

export default function Navbar({ toggleSidebar }) {
    const { darkMode, toggleDarkMode } = useTheme();
    const { user, logout } = useAuth();

    return (
        <nav className="h-16 px-4 glass-header flex items-center justify-between">
            <div className="flex items-center gap-4">
                <button
                    onClick={toggleSidebar}
                    className="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-dark-border lg:hidden transition-colors"
                >
                    <Menu className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                </button>
                <div className="flex items-center gap-2 group cursor-pointer">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/30 group-hover:scale-105 transition-transform duration-300">
                        <span className="text-white font-bold text-sm transform -rotate-6">BP</span>
                    </div>
                    <span className="font-bold tracking-tight text-xl text-gray-800 dark:text-white hidden sm:block">
                        Batch<span className="text-primary-600 dark:text-primary-400">Processor</span>
                    </span>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <button
                    onClick={toggleDarkMode}
                    className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-dark-border transition-colors text-gray-600 dark:text-gray-300"
                    aria-label="Toggle dark mode"
                >
                    {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </button>

                <div className="h-8 w-px bg-gray-200 dark:bg-dark-border mx-1"></div>

                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-dark-border flex items-center justify-center text-gray-600 dark:text-gray-300">
                        <User className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium hidden sm:block">
                        {user?.username}
                    </span>
                    <button
                        onClick={logout}
                        className="ml-2 p-2 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500 transition-colors"
                        title="Logout"
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </nav>
    );
}

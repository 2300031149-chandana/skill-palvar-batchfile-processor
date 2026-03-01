import { NavLink } from 'react-router-dom';
import { LayoutDashboard, UploadCloud, Files, X } from 'lucide-react';

export default function Sidebar({ isOpen, toggleSidebar }) {
    const navItems = [
        { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { name: 'Upload Files', path: '/upload', icon: UploadCloud },
        { name: 'My Files', path: '/files', icon: Files },
    ];

    return (
        <>
            {/* Mobile overlay */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-30 lg:hidden"
                    onClick={toggleSidebar}
                />
            )}

            {/* Sidebar container */}
            <aside className={`
        fixed top-0 left-0 z-40 h-screen w-64 bg-white dark:bg-dark-card border-r border-gray-200 dark:border-dark-border
        transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:h-[calc(100vh-4rem)]
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
                <div className="flex items-center justify-between h-16 px-4 lg:hidden border-b border-gray-200 dark:border-dark-border text-gray-800 dark:text-white">
                    <span className="font-semibold text-xl">Menu</span>
                    <button onClick={toggleSidebar} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-border rounded-md">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="py-4 flex flex-col gap-1 px-3">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            className={({ isActive }) => `
                flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-colors
                ${isActive
                                    ? 'bg-primary-50 text-primary-600 dark:bg-primary-900/20 dark:text-primary-400'
                                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-dark-border'}
              `}
                            onClick={() => {
                                if (window.innerWidth < 1024) toggleSidebar();
                            }}
                        >
                            <item.icon className="w-5 h-5" />
                            {item.name}
                        </NavLink>
                    ))}
                </div>
            </aside>
        </>
    );
}

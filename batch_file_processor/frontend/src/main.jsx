import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { AuthProvider } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { Toaster } from 'react-hot-toast'

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <ThemeProvider>
            <AuthProvider>
                <App />
                <Toaster
                    position="top-right"
                    toastOptions={{
                        className: 'dark:bg-dark-card dark:text-dark-text dark:border dark:border-dark-border',
                        duration: 3000,
                    }}
                />
            </AuthProvider>
        </ThemeProvider>
    </React.StrictMode>,
)

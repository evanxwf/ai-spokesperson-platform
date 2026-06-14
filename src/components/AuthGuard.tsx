import { useState, useEffect } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { isLoggedIn, adminLogin } from '@/lib/auth'

export default function AuthGuard({ children }: { children: React.ReactNode }) {
    const [searchParams] = useSearchParams()
    const [blocked, setBlocked] = useState(false)

    const token = searchParams.get('token')
    const [checking, setChecking] = useState(() => !!(token && !isLoggedIn()))

    useEffect(() => {
        if (token && !isLoggedIn() && !blocked) {
            setChecking(true)
            adminLogin(token)
                .then(() => setChecking(false))
                .catch(() => {
                    setChecking(false)
                    setBlocked(true)
                })
        }
    }, [token])

    if (checking) {
        return null
    }

    if (isLoggedIn()) {
        return <>{children}</>
    }

    return <Navigate to="/login" replace />
}

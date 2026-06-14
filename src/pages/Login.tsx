import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { login, register, adminLogin, isAdmin, isLoggedIn } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sparkles } from 'lucide-react';

export default function Login() {
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [nickname, setNickname] = useState('');
    const [isRegister, setIsRegister] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    // Already logged in — redirect to dashboard (or admin)
    useEffect(() => {
        if (isLoggedIn()) {
            navigate(isAdmin() ? '/admin/points' : '/dashboard', { replace: true });
        }
    }, []);

    // Admin secret token auto-login — only on mount, not every render
    useEffect(() => {
        const adminToken = searchParams.get('token');
        if (!adminToken || adminToken.length < 16) return;

        // Already logged in — handled by the effect above, don't re-authenticate
        if (isLoggedIn()) return;

        setLoading(true);
        adminLogin(adminToken).then(() => {
            navigate('/admin/points', { replace: true });
        }).catch(() => {
            setError('管理员密钥无效');
            setLoading(false);
        });
    }, []); // only on mount

    const handleSubmit = async () => {
        setError('');
        setLoading(true);
        try {
            if (isRegister) {
                await register(phone, password, nickname || undefined);
            } else {
                await login(phone, password);
                if (isAdmin()) {
                    navigate('/admin/points');
                    return;
                }
            }
            navigate('/dashboard');
        } catch (e) {
            setError(e instanceof Error ? e.message : '操作失败');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-neutral-50">
            <div className="w-full max-w-sm">
                <div className="text-center mb-8">
                    <Sparkles className="w-10 h-10 text-accent-purple mx-auto mb-3" />
                    <h1 className="text-2xl font-bold gradient-text">播小匠</h1>
                    <p className="text-sm text-neutral-500 mt-1">AI口播视频批量生成平台</p>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-neutral-100 p-6 space-y-4">
                    <Input
                        placeholder="手机号"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        maxLength={11}
                    />
                    <Input
                        type="password"
                        placeholder="密码（至少6位）"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    {isRegister && (
                        <Input
                            placeholder="昵称（可选）"
                            value={nickname}
                            onChange={(e) => setNickname(e.target.value)}
                        />
                    )}

                    {error && (
                        <p className="text-sm text-red-500">{error}</p>
                    )}

                    <Button
                        className="w-full"
                        onClick={handleSubmit}
                        disabled={loading}
                    >
                        {loading ? '请稍候...' : isRegister ? '注册' : '登录'}
                    </Button>

                    <p className="text-center text-sm text-neutral-400">
                        {isRegister ? '已有账号？' : '没有账号？'}
                        <button
                            className="text-primary ml-1 hover:underline"
                            onClick={() => { setIsRegister(!isRegister); setError(''); }}
                        >
                            {isRegister ? '去登录' : '去注册'}
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
}

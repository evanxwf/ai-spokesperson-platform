import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { isLoggedIn, isAdmin, apiGet, apiPost, adminLogin } from '@/lib/auth';
import type { User } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft } from 'lucide-react';

interface RechargeLog {
    id: string;
    admin_id: string;
    target_user_id: string;
    target_user_phone: string;
    target_user_nickname: string | null;
    amount: number;
    balance_after: number;
    reason: string;
    created_at: string;
}

export default function AdminPoints() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<User[]>([]);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [rechargeAmount, setRechargeAmount] = useState('');
    const [rechargeReason, setRechargeReason] = useState('');
    const [message, setMessage] = useState('');
    const [logs, setLogs] = useState<RechargeLog[]>([]);

    // Admin access: auto-login via token, or redirect non-admins away
    const adminToken = searchParams.get('token');
    useEffect(() => {
        if (isLoggedIn()) {
            if (isAdmin()) {
                loadLogs();
            } else {
                // Regular user on admin page — redirect, don't overwrite auth
                navigate('/dashboard', { replace: true });
            }
            return;
        }
        // Not logged in — try admin token auto-login
        if (adminToken) {
            adminLogin(adminToken).then(() => {
                loadLogs();
            }).catch(() => {
                navigate('/login');
            });
        } else {
            navigate('/login');
        }
    }, []);

    const loadLogs = async () => {
        try {
            const data = await apiGet<{ items: RechargeLog[]; total: number }>(
                '/admin/recharge-logs?page=1&page_size=50'
            );
            setLogs(data.items);
        } catch {}
    };

    const handleSearch = async () => {
        if (!searchQuery.trim()) return;
        try {
            const users = await apiGet<User[]>(`/admin/users/search?q=${encodeURIComponent(searchQuery)}`);
            setSearchResults(users);
        } catch {}
    };

    const handleRecharge = async () => {
        if (!selectedUser || !rechargeAmount) return;
        const amount = parseInt(rechargeAmount, 10);
        if (isNaN(amount) || amount <= 0) {
            setMessage('请输入有效的充值金额');
            return;
        }
        if (!rechargeReason.trim()) {
            setMessage('请填写充值原因');
            return;
        }
        setMessage('');
        try {
            const result = await apiPost<{ user_id: string; new_balance: number }>(
                '/admin/points/recharge',
                { user_id: selectedUser.id, amount, reason: rechargeReason }
            );
            setMessage(`充值成功！用户余额：${result.new_balance} 积分`);
            setSelectedUser({ ...selectedUser, points_balance: result.new_balance });
            setRechargeAmount('');
            setRechargeReason('');
            loadLogs();
        } catch (e) {
            setMessage(e instanceof Error ? e.message : '充值失败');
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <h1 className="text-2xl font-bold">积分管理</h1>
            </div>

            {/* User Search */}
            <Card>
                <CardHeader><CardTitle>搜索用户</CardTitle></CardHeader>
                <CardContent>
                    <div className="flex gap-2">
                        <Input
                            placeholder="输入手机号搜索"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                        />
                        <Button onClick={handleSearch}>搜索</Button>
                    </div>
                    {searchResults.length > 0 && (
                        <div className="mt-3 space-y-2">
                            {searchResults.map((u) => (
                                <div
                                    key={u.id}
                                    className={`p-3 rounded-lg cursor-pointer border ${
                                        selectedUser?.id === u.id
                                            ? 'border-primary bg-primary-50'
                                            : 'border-neutral-100 hover:bg-neutral-50'
                                    }`}
                                    onClick={() => setSelectedUser(u)}
                                >
                                    <p className="font-medium">
                                        {u.nickname || '未设置昵称'}
                                        <span className="text-neutral-400 ml-2">{u.phone}</span>
                                    </p>
                                    <p className="text-sm text-neutral-500">
                                        当前积分：{u.points_balance}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Recharge */}
            {selectedUser && (
                <Card>
                    <CardHeader><CardTitle>积分充值</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                            <p className="text-sm text-neutral-500">
                                用户：{selectedUser.nickname || '未设置'} ({selectedUser.phone})
                            </p>
                            <p className="text-sm text-neutral-500">
                                当前积分：{selectedUser.points_balance}
                            </p>
                        </div>
                        <Input
                            type="number"
                            placeholder="充值积分数量"
                            value={rechargeAmount}
                            onChange={(e) => setRechargeAmount(e.target.value)}
                            min={1}
                        />
                        <Input
                            placeholder="充值原因（必填）"
                            value={rechargeReason}
                            onChange={(e) => setRechargeReason(e.target.value)}
                        />
                        <Button onClick={handleRecharge}>确认充值</Button>
                        {message && (
                            <p className={`text-sm ${message.includes('成功') ? 'text-green-600' : 'text-red-500'}`}>
                                {message}
                            </p>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Recharge Logs */}
            <Card>
                <CardHeader><CardTitle>充值记录</CardTitle></CardHeader>
                <CardContent>
                    {logs.length === 0 ? (
                        <p className="text-center text-neutral-400 py-8">暂无记录</p>
                    ) : (
                        <table className="w-full text-sm table-fixed">
                            <thead>
                                <tr className="text-neutral-400 border-b">
                                    <th className="text-center py-2 w-[16%]">用户</th>
                                    <th className="text-center py-2 w-[17%]">手机号</th>
                                    <th className="text-center py-2 w-[10%]">积分</th>
                                    <th className="text-center py-2 w-[11%]">积分余额</th>
                                    <th className="text-center py-2 w-[22%]">原因</th>
                                    <th className="text-center py-2 w-[24%]">时间</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.map((log) => (
                                    <tr key={log.id} className="border-b border-neutral-50">
                                        <td className="py-2 text-center truncate font-medium">
                                            {log.target_user_nickname || '未设置'}
                                        </td>
                                        <td className="py-2 text-center text-neutral-400">{log.target_user_phone}</td>
                                        <td className="py-2 text-center text-green-600">+{log.amount}</td>
                                        <td className="py-2 text-center">{log.balance_after}</td>
                                        <td className="py-2 text-center text-neutral-500 truncate">{log.reason}</td>
                                        <td className="py-2 text-center text-neutral-400">
                                            {new Date(log.created_at).toLocaleString('zh-CN')}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

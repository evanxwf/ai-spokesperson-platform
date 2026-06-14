import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUser, isLoggedIn, apiGet } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface PointTransaction {
    id: string;
    type: string;
    amount: number;
    balance_after: number;
    description: string | null;
    created_at: string;
}

const typeLabels: Record<string, string> = {
    recharge: '充值',
    consume: '消耗',
    refund: '退款',
};

export default function Points() {
    const navigate = useNavigate();
    const user = getUser();
    const [transactions, setTransactions] = useState<PointTransaction[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);

    useEffect(() => {
        if (!isLoggedIn()) {
            navigate('/login');
            return;
        }
        apiGet<{ items: PointTransaction[]; total: number }>(
            `/users/me/point-transactions?page=${page}&page_size=20`
        ).then((data) => {
            setTransactions(data.items);
            setTotal(data.total);
        }).catch(() => {});
    }, [page]);

    const totalPages = Math.ceil(total / 20);

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <h1 className="text-2xl font-bold">我的积分</h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                    <CardHeader><CardTitle className="text-sm">当前积分</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-3xl font-bold text-primary">{user?.points_balance ?? 0}</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader><CardTitle className="text-sm">本月消耗</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-3xl font-bold text-neutral-700">
                            {transactions
                                .filter(t => t.type === 'consume')
                                .reduce((sum, t) => sum + Math.abs(t.amount), 0)}
                        </p>
                        <p className="text-xs text-neutral-400 mt-1">本月已消耗积分</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader><CardTitle className="text-sm">累计充值</CardTitle></CardHeader>
                    <CardContent>
                        <p className="text-3xl font-bold text-neutral-700">
                            {transactions
                                .filter(t => t.type === 'recharge')
                                .reduce((sum, t) => sum + t.amount, 0)}
                        </p>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader><CardTitle>积分流水</CardTitle></CardHeader>
                <CardContent>
                    {transactions.length === 0 ? (
                        <p className="text-center text-neutral-400 py-8">暂无记录</p>
                    ) : (
                        <>
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-neutral-400 border-b">
                                        <th className="text-left py-2">类型</th>
                                        <th className="text-right py-2">金额</th>
                                        <th className="text-right py-2">余额</th>
                                        <th className="text-left py-2">说明</th>
                                        <th className="text-right py-2">时间</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {transactions.map((tx) => (
                                        <tr key={tx.id} className="border-b border-neutral-50">
                                            <td className="py-2">{typeLabels[tx.type] || tx.type}</td>
                                            <td className={`py-2 text-right ${tx.amount > 0 ? 'text-green-600' : 'text-red-500'}`}>
                                                {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                                            </td>
                                            <td className="py-2 text-right">{tx.balance_after}</td>
                                            <td className="py-2 text-neutral-500">{tx.description || '-'}</td>
                                            <td className="py-2 text-right text-neutral-400">
                                                {new Date(tx.created_at).toLocaleDateString('zh-CN')}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {totalPages > 1 && (
                                <div className="flex justify-center gap-2 mt-4">
                                    <Button
                                        variant="outline" size="sm"
                                        disabled={page <= 1}
                                        onClick={() => setPage(p => p - 1)}
                                    >
                                        上一页
                                    </Button>
                                    <span className="text-sm text-neutral-400 py-1">
                                        {page} / {totalPages}
                                    </span>
                                    <Button
                                        variant="outline" size="sm"
                                        disabled={page >= totalPages}
                                        onClick={() => setPage(p => p + 1)}
                                    >
                                        下一页
                                    </Button>
                                </div>
                            )}
                        </>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

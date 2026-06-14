import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus, Minus, RotateCcw } from 'lucide-react';
import { getUser, isLoggedIn, apiGet } from '@/lib/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

interface PointTransaction {
    id: string;
    type: string;
    amount: number;
    balance_after: number;
    description: string | null;
    created_at: string;
}

const typeConfig: Record<string, { label: string; icon: typeof Plus; color: string }> = {
    recharge: { label: '充值', icon: Plus, color: 'bg-[#10b981]/10 text-[#10b981] hover:bg-[#10b981]/15' },
    consume: { label: '消耗', icon: Minus, color: 'bg-[#ef4444]/10 text-[#ef4444] hover:bg-[#ef4444]/15' },
    refund: { label: '退款', icon: RotateCcw, color: 'bg-[#3b82f6]/10 text-[#3b82f6] hover:bg-[#3b82f6]/15' },
};

function formatTime(iso: string): string {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Points() {
    const navigate = useNavigate();
    const user = getUser();
    const [transactions, setTransactions] = useState<PointTransaction[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!isLoggedIn()) {
            navigate('/login');
            return;
        }
        setLoading(true);
        apiGet<{ items: PointTransaction[]; total: number }>(
            `/users/me/point-transactions?page=${page}&page_size=20`
        ).then((data) => {
            setTransactions(data.items);
            setTotal(data.total);
        }).catch(() => {}).finally(() => setLoading(false));
    }, [page]);

    const totalPages = Math.ceil(total / 20);
    const monthlyConsume = transactions
        .filter(t => t.type === 'consume')
        .reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const totalRecharge = transactions
        .filter(t => t.type === 'recharge')
        .reduce((sum, t) => sum + t.amount, 0);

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
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-neutral-500">当前积分</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-[40px] font-extrabold gradient-text leading-tight">
                            {user?.points_balance ?? 0}
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-neutral-500">本月消耗</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-[40px] font-extrabold text-neutral-900 leading-tight">
                            {monthlyConsume}
                        </p>
                        <p className="text-xs text-neutral-400 mt-1">本月已消耗积分</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm text-neutral-500">累计充值</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-[40px] font-extrabold text-neutral-900 leading-tight">
                            {totalRecharge}
                        </p>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>积分流水</CardTitle>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-6 h-6 animate-spin text-neutral-400" />
                        </div>
                    ) : transactions.length === 0 ? (
                        <p className="text-center text-neutral-400 py-12">暂无积分记录</p>
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[180px]">时间</TableHead>
                                        <TableHead>类型</TableHead>
                                        <TableHead className="text-right">金额变动</TableHead>
                                        <TableHead className="text-right">余额</TableHead>
                                        <TableHead>说明</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {transactions.map((tx) => {
                                        const cfg = typeConfig[tx.type] || { label: tx.type, icon: Plus, color: '' };
                                        const Icon = cfg.icon;
                                        return (
                                            <TableRow key={tx.id}>
                                                <TableCell className="text-sm text-neutral-500 whitespace-nowrap">
                                                    {formatTime(tx.created_at)}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary" className={`gap-1 font-medium ${cfg.color}`}>
                                                        <Icon className="w-3 h-3" />
                                                        {cfg.label}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className={`text-right text-sm font-medium ${tx.amount > 0 ? 'text-[#10b981]' : 'text-[#ef4444]'}`}>
                                                    {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                                                </TableCell>
                                                <TableCell className="text-right text-sm text-neutral-700 font-medium">
                                                    {tx.balance_after}
                                                </TableCell>
                                                <TableCell className="text-sm text-neutral-500 max-w-[200px] truncate">
                                                    {tx.description || '-'}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>

                            {totalPages > 1 && (
                                <div className="flex items-center justify-center gap-3 mt-6">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={page <= 1}
                                        onClick={() => setPage(p => p - 1)}
                                    >
                                        上一页
                                    </Button>
                                    <span className="text-sm text-neutral-500">
                                        第 {page} / {totalPages} 页，共 {total} 条
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="sm"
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

'use client';
import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { listPayments } from '@/lib/firestore';
import type { Payment } from '@/lib/types';
import { differenceInDays, isFuture } from 'date-fns';
import { useDashboardStore } from '@/stores/dashboard-store';

type Notification = {
    id: string;
    message: string;
    daysUntilDue: number;
};

export function Notifications() {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const { setPendingModalOpen } = useDashboardStore();

    useEffect(() => {
        const fetchAndFilterPayments = async () => {
            setLoading(true);
            try {
                // Fetch all pending payments
                const { items: pendingPayments } = await listPayments({ status: 'pending', size: 1000 });

                const today = new Date();
                const upcomingNotifications = pendingPayments
                    .filter(payment => {
                        const dueDate = new Date(payment.dueDate);
                        return isFuture(dueDate) && differenceInDays(dueDate, today) <= 15;
                    })
                    .map(payment => {
                        const dueDate = new Date(payment.dueDate);
                        const daysUntilDue = differenceInDays(dueDate, today);
                        return {
                            id: payment.id,
                            message: `${payment.companyName} için ${payment.amount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })} tutarındaki ödemenin vadesi yaklaşıyor.`,
                            daysUntilDue,
                        };
                    })
                    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

                setNotifications(upcomingNotifications);
            } catch (error) {
                console.error("Bildirimler alınırken hata:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchAndFilterPayments();
        // Re-fetch every 5 minutes
        const interval = setInterval(fetchAndFilterPayments, 300000); 

        return () => clearInterval(interval);
    }, []);

    const handleActionClick = () => {
        setPendingModalOpen(true);
    };

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                    <Bell className="h-5 w-5" />
                    {notifications.length > 0 && (
                        <span className="absolute top-1 right-1 flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                        </span>
                    )}
                    <span className="sr-only">Bildirimleri Görüntüle</span>
                </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 md:w-96">
                <div className="flex justify-between items-center px-4 py-2">
                    <h3 className="text-lg font-medium">Bildirimler</h3>
                    <span className="text-sm text-muted-foreground">{notifications.length} yeni</span>
                </div>
                <Separator />
                {loading ? (
                    <div className="p-4 text-center text-sm text-muted-foreground">Yükleniyor...</div>
                ) : notifications.length > 0 ? (
                    <div className="max-h-80 overflow-y-auto">
                        {notifications.map((notification, index) => (
                            <div key={notification.id}>
                                <div className="p-4 hover:bg-muted/50">
                                    <p className="text-sm">{notification.message}</p>
                                    <div className="flex justify-between items-center mt-2">
                                        <p className="text-xs text-red-600 dark:text-red-500">
                                            {notification.daysUntilDue > 0 ? `Vadeye ${notification.daysUntilDue} gün kaldı` : 'Vade günü bugün'}
                                        </p>
                                        <Button size="sm" variant="secondary" onClick={handleActionClick}>
                                            İşlem Yap
                                        </Button>
                                    </div>
                                </div>
                                {index < notifications.length - 1 && <Separator />}
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="p-4 text-center text-sm text-muted-foreground">Yeni bildirim yok.</div>
                )}
            </PopoverContent>
        </Popover>
    );
}

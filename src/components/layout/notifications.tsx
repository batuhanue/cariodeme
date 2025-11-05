'use client';
import { useEffect, useState } from 'react';
import { Bell, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { listPayments, listPaymentTemplates, createPaymentFromTemplate } from '@/lib/firestore';
import type { Payment, PaymentTemplate } from '@/lib/types';
import { differenceInDays, isFuture } from 'date-fns';
import { useDashboardStore } from '@/stores/dashboard-store';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';

type NotificationType = 'due' | 'reminder';

type Notification = {
    id: string;
    type: NotificationType;
    message: string;
    daysUntilDue?: number;
    action: () => void;
    actionLabel: string;
    actionIcon: React.ElementType;
};

export function Notifications() {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState<string | null>(null);
    const { setPendingModalOpen } = useDashboardStore();
    const { user, userProfile } = useAuth();
    const { toast } = useToast();

    useEffect(() => {
        const fetchAndFilterData = async () => {
            if (!user) {
                setLoading(false);
                return;
            };
            setLoading(true);
            try {
                const [
                    { items: pendingPayments },
                    allTemplates,
                ] = await Promise.all([
                    listPayments({ status: 'pending', size: 1000 }),
                    listPaymentTemplates(),
                ]);

                const today = new Date();
                const todayDayOfMonth = today.getDate();
                const todayDayOfWeek = today.getDay(); // 0 (Sun) - 6 (Sat)

                // 1. Due Date Notifications
                const upcomingDueNotifications: Notification[] = pendingPayments
                    .filter(payment => {
                        const dueDate = new Date(payment.dueDate);
                        return isFuture(dueDate) && differenceInDays(dueDate, today) <= 15;
                    })
                    .map(payment => {
                        const dueDate = new Date(payment.dueDate);
                        const daysUntilDue = differenceInDays(dueDate, today);
                        return {
                            id: payment.id,
                            type: 'due',
                            message: `${payment.companyName} için ${payment.amount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })} tutarındaki ödemenin vadesi yaklaşıyor.`,
                            daysUntilDue,
                            action: () => setPendingModalOpen(true),
                            actionLabel: "İşlem Yap",
                            actionIcon: Bell,
                        };
                    });

                // 2. Template Reminder Notifications
                const templateReminders: Notification[] = allTemplates
                    .filter(template => {
                        if (template.reminderPeriod === 'monthly') {
                            return template.reminderDayOfMonth === todayDayOfMonth;
                        }
                        if (template.reminderPeriod === 'weekly') {
                            return template.reminderDayOfWeek === todayDayOfWeek;
                        }
                        return false;
                    })
                    .map(template => ({
                        id: template.id,
                        type: 'reminder',
                        message: `Periyodik ödeme talimatı '${template.templateName}' için hatırlatma zamanı geldi.`,
                        action: () => handleSendForApproval(template),
                        actionLabel: sending === template.id ? "Gönderiliyor..." : "Onaya Gönder",
                        actionIcon: Send,
                    }));
                
                const combinedNotifications = [...upcomingDueNotifications, ...templateReminders]
                    .sort((a, b) => (a.daysUntilDue ?? 99) - (b.daysUntilDue ?? 99));

                setNotifications(combinedNotifications);

            } catch (error) {
                console.error("Bildirimler alınırken hata:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchAndFilterData();
        const interval = setInterval(fetchAndFilterData, 300000); 

        return () => clearInterval(interval);
    }, [user, sending]);

     const handleSendForApproval = async (template: PaymentTemplate) => {
        if (!user || !userProfile) {
            toast({ variant: "destructive", title: "Hata", description: "İşlem yapmak için giriş yapmalısınız." });
            return;
        }
        setSending(template.id);
        try {
            await createPaymentFromTemplate(template, user.uid, userProfile.displayName || user.email!);
            toast({ title: "Başarılı", description: `'${template.templateName}' talimatından ödeme talebi oluşturuldu ve onaya gönderildi.` });
            // Remove the notification after action
            setNotifications(prev => prev.filter(n => n.id !== template.id));
        } catch (error) {
            toast({ variant: "destructive", title: "Hata", description: "Ödeme talebi oluşturulamadı." });
        } finally {
            setSending(null);
        }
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
                            <div key={notification.id + '-' + notification.type}>
                                <div className="p-4 hover:bg-muted/50">
                                    <p className="text-sm">{notification.message}</p>
                                    <div className="flex justify-between items-center mt-2">
                                        {notification.type === 'due' && (
                                            <p className="text-xs text-red-600 dark:text-red-500">
                                                {notification.daysUntilDue! > 0 ? `Vadeye ${notification.daysUntilDue} gün kaldı` : 'Vade günü bugün'}
                                            </p>
                                        )}
                                        <Button 
                                            size="sm" 
                                            variant="secondary" 
                                            onClick={notification.action}
                                            disabled={sending === notification.id}
                                            className="ml-auto"
                                        >
                                            <notification.actionIcon className="mr-2 h-4 w-4" />
                                            {notification.actionLabel}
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

    
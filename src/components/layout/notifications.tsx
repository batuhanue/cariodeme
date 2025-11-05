'use client';
import { useEffect, useState } from 'react';
import { Bell, Send, AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { listPayments, listPaymentTemplates, createPaymentFromTemplate, listDepartments, listCompanies } from '@/lib/firestore';
import type { Payment, PaymentTemplate, Department, Company } from '@/lib/types';
import { differenceInDays, isFuture } from 'date-fns';
import { useDashboardStore } from '@/stores/dashboard-store';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';

type NotificationType = 'due' | 'reminder' | 'budget' | 'company-budget';

type Notification = {
    id: string;
    type: NotificationType;
    message: string;
    daysUntilDue?: number;
    action?: () => void;
    actionLabel?: string;
    actionIcon?: React.ElementType;
};

export function Notifications() {
    const [allNotifications, setAllNotifications] = useState<Notification[]>([]);
    const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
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
                    { items: allPayments },
                    allTemplates,
                    allDepartments,
                    { items: allCompanies }
                ] = await Promise.all([
                    listPayments({ size: 1000 }),
                    listPaymentTemplates(),
                    listDepartments(),
                    listCompanies({ size: 1000 })
                ]);

                const today = new Date();
                const todayDayOfMonth = today.getDate();
                const todayDayOfWeek = today.getDay(); // 0 (Sun) - 6 (Sat)
                
                const pendingPayments = allPayments.filter(p => p.status === 'pending');
                const approvedAndPaidPayments = allPayments.filter(p => p.status === 'paid' || p.status === 'approved');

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
                            id: `due-${payment.id}`,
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
                        id: `reminder-${template.id}`,
                        type: 'reminder',
                        message: `Periyodik ödeme talimatı '${template.templateName}' için hatırlatma zamanı geldi.`,
                        action: () => handleSendForApproval(template),
                        actionLabel: sending === template.id ? "Gönderiliyor..." : "Onaya Gönder",
                        actionIcon: Send,
                    }));
                
                // 3. Department Budget Exceeded Notifications
                const budgetNotifications: Notification[] = [];
                const departmentSpendMap = new Map<string, number>();

                approvedAndPaidPayments.forEach(p => {
                        if (p.department) {
                            const currentSpend = departmentSpendMap.get(p.department) || 0;
                            departmentSpendMap.set(p.department, currentSpend + p.amount);
                        }
                    });
                
                allDepartments.forEach(dept => {
                    const totalSpend = departmentSpendMap.get(dept.name) || 0;
                    if (dept.budget > 0 && totalSpend > dept.budget) {
                        budgetNotifications.push({
                            id: `budget-${dept.id}`,
                            type: 'budget',
                            message: `${dept.name} departmanı, ${dept.budget.toLocaleString('tr-TR')} TRY olan bütçesini ${ (totalSpend - dept.budget).toLocaleString('tr-TR') } TRY aştı.`,
                            actionIcon: AlertTriangle,
                        });
                    }
                });

                // 4. Company Budget Exceeded Notifications
                const companyBudgetNotifications: Notification[] = [];
                const companySpendMap = new Map<string, number>();

                approvedAndPaidPayments.forEach(p => {
                    const currentSpend = companySpendMap.get(p.companyId) || 0;
                    companySpendMap.set(p.companyId, currentSpend + p.amount);
                });

                allCompanies.forEach(company => {
                    if (company.budget && company.budget > 0) {
                        const totalSpend = companySpendMap.get(company.id) || 0;
                        if (totalSpend > company.budget) {
                            companyBudgetNotifications.push({
                                id: `company-budget-${company.id}`,
                                type: 'company-budget',
                                message: `${company.name} firması için ayrılan ${company.budget.toLocaleString('tr-TR')} TRY bütçe, ${(totalSpend - company.budget).toLocaleString('tr-TR')} TRY aşıldı.`,
                                actionIcon: AlertTriangle,
                            });
                        }
                    }
                });
                
                const combinedNotifications = [...upcomingDueNotifications, ...templateReminders, ...budgetNotifications, ...companyBudgetNotifications]
                    .sort((a, b) => (a.daysUntilDue ?? 99) - (b.daysUntilDue ?? 99));

                setAllNotifications(combinedNotifications);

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
            handleDismissNotification(`reminder-${template.id}`);
        } catch (error) {
            toast({ variant: "destructive", title: "Hata", description: "Ödeme talebi oluşturulamadı." });
        } finally {
            setSending(null);
        }
    };
    
    const handleDismissNotification = (id: string) => {
        setDismissedIds(prev => new Set(prev).add(id));
    };

    const handleDismissAll = () => {
        const allIds = new Set(allNotifications.map(n => n.id));
        setDismissedIds(allIds);
    };

    const unreadNotifications = allNotifications.filter(n => !dismissedIds.has(n.id));

    const getIconColor = (type: NotificationType) => {
        switch(type) {
            case 'budget':
            case 'company-budget':
                return 'text-amber-500';
            case 'due':
                return 'text-red-500';
            default:
                return 'text-muted-foreground';
        }
    }

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                    <Bell className="h-5 w-5" />
                    {unreadNotifications.length > 0 && (
                        <span className="absolute top-1 right-1 flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                        </span>
                    )}
                    <span className="sr-only">Bildirimleri Görüntüle</span>
                </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 md:w-96 p-0">
                <div className="flex justify-between items-center px-4 py-2">
                    <h3 className="text-lg font-medium">Bildirimler</h3>
                    <span className="text-sm text-muted-foreground">{unreadNotifications.length} yeni</span>
                </div>
                <Separator />
                {loading ? (
                    <div className="p-4 text-center text-sm text-muted-foreground">Yükleniyor...</div>
                ) : unreadNotifications.length > 0 ? (
                    <>
                        <div className="max-h-80 overflow-y-auto">
                            {unreadNotifications.map((notification, index) => (
                                <div key={notification.id}>
                                    <div className="p-4 hover:bg-muted/50 relative group">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100"
                                            onClick={() => handleDismissNotification(notification.id)}
                                        >
                                            <X className="h-4 w-4" />
                                            <span className="sr-only">Okundu olarak işaretle</span>
                                        </Button>
                                        <div className="flex items-start gap-3">
                                            {notification.actionIcon && <notification.actionIcon className={`h-4 w-4 mt-1 flex-shrink-0 ${getIconColor(notification.type)}`} />}
                                            <div className="flex-1 pr-6">
                                                <p className="text-sm">{notification.message}</p>
                                                <div className="flex justify-between items-center mt-2">
                                                    {notification.type === 'due' && (
                                                        <p className="text-xs text-red-600 dark:text-red-500">
                                                            {notification.daysUntilDue! > 0 ? `Vadeye ${notification.daysUntilDue} gün kaldı` : 'Vade günü bugün'}
                                                        </p>
                                                    )}
                                                    {notification.action && notification.actionLabel && (
                                                        <Button 
                                                            size="sm" 
                                                            variant="secondary" 
                                                            onClick={notification.action}
                                                            disabled={sending === notification.id.replace('reminder-','')}
                                                            className="ml-auto"
                                                        >
                                                            {notification.actionLabel}
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    {index < unreadNotifications.length - 1 && <Separator />}
                                </div>
                            ))}
                        </div>
                        <Separator />
                        <div className="p-2">
                            <Button variant="outline" size="sm" className="w-full" onClick={handleDismissAll}>Tümünü Okundu İşaretle</Button>
                        </div>
                    </>
                ) : (
                    <div className="p-4 text-center text-sm text-muted-foreground">Yeni bildirim yok.</div>
                )}
            </PopoverContent>
        </Popover>
    );
}

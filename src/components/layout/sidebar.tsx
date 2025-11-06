'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  DollarSign,
  Building,
  LayoutDashboard,
  LogOut,
  Settings,
  ChevronDown,
  CreditCard,
  PanelLeft,
  FileText,
  Receipt,
} from 'lucide-react';
import { signOut as firebaseSignOut } from 'firebase/auth';
import Image from 'next/image';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Sidebar as SidebarContainer,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  useSidebar,
  SidebarTrigger,
} from '@/components/ui/sidebar';


import { useAuth as useAppAuth } from '@/hooks/use-auth';
import { useFirebase } from '@/firebase';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { Notifications } from './notifications';

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Gösterge Paneli' },
  { href: '/payments', icon: CreditCard, label: 'Ödemeler' },
  { href: '/expenses', icon: Receipt, label: 'Masraf Yönetimi' },
  { href: '/templates', icon: FileText, label: 'Ödeme Talimatları' },
  { href: '/companies', icon: Building, label: 'Firmalar' },
  { href: '/settings', icon: Settings, label: 'Ayarlar' },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, userProfile } = useAppAuth();
  const { auth } = useFirebase();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { state: sidebarState } = useSidebar();

  useEffect(() => setMounted(true), []);


  const handleLogout = async () => {
    await firebaseSignOut(auth);
    router.push('/login');
  };

  const getInitials = (name: string | null | undefined) => {
    if (!name) return '??';
    const names = name.split(' ');
    if (names.length > 1) {
      return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };
  
  return (
    <SidebarContainer collapsible="icon">
        <SidebarHeader className="border-b items-center justify-between">
            <div className='flex items-center gap-2'>
              {mounted && (
              <Link href="/dashboard" className="flex items-center gap-2">
                  {resolvedTheme === 'dark' ? (
                  <Image src="/light.png" alt="Nukleus Logo" width={30} height={8} />
                  ) : (
                  <Image src="/dark logo.png" alt="Nukleus Logo" width={30} height={8} />
                  )}
                  {sidebarState === 'expanded' && <span className="font-bold text-lg">Nukleus</span>}
              </Link>
              )}
            </div>
            <div className={cn(
                "flex items-center gap-1",
                sidebarState === 'collapsed' && "flex-col"
              )}>
              <Notifications />
              <SidebarTrigger className="size-8" />
            </div>
        </SidebarHeader>
        <SidebarContent>
            <SidebarMenu>
                {navItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                        asChild
                        isActive={pathname.startsWith(item.href)}
                        tooltip={{
                            children: item.label,
                            side: 'right',
                        }}
                    >
                    <Link href={item.href}>
                      <item.icon />
                      <span>{item.label}</span>
                    </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarContent>
        <SidebarFooter className="flex flex-col gap-2">
            <ThemeToggle />
            <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="w-full justify-start h-auto p-2">
                <div className="flex items-center gap-3 w-full">
                    <Avatar>
                    <AvatarImage src={user?.photoURL || undefined} />
                    <AvatarFallback>{getInitials(user?.displayName)}</AvatarFallback>
                    </Avatar>
                     {sidebarState === 'expanded' && (
                        <div className="text-left flex-1 min-w-0">
                            <p className="font-medium text-sm leading-tight truncate">{userProfile?.displayName || user?.email}</p>
                            <p className="text-xs text-muted-foreground capitalize truncate">{userProfile?.role}</p>
                        </div>
                     )}
                    {sidebarState === 'expanded' && <ChevronDown className="ml-auto h-4 w-4 shrink-0" />}
                </div>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{userProfile?.displayName}</p>
                    <p className="text-xs leading-none text-muted-foreground">
                    {user?.email}
                    </p>
                </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>Çıkış Yap</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
            </DropdownMenu>
        </SidebarFooter>
    </SidebarContainer>
  );
}

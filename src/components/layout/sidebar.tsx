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

import { useAuth as useAppAuth } from '@/hooks/use-auth';
import { useFirebase } from '@/firebase';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Gösterge Paneli' },
  { href: '/payments', icon: CreditCard, label: 'Ödemeler' },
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
    <aside className="sticky top-0 h-screen w-64 border-r bg-card flex flex-col">
      <div className="p-4 border-b flex items-center justify-start">
        <Link href="/dashboard" className="flex items-center gap-2">
          {mounted && (
            resolvedTheme === 'dark' ? (
              <Image src="/light.png" alt="Nukleus Logo" width={60} height={16} />
            ) : (
              <Image src="/dark logo.png" alt="Nukleus Logo" width={60} height={16} />
            )
          )}
           <span className="font-bold text-lg">Nukleus</span>
        </Link>
      </div>
      <nav className="flex-1 p-4 space-y-2">
        {navItems.map((item) => (
          <Link href={item.href} key={item.href}>
            <Button
              variant={pathname.startsWith(item.href) ? 'secondary' : 'ghost'}
              className="w-full justify-start"
            >
              <item.icon className="mr-2 h-4 w-4" />
              {item.label}
            </Button>
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t mt-auto flex flex-col gap-2">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="w-full justify-start h-auto p-2">
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarImage src={user?.photoURL || undefined} />
                  <AvatarFallback>{getInitials(user?.displayName)}</AvatarFallback>
                </Avatar>
                <div className="text-left">
                  <p className="font-medium text-sm leading-tight">{userProfile?.displayName || user?.email}</p>
                  <p className="text-xs text-muted-foreground capitalize">{userProfile?.role}</p>
                </div>
                <ChevronDown className="ml-auto h-4 w-4 shrink-0" />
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
      </div>
    </aside>
  );
}

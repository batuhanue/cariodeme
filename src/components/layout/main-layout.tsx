'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { ReactNode, useEffect } from 'react';
import { Sidebar } from './sidebar';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { Menu } from 'lucide-react';
import { Button } from '../ui/button';

export function MainLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();
  const isLoginPage = pathname === '/login';

  useEffect(() => {
    if (!loading && !user && !isLoginPage) {
      router.push('/login');
    }
  }, [user, loading, isLoginPage, router]);
  
  if (loading) {
    // AuthProvider already shows a skeleton, so we can render nothing here
    // or a more specific layout skeleton.
    return null
  }

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!user) {
    // This can be a brief flash before redirect, or we can show a loader.
    return null;
  }

  return (
    <>
      <Sidebar />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6 md:hidden">
          <SidebarTrigger asChild>
              <Button size="icon" variant="outline">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Toggle Menu</span>
              </Button>
          </SidebarTrigger>
        </header>
        <div className="w-full max-w-6xl mx-auto p-4 md:p-6 lg:p-8">
            {children}
        </div>
      </SidebarInset>
    </>
  );
}

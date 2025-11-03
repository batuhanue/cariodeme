'use client';
import { createContext, useState, useEffect, ReactNode } from 'react';
import { onAuthStateChanged, signIn, signOut } from '@/lib/auth';
import type { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { initializeFirebase, useFirebase } from '@/firebase';
import type { UserProfile } from '@/lib/types';
import { Skeleton } from './ui/skeleton';

const { firestore: db } = initializeFirebase();

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user: authUser, isUserLoading, auth } = useFirebase();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserProfile = async (user: User) => {
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUserProfile({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          role: data.role || 'user',
        });
      } else {
        setUserProfile({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          role: 'user',
        });
      }
      setLoading(false);
    };

    if (!isUserLoading) {
      if (authUser) {
        fetchUserProfile(authUser);
      } else {
        setUserProfile(null);
        setLoading(false);
      }
    }
  }, [authUser, isUserLoading]);

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <div className="w-1/4 space-y-4">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-12 w-1/2" />
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user: authUser, userProfile, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

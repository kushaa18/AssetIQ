import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, supabaseUrl, supabaseAnonKey } from '../lib/supabaseClient'

export type Profile = {
  id: string
  email: string | null
  full_name: string | null
  role: 'admin' | 'student'
}

type AuthContextType = {
  user: { id: string; email: string | null } | null
  profile: Profile | null
  loading: boolean
  signInWithGoogle: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>
  signUpWithEmail: (email: string, password: string, fullName?: string) => Promise<{ error?: string; needsVerification?: boolean }>
  sendMagicLink: (email: string) => Promise<{ error?: string }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

async function upsertProfile(userId: string, email: string | null, fullName: string | null) {
  // Upsert profile via REST API (query builder hangs!)
  try {
    const upsertUrl = `${supabaseUrl}/rest/v1/profiles`
    const upsertResponse = await fetch(upsertUrl, {
      method: 'POST',
      headers: {
        'apikey': supabaseAnonKey,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id: userId,
        email,
        full_name: fullName,
      }),
    })
    
    if (!upsertResponse.ok) {
      const errorText = await upsertResponse.text()
      console.warn('Profile upsert failed:', errorText)
    }
  } catch (error) {
    console.warn('Profile upsert error:', error)
  }
  
  // Also ensure a users record exists (backup for trigger) - using direct REST API
  try {
    const checkUrl = `${supabaseUrl}/rest/v1/users?auth_user_id=eq.${encodeURIComponent(userId)}&select=id&limit=1`
    const checkResponse = await fetch(checkUrl, {
      headers: {
        'apikey': supabaseAnonKey,
        'Content-Type': 'application/json',
      },
    })
    
    const checkText = await checkResponse.text()
    let checkData = null
    if (checkText) {
      try {
        checkData = JSON.parse(checkText)
      } catch (e) {
        console.warn('Failed to parse user check response:', e)
      }
    }
    
    if (!checkData || (Array.isArray(checkData) && checkData.length === 0)) {
      console.log('Creating users record for auth_user_id:', userId)
      const createUrl = `${supabaseUrl}/rest/v1/users`
      const createResponse = await fetch(createUrl, {
        method: 'POST',
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: fullName || email || 'User',
          email: email,
          auth_user_id: userId,
        }),
      })
      if (createResponse.ok) {
        console.log('Users record created successfully')
      } else {
        const errorText = await createResponse.text()
        console.warn('Users record creation failed:', errorText)
      }
    }
  } catch (e) {
    console.warn('Error ensuring users record:', e)
  }
}

async function loadProfile(userId: string): Promise<Profile | null> {
  try {
    const url = `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,email,full_name,role`
    const response = await fetch(url, {
      headers: {
        'apikey': supabaseAnonKey,
        'Content-Type': 'application/json',
      },
    })
    
    const text = await response.text()
    let data = null
    if (text) {
      try {
        data = JSON.parse(text)
      } catch (e) {
        console.warn('Failed to parse profile load response:', e)
      }
    }
    
    return (data && data.length > 0 ? data[0] : null) as Profile | null
  } catch (error) {
    console.warn('Profile load failed:', error)
    return null
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ id: string; email: string | null } | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    const failSafe = setTimeout(() => {
      if (mounted) setLoading(false)
    }, 4000)

    ;(async () => {
      try {
        const sessionResult = await supabase.auth.getSession()

        if (!mounted) return

        const session = sessionResult.data.session
        const u = session?.user ? { id: session.user.id, email: session.user.email ?? null } : null
        setUser(u)
        if (u) {
          // Ensure profile exists, then load
          await upsertProfile(u.id, u.email, session?.user.user_metadata?.full_name ?? null)
          const p = await loadProfile(u.id)
          if (mounted) setProfile(p)
        }
      } catch (err) {
        console.error('Initial auth session load failed:', err)
        if (mounted) {
          setUser(null)
          setProfile(null)
        }
      } finally {
        clearTimeout(failSafe)
        if (mounted) setLoading(false)
      }
    })()

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const u = session?.user ? { id: session.user.id, email: session.user.email ?? null } : null
      setUser(u)
      if (u) {
        await upsertProfile(u.id, u.email, session?.user.user_metadata?.full_name ?? null)
        const p = await loadProfile(u.id)
        setProfile(p)
      } else {
        setProfile(null)
      }
    })
    return () => {
      mounted = false
      clearTimeout(failSafe)
      sub.subscription.unsubscribe()
    }
  }, [])

  const signInWithGoogle = useMemo(
    () => async () => {
      const redirectTo = `${window.location.origin}/dashboard`
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
      if (error) console.warn('Google sign-in error:', error.message)
    },
    []
  )

  const signOut = useMemo(
    () => async () => {
      try {
        console.log('[signOut] Starting sign out...')
        
        // Call Supabase signOut but don't wait forever
        const signOutPromise = supabase.auth.signOut()
        const timeout = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Sign out timeout')), 1000)
        )
        
        try {
          await Promise.race([signOutPromise, timeout])
          console.log('[signOut] Supabase signOut completed')
        } catch (e) {
          console.warn('[signOut] Supabase signOut timed out or failed:', e)
        }
        
        // Clear all auth tokens from localStorage
        const storageKey = `sb-${supabaseUrl?.split('//')[1]?.split('.')[0]}-auth-token`
        localStorage.removeItem(storageKey)
        localStorage.removeItem('sb-auth-token')
        sessionStorage.removeItem(storageKey)
        sessionStorage.removeItem('sb-auth-token')
        
        console.log('[signOut] Cleared local storage tokens')
        
        // Clear state
        setProfile(null)
        setUser(null)
        
        console.log('[signOut] Cleared user/profile state')
        console.log('[signOut] Sign out completed successfully')
      } catch (err: any) {
        console.error('[signOut] Sign out error:', err)
      }
    },
    []
  )

  const signInWithEmail = useMemo(
    () => async (email: string, password: string) => {
      try {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) return { error: error.message }
        return {}
      } catch (err) {
        console.error('Sign in error:', err)
        return { error: `Network error: ${err instanceof Error ? err.message : 'Failed to connect to authentication service'}` }
      }
    },
    []
  )

  const signUpWithEmail = useMemo(
    () => async (email: string, password: string, fullName?: string) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      })
      if (error) return { error: error.message }
      // If email confirmations ON, user must verify email
      const needsVerification = !!data?.user && !data.user?.email_confirmed_at
      return { needsVerification }
    },
    []
  )

  const sendMagicLink = useMemo(
    () => async (email: string) => {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/dashboard` } })
      if (error) return { error: error.message }
      return {}
    },
    []
  )

  const value: AuthContextType = { user, profile, loading, signInWithGoogle, signInWithEmail, signUpWithEmail, sendMagicLink, signOut }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

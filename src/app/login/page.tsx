'use client'
import { useActionState } from 'react'
import { signIn } from './actions'

export default function LoginPage() {
  const [state, action, pending] = useActionState(signIn, undefined)
  return (
    <main className="min-h-screen grid place-items-center px-4 bg-light">
      <form action={action} className="rise w-full max-w-sm bg-white border border-line rounded-2xl p-6 shadow-sm space-y-4">
        <div>
          <h1 className="text-3xl font-semibold text-dark tracking-tight">QuoteEase</h1>
          <p className="text-sm text-muted">Markanda Interiors</p>
        </div>
        <label className="block text-sm">
          <span className="text-muted">Email</span>
          <input name="email" type="email" autoComplete="email" required
            className="mt-1 w-full rounded-lg border border-line px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-sage" />
        </label>
        <label className="block text-sm">
          <span className="text-muted">Password</span>
          <input name="password" type="password" autoComplete="current-password" required
            className="mt-1 w-full rounded-lg border border-line px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-sage" />
        </label>
        {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        <button disabled={pending}
          className="w-full rounded-lg bg-dark text-white py-2.5 font-medium active:scale-[.98] transition disabled:opacity-60">
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}

import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { LoginPage } from '../views/LoginPage'
import { renderWithProviders } from './render'

const authHooks = vi.hoisted(() => ({ useLogin: vi.fn() }))

vi.mock('../controllers/useAuth', () => authHooks)

function loginState(state: { isPending: boolean; isSuccess: boolean }) {
  authHooks.useLogin.mockReturnValue({ mutate: vi.fn(), isError: false, error: null, ...state })
}

describe('LoginPage', () => {
  it('menampilkan tombol Masuk saat belum dikirim', () => {
    loginState({ isPending: false, isSuccess: false })
    renderWithProviders(<LoginPage />, { route: '/masuk' })

    expect(screen.getByRole('button', { name: 'Masuk' })).toBeEnabled()
  })

  it('tetap menandai sedang masuk setelah login berhasil sampai halaman tujuan terbuka', () => {
    loginState({ isPending: false, isSuccess: true })
    renderWithProviders(<LoginPage />, { route: '/masuk' })

    const button = screen.getByRole('button', { name: 'Sedang masuk' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { SelectMenu } from '../views/components/SelectMenu'

const OPTIONS = [
  { value: 'a', label: 'Perumahan' },
  { value: 'b', label: 'Rumah Sakit' },
]

it('memilih lewat papan ketik dan menyebut labelnya', async () => {
  const onChange = vi.fn()
  const user = userEvent.setup()
  render(<SelectMenu label="Profil bangunan" options={OPTIONS} value="a" onChange={onChange} />)

  const trigger = screen.getByRole('combobox', { name: 'Profil bangunan' })
  expect(trigger).toHaveTextContent('Perumahan')

  trigger.focus()
  await user.keyboard('{Enter}')
  await screen.findByRole('option', { name: 'Rumah Sakit' })
  await user.keyboard('{ArrowDown}{Enter}')

  expect(onChange).toHaveBeenCalledWith('b')
})

it('menahan formulir selama pilihan wajib masih kosong', () => {
  const form = (value: string) => (
    <form aria-label="uji">
      <SelectMenu label="Profil bangunan" options={OPTIONS} value={value} onChange={() => {}} required />
    </form>
  )
  const { rerender } = render(form(''))
  expect(screen.getByRole<HTMLFormElement>('form').checkValidity()).toBe(false)

  rerender(form('a'))
  expect(screen.getByRole<HTMLFormElement>('form').checkValidity()).toBe(true)
})

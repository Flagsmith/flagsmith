/**
 * @jest-environment jsdom
 */
import { render, screen } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import Chip from './..'

describe('Chip', () => {
  it('is not a control when it has no handlers', () => {
    render(<Chip>Production</Chip>)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it.each([
    [
      'a click',
      (user: UserEvent) =>
        user.click(screen.getByRole('button', { name: 'Production' })),
    ],
    [
      'Enter',
      async (user: UserEvent) => {
        await user.tab()
        await user.keyboard('{Enter}')
      },
    ],
    [
      'Space',
      async (user: UserEvent) => {
        await user.tab()
        await user.keyboard(' ')
      },
    ],
  ])('calls onClick once from %s', async (_, act) => {
    const user = userEvent.setup()
    const onClick = jest.fn()
    render(<Chip onClick={onClick}>Production</Chip>)

    await act(user)

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('removes without also clicking the chip', async () => {
    const user = userEvent.setup()
    const onClick = jest.fn()
    const onRemove = jest.fn()
    render(
      <Chip onClick={onClick} onRemove={onRemove}>
        Production
      </Chip>,
    )

    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
  })
})

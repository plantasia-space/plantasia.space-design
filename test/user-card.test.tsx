/**
 * UserCard + UserCardPreview — the platform's one way of showing who somebody is.
 *
 * What matters here is that the card renders from partial data without falling over, that the
 * consumer-owned seams (link element, follow action, bio renderer) are honoured, and that the
 * preview picks the right affordance for the pointer — hover where it works, an info button where
 * it does not, with the SAME card behind both.
 */
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { UserCard, formatUserCount, userInitials } from '../src/react/user-card/user-card'
import { UserCardPreview } from '../src/react/user-card/user-card-preview'

const USER = {
  userId: 'u1',
  username: 'bruna',
  displayName: 'Bruna Guarnieri',
  bio: 'Space music for plan(e)ts.',
  images: {
    square: { small: 'https://img.test/sq.jpg', mid: null, original: null },
    landscape: { small: null, mid: null, original: 'https://img.test/ls.jpg' },
  },
  followersCount: 1234,
  followingCount: 41,
  viewerIsFollowing: true,
}

/** Drive the hover/touch branch: `canHover` reads one media query. */
function setCanHover(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  // @ts-expect-error restoring the jsdom default between cases
  delete window.matchMedia
})

describe('formatting helpers', () => {
  it('shortens counts without pretending to be accounting', () => {
    expect(formatUserCount(0)).toBe('0')
    expect(formatUserCount(999)).toBe('999')
    expect(formatUserCount(1234)).toBe('1.2k')
    expect(formatUserCount(45_000)).toBe('45k')
    expect(formatUserCount(4_300_000)).toBe('4.3M')
    // A missing count is zero, not a crash and not a blank.
    expect(formatUserCount(null)).toBe('0')
    expect(formatUserCount(undefined)).toBe('0')
  })

  it('takes initials from one or two names, and never renders empty', () => {
    expect(userInitials('Bruna Guarnieri')).toBe('BG')
    expect(userInitials('Maar')).toBe('MA')
    expect(userInitials('')).toBe('?')
    expect(userInitials(null)).toBe('?')
  })
})

describe('UserCard', () => {
  it('shows the person: name, handle, counts and bio', () => {
    render(<UserCard user={USER} />)
    expect(screen.getByText('Bruna Guarnieri')).toBeTruthy()
    expect(screen.getByText('@bruna')).toBeTruthy()
    expect(screen.getByText('1.2k')).toBeTruthy()
    expect(screen.getByText('41')).toBeTruthy()
    expect(screen.getByText('Space music for plan(e)ts.')).toBeTruthy()
  })

  it('renders from a name alone — a card is not a full profile', () => {
    render(<UserCard user={{ displayName: 'Someone' }} />)
    expect(screen.getByText('Someone')).toBeTruthy()
    // No username means no handle line rather than a stray "@".
    expect(screen.queryByText('@')).toBeNull()
  })

  it('falls back to initials when there is no avatar image', () => {
    render(<UserCard user={{ displayName: 'Bruna Guarnieri' }} />)
    expect(screen.getByText('BG')).toBeTruthy()
  })

  it('links with whatever element the app gives it, and not at all without an href', () => {
    const Link = ({ href, children, ...rest }: any) => (
      <a data-testid="app-link" href={href} {...rest}>
        {children}
      </a>
    )
    const { unmount } = render(<UserCard user={USER} href="/en/bruna" linkAs={Link} />)
    expect(screen.getByTestId('app-link').getAttribute('href')).toBe('/en/bruna')
    unmount()

    render(<UserCard user={USER} />)
    expect(document.querySelector('[data-slot="user-card-link"]')).toBeNull()
  })

  it('renders the app-owned action — the library has no opinion on following', () => {
    render(<UserCard user={USER} action={<button type="button">following</button>} />)
    expect(screen.getByRole('button', { name: 'following' })).toBeTruthy()
  })

  it('uses the app bio renderer when given one', () => {
    render(<UserCard user={USER} renderBio={(bio) => <em data-testid="rich">{bio.toUpperCase()}</em>} />)
    expect(screen.getByTestId('rich').textContent).toBe('SPACE MUSIC FOR PLAN(E)TS.')
  })

  it('takes its stat labels from the consumer, so it can be translated', () => {
    render(<UserCard user={USER} labels={{ followers: 'seguidores', following: 'siguiendo' }} />)
    expect(screen.getByText('seguidores')).toBeTruthy()
    expect(screen.getByText('siguiendo')).toBeTruthy()
  })

  it('shows skeletons whenever the consumer says it is loading', () => {
    const { unmount } = render(<UserCard loading />)
    expect(document.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
    unmount()

    // `loading` is taken at face value rather than second-guessed with `&& !user`. A caller that
    // seeds a partial user it already knows (a name from a mention) still gets its placeholders;
    // deciding when loading is over belongs to whoever owns the fetch.
    render(<UserCard loading user={{ displayName: 'Bruna Guarnieri' }} />)
    expect(document.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
    expect(screen.queryByText('1.2k')).toBeNull()
  })

  it('shows real content once loading is over', () => {
    render(<UserCard user={USER} loading={false} />)
    expect(screen.getByText('1.2k')).toBeTruthy()
    expect(document.querySelectorAll('[data-slot="skeleton"]').length).toBe(0)
  })
})

describe('UserCardPreview', () => {
  it('on touch, offers an info button that opens the card in a dialog', () => {
    setCanHover(false)
    render(
      <UserCardPreview label="Bruna Guarnieri" card={<UserCard user={USER} />}>
        <span>Bruna Guarnieri</span>
      </UserCardPreview>
    )
    const trigger = screen.getByRole('button', { name: 'Bruna Guarnieri' })
    expect(trigger).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(trigger)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeTruthy()
    expect(screen.getByText('@bruna')).toBeTruthy()
  })

  it('on touch, the info button never triggers the row it sits inside', () => {
    setCanHover(false)
    const onRowClick = vi.fn()
    render(
      <div onClick={onRowClick}>
        <UserCardPreview label="Bruna Guarnieri" card={<UserCard user={USER} />}>
          <span>Bruna Guarnieri</span>
        </UserCardPreview>
      </div>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Bruna Guarnieri' }))
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('can suppress the touch trigger for hosts that have their own way in', () => {
    setCanHover(false)
    render(
      <UserCardPreview label="Bruna" card={<UserCard user={USER} />} showTouchTrigger={false}>
        <span>Bruna</span>
      </UserCardPreview>
    )
    expect(screen.queryByRole('button', { name: 'Bruna' })).toBeNull()
    expect(screen.getByText('Bruna')).toBeTruthy()
  })

  it('where hovering works, the trigger stands alone — no info button', () => {
    setCanHover(true)
    render(
      <UserCardPreview label="Bruna Guarnieri" card={<UserCard user={USER} />}>
        <span>Bruna Guarnieri</span>
      </UserCardPreview>
    )
    expect(screen.queryByRole('button', { name: 'Bruna Guarnieri' })).toBeNull()
    expect(screen.getByText('Bruna Guarnieri')).toBeTruthy()
  })

  // Radix `asChild` merges the primitive's props onto its child and its own data-slot wins, so a
  // marker placed there vanishes. It has to sit on an element the trigger does not own.
  it('keeps its marker on both paths, hover and touch', () => {
    setCanHover(true)
    const { unmount } = render(
      <UserCardPreview label="Bruna" card={<UserCard user={USER} />}>
        <span>Bruna</span>
      </UserCardPreview>
    )
    expect(document.querySelector('[data-slot="user-card-preview"]')).toBeTruthy()
    unmount()

    setCanHover(false)
    render(
      <UserCardPreview label="Bruna" card={<UserCard user={USER} />}>
        <span>Bruna</span>
      </UserCardPreview>
    )
    expect(document.querySelector('[data-slot="user-card-preview"]')).toBeTruthy()
  })

  it('defers the card until it is actually asked for', () => {
    setCanHover(false)
    const build = vi.fn((open: boolean) => (open ? <UserCard user={USER} /> : null))
    render(
      <UserCardPreview label="Bruna Guarnieri" card={build}>
        <span>Bruna Guarnieri</span>
      </UserCardPreview>
    )
    // Closed: asked for the card, told it is not open, so nothing was fetched on its behalf.
    expect(build).toHaveBeenCalledWith(false)
    expect(screen.queryByText('@bruna')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Bruna Guarnieri' }))
    expect(build).toHaveBeenCalledWith(true)
    expect(screen.getByText('@bruna')).toBeTruthy()
  })

  it('disabled renders the trigger and nothing else', () => {
    setCanHover(false)
    render(
      <UserCardPreview label="Bruna" card={<UserCard user={USER} />} disabled>
        <span>Bruna</span>
      </UserCardPreview>
    )
    expect(screen.getByText('Bruna')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})

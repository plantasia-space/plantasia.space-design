"use client"

/**
 * UserCard — the platform's one way of showing who somebody is.
 *
 * Banner, avatar over its lower edge, name and handle, follower counts, bio, and a slot for
 * whatever action the app offers on a person. It began life on the website's profile hover and
 * moved here when a second surface (the multiplayer waiting room) needed the same thing — the
 * point being that a person looks IDENTICAL everywhere in the platform, and there is one place to
 * change how that looks.
 *
 * The library knows how a person is DRAWN and nothing about how they are fetched, linked, or
 * followed: the consumer passes the data it already has, the element to link with (a framework
 * Link, or a plain anchor), and an `action` node for following — which is app-owned because every
 * app talks to a different endpoint and holds a different notion of "me".
 */

import * as React from "react"

import { Avatar, AvatarFallback, AvatarImage } from "../avatar"
import { Skeleton } from "../skeleton"
import { cn } from "../utils"

export interface UserCardImage {
  small?: string | null
  mid?: string | null
  original?: string | null
}

export interface UserCardUser {
  userId?: string | null
  username?: string | null
  displayName?: string | null
  bio?: string | null
  images?: { square?: UserCardImage | null; landscape?: UserCardImage | null } | null
  followersCount?: number | null
  followingCount?: number | null
  viewerIsFollowing?: boolean | null
}

export interface UserCardLabels {
  followers: string
  following: string
}

export interface UserCardProps {
  /** Whatever is known about the person. Partial on purpose — a card renders from a name alone. */
  user?: Partial<UserCardUser> | null
  /** Show skeletons in place of the stats and bio. */
  loading?: boolean
  /** Profile URL. Omit to render the card without making it a link. */
  href?: string
  /**
   * What to link WITH. A framework's client-side Link (root passes `next/link`), or the default
   * plain anchor. The library must not depend on any router.
   */
  linkAs?: React.ElementType
  /** Extra props for the link element (e.g. `prefetch={false}`, `target`). */
  linkProps?: Record<string, unknown>
  /** App-owned action, in practice a follow button. The library has no opinion on following. */
  action?: React.ReactNode
  /** Bio renderer, for apps that support inline markdown. Defaults to plain text. */
  renderBio?: (bio: string) => React.ReactNode
  labels?: Partial<UserCardLabels>
  className?: string
}

const DEFAULT_LABELS: UserCardLabels = { followers: "followers", following: "following" }

const CARD_WIDTH = 272
const BANNER_HEIGHT = 72
const AVATAR_SIZE = 64

/** 1200 → "1.2k", 4_300_000 → "4.3M". Counts are context here, not accounting. */
export function formatUserCount(value: number | null | undefined): string {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}k`
  return `${(n / 1_000_000).toFixed(n < 10_000_000 ? 1 : 0).replace(/\.0$/, "")}M`
}

/** Up to two initials, for the fallback when there is no avatar image. */
export function userInitials(name: string | null | undefined): string {
  const trimmed = (name || "").trim()
  if (!trimmed) return "?"
  const parts = trimmed.split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase()
}

function pickImage(image: UserCardImage | null | undefined): string | null {
  return image?.small || image?.mid || image?.original || null
}

/** The corner marks that make this read as a Plantasia surface rather than a generic popover. */
function Corners() {
  const base: React.CSSProperties = {
    position: "absolute",
    width: 20,
    height: 16,
    borderColor: "var(--border-2)",
    borderStyle: "solid",
    pointerEvents: "none",
    zIndex: 10,
  }
  return (
    <>
      <span aria-hidden className="rounded-tl-sm" style={{ ...base, top: 0, left: 0, borderWidth: "2px 0 0 2px" }} />
      <span aria-hidden className="rounded-tr-sm" style={{ ...base, top: 0, right: 0, borderWidth: "2px 2px 0 0" }} />
      <span aria-hidden className="rounded-bl-sm" style={{ ...base, bottom: 0, left: 0, borderWidth: "0 0 2px 2px" }} />
      <span aria-hidden className="rounded-br-sm" style={{ ...base, bottom: 0, right: 0, borderWidth: "0 2px 2px 0" }} />
    </>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center" style={{ gap: 4 }}>
      <span className="text-sm font-medium tabular-nums leading-none">{value}</span>
      <span className="text-[10px] leading-none text-muted-foreground">{label}</span>
    </div>
  )
}

export function UserCard({
  user,
  loading = false,
  href,
  linkAs,
  linkProps,
  action,
  renderBio,
  labels,
  className,
}: UserCardProps) {
  const text = { ...DEFAULT_LABELS, ...labels }

  const username = (user?.username || "").replace(/^@/, "")
  const displayName = user?.displayName || username
  const handle = username ? `@${username}` : ""
  const bio = (user?.bio || "").trim()
  const avatar = pickImage(user?.images?.square)
  const banner = pickImage(user?.images?.landscape)
  // `loading` is the consumer's word and is taken at face value. Second-guessing it with
  // `&& !user` looked safe but was not: a caller that passes a partial user (a name it already
  // knows, seeded from a mention) would silently lose every placeholder.
  const showSkeleton = loading

  // Linking is optional: without an href the identity block is plain content, which is what the
  // card needs in a context that has nowhere to send you.
  const Link = (linkAs ?? "a") as React.ElementType
  const identity = (
    <>
      <div className="relative" style={{ width: CARD_WIDTH }}>
        <div
          className={cn("relative w-full overflow-hidden rounded-tl-sm rounded-tr-sm", !banner && "bg-muted")}
          style={{ height: BANNER_HEIGHT, width: CARD_WIDTH }}
        >
          {banner ? (
            <img
              src={banner}
              alt=""
              width={CARD_WIDTH}
              height={BANNER_HEIGHT}
              loading="lazy"
              decoding="async"
              style={{ display: "block", width: "100%", height: BANNER_HEIGHT, objectFit: "cover", objectPosition: "center" }}
            />
          ) : null}
        </div>
        <div className="absolute left-1/2 top-full -translate-x-1/2 -translate-y-1/2">
          <div className="rounded-full bg-background p-[3px] shadow-sm">
            <Avatar size={AVATAR_SIZE} className="ring-0">
              {avatar ? <AvatarImage src={avatar} alt={displayName || handle} /> : null}
              <AvatarFallback className="bg-gradient-to-br from-[var(--xplorer-col-2)] to-[var(--xplorer-col-1)] text-base font-semibold text-white">
                {userInitials(displayName)}
              </AvatarFallback>
            </Avatar>
          </div>
        </div>
      </div>
      {/* Room under the banner for the half of the avatar that hangs below it. */}
      <div aria-hidden="true" style={{ height: AVATAR_SIZE / 2 + 8 }} />
      <div className="min-w-0 w-full px-[14px] text-center">
        <div
          className={cn(
            "line-clamp-2 overflow-hidden text-[15px] font-semibold leading-tight",
            href && "hover:underline"
          )}
          style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}
        >
          {displayName}
        </div>
        {handle ? (
          <div
            className="mt-1 overflow-hidden text-[10px] text-muted-foreground"
            style={{ textOverflow: "ellipsis", whiteSpace: "nowrap" }}
          >
            {handle}
          </div>
        ) : null}
      </div>
    </>
  )

  return (
    <div
      data-slot="user-card"
      className={cn("relative overflow-hidden bg-background text-foreground", className)}
      style={{ width: CARD_WIDTH, maxWidth: CARD_WIDTH, paddingBottom: 12 }}
    >
      <Corners />

      {href ? (
        // Caller extras first: `href`, the layout class and the marker are the card's own and must
        // survive them, or a stray `className` silently unstyles the link and a stray `href`
        // sends the reader somewhere else.
        <Link {...linkProps} href={href} className="block focus:outline-none" data-slot="user-card-link">
          {identity}
        </Link>
      ) : (
        identity
      )}

      <div className="mt-3 h-px bg-border/30 mx-[14px]" aria-hidden="true" />

      <div className="flex flex-col items-center px-[14px] pt-4" style={{ gap: 12 }}>
        <div className="flex items-start" style={{ gap: 32 }}>
          {showSkeleton ? (
            <>
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-7 w-12" />
            </>
          ) : (
            <>
              <Stat value={formatUserCount(user?.followersCount)} label={text.followers} />
              <Stat value={formatUserCount(user?.followingCount)} label={text.following} />
            </>
          )}
        </div>

        {showSkeleton ? (
          <Skeleton className="h-8 w-full" />
        ) : bio ? (
          <p
            className="line-clamp-3 min-w-0 w-full overflow-hidden text-center text-xs leading-relaxed text-muted-foreground"
            style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}
          >
            {renderBio ? renderBio(bio) : bio}
          </p>
        ) : null}

        {action}
      </div>
    </div>
  )
}

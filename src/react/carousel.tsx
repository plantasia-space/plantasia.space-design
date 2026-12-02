"use client"

import * as React from "react"
import useEmblaCarousel, {
  type UseEmblaCarouselType,
} from "embla-carousel-react"
import { ArrowLeft, ArrowRight } from "lucide-react"

import { cn } from "./utils"
import { Button } from "./button"

type CarouselApi = UseEmblaCarouselType[1]
type UseCarouselParameters = Parameters<typeof useEmblaCarousel>
type CarouselOptions = UseCarouselParameters[0]
type CarouselPlugin = UseCarouselParameters[1]

type CarouselProps = {
  opts?: CarouselOptions
  plugins?: CarouselPlugin
  orientation?: "horizontal" | "vertical"
  setApi?: (api: CarouselApi) => void
}

type CarouselContextProps = {
  carouselRef: ReturnType<typeof useEmblaCarousel>[0]
  api: ReturnType<typeof useEmblaCarousel>[1]
  scrollPrev: () => void
  scrollNext: () => void
  canScrollPrev: boolean
  canScrollNext: boolean
} & CarouselProps

const CarouselContext = React.createContext<CarouselContextProps | null>(null)

function useCarousel() {
  const context = React.useContext(CarouselContext)

  if (!context) {
    throw new Error("useCarousel must be used within a <Carousel />")
  }

  return context
}

function Carousel({
  orientation = "horizontal",
  opts,
  setApi,
  plugins,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & CarouselProps) {
  const [carouselRef, api] = useEmblaCarousel(
    {
      ...opts,
      axis: orientation === "horizontal" ? "x" : "y",
    },
    plugins
  )
  const [canScrollPrev, setCanScrollPrev] = React.useState(false)
  const [canScrollNext, setCanScrollNext] = React.useState(false)

  const onSelect = React.useCallback((api: CarouselApi) => {
    if (!api) return
    setCanScrollPrev(api.canScrollPrev())
    setCanScrollNext(api.canScrollNext())
  }, [])

  const scrollPrev = React.useCallback(() => {
    api?.scrollPrev()
  }, [api])

  const scrollNext = React.useCallback(() => {
    api?.scrollNext()
  }, [api])

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault()
        scrollPrev()
      } else if (event.key === "ArrowRight") {
        event.preventDefault()
        scrollNext()
      }
    },
    [scrollPrev, scrollNext]
  )

  React.useEffect(() => {
    if (!api || !setApi) return
    setApi(api)
  }, [api, setApi])

  React.useEffect(() => {
    if (!api) return
    onSelect(api)
    api.on("reInit", onSelect)
    api.on("select", onSelect)

    return () => {
      api?.off("select", onSelect)
    }
  }, [api, onSelect])

  return (
    <CarouselContext.Provider
      value={{
        carouselRef,
        api: api,
        opts,
        orientation:
          orientation || (opts?.axis === "y" ? "vertical" : "horizontal"),
        scrollPrev,
        scrollNext,
        canScrollPrev,
        canScrollNext,
      }}
    >
      <div
        onKeyDownCapture={handleKeyDown}
        className={cn(
          // Prevent absolutely-positioned controls from causing horizontal page overflow on mobile
          "relative overflow-x-hidden max-w-full",
          className
        )}
        role="region"
        aria-roledescription="carousel"
        data-slot="carousel"
        {...props}
      >
        {children}
      </div>
    </CarouselContext.Provider>
  )
}

function CarouselContent({ className, ...props }: React.ComponentProps<"div">) {
  const { carouselRef, orientation } = useCarousel()

  return (
    <div
      ref={carouselRef}
      className="overflow-hidden"
      data-slot="carousel-content"
    >
      <div
        className={cn(
          // Ensure the track cannot force page overflow
          "flex min-w-0 w-full max-w-full",
          orientation === "horizontal" ? "" : "-mt-4 flex-col",
          className
        )}
        {...props}
      />
    </div>
  )
}

function CarouselItem({ className, ...props }: React.ComponentProps<"div">) {
  const { orientation } = useCarousel()

  return (
    <div
      role="group"
      aria-roledescription="slide"
      data-slot="carousel-item"
      className={cn(
        "min-w-0 shrink-0 grow-0 basis-full overflow-hidden",
        orientation === "horizontal" ? "" : "pt-4",
        className
      )}
      {...props}
    />
  )
}

function CarouselPrevious({
  className,
  variant = "default",
  size = "icon",
  ...props
}: React.ComponentProps<typeof Button>) {
  const { orientation, scrollPrev, canScrollPrev } = useCarousel()

  const handleClick = React.useCallback(() => {
    if (canScrollPrev) scrollPrev()
  }, [canScrollPrev, scrollPrev])

  return (
    <Button
      data-slot="carousel-previous"
      variant={variant}
      size={size}
      className={cn(
        "absolute size-8 rounded-full bg-blur-bg text-white border-black shadow-lg hover:bg-blur-bg/80 transition-opacity z-10",
        orientation === "horizontal"
          // Keep arrows inside the container at all sizes to avoid layout overflow
          ? "top-1/2 left-2 -translate-y-1/2"
          : "-top-12 left-1/2 -translate-x-1/2 rotate-90",
        className
      )}
      // Do NOT disable the button
      onClick={handleClick}
      tabIndex={0}
      {...props}
    >
      <ArrowLeft />
      <span className="sr-only">Previous slide</span>
    </Button>
  )
}

function CarouselNext({
  className,
  variant = "default",
  size = "icon",
  ...props
}: React.ComponentProps<typeof Button>) {
  const { orientation, scrollNext, canScrollNext } = useCarousel()

  const handleClick = React.useCallback(() => {
    if (canScrollNext) scrollNext()
  }, [canScrollNext, scrollNext])

  return (
    <Button
      data-slot="carousel-next"
      variant={variant}
      size={size}
      className={cn(
        "absolute size-8 rounded-full bg-blur-bg text-white border-black shadow-lg hover:bg-blur-bg/80 transition-opacity z-10",
        orientation === "horizontal"
          // Keep arrows inside the container at all sizes to avoid layout overflow
          ? "top-1/2 right-2 -translate-y-1/2"
          : "-bottom-12 left-1/2 -translate-x-1/2 rotate-90",
        className
      )}
      // Do NOT disable the button
      onClick={handleClick}
      tabIndex={0}
      {...props}
    >
      <ArrowRight />
      <span className="sr-only">Next slide</span>
    </Button>
  )
}

/** How long the points stay after the carousel comes to rest, in `moving` mode, ms. */
const DOTS_HOLD_MS = 1500

/**
 * One point per page, the page in view brighter. `reveal="always"` keeps them; `"moving"` shows them only
 * while a hand presses or the page changes, and lets them fade a moment after the carousel settles, so at
 * rest nothing is drawn. They show only: a touch passes through. Their colour is the text's (`currentColor`).
 */
function CarouselDots({
  reveal = "always",
  className,
  ...props
}: React.ComponentProps<"div"> & { reveal?: "always" | "moving" }) {
  const { api } = useCarousel()
  const [count, setCount] = React.useState(0)
  const [selected, setSelected] = React.useState(0)
  const [moving, setMoving] = React.useState(false)

  React.useEffect(() => {
    if (!api) return
    const read = () => {
      setCount(api.scrollSnapList().length)
      setSelected(api.selectedScrollSnap())
    }
    read()
    api.on("reInit", read)
    api.on("select", read)
    return () => {
      api.off("reInit", read)
      api.off("select", read)
    }
  }, [api])

  // Only `moving` listens to the hand: `always` never re-renders on a press.
  React.useEffect(() => {
    if (!api || reveal !== "moving") return
    let rest: ReturnType<typeof setTimeout> | undefined
    const show = () => {
      if (rest) clearTimeout(rest)
      setMoving(true)
    }
    const settle = () => {
      if (rest) clearTimeout(rest)
      rest = setTimeout(() => setMoving(false), DOTS_HOLD_MS)
    }
    // A page change shows them, then holds them a moment (`settle` clears any earlier hold).
    const select = () => {
      setMoving(true)
      settle()
    }
    api.on("select", select)
    api.on("pointerDown", show)
    api.on("settle", settle)
    api.on("pointerUp", settle)
    return () => {
      if (rest) clearTimeout(rest)
      setMoving(false)
      api.off("select", select)
      api.off("pointerDown", show)
      api.off("settle", settle)
      api.off("pointerUp", settle)
    }
  }, [api, reveal])

  if (count < 2) return null
  const shown = reveal === "always" || moving
  return (
    <div
      data-slot="carousel-dots"
      data-shown={shown || undefined}
      aria-hidden="true"
      className={cn(
        "pointer-events-none flex items-center justify-center gap-1.5 py-1.5 transition-opacity",
        shown ? "opacity-100 duration-150" : "opacity-0 duration-700",
        className
      )}
      {...props}
    >
      {Array.from({ length: count }, (_, at) => (
        <span
          key={at}
          className={cn(
            "size-1 rounded-full bg-current transition-all duration-200",
            at === selected ? "scale-[1.35] opacity-100" : "opacity-35"
          )}
        />
      ))}
    </div>
  )
}

export {
  type CarouselApi,
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
}

// Scrolls a page section into view, without the animation for people who ask
// for reduced motion.
export const scrollToSection = (id: string) => {
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
}

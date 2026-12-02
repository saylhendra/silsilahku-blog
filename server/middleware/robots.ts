export default defineEventHandler((event) => {
  const { public: pub } = useRuntimeConfig(event)
  if (!pub.allowIndexing) setHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
})

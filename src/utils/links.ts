/** Endereço de uma sala (ou do início), sem perder a marca escolhida em ?tenant=. */
export function appPath(roomCode?: string): string {
  const url = new URL(window.location.href)
  url.hash = ''
  url.searchParams.delete('sala')
  if (roomCode) url.searchParams.set('sala', roomCode)
  return url.pathname + url.search
}

export function roomUrl(roomCode: string): string {
  return window.location.origin + appPath(roomCode)
}

const MAIN_ACCESS_TOKEN_KEY = 'token'
const CANDIDATO_ACCESS_TOKEN_KEY = 'token_acesso'
const CANDIDATO_REFRESH_TOKEN_KEY = 'token_refresh'
const CANDIDATO_ID_KEY = 'candidato_id'

function isBrowser() {
  return typeof window !== 'undefined'
}

function getSessionStorage() {
  if (!isBrowser()) return null
  return window.sessionStorage
}

function getLocalStorage() {
  if (!isBrowser()) return null
  return window.localStorage
}

function migrateLocalToSession(key) {
  const session = getSessionStorage()
  const local = getLocalStorage()

  if (!session || !local) return null

  const inSession = session.getItem(key)
  if (inSession) return inSession

  const legacy = local.getItem(key)
  if (legacy) {
    session.setItem(key, legacy)
    local.removeItem(key)
    return legacy
  }

  return null
}

function getTokenValue(key) {
  const session = getSessionStorage()
  if (session) {
    const token = session.getItem(key)
    if (token) return token
  }

  return migrateLocalToSession(key)
}

function setTokenValue(key, value) {
  const session = getSessionStorage()
  const local = getLocalStorage()

  if (!session || !local) return

  if (value) {
    session.setItem(key, value)
  } else {
    session.removeItem(key)
  }

  // Remove cópia legada para não manter token sensível em localStorage
  local.removeItem(key)
}

function clearTokenValue(key) {
  const session = getSessionStorage()
  const local = getLocalStorage()

  if (session) session.removeItem(key)
  if (local) local.removeItem(key)
}

export function getMainAccessToken() {
  return getTokenValue(MAIN_ACCESS_TOKEN_KEY)
}

export function setMainAccessToken(token) {
  setTokenValue(MAIN_ACCESS_TOKEN_KEY, token)
}

export function clearMainAccessToken() {
  clearTokenValue(MAIN_ACCESS_TOKEN_KEY)
}

export function getCandidatoAccessToken() {
  return getTokenValue(CANDIDATO_ACCESS_TOKEN_KEY)
}

export function setCandidatoAccessToken(token) {
  setTokenValue(CANDIDATO_ACCESS_TOKEN_KEY, token)
}

export function clearCandidatoAccessToken() {
  clearTokenValue(CANDIDATO_ACCESS_TOKEN_KEY)
}

export function getCandidatoRefreshToken() {
  return getTokenValue(CANDIDATO_REFRESH_TOKEN_KEY)
}

export function setCandidatoRefreshToken(token) {
  setTokenValue(CANDIDATO_REFRESH_TOKEN_KEY, token)
}

export function clearCandidatoRefreshToken() {
  clearTokenValue(CANDIDATO_REFRESH_TOKEN_KEY)
}

export function getCandidatoId() {
  const session = getSessionStorage()
  if (!session) return null
  return session.getItem(CANDIDATO_ID_KEY)
}

export function setCandidatoId(id) {
  const session = getSessionStorage()
  const local = getLocalStorage()
  if (!session || !local) return

  if (id) session.setItem(CANDIDATO_ID_KEY, id)
  else session.removeItem(CANDIDATO_ID_KEY)

  local.removeItem(CANDIDATO_ID_KEY)
}

export function clearCandidatoId() {
  clearTokenValue(CANDIDATO_ID_KEY)
}

export function getAnyAccessToken() {
  return getMainAccessToken() || getCandidatoAccessToken()
}

export function clearAllAuthTokens() {
  clearMainAccessToken()
  clearCandidatoAccessToken()
  clearCandidatoRefreshToken()
  clearCandidatoId()
}

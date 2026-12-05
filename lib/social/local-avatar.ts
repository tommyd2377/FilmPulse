import { randomUUID } from "node:crypto"
import { localActive, localPerson, localTransaction } from "./local"
import { SocialError, type SocialResponse } from "./types"

// The route validates and normalizes the JPEG before passing it here.
export async function localAvatarUpload(bytes: Buffer, token?: string | null): Promise<SocialResponse> {
  return localTransaction(state => {
    const account = state.accounts.find(item => item.handle === (token ? state.sessions[token] : null))
    if (!account) throw new SocialError("Please sign in to continue.", 401)
    account.avatar = { version: randomUUID(), jpeg: bytes.toString("base64") }
    return { result: { viewer: localPerson(state, account) }, changed: true }
  })
}

export async function localAvatarGet(handle: string, token?: string | null): Promise<Buffer | null> {
  return localTransaction(state => {
    const account = state.accounts.find(item => item.handle === handle)
    const viewer = state.accounts.find(item => item.handle === (token ? state.sessions[token] : null))
    const avatar = account && localActive(state, viewer, account) ? account.avatar : undefined
    return { result: avatar ? Buffer.from(avatar.jpeg, "base64") : null }
  })
}

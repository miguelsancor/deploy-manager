export type RepoList = { repos: string[] }
export type BranchList = { branches: string[] }
export type TagList = { tags: string[] }

export type DeployBody = {
  repo: string
  branch: string
  env: "dev" | "qa" | "uat" | "prd"
  kind: "front" | "back" | "generic"
  version: string
}

export type DeployResponse = { tag: string; log: string }

const BASE_URL = "http://127.0.0.1:8000"

export async function getRepos(): Promise<string[]> {
  const res = await fetch(`${BASE_URL}/repos`)
  if (!res.ok) throw new Error(await res.text())
  const data: RepoList = await res.json()
  return data.repos || []
}

export async function getBranches(repo: string): Promise<string[]> {
  const res = await fetch(`${BASE_URL}/branches?repo=${encodeURIComponent(repo)}`)
  if (!res.ok) throw new Error(await res.text())
  const data: BranchList = await res.json()
  return data.branches || []
}

export async function getTags(repo: string): Promise<string[]> {
  const res = await fetch(`${BASE_URL}/tags?repo=${encodeURIComponent(repo)}`)
  if (!res.ok) throw new Error(await res.text())
  const data: TagList = await res.json()
  return data.tags || []
}

export async function deploy(body: DeployBody): Promise<DeployResponse> {
  const res = await fetch(`${BASE_URL}/deploy`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    // el backend manda detail con tag/log si hay error
    const txt = await res.text()
    throw new Error(txt)
  }
  return res.json()
}

export function previewTag(env: string, kind: string, version: string) {
  const e = env.toLowerCase()
  const k = kind.toLowerCase()
  if (k === "front") return `${e}-front-v${version}`
  if (k === "back") return `${e}-back-v${version}`
  return `${e}-v${version}`
}

import { useEffect, useMemo, useState } from "react"
import { getRepos, getBranches, deploy, previewTag, getTags } from "../services/api"

const envs = ["dev", "qa", "uat", "prd"] as const
const kinds = [
  { value: "front", label: "Frontend" },
  { value: "back", label: "Backend" },
  { value: "generic", label: "Genérico (sin front/back)" },
] as const

export default function DeployForm() {
  const [repos, setRepos] = useState<string[]>([])
  const [branches, setBranches] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [suggested, setSuggested] = useState<string>("")
  const [repo, setRepo] = useState("")
  const [branch, setBranch] = useState("")
  const [env, setEnv] = useState<typeof envs[number]>("dev")
  const [kind, setKind] = useState<"front" | "back" | "generic">("front")
  const [version, setVersion] = useState("")
  const [busy, setBusy] = useState(false)
  const [log, setLog] = useState<string>("")
  const [error, setError] = useState<string>("")

  const tagPreview = useMemo(() => {
    if (!version) return "—"
    return previewTag(env, kind, version)
  }, [env, kind, version])

  useEffect(() => {
    getRepos().then(setRepos).catch((e) => setError(String(e)))
  }, [])

  useEffect(() => {
    if (!repo) {
      setBranches([])
      setBranch("")
      setTags([])
      setSuggested("")
      return
    }

    getBranches(repo)
      .then(setBranches)
      .catch((e) => setError(String(e)))

    getTags(repo)
      .then((allTags) => {
        setTags(allTags)

        if (allTags.length > 0) {
          // extraer versiones
          const versions = allTags
            .map(t => {
              const match = t.match(/v(\d+(?:\.\d+)*)$/)
              return match ? match[1] : null
            })
            .filter(Boolean) as string[]

          if (versions.length > 0) {
            // ordenar versiones
            versions.sort((a, b) => {
              const pa = a.split(".").map(Number)
              const pb = b.split(".").map(Number)
              for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
                const na = pa[i] || 0
                const nb = pb[i] || 0
                if (na !== nb) return na - nb
              }
              return 0
            })
            const last = versions[versions.length - 1]
            const parts = last.split(".").map(Number)
            parts[parts.length - 1]++ // incrementar último número
            setSuggested(parts.join("."))
          }
        }
      })
      .catch((e) => setError(String(e)))
  }, [repo])

  async function onDeploy(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(""); setLog("")
    try {
      const res = await deploy({ repo, branch, env, kind, version })
      setLog(res.log)
    } catch (err: any) {
      setError(err?.message || "Error")
    } finally {
      setBusy(false)
    }
  }

  const versionOk = /^\d+(\.\d+)*$/.test(version)

  return (
    <div className="max-w-3xl mx-auto p-6">
      {/* <h1 className="text-2xl font-bold mb-6 text-green-500">Deploy Manager CMV</h1> */}

      <form onSubmit={onDeploy} className="bg-gray-800 shadow-lg rounded-xl p-6 space-y-5 border border-gray-700">
        
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Repositorio</label>
          <select value={repo} onChange={e=>setRepo(e.target.value)}
            className="w-full rounded-md bg-gray-900 border border-gray-700 p-2 text-sm focus:border-green-500 focus:ring-green-500">
            <option value="">— Selecciona —</option>
            {repos.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Rama</label>
          <select value={branch} onChange={e=>setBranch(e.target.value)}
            disabled={!repo}
            className="w-full rounded-md bg-gray-900 border border-gray-700 p-2 text-sm focus:border-green-500 focus:ring-green-500 disabled:opacity-50">
            <option value="">— Selecciona —</option>
            {branches.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Ambiente</label>
            <select value={env} onChange={e=>setEnv(e.target.value as any)}
              className="w-full rounded-md bg-gray-900 border border-gray-700 p-2 text-sm focus:border-green-500 focus:ring-green-500">
              {envs.map(e => <option key={e} value={e}>{e.toUpperCase()}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Tipo</label>
            <select value={kind} onChange={e=>setKind(e.target.value as any)}
              className="w-full rounded-md bg-gray-900 border border-gray-700 p-2 text-sm focus:border-green-500 focus:ring-green-500">
              {kinds.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Versión</label>
          <input value={version} onChange={e=>setVersion(e.target.value)}
            placeholder={suggested || "1.0.1"}
            className="w-full rounded-md bg-gray-900 border border-gray-700 p-2 text-sm focus:border-green-500 focus:ring-green-500"
          />
          {suggested && (
            <p className="text-xs text-gray-400 mt-1">
              Sugerencia: <span className="text-green-400 font-mono">{suggested}</span>
            </p>
          )}
          {!versionOk && version.length>0 && (
            <p className="text-xs text-red-400 mt-1">Formato inválido. Ej: 1.0.1</p>
          )}
        </div>

        <div className="p-4 rounded-md bg-gray-900 border border-gray-700 text-sm">
          <div className="text-gray-400">Tag a generar:</div>
          <div className="text-green-400 font-mono font-medium mt-1">{tagPreview}</div>
        </div>

        <button type="submit" disabled={busy || !repo || !branch || !versionOk}
          className="w-full p-3 rounded-md bg-green-600 hover:bg-green-500 text-white font-semibold disabled:opacity-50">
          {busy ? "Ejecutando..." : "Crear tag y desplegar"}
        </button>

        {error && (
          <pre className="whitespace-pre-wrap p-3 bg-red-900/40 border border-red-700 rounded-md text-red-300 text-xs">{error}</pre>
        )}
        {log && (
          <pre className="whitespace-pre-wrap p-3 bg-gray-900 border border-gray-700 rounded-md text-xs text-gray-200">{log}</pre>
        )}
      </form>
    </div>
  )
}

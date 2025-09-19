import DeployForm from "./components/DeployForm"

export default function App() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <header className="p-6 border-b border-gray-800">
        <h1 className="text-2xl font-bold">
          Deploy Manager <span className="text-cyan-400">CMV</span>
        </h1>
        <p className="text-sm text-gray-400">Selecciona repo, rama y versión; generamos y empujamos el tag.</p>
      </header>
      <main className="max-w-2xl mx-auto p-6">
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6 shadow-xl">
          <DeployForm />
        </div>
      </main>
    </div>
  )
}

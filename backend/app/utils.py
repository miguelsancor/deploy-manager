import subprocess
from typing import Tuple, List

def run(cmd: list, cwd: str | None = None) -> Tuple[int, str]:
    """Ejecuta un comando y devuelve (rc, stdout+stderr)."""
    proc = subprocess.Popen(
        cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, shell=False
    )
    out, _ = proc.communicate()
    return proc.returncode, out

def list_local_dirs(base_path: str) -> List[str]:
    import os
    return [d for d in os.listdir(base_path) if os.path.isdir(os.path.join(base_path, d))]

def list_branches(repo_path: str) -> List[str]:
    """Lista ramas (locales y remotas) simplificadas."""
    # Trae refs actualizadas
    run(["git", "-C", repo_path, "fetch", "--all", "--tags"], cwd=None)
    # Lista heads remotas (más útil en tu caso)
    rc, out = run(["git", "-C", repo_path, "for-each-ref",
                   "--format=%(refname:short)", "refs/remotes/"])
    if rc != 0:
        return []
    # Ej: origin/develop -> develop
    branches = sorted(set([l.strip().split("/", 1)[1] for l in out.splitlines() if l.strip() and "/" in l]))
    return branches

def list_tags(repo_path: str) -> List[str]:
    """Devuelve lista de tags existentes en el repo (ordenados del más nuevo al más viejo)."""
    # Asegura que se tienen todos los tags
    run(["git", "-C", repo_path, "fetch", "--tags"], cwd=None)
    rc, out = run(["git", "-C", repo_path, "tag", "--list", "--sort=-creatordate"])
    if rc != 0:
        return []
    return [line.strip() for line in out.splitlines() if line.strip()]

def checkout_and_pull(repo_path: str, branch: str, remote: str) -> Tuple[int, str]:
    # Crea/actualiza rama local con tracking a remoto/branch
    rc1, out1 = run(["git", "-C", repo_path, "checkout", "-B", branch, f"{remote}/{branch}"])
    rc2, out2 = run(["git", "-C", repo_path, "pull", "--ff-only", remote, branch])
    return (rc1 or rc2), (out1 + out2)

def create_and_push_tag(repo_path: str, tag: str, remote: str) -> Tuple[int, str]:
    # Borra tag local si existe (idempotente)
    run(["git", "-C", repo_path, "tag", "-d", tag])
    # Crea tag anotado
    rc1, out1 = run(["git", "-C", repo_path, "tag", "-a", tag, "-m", f"Deploy {tag}"])
    if rc1 != 0:
        return rc1, out1
    # Empuja solo el tag
    rc2, out2 = run(["git", "-C", repo_path, "push", remote, tag])
    return (rc1 or rc2), (out1 + out2)

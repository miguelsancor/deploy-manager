from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv
import os

from .utils import (
    list_local_dirs,
    list_branches,
    list_tags,              # <-- agrega esta función en utils
    checkout_and_pull,
    create_and_push_tag,
)

load_dotenv()

BASE_REPOS_PATH = os.getenv("BASE_REPOS_PATH", "C:\\repos")
GIT_REMOTE = os.getenv("GIT_REMOTE", "origin")
ALLOW_ORIGINS = os.getenv("ALLOW_ORIGINS", "*").split(",")

app = FastAPI(title="Deploy Manager API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in ALLOW_ORIGINS],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ====== MODELOS ======

class DeployRequest(BaseModel):
    repo: str
    branch: str
    env: str                   # dev | qa | uat | prd
    kind: str                  # front | back | generic
    version: str = Field(
        ...,
        pattern=r"^\d+(\.\d+)*$",
        description="Solo números y puntos, p.ej: 1.0.1",
    )

class DeployResponse(BaseModel):
    tag: str
    log: str

# ====== HELPERS ======

def safe_path(base: str, name: str) -> str:
    p = os.path.normpath(os.path.join(base, name))
    if not p.startswith(os.path.normpath(base)):
        raise HTTPException(status_code=400, detail="Nombre de repo inválido")
    return p

def build_tag(env: str, kind: str, version: str) -> str:
    e = env.lower().strip()
    k = kind.lower().strip()
    if k == "front":
        return f"{e}-front-v{version}"
    if k == "back":
        return f"{e}-back-v{version}"
    return f"{e}-v{version}"  # generic

def suggest_next_tag(tags: list[str], env: str, kind: str) -> str:
    """Busca el mayor número de versión y sugiere el siguiente"""
    prefix = build_tag(env, kind, "").rstrip("v.")
    filtered = [t for t in tags if t.startswith(prefix)]
    versions = []
    for t in filtered:
        try:
            num = t.replace(prefix, "").lstrip("v")
            parts = [int(x) for x in num.split(".") if x.isdigit()]
            versions.append(parts)
        except Exception:
            continue
    if not versions:
        return build_tag(env, kind, "1.0.0")
    latest = max(versions)
    latest[-1] += 1  # incremento en el último número
    next_version = ".".join(map(str, latest))
    return build_tag(env, kind, next_version)

# ====== ENDPOINTS ======

@app.get("/health")
def health():
    return {"ok": True}

@app.get("/repos")
def repos():
    try:
        return {"repos": list_local_dirs(BASE_REPOS_PATH)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/branches")
def branches(repo: str = Query(..., description="Carpeta del repo")):
    repo_path = safe_path(BASE_REPOS_PATH, repo)
    if not os.path.isdir(repo_path):
        raise HTTPException(status_code=404, detail="Repo no encontrado")
    try:
        return {"branches": list_branches(repo_path)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/tags")
def tags(repo: str = Query(..., description="Carpeta del repo"),
         env: str = Query("dev"),
         kind: str = Query("front")):
    repo_path = safe_path(BASE_REPOS_PATH, repo)
    if not os.path.isdir(repo_path):
        raise HTTPException(status_code=404, detail="Repo no encontrado")
    try:
        tags = list_tags(repo_path)
        suggested = suggest_next_tag(tags, env, kind)
        return {"tags": tags, "suggested": suggested}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/deploy", response_model=DeployResponse)
def deploy(req: DeployRequest):
    repo_path = safe_path(BASE_REPOS_PATH, req.repo)
    if not os.path.isdir(repo_path):
        raise HTTPException(status_code=404, detail="Repo no encontrado")

    tag = build_tag(req.env, req.kind, req.version)

    rc1, log1 = checkout_and_pull(repo_path, req.branch, GIT_REMOTE)
    rc2, log2 = create_and_push_tag(repo_path, tag, GIT_REMOTE)

    log = f"$ git checkout/pull {req.branch}\n{log1}\n\n$ git tag/push {tag}\n{log2}"

    if rc1 != 0 or rc2 != 0:
        raise HTTPException(status_code=500, detail={"tag": tag, "log": log})

    return DeployResponse(tag=tag, log=log)
